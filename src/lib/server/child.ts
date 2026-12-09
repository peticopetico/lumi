/**
 * Todo lo que necesitan las rutas de Lumi (chat, voz y lectura) sobre el niño que habla:
 * comprobar la petición, cargar su perfil, su límite diario, su historial y guardar cada turno.
 * Everything Lumi's routes (chat, voice and reading) need about the child who is talking:
 * checking the request, loading their profile, daily limit and history, and saving each turn.
 */
import { CHILD_COLUMNS, type Child, type SectionKey } from "../types";
import { asLang, type Lang } from "../i18n";
import { isSection } from "../sections";
import { dropEchoes, guessLang } from "../text";
import { userDb, type UserDb } from "./db";
import { bearer, json, readJson, requestLang } from "./http";

/** ES: Mensajes de las rutas, en los dos idiomas. / EN: Route messages, in both languages. */
export const API_TEXT = {
  es: {
    signin: "Inicia sesión de nuevo.",
    bad: "Petición no válida.",
    long: "El mensaje es demasiado largo (máximo 500 caracteres).",
    expired: "Tu sesión ha caducado. Vuelve a entrar.",
    noProfile: "Perfil no encontrado.",
    noSection: "Esta sección no está activada por tus padres.",
    noVoice: "La voz no está activada. Tus padres pueden activarla en su panel.",
    limit: "¡Hoy ya hemos hablado un montón! 🌙 Descansa y mañana seguimos. Tus padres pueden cambiar este límite.",
    resting: "Lumi está descansando un momento. Prueba otra vez en unos segundos.",
    unheard: "No te he oído. Mantén pulsado el botón mientras hablas.",
    tooLong: "Habla como mucho 15 segundos seguidos.",
    notUnderstood: "No te he entendido bien. ¿Me lo repites un poco más alto?",
    retry: "Mmm, déjame pensarlo otra vez. ¿Me lo repites?",
    cannot: "Lumi no puede hablar ahora mismo. Prueba a escribirle.",
    deleteFailed: "No se pudo borrar la cuenta. Inténtalo de nuevo.",
  },
  en: {
    signin: "Please sign in again.",
    bad: "Invalid request.",
    long: "That message is too long (500 characters at most).",
    expired: "Your session has expired. Please sign in again.",
    noProfile: "Profile not found.",
    noSection: "Your parents haven't turned this section on.",
    noVoice: "Voice isn't turned on. Your parents can turn it on in their dashboard.",
    limit: "We've talked loads today! 🌙 Have a rest and we'll carry on tomorrow. Your parents can change this limit.",
    resting: "Lumi is having a little rest. Try again in a few seconds.",
    unheard: "I couldn't hear you. Keep the button pressed while you talk.",
    tooLong: "Talk for 15 seconds at most in one go.",
    notUnderstood: "I didn't quite catch that. Could you say it again a bit louder?",
    retry: "Hmm, let me think again. Could you repeat that?",
    cannot: "Lumi can't talk right now. Try writing to her instead.",
    deleteFailed: "The account couldn't be deleted. Please try again.",
  },
} satisfies Record<Lang, Record<string, string>>;

export type ApiText = (typeof API_TEXT)[Lang];

/** ES: Contexto de una petición ya comprobada. / EN: Context of an already checked request. */
export interface ChildRequest {
  db: UserDb;
  child: Child;
  lang: Lang;
  t: ApiText;
  body: Record<string, unknown>;
  /** Sección pedida (si la ruta la usa). / Requested section (if the route uses one). */
  section: SectionKey;
}

/**
 * ES: Comprueba una petición de Lumi de principio a fin. Devuelve el contexto o la respuesta de error lista.
 *     1) sesión del adulto, 2) cuerpo válido, 3) el perfil es suyo (RLS), 4) sección y voz permitidas.
 * EN: Checks a Lumi request end to end. Returns the context or a ready error response.
 *     1) adult's session, 2) valid body, 3) the profile is theirs (RLS), 4) section and voice allowed.
 */
export async function openChildRequest(
  request: Request,
  need: { section: boolean; voice: boolean },
): Promise<ChildRequest | Response> {
  const token = bearer(request);
  // Antes de leer el cuerpo, el idioma sale de la cookie o del navegador. / Before reading the body, the language comes from the cookie or browser.
  const early = API_TEXT[requestLang(request)];
  if (!token) return json({ error: early.signin }, 401);
  const body = await readJson(request);
  if (!body) return json({ error: early.bad }, 400);

  const lang = asLang(body.lang);
  const t = API_TEXT[lang];
  const childId = Number(body.childId);
  const section = body.section;
  if (!Number.isInteger(childId) || (need.section && !isSection(section))) return json({ error: t.bad }, 400);

  const db = userDb(token);
  const { data: child, error } = await db
    .from("children")
    .select(CHILD_COLUMNS)
    .eq("id", childId)
    .maybeSingle<Child>();
  if (error) return json({ error: t.expired }, 401);
  if (!child) return json({ error: t.noProfile }, 404);
  if (need.voice && !child.voice_enabled) return json({ error: t.noVoice }, 403);
  if (need.section && !child.sections.includes(section as SectionKey)) return json({ error: t.noSection }, 403);

  return { db, child, lang, t, body, section: section as SectionKey };
}

/**
 * ES: Medianoche de hoy (hora del servidor) en ISO: el límite y el historial cuentan por día.
 * EN: Today's midnight (server time) as ISO: limits and history count per day.
 */
export function startOfToday(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

/**
 * ES: ¿Ha llegado el niño al límite diario de mensajes que fijaron sus padres?
 * EN: Has the child reached the daily message limit their parents set?
 */
export async function reachedDailyLimit({ db, child }: ChildRequest): Promise<boolean> {
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("child_id", child.id)
    .eq("role", "child")
    .gte("created_at", startOfToday());
  return (count ?? 0) >= child.daily_message_limit;
}

/** ES: Un mensaje del historial. / EN: One history message. */
export interface Turn {
  role: "child" | "lumi";
  content: string;
}

/**
 * ES: Últimos mensajes de hoy en esta sección, del más antiguo al más nuevo, empezando siempre por el
 *     niño (los modelos lo exigen) y sin los ecos antiguos de Lumi (si no, el modelo los imita).
 * EN: Today's latest messages in this section, oldest first, always starting with the child
 *     (models require it) and without Lumi's old echoes (otherwise the model copies them).
 */
export async function recentTurns({ db, child, section, lang }: ChildRequest, limit: number): Promise<Turn[]> {
  const { data } = await db
    .from("messages")
    .select("role, content")
    .eq("child_id", child.id)
    .eq("section", section)
    .eq("blocked", false)
    .gte("created_at", startOfToday())
    // Pregunta y respuesta se guardan con la misma hora: el id desempata. / Question and reply share a timestamp: id breaks the tie.
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  const turns = ((data ?? []) as Turn[]).reverse().map((m) => ({
    role: m.role,
    content: (m.role === "lumi" ? dropEchoes(m.content) : m.content).slice(0, 1000),
  }));
  while (turns.length && turns[0].role !== "child") turns.shift();
  return sameLanguage(turns, lang);
}

/**
 * ES: Si la familia cambió de idioma a mitad del día, los turnos en el otro idioma arrastran al modelo
 *     (sobre todo a Sonic) a seguir en ese idioma. Se quita cada pregunta + respuesta cuya respuesta de
 *     Lumi esté claramente en el otro idioma. Lo del niño no cuenta: en Idiomas contesta en inglés.
 * EN: If the family switched language mid-day, turns in the other language drag the model (Sonic
 *     above all) into that language. Each question + reply whose Lumi reply is clearly in the other
 *     language is removed. The child's text doesn't count: in Languages they answer in English.
 */
function sameLanguage(turns: Turn[], lang: Lang): Turn[] {
  const other: Lang = lang === "es" ? "en" : "es";
  const kept: Turn[] = [];
  for (let i = 0; i < turns.length; i++) {
    const next = turns[i + 1];
    if (turns[i].role === "child" && next?.role === "lumi") {
      if (guessLang(next.content) !== other) kept.push(turns[i], next);
      i++;
    } else if (turns[i].role === "child" || guessLang(turns[i].content) !== other) {
      kept.push(turns[i]);
    }
  }
  return kept;
}

/** ES: Último mensaje de Lumi en el historial. / EN: Lumi's last message in the history. */
export const lastLumiMessage = (turns: Turn[]) => turns.findLast((m) => m.role === "lumi")?.content ?? "";

/**
 * ES: Cuántas preguntas de trivia ha hecho Lumi hoy (para numerar la siguiente).
 * EN: How many quiz questions Lumi has asked today (to number the next one).
 */
export async function quizQuestionsToday({ db, child }: ChildRequest): Promise<number> {
  const { count } = await db
    .from("messages")
    .select("id", { count: "exact", head: true })
    .eq("child_id", child.id)
    .eq("section", "E")
    .eq("role", "lumi")
    .gte("created_at", startOfToday())
    .like("content", "%A)%");
  return count ?? 0;
}

/**
 * ES: Guarda el turno completo (lo del niño y la respuesta de Lumi) en el historial que ven los padres.
 *     En inserciones de varias filas, toda columna debe ir en todas: si falta, se envía NULL.
 * EN: Saves the whole turn (the child's message and Lumi's reply) in the history parents see.
 *     In multi-row inserts every column must be in every row: a missing one is sent as NULL.
 */
export async function saveTurn(
  { db, child, section }: ChildRequest,
  turn: { child: string; lumi: string; childBlocked: boolean; lumiBlocked: boolean; via: "text" | "voice" },
): Promise<void> {
  const row = (role: "child" | "lumi", content: string, blocked: boolean) => ({
    child_id: child.id,
    section,
    role,
    content: content.slice(0, 4000),
    blocked,
    via: turn.via,
  });
  const { error } = await db
    .from("messages")
    .insert([row("child", turn.child, turn.childBlocked), row("lumi", turn.lumi, turn.lumiBlocked)]);
  if (error) console.error("save_error", error.code, error.message);
}
