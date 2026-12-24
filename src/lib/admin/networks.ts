// Publishing on Instagram, Facebook and TikTok with the account owner's own
// authorisation, without a service in between. Each network has the same steps:
// authorise → prepare (the network downloads the files) → check → publish.
//
// - Instagram API with Unified Login: https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-unified-login/get-started
//   or with Instagram Login, signing in on Instagram itself: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login
//   and https://developers.facebook.com/documentation/instagram-platform/content-publishing
// - Facebook Pages: https://developers.facebook.com/docs/video-api/guides/reels-publishing
// - TikTok, as a draft: https://developers.tiktok.com/docs/en/content-posting-api-get-started-upload-content
//   Its rules don't let an app for one's own accounts publish by itself, so the
//   video lands in the person's TikTok app and they press «Publicar».

import type { SocialNetwork } from "@/db/schema";

const META_VERSION = "v26.0";
const FB = `https://graph.facebook.com/${META_VERSION}`;
const IG = `https://graph.instagram.com/${META_VERSION}`;
const TT = "https://open.tiktokapis.com/v2";

export class NetworkError extends Error {
  constructor(
    message: string,
    /** "refused": it answered no, so nothing was published. "auth": the same, because the account must be connected again. "unsure": no clear answer. */
    public kind: "refused" | "auth" | "unsure",
  ) {
    super(message);
  }
}

/** The keys of the shop's registration with a network. */
export type AppKeys = { id: string; secret: string; configId?: string };
/** `via: "instagram"`: signed in on Instagram itself, so it's asked there instead of through Facebook. */
export type Tokens = { access: string; refresh?: string; via?: "instagram" };
export type Connected = { externalId: string; name: string; tokens: Tokens; expiresAt: Date | null };
export type Target = { externalId: string; token: string; via?: "instagram" };
export type Piece = { kind: "reel" | "carousel"; text: string; media: string[]; cover: string | null; coverMs: number | null };
export type State = { state: "processing" | "ready" | "inbox" | "published" } | { state: "error"; message: string };

export type Network = {
  /** Where the person authorises the shop. */
  authorizeUrl(app: AppKeys, redirectUri: string, state: string): string;
  /** The accounts behind the code the network sends back. */
  connect(app: AppKeys, code: string, redirectUri: string): Promise<Connected[]>;
  /** New tokens before the old ones expire; missing if they don't. */
  refresh?(app: AppKeys, tokens: Tokens): Promise<{ tokens: Tokens; expiresAt: Date }>;
  /** Renew when less than this is left. */
  refreshBeforeMs?: number;
  /** How long before its time a publication can be prepared. */
  leadMs: number;
  /** Hands the files over; returns the network's id for it. Nothing is public yet. */
  prepare(to: Target, piece: Piece): Promise<string>;
  check(to: Target, remoteId: string): Promise<State>;
  /** Makes it public. True if it already is; false if the network is still working on it. */
  publish(to: Target, remoteId: string, piece: Piece): Promise<boolean>;
};

const inSeconds = (s: number) => new Date(Date.now() + s * 1000);

async function request(label: string, url: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> | null }> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
    return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
  } catch (e) {
    // The error can carry the address, and that the token: only its name is logged.
    console.error(`${label} unreachable`, e instanceof Error ? e.name : "");
    throw new NetworkError(`No se ha podido hablar con ${label}.`, "unsure");
  }
}

/** A call to Instagram or Facebook. Parameters go in the body, so tokens stay out of addresses. */
async function meta<T>(label: string, method: "GET" | "POST", url: string, params: Record<string, string>, headers?: Record<string, string>): Promise<T> {
  const q = new URLSearchParams(params);
  const { status, body } = await request(label, method === "GET" ? `${url}?${q}` : url, { method, headers, ...(method === "POST" ? { body: q } : {}) });
  const error = body?.error as { message?: string; error_user_msg?: string; code?: number } | undefined;
  const message = error?.error_user_msg ?? error?.message ?? (body?.error_message as string | undefined);
  if (error?.code === 190) throw new NetworkError(`${label} ya no reconoce la cuenta: vuelve a conectarla.`, "auth");
  if (status >= 500 || !body) throw new NetworkError(message ?? `${label} no responde (${status}).`, "unsure");
  if (status >= 400 || error) throw new NetworkError(message ?? `${label} no lo ha aceptado (${status}).`, "refused");
  return body as T;
}

/** Where an Instagram account is asked: the same calls, on the host of the login it came from. */
const igApi = (to: Target) => (to.via === "instagram" ? IG : FB);

/** Instagram allows so many publications a day per account, and says how many are left. */
async function checkInstagramLimit(to: Target) {
  type Limit = { data?: { quota_usage?: number; config?: { quota_total?: number } }[] };
  let limit: Limit;
  try {
    limit = await meta<Limit>("Instagram", "GET", `${igApi(to)}/${to.externalId}/content_publishing_limit`, { fields: "quota_usage,config", access_token: to.token });
  } catch (e) {
    if (e instanceof NetworkError && e.kind === "auth") throw e;
    return; // Not knowing isn't a reason not to publish: Instagram checks it too.
  }
  const { quota_usage, config } = limit.data?.[0] ?? {};
  if (quota_usage != null && config?.quota_total && quota_usage >= config.quota_total)
    throw new NetworkError(`Esa cuenta ya ha llegado a las ${config.quota_total} publicaciones que Instagram permite en 24 horas.`, "refused");
}

/** Enough for anyone's accounts, and an end if the pages never do. */
const MAX_PAGES = 10;

// Unified Login gives a system user's token for the accounts the person picks. How
// long it lasts is set in the configuration (config_id) in Meta; it isn't renewed.
// Instagram Login (below) gives one account's token for 60 days, renewed here.
const instagram: Network = {
  leadMs: 10 * 60_000,
  refreshBeforeMs: 30 * 86400_000,

  authorizeUrl: (app, redirect_uri, state) =>
    `https://www.facebook.com/dialog/oauth?${new URLSearchParams({
      client_id: app.id,
      config_id: app.configId ?? "",
      redirect_uri,
      response_type: "code",
      // Always asks, so a second account can be chosen.
      prompt: "login",
      state,
    })}`,

  async connect(app, code, redirect_uri) {
    const { access_token, expires_in } = await meta<{ access_token: string; expires_in?: number }>("Instagram", "GET", `${FB}/oauth/access_token`, {
      client_id: app.id,
      client_secret: app.secret,
      redirect_uri,
      code,
    });
    const found: { id: string; username: string }[] = [];
    let after = "";
    for (let page = 0; page < MAX_PAGES; page++) {
      const { data, paging } = await meta<{ data: typeof found; paging?: { cursors?: { after?: string } } }>("Instagram", "GET", `${FB}/me/assigned_instagram_accounts`, {
        fields: "id,username",
        access_token,
        ...(after ? { after } : {}),
      });
      found.push(...data);
      const next = paging?.cursors?.after;
      if (!data.length || !next || next === after) break;
      after = next;
    }
    if (!found.length)
      throw new NetworkError(
        "Meta ha aceptado el inicio de sesión, pero no ha dado ninguna cuenta de Instagram. Comprueba que sea de empresa o de creador, que haya aceptado la invitación de tester y que la marcaste al conectar.",
        "refused",
      );
    const expiresAt = expires_in ? inSeconds(expires_in) : null;
    return [...new Map(found.map((a) => [a.id, a])).values()].map((a) => ({ externalId: a.id, name: `@${a.username}`, tokens: { access: access_token }, expiresAt }));
  },

  async prepare(to, piece) {
    await checkInstagramLimit(to);
    const create = async (params: Record<string, string>) =>
      (await meta<{ id: string }>("Instagram", "POST", `${igApi(to)}/${to.externalId}/media`, { ...params, access_token: to.token })).id;
    if (piece.kind === "reel")
      return create({
        media_type: "REELS",
        video_url: piece.media[0]!,
        caption: piece.text,
        share_to_feed: "true",
        ...(piece.cover ? { cover_url: piece.cover } : piece.coverMs != null ? { thumb_offset: String(piece.coverMs) } : {}),
      });
    if (piece.media.length === 1) return create({ image_url: piece.media[0]!, caption: piece.text });
    const children: string[] = [];
    for (const image_url of piece.media) children.push(await create({ image_url, is_carousel_item: "true" }));
    return create({ media_type: "CAROUSEL", children: children.join(","), caption: piece.text });
  },

  async check(to, remoteId) {
    const { status_code, status } = await meta<{ status_code: string; status?: string }>("Instagram", "GET", `${igApi(to)}/${remoteId}`, {
      fields: "status_code,status",
      access_token: to.token,
    });
    if (status_code === "FINISHED") return { state: "ready" };
    if (status_code === "PUBLISHED") return { state: "published" };
    if (status_code === "ERROR" || status_code === "EXPIRED") return { state: "error", message: `Instagram no ha podido procesarlo${status ? `: ${status}` : "."}` };
    return { state: "processing" };
  },

  async publish(to, remoteId) {
    await meta("Instagram", "POST", `${igApi(to)}/${to.externalId}/media_publish`, { creation_id: remoteId, access_token: to.token });
    return true;
  },

  async refresh(_app, tokens) {
    if (tokens.via !== "instagram") throw new NetworkError("Instagram ya no reconoce la cuenta: vuelve a conectarla.", "auth");
    const r = await meta<{ access_token: string; expires_in: number }>("Instagram", "GET", "https://graph.instagram.com/refresh_access_token", {
      grant_type: "ig_refresh_token",
      access_token: tokens.access,
    });
    return { tokens: { access: r.access_token, via: "instagram" }, expiresAt: inSeconds(r.expires_in) };
  },
};

/** Connecting an Instagram account by signing in on Instagram, with its username: one account each time. */
const instagramLogin: Login = {
  authorizeUrl: (app, redirect_uri, state) =>
    `https://www.instagram.com/oauth/authorize?${new URLSearchParams({
      client_id: app.id,
      redirect_uri,
      response_type: "code",
      scope: "instagram_business_basic,instagram_business_content_publish",
      state,
      // So a second account can be chosen instead of the one already signed in.
      force_reauth: "true",
    })}`,

  async connect(app, code, redirect_uri) {
    type Short = { access_token: string };
    const first = await meta<Short & { data?: Short[] }>("Instagram", "POST", "https://api.instagram.com/oauth/access_token", {
      client_id: app.id,
      client_secret: app.secret,
      grant_type: "authorization_code",
      redirect_uri,
      code,
    });
    const short = first.data?.[0]?.access_token ?? first.access_token;
    const long = await meta<{ access_token: string; expires_in: number }>("Instagram", "GET", "https://graph.instagram.com/access_token", {
      grant_type: "ig_exchange_token",
      client_secret: app.secret,
      access_token: short,
    });
    const me = await meta<{ user_id: string | number; username: string }>("Instagram", "GET", `${IG}/me`, { fields: "user_id,username", access_token: long.access_token });
    return [{ externalId: String(me.user_id), name: `@${me.username}`, tokens: { access: long.access_token, via: "instagram" }, expiresAt: inSeconds(long.expires_in) }];
  },
};

// A Page's reel is "video:<id>"; a carousel, its unpublished photos: "photos:<id>,<id>".
const facebook: Network = {
  leadMs: 10 * 60_000,

  authorizeUrl: (app, redirect_uri, state) =>
    `https://www.facebook.com/${META_VERSION}/dialog/oauth?${new URLSearchParams({
      client_id: app.id,
      redirect_uri,
      response_type: "code",
      state,
      // Facebook Login for Business keeps the permissions in a saved configuration.
      ...(app.configId ? { config_id: app.configId } : { scope: "pages_show_list,pages_read_engagement,pages_manage_posts" }),
    })}`,

  async connect(app, code, redirect_uri) {
    const client = { client_id: app.id, client_secret: app.secret };
    const short = await meta<{ access_token: string }>("Facebook", "GET", `${FB}/oauth/access_token`, { ...client, redirect_uri, code });
    const long = await meta<{ access_token: string }>("Facebook", "GET", `${FB}/oauth/access_token`, {
      ...client,
      grant_type: "fb_exchange_token",
      fb_exchange_token: short.access_token,
    });
    // The tokens of the Pages, taken from the long-lived one, don't expire.
    const { data } = await meta<{ data: { id: string; name: string; access_token?: string; tasks?: string[] }[] }>("Facebook", "GET", `${FB}/me/accounts`, {
      fields: "id,name,access_token,tasks",
      limit: "100",
      access_token: long.access_token,
    });
    return data
      .filter((p) => p.access_token && (!p.tasks || p.tasks.includes("CREATE_CONTENT")))
      .map((p) => ({ externalId: p.id, name: p.name, tokens: { access: p.access_token! }, expiresAt: null }));
  },

  async prepare(to, piece) {
    if (piece.kind === "carousel") {
      const ids: string[] = [];
      for (const url of piece.media)
        ids.push((await meta<{ id: string }>("Facebook", "POST", `${FB}/${to.externalId}/photos`, { url, published: "false", access_token: to.token })).id);
      return `photos:${ids.join(",")}`;
    }
    const { video_id, upload_url } = await meta<{ video_id: string; upload_url: string }>("Facebook", "POST", `${FB}/${to.externalId}/video_reels`, { upload_phase: "start", access_token: to.token });
    await meta("Facebook", "POST", upload_url, {}, { authorization: `OAuth ${to.token}`, file_url: piece.media[0]! });
    return `video:${video_id}`;
  },

  async check(to, remoteId) {
    if (remoteId.startsWith("photos:")) return { state: "ready" };
    type Phase = { status?: string; error?: { message?: string } };
    const { status } = await meta<{ status: { video_status?: string; uploading_phase?: Phase; processing_phase?: Phase; publishing_phase?: Phase } }>(
      "Facebook",
      "GET",
      `${FB}/${remoteId.slice("video:".length)}`,
      { fields: "status", access_token: to.token },
    );
    const phases = [status.uploading_phase, status.processing_phase, status.publishing_phase];
    const failed = phases.find((p) => p?.status === "error");
    if (failed || status.video_status === "error") return { state: "error", message: failed?.error?.message ?? "Facebook no ha podido procesar el vídeo." };
    if (status.publishing_phase?.status === "complete") return { state: "published" };
    return { state: status.uploading_phase?.status === "complete" ? "ready" : "processing" };
  },

  async publish(to, remoteId, piece) {
    const [type, ids] = remoteId.split(":") as [string, string];
    if (type === "photos") {
      const photos = Object.fromEntries(ids.split(",").map((id, i) => [`attached_media[${i}]`, JSON.stringify({ media_fbid: id })]));
      await meta("Facebook", "POST", `${FB}/${to.externalId}/feed`, { message: piece.text, ...photos, access_token: to.token });
      return true;
    }
    await meta("Facebook", "POST", `${FB}/${to.externalId}/video_reels`, {
      video_id: ids,
      upload_phase: "finish",
      video_state: "PUBLISHED",
      description: piece.text,
      // The pictures are made with AI, so Facebook is told.
      is_ai_generated: "true",
      access_token: to.token,
    });
    return false;
  },
};

type TikTokTokens = { access_token: string; refresh_token: string; expires_in: number; open_id: string; scope: string };

async function tiktokToken(app: AppKeys, params: Record<string, string>) {
  const { status, body } = await request("TikTok", `${TT}/oauth/token/`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_key: app.id, client_secret: app.secret, ...params }),
  });
  if (status >= 500 || !body) throw new NetworkError(`TikTok no responde (${status}).`, "unsure");
  if (typeof body.access_token !== "string") throw new NetworkError(`TikTok no ha dado acceso: ${body.error_description ?? body.error ?? status}. Vuelve a conectar la cuenta.`, "auth");
  return body as unknown as TikTokTokens;
}

const TIKTOK_ERRORS: Record<string, string> = {
  spam_risk_too_many_pending_share: "Ya hay 5 borradores sin publicar en ese TikTok. Publica o descarta alguno y reintenta.",
  url_ownership_unverified: "Falta verificar el dominio de los vídeos en TikTok for Developers.",
  app_version_check_failed: "Hay que actualizar la app de TikTok del móvil.",
  scope_not_authorized: "Al conectar la cuenta no se dio permiso para subir vídeos: vuelve a conectarla.",
};

async function tiktokCall<T>(token: string, path: string, json?: unknown): Promise<T> {
  const { status, body } = await request("TikTok", `${TT}${path}`, {
    method: json ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}`, ...(json ? { "content-type": "application/json; charset=UTF-8" } : {}) },
    ...(json ? { body: JSON.stringify(json) } : {}),
  });
  const error = body?.error as { code?: string; message?: string } | undefined;
  if (status >= 500 || !body) throw new NetworkError(`TikTok no responde (${status}).`, "unsure");
  if (status === 401) throw new NetworkError(TIKTOK_ERRORS[error?.code ?? ""] ?? "TikTok ya no reconoce la cuenta: vuelve a conectarla.", "auth");
  if (status >= 400 || (error?.code && error.code !== "ok"))
    throw new NetworkError(TIKTOK_ERRORS[error?.code ?? ""] ?? `TikTok no lo ha aceptado: ${error?.message || error?.code || status}`, "refused");
  return body.data as T;
}

const tiktok: Network = {
  // Handing it over already shows it in the person's app, so not before its time.
  leadMs: 0,
  // Its access tokens last 2 hours.
  refreshBeforeMs: 15 * 60_000,

  authorizeUrl: (app, redirect_uri, state) =>
    `https://www.tiktok.com/v2/auth/authorize/?${new URLSearchParams({
      client_key: app.id,
      redirect_uri,
      response_type: "code",
      scope: "user.info.basic,video.upload",
      state,
      disable_auto_auth: "1",
    })}`,

  async connect(app, code, redirect_uri) {
    const t = await tiktokToken(app, { grant_type: "authorization_code", code, redirect_uri });
    if (!t.scope.split(",").includes("video.upload")) throw new NetworkError("Falta el permiso para subir vídeos: márcalo al conectar la cuenta.", "refused");
    const { user } = await tiktokCall<{ user: { display_name: string } }>(t.access_token, "/user/info/?fields=open_id,display_name");
    return [{ externalId: t.open_id, name: user.display_name, tokens: { access: t.access_token, refresh: t.refresh_token }, expiresAt: inSeconds(t.expires_in) }];
  },

  async refresh(app, tokens) {
    const t = await tiktokToken(app, { grant_type: "refresh_token", refresh_token: tokens.refresh! });
    return { tokens: { access: t.access_token, refresh: t.refresh_token }, expiresAt: inSeconds(t.expires_in) };
  },

  async prepare(to, piece) {
    const { publish_id } =
      piece.kind === "reel"
        ? await tiktokCall<{ publish_id: string }>(to.token, "/post/publish/inbox/video/init/", { source_info: { source: "PULL_FROM_URL", video_url: piece.media[0] } })
        : await tiktokCall<{ publish_id: string }>(to.token, "/post/publish/content/init/", {
            media_type: "PHOTO",
            post_mode: "MEDIA_UPLOAD",
            is_aigc: true,
            post_info: { description: piece.text },
            source_info: { source: "PULL_FROM_URL", photo_images: piece.media, photo_cover_index: 0 },
          });
    return publish_id;
  },

  async check(to, remoteId) {
    const { status, fail_reason } = await tiktokCall<{ status: string; fail_reason?: string }>(to.token, "/post/publish/status/fetch/", { publish_id: remoteId });
    if (status === "PUBLISH_COMPLETE") return { state: "published" };
    if (status === "SEND_TO_USER_INBOX") return { state: "inbox" };
    if (status === "FAILED") return { state: "error", message: `TikTok no ha podido recibirlo: ${fail_reason ?? "sin motivo"}.` };
    return { state: "processing" };
  },

  // Only the person can, in their app.
  publish: async () => false,
};

export const networks: Record<SocialNetwork, Network> = { instagram, facebook, tiktok };

/** A way of connecting accounts, with its own keys: each network's, plus signing in on Instagram itself. */
export type Connector = SocialNetwork | "instagram-login";
type Login = Pick<Network, "authorizeUrl" | "connect">;
export const logins: Record<Connector, Login> = { ...networks, "instagram-login": instagramLogin };
/** The network its accounts publish on. */
export const connectorNetwork = (c: Connector): SocialNetwork => (c === "instagram-login" ? "instagram" : c);
