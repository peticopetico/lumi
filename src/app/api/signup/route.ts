import { createHash } from "node:crypto";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

/**
 * Registro solo por invitación. El registro público está cerrado en amplify.jsonc (disableSignUp):
 * la única forma de crear una cuenta es esta ruta, que gasta un código de invitación de un solo uso.
 * Usa service_role (firma SigV4) solo en el servidor: nunca llega al navegador.
 */
const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(req: Request) {
  let body: { email?: unknown; password?: unknown; name?: unknown; code?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "BAD_REQUEST" }, 400);
  }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  const code = typeof body.code === "string" ? body.code.toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || !name || code.length < 16) {
    return json({ error: "BAD_REQUEST" }, 400);
  }

  // Los códigos se guardan como «LUMI-XXXX-XXXX-XXXX-XXXX»: se normaliza a ese formato antes del hash,
  // así da igual si se escriben con o sin guiones, en mayúsculas o minúsculas.
  const pretty = code.startsWith("LUMI") ? ["LUMI", ...(code.slice(4).match(/.{1,4}/g) ?? [])].join("-") : code;
  const hash = createHash("sha256").update(pretty).digest("hex");

  const url = process.env.AMPLIFY_BACKEND_URL!;
  const db = createClient(url, { awsCredentialsProvider: fromNodeProviderChain() });

  // Reserva atómica: solo un registro puede gastar cada código.
  const claim = await db
    .from("invites")
    .update({ used_at: new Date().toISOString() })
    .eq("code_hash", hash)
    .is("used_at", null)
    .select("code_hash");
  if (claim.error) {
    console.error("invite_error", claim.error.code, claim.error.message);
    return json({ error: "SERVER" }, 500);
  }
  if (!claim.data?.length) return json({ error: "INVALID_INVITE" }, 403);

  const admin = createServerAdmin({ baseUrl: `${url}/auth` });
  const created = await admin.createUser({ email, password, name });
  if (created.error || !created.data) {
    // Si la cuenta no se crea, el código vuelve a estar disponible.
    await db.from("invites").update({ used_at: null }).eq("code_hash", hash);
    const code = (created.error as { code?: string } | null)?.code ?? "";
    console.error("signup_error", code, created.error?.message);
    return json({ error: code.includes("EXISTS") ? "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" : "SIGNUP_FAILED" }, 400);
  }
  const userId = (created.data as { user?: { id?: string }; id?: string }).user?.id ?? (created.data as { id?: string }).id;
  await db.from("invites").update({ used_by: userId ?? null }).eq("code_hash", hash);
  return json({ ok: true });
}
