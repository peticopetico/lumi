import { createClient } from "@aws-amplifygen3/backend-client-js";
import { generateText, type ModelMessage } from "ai";
import { LENGTH_NUDGE, model, systemPrompt } from "@/lib/ai";
import { AGE_BANDS } from "@/lib/sections";
import { checkChildInput, checkModelOutput } from "@/lib/safety";
import { trimForAge } from "@/lib/trim";
import { splitOptions } from "@/lib/options";
import type { Child, SectionKey } from "@/lib/backend";

const SECTION_KEYS: SectionKey[] = ["L", "U", "M", "I", "P", "E", "J"];

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  // 1. Solo adultos con sesión: el token se valida en el backend (RLS) en cada consulta.
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Inicia sesión de nuevo." }, 401);

  let body: { childId?: unknown; section?: unknown; text?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Petición no válida." }, 400);
  }
  const childId = Number(body.childId);
  const section = body.section as SectionKey;
  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!Number.isInteger(childId) || !SECTION_KEYS.includes(section) || !text) {
    return json({ error: "Petición no válida." }, 400);
  }
  if (text.length > 500) return json({ error: "El mensaje es demasiado largo (máximo 500 caracteres)." }, 400);

  const db = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
    webTokenProvider: () => token,
  });

  // 2. El perfil debe ser de este adulto (RLS devuelve vacío si no lo es) y la sección estar permitida.
  const { data: child, error: childError } = await db
    .from("children")
    .select("id, nickname, age_band, sections, daily_message_limit")
    .eq("id", childId)
    .maybeSingle<Child>();
  if (childError) return json({ error: "Tu sesión ha caducado. Vuelve a entrar." }, 401);
  if (!child) return json({ error: "Perfil no encontrado." }, 404);
  if (!child.sections.includes(section)) return json({ error: "Esta sección no está activada por tus padres." }, 403);

  // 3. Límite diario de mensajes fijado por los padres.
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("child_id", childId)
    .eq("role", "child")
    .gte("created_at", today.toISOString());
  if ((count ?? 0) >= child.daily_message_limit) {
    return json({
      reply: "¡Hoy ya hemos hablado un montón! 🌙 Descansa y mañana seguimos. Tus padres pueden cambiar este límite.",
      blocked: true,
      limitReached: true,
    });
  }

  // 4. Filtro de entrada.
  const inputCheck = checkChildInput(text);
  if (!inputCheck.ok) {
    // En inserciones de varias filas, toda columna debe ir en todas: si falta, se envía NULL (no el valor por defecto).
    await db.from("messages").insert([
      { child_id: childId, section, role: "child", content: text, blocked: true, via: "text" },
      { child_id: childId, section, role: "lumi", content: inputCheck.reply, blocked: true, via: "text" },
    ]).then(({ error }) => error && console.error("save_error", error.code, error.message));
    return json({ reply: inputCheck.reply, blocked: true });
  }

  // 5. Contexto: últimos mensajes de hoy en esta sección.
  const { data: history } = await db
    .from("messages")
    .select("role, content")
    .eq("child_id", childId)
    .eq("section", section)
    .eq("blocked", false)
    .gte("created_at", today.toISOString())
    // Pregunta y respuesta se guardan juntas con la misma hora: el id desempata el orden.
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(10);
  const past = ((history ?? []) as { role: string; content: string }[]).reverse();
  // El modelo exige que la conversación empiece por el menor: fuera respuestas sueltas al principio.
  while (past.length && past[0].role !== "child") past.shift();
  const messages: ModelMessage[] = [
    ...past
      .map((m): ModelMessage =>
        m.role === "child" ? { role: "user", content: m.content } : { role: "assistant", content: m.content },
      ),
    { role: "user", content: `${text}\n\n${LENGTH_NUDGE[child.age_band]}` },
  ];

  // 6. Llamada al modelo (sin streaming: la respuesta se revisa entera antes de mostrarla).
  let reply: string;
  let options: string[] = [];
  let usage: unknown;
  try {
    const result = await generateText({
      model,
      instructions: systemPrompt(child.age_band, section, child.nickname, true),
      messages,
      temperature: 0.7,
      // +40 tokens para la línea de opciones tocables.
      maxOutputTokens: AGE_BANDS[child.age_band].maxOutputTokens + 40,
    });
    const split = splitOptions(result.text);
    reply = split.text;
    options = split.options;
    // Si se agotó el límite, nunca mostrar una frase a medias: se corta en la última frase completa.
    if (result.finishReason === "length") {
      const cut = Math.max(reply.lastIndexOf(". "), reply.lastIndexOf("? "), reply.lastIndexOf("! "), reply.lastIndexOf("\n"));
      if (cut > 40) reply = reply.slice(0, cut + 1).trim();
    }
    reply = trimForAge(reply, child.age_band);
    // Trivia: las opciones son lo último (los botones A, B, C las sustituyen); fuera coletillas.
    if (section === "E") {
      reply = reply.replace(/(\n\s*[A-D]\)[^\n]*)(?:\n+(?![A-D]\))[^\n]*)+\s*$/, "$1");
      // El modelo pequeño no lleva bien la cuenta: el número de pregunta lo pone el servidor.
      const { count } = await db
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("child_id", childId)
        .eq("section", "E")
        .eq("role", "lumi")
        .gte("created_at", today.toISOString())
        .like("content", "%A)%");
      reply = reply.replace(/Pregunta\s*(?:N|n|\d+)?\s*:/, `Pregunta ${(count ?? 0) + 1}:`);
    }
    usage = result.usage;
  } catch (e) {
    const err = e as { message?: string; statusCode?: number; responseBody?: string; cause?: unknown };
    console.error("bedrock_error", err?.message, err?.statusCode ?? "", String(err?.responseBody ?? "").slice(0, 400));
    return json({ error: "Lumi está descansando un momento. Prueba otra vez en unos segundos." }, 502);
  }

  // 7. Filtro de salida.
  const outputCheck = checkModelOutput(reply);
  const finalReply = outputCheck.ok ? reply : outputCheck.reply;
  const { error: saveError } = await db.from("messages").insert([
    { child_id: childId, section, role: "child", content: text, blocked: false, via: "text" },
    { child_id: childId, section, role: "lumi", content: finalReply.slice(0, 4000), blocked: !outputCheck.ok, via: "text" },
  ]);
  if (saveError) console.error("save_error", saveError.code, saveError.message);

  // Las respuestas tocables pasan los mismos filtros que cualquier texto; si la respuesta se bloqueó, no hay.
  const safeOptions = outputCheck.ok
    ? options.filter((o) => checkModelOutput(o).ok && checkChildInput(o).ok)
    : [];

  console.log("chat_usage", JSON.stringify(usage));
  return json({ reply: finalReply, blocked: !outputCheck.ok, options: safeOptions });
}
