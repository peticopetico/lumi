/**
 * POST /api/signup: alta solo por invitación (beta privada).
 * POST /api/signup: invitation-only sign-up (private beta).
 *
 * El registro público está cerrado en amplify.jsonc (disableSignUp): la única forma de crear una
 * cuenta es esta ruta, que gasta un código de invitación de un solo uso. Usa service_role solo en
 * el servidor. Devuelve códigos de error que la pantalla de acceso traduce.
 * Public sign-up is closed in amplify.jsonc (disableSignUp): the only way to create an account is
 * this route, which spends a single-use invitation code. It uses service_role on the server only.
 * It returns error codes that the sign-in screen translates.
 */
import { createHash } from "node:crypto";
import { authAdmin, serviceDb } from "@/lib/server/db";
import { json, readJson } from "@/lib/server/http";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * ES: Hash del código de invitación. Se guardan como «LUMI-XXXX-XXXX-XXXX-XXXX»: da igual si se
 *     escribe con o sin guiones, en mayúsculas o minúsculas.
 * EN: Hash of the invitation code. They are stored as "LUMI-XXXX-XXXX-XXXX-XXXX": with or without
 *     dashes, upper or lower case, it makes no difference.
 */
function inviteHash(raw: string): string | null {
  const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length < 16) return null;
  const pretty = code.startsWith("LUMI") ? ["LUMI", ...(code.slice(4).match(/.{1,4}/g) ?? [])].join("-") : code;
  return createHash("sha256").update(pretty).digest("hex");
}

export async function POST(request: Request) {
  const body = await readJson(request);
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const email = str(body?.email).trim().toLowerCase();
  const password = str(body?.password);
  const name = str(body?.name).trim().slice(0, 60);
  const hash = inviteHash(str(body?.code));
  if (!EMAIL.test(email) || password.length < 8 || !name || !hash) return json({ error: "BAD_REQUEST" }, 400);

  const db = serviceDb();
  // Reserva atómica: solo un alta puede gastar cada código. / Atomic claim: only one sign-up can spend each code.
  const claim = await db.from("invites").update({ used_at: new Date().toISOString() }).eq("code_hash", hash).is("used_at", null).select("code_hash");
  if (claim.error) {
    console.error("invite_error", claim.error.code, claim.error.message);
    return json({ error: "SERVER" }, 500);
  }
  if (!claim.data?.length) return json({ error: "INVALID_INVITE" }, 403);

  const created = await authAdmin().createUser({ email, password, name });
  if (created.error || !created.data) {
    // Si la cuenta no se crea, el código vuelve a estar libre. / If the account isn't created, the code is freed again.
    await db.from("invites").update({ used_at: null }).eq("code_hash", hash);
    const code = (created.error as { code?: string } | null)?.code ?? "";
    console.error("signup_error", code, created.error?.message);
    return json({ error: code.includes("EXISTS") ? "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" : "SIGNUP_FAILED" }, 400);
  }
  const data = created.data as { user?: { id?: string }; id?: string };
  await db.from("invites").update({ used_by: data.user?.id ?? data.id ?? null }).eq("code_hash", hash);
  return json({ ok: true });
}
