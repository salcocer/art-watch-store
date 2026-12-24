import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { audit } from "@/lib/admin/audit";
import { can, getAdmin } from "@/lib/admin/dal";
import { appKeys, saveAccounts, savePending } from "@/lib/admin/direct";
import { connectorNetwork, logins, NetworkError } from "@/lib/admin/networks";
import { accountsPage, asConnector, callbackUrl, STATE_COOKIE } from "@/lib/admin/social-oauth";
import { jsonError } from "@/lib/http";

/** Where the network sends the person back, with a code to swap for the account's access. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ network: string }> }) {
  const admin = await getAdmin();
  if (!admin) return jsonError("Sign in again", 401);
  if (!can(admin.role, "marketing")) return jsonError("Not allowed", 403);
  const connector = asConnector((await params).network);
  if (!connector) return jsonError("Unknown network", 404);
  const network = connectorNetwork(connector);

  const back = (query: Record<string, string>) => {
    const response = NextResponse.redirect(accountsPage(query));
    response.cookies.set(STATE_COOKIE, "", { path: "/api/admin/social", maxAge: 0 });
    return response;
  };
  const q = request.nextUrl.searchParams;
  const state = q.get("state");
  if (!state || request.cookies.get(STATE_COOKIE)?.value !== `${connector}.${state}`) return back({ error: "La conexión ha caducado. Vuelve a pulsar «Conectar»." });
  const code = q.get("code");
  if (!code) return back({ error: "No se ha dado permiso, así que la cuenta no se ha conectado." });

  const db = await getDb();
  const app = await appKeys(db, connector);
  if (!app) return back({ error: "Primero guarda las claves de esa red." });
  try {
    const found = await logins[connector].connect(app, code, callbackUrl(connector));
    if (!found.length) return back({ error: "Esa cuenta no administra ninguna página de Facebook donde pueda publicar." });
    if (found.length > 1) {
      await savePending(db, network, found, admin.id);
      return back({ choose: network });
    }
    await saveAccounts(db, network, found, admin.id);
    await audit(admin.id, "social.connect", { type: "social", id: network }, { accounts: found.map((a) => a.name) });
    return back({ connected: found.map((a) => a.name).join(", ") });
  } catch (e) {
    console.error("social connect", connector, e instanceof Error ? e.message : e);
    return back({ error: e instanceof NetworkError ? e.message : "No se ha podido conectar. Vuelve a intentarlo." });
  }
}
