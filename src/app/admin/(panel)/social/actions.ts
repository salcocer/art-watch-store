"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { products, settings, socialContent, socialPosts } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import * as buffer from "@/lib/admin/buffer";
import { encrypt } from "@/lib/admin/crypto";
import { clearPending, connectedAccounts, disconnectAccount, pendingAccounts, saveAccounts, saveAppKeys, validKeys } from "@/lib/admin/direct";
import { can, requireAdmin, requirePermission } from "@/lib/admin/dal";
import { BUFFER_SETTING, moveFromBuffer, replaceContent, withdraw, type NewContent } from "@/lib/admin/social";
import { connectedBuffer, deleteUploads, syncBuffer } from "@/lib/admin/social-server";
import { isOurUpload } from "@/lib/admin/storage";
import { fromSpainTime, NETWORKS, networkLabel } from "@/lib/social";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Keeps the reels and carousel just made with their product. */
export async function saveContent(slug: string, items: NewContent[]): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (!can(admin.role, "products") && !can(admin.role, "products.photos")) return { error: "No tienes permiso." };
  const db = await getDb();
  const [product] = await db.select({ id: products.id }).from(products).where(eq(products.slug, slug));
  if (!product) return { error: "El producto ya no existe." };
  const clean = items.every(
    (i) => (i.kind === "reel" || i.kind === "carousel") && i.media.length > 0 && i.media.length <= 10 && [...i.media, ...(i.cover ? [i.cover] : [])].every(isOurUpload),
  );
  if (!clean) return { error: "Los archivos no son válidos." };
  await deleteUploads(await replaceContent(db, slug, items));
  revalidatePath(`/admin/products/${slug}`);
  revalidatePath("/admin/social");
}

/** «Programar»: one publication per chosen account, with its network's text. */
export async function schedulePosts(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("marketing");
  const db = await getDb();
  const [content] = await db.select().from(socialContent).where(eq(socialContent.id, Number(t(form, "contentId"))));
  if (!content) return { error: "Elige qué publicar." };
  const accounts = (await connectedAccounts(db)).filter((a) => form.get(`on_account_${a.id}`) === "on");
  const chosen = [
    ...NETWORKS.filter((n) => form.get(`on_${n.key}`) === "on").map((n) => ({ network: n.key, accountId: null })),
    ...accounts.map((a) => ({ network: a.network, accountId: a.id })),
  ];
  if (!chosen.length) return { error: "Elige al menos una cuenta." };
  const at = fromSpainTime(t(form, "day"), t(form, "time"));
  if (!at) return { error: "Elige el día y la hora." };
  if (at.getTime() < Date.now()) return { error: "Esa hora ya ha pasado." };
  await db.insert(socialPosts).values(chosen.map(({ network, accountId }) => ({ contentId: content.id, network, accountId, text: t(form, `text_${network}`), scheduledAt: at })));
  await audit(admin.id, "social.schedule", { type: "social", id: content.id }, { networks: chosen.map((c) => c.network), at: at.toISOString() });
  await syncBuffer(db).catch((e) => console.error("buffer sync failed", e));
  revalidatePath("/admin/social");
  redirect(`/admin/social?month=${t(form, "day").slice(0, 7)}`);
}

async function findPost(id: number) {
  const db = await getDb();
  const [post] = await db.select().from(socialPosts).where(eq(socialPosts.id, id));
  return { db, post };
}

const message = (e: unknown) => (e instanceof Error ? e.message : "No se ha podido.");

/** Changes the time or text. If it was already in Buffer, it's taken out and sent again. */
export async function updatePost(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requirePermission("marketing");
  const { db, post } = await findPost(Number(t(form, "id")));
  if (!post) return { error: "Ya no existe." };
  if (post.status === "published" || post.status === "sending" || post.status === "inbox") return { error: "Ya no se puede cambiar." };
  const at = fromSpainTime(t(form, "day"), t(form, "time"));
  if (!at) return { error: "Elige el día y la hora." };
  if (at.getTime() < Date.now()) return { error: "Esa hora ya ha pasado." };
  try {
    await withdraw(post, await connectedBuffer(db));
  } catch (e) {
    return { error: message(e) };
  }
  await db.update(socialPosts).set({ text: t(form, "text"), scheduledAt: at, status: "planned", bufferPostId: null, remoteId: null, remoteStep: null, error: null, updatedAt: new Date() }).where(eq(socialPosts.id, post.id));
  await syncBuffer(db).catch((e) => console.error("buffer sync failed", e));
  revalidatePath("/admin/social");
  return { ok: "Guardado." };
}

export async function deletePost(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requirePermission("marketing");
  const { db, post } = await findPost(Number(t(form, "id")));
  if (post) {
    try {
      await withdraw(post, await connectedBuffer(db));
    } catch (e) {
      return { error: message(e) };
    }
    await db.delete(socialPosts).where(eq(socialPosts.id, post.id));
  }
  revalidatePath("/admin/social");
  redirect("/admin/social");
}

/** For what was published by hand (or before Buffer was connected). */
export async function markPublished(form: FormData) {
  await requirePermission("marketing");
  const db = await getDb();
  await db
    .update(socialPosts)
    .set({ status: "published", error: null, updatedAt: new Date() })
    .where(and(eq(socialPosts.id, Number(t(form, "id"))), inArray(socialPosts.status, ["planned", "failed", "inbox"])));
  revalidatePath("/admin/social");
}

export async function sync(): Promise<ActionResult> {
  await requirePermission("marketing");
  try {
    const result = await syncBuffer(await getDb());
    revalidatePath("/admin/social");
    if (!result) return { error: "Buffer no está conectado." };
    return { ok: `Al día. Enviadas ahora a Buffer: ${result.sent}${result.failed ? `; con fallo: ${result.failed}` : ""}.` };
  } catch (e) {
    return { error: message(e) };
  }
}

/** Checks the key with Buffer and keeps it encrypted, with the channels it gives access to. */
export async function connectBuffer(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("settings");
  const key = t(form, "key");
  if (!key) return { error: "Pega la clave." };
  let found;
  try {
    found = await buffer.channels(key);
  } catch (e) {
    return { error: message(e) };
  }
  if (!found.channels.length) return { error: "La clave funciona, pero en esa cuenta de Buffer no hay ningún canal de Instagram, TikTok o Facebook. Conéctalos en Buffer y vuelve a probar." };
  const value = { keyEnc: encrypt(key), organization: found.organization, channels: found.channels };
  const db = await getDb();
  await db.insert(settings).values({ key: BUFFER_SETTING, value, updatedBy: admin.id }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date(), updatedBy: admin.id } });
  await audit(admin.id, "social.connect", { type: "settings", id: BUFFER_SETTING }, { channels: found.channels.map((c) => c.service) });
  await syncBuffer(db).catch((e) => console.error("buffer sync failed", e));
  revalidatePath("/admin/social");
  return { ok: `Conectado: ${found.channels.map((c) => c.name).join(", ")}.` };
}

export async function disconnectBuffer(): Promise<ActionResult> {
  const admin = await requirePermission("settings");
  const db = await getDb();
  const [queued] = await db.select({ id: socialPosts.id }).from(socialPosts).where(eq(socialPosts.status, "queued")).limit(1);
  await db.delete(settings).where(eq(settings.key, BUFFER_SETTING));
  await audit(admin.id, "social.disconnect", { type: "settings", id: BUFFER_SETTING });
  revalidatePath("/admin/social");
  return { ok: queued ? "Desconectado. Lo que ya estaba en la cola de Buffer se publicará igual: bórralo allí si no lo quieres." : "Desconectado." };
}

/** The keys of the shop's registration in Meta or TikTok, needed before connecting accounts. */
export async function saveNetworkKeys(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("settings");
  const network = NETWORKS.find((n) => n.key === t(form, "network"))?.key;
  const id = t(form, "id");
  const configId = t(form, "configId") || undefined;
  if (!network || !id) return { error: "Pega el identificador." };
  if (network === "instagram" && !configId) return { error: "Pega también el ID de configuración." };
  if (!validKeys(network, { id, configId })) return { error: "Los identificadores de Meta son solo números. Revisa que no se haya rellenado otra cosa." };
  const db = await getDb();
  if (!(await saveAppKeys(db, network, { id, secret: t(form, "secret"), configId }, admin.id))) return { error: "Pega también la clave secreta." };
  await audit(admin.id, "social.keys", { type: "settings", id: network });
  revalidatePath("/admin/social/accounts");
  return { ok: `Guardado. Ya puedes conectar cuentas de ${networkLabel(network)}.` };
}

export async function disconnect(form: FormData) {
  const admin = await requirePermission("marketing");
  const id = Number(t(form, "id"));
  await disconnectAccount(await getDb(), id);
  await audit(admin.id, "social.disconnect", { type: "social", id });
  revalidatePath("/admin/social");
}

/** After a login that gave several accounts: connects the ones ticked. */
export async function connectChosen(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("marketing");
  const db = await getDb();
  const pending = await pendingAccounts(db, admin.id);
  if (!pending) return { error: "La conexión ha caducado. Vuelve a pulsar «Conectar»." };
  // Only what the network gave is looked at: anything else sent is ignored.
  const ids = form.getAll("account");
  const chosen = pending.found.filter((a) => ids.includes(a.externalId));
  if (!chosen.length) return { error: "Elige al menos una cuenta." };
  await saveAccounts(db, pending.network, chosen, admin.id);
  await clearPending(db, admin.id);
  const names = chosen.map((a) => a.name);
  await audit(admin.id, "social.connect", { type: "social", id: pending.network }, { accounts: names });
  revalidatePath("/admin/social");
  redirect(`/admin/social/accounts?${new URLSearchParams({ connected: names.join(", ") })}`);
}

/** Hands what's still to come from Buffer to the accounts connected here. */
export async function leaveBuffer(): Promise<ActionResult> {
  const admin = await requirePermission("settings");
  const db = await getDb();
  const account = await connectedBuffer(db);
  if (!account) return { error: "Buffer no está conectado." };
  const { moved, left } = await moveFromBuffer(db, account);
  await audit(admin.id, "social.leave_buffer", { type: "settings", id: BUFFER_SETTING }, { moved, left });
  revalidatePath("/admin/social");
  if (left.length) return { error: `Pasadas: ${moved}. Siguen en Buffer: ${left.join("; ")}` };
  return { ok: `Pasadas a tus cuentas: ${moved}. En Buffer no queda ninguna.` };
}
