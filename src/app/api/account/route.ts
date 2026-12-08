import { createClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";

/**
 * Derecho de supresión (art. 17 RGPD): la familia borra su cuenta desde el panel.
 * Se identifica al adulto con SU token (RLS: solo ve su propia fila) y se borra con el
 * cliente de administración, que solo existe en el servidor. Perfiles e historiales
 * se eliminan en cascada (on delete cascade en las migraciones).
 */
export async function DELETE(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "Inicia sesión de nuevo." }, { status: 401 });

  const url = process.env.AMPLIFY_BACKEND_URL!;
  const db = createClient(url, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, { webTokenProvider: () => token });
  const { data: me, error } = await db.from("guardians").select("id").maybeSingle<{ id: string }>();
  if (error || !me) return Response.json({ error: "Tu sesión ha caducado. Vuelve a entrar." }, { status: 401 });

  const admin = createServerAdmin({ baseUrl: `${url}/auth` });
  const res = await admin.deleteUser({ userId: me.id });
  if (res.error) return Response.json({ error: "No se pudo borrar la cuenta. Inténtalo de nuevo." }, { status: 500 });
  return Response.json({ ok: true });
}
