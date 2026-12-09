/**
 * DELETE /api/account: derecho de supresión (art. 17 RGPD). La familia borra su cuenta desde el panel.
 * DELETE /api/account: right to erasure (GDPR art. 17). The family deletes its account from the dashboard.
 *
 * Se identifica al adulto con SU token (RLS: solo ve su propia fila) y se borra con el cliente de
 * administración, que solo existe en el servidor. Perfiles e historiales se eliminan en cascada.
 * The adult is identified with THEIR token (RLS: they only see their own row) and deleted with the
 * admin client, which only exists on the server. Profiles and histories are deleted in cascade.
 */
import { API_TEXT } from "@/lib/server/child";
import { authAdmin, userDb } from "@/lib/server/db";
import { bearer, json, requestLang } from "@/lib/server/http";

export async function DELETE(request: Request) {
  const t = API_TEXT[requestLang(request)];
  const token = bearer(request);
  if (!token) return json({ error: t.signin }, 401);

  const { data: me, error } = await userDb(token).from("guardians").select("id").maybeSingle<{ id: string }>();
  if (error || !me) return json({ error: t.expired }, 401);

  const res = await authAdmin().deleteUser({ userId: me.id });
  if (res.error) return json({ error: t.deleteFailed }, 500);
  return json({ ok: true });
}
