// TikTok through Buffer (https://developers.buffer.com), whose app TikTok lets
// publish publicly: ours can only leave drafts. Each call takes the account's
// API key. Only TikTok: Instagram and Facebook are published directly.

import type { Connected, Network } from "./networks";
import { NetworkError, request } from "./network-request";

async function call<T>(key: string, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const { status, body } = await request("Buffer", "https://api.buffer.com", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const errors = body?.errors as { message: string }[] | undefined;
  if (status === 401 || status === 403) throw new NetworkError("Buffer no acepta la clave: créala de nuevo y vuelve a conectarla.", "auth");
  if (status === 429) throw new NetworkError("Buffer pide esperar: se han hecho demasiadas peticiones.", "refused");
  if (status >= 500 || !body) throw new NetworkError(`Buffer no responde (${status}).`, "unsure");
  if (errors?.length) throw new NetworkError(`Buffer: ${errors[0]!.message}`, "refused");
  if (status >= 400 || !body.data) throw new NetworkError(`Buffer no lo ha aceptado (${status}).`, "refused");
  return body.data as T;
}

/** The TikTok accounts connected in the Buffer account the key belongs to. */
export async function bufferAccounts(key: string): Promise<Connected[]> {
  const { account } = await call<{ account: { organizations: { id: string }[] } }>(key, "query { account { organizations { id } } }");
  const found: Connected[] = [];
  for (const org of account.organizations) {
    const { channels } = await call<{ channels: { id: string; name: string; service: string }[] }>(
      key,
      "query($input: ChannelsInput!) { channels(input: $input) { id name service } }",
      { input: { organizationId: org.id } },
    );
    for (const c of channels)
      if (c.service === "tiktok") found.push({ externalId: `buffer:${c.id}`, name: `${c.name} (por Buffer)`, tokens: { access: key, via: "buffer" }, expiresAt: null });
  }
  return found;
}

export const isBufferAccount = (externalId: string) => externalId.startsWith("buffer:");

/** The same steps as a network's. It's handed over at its time and Buffer publishes it at once, so its queue never fills up. */
export const viaBuffer: Pick<Network, "prepare" | "check"> = {
  async prepare(to, piece) {
    let result: { post?: { id: string }; message?: string };
    try {
      ({ createPost: result } = await call<{ createPost: typeof result }>(
        to.token,
        "mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }",
        {
          input: {
            channelId: to.externalId.slice("buffer:".length),
            text: piece.text,
            schedulingType: "automatic",
            mode: "shareNow",
            needsApproval: false,
            assets:
              piece.kind === "reel"
                ? piece.media.map((url) => ({ video: { url, ...(piece.coverMs == null ? {} : { metadata: { thumbnailOffset: piece.coverMs } }) } }))
                : piece.media.map((url) => ({ image: { url } })),
            // The pictures are made with AI, so TikTok is told.
            metadata: { tiktok: { isAiGenerated: true } },
          },
        },
      ));
    } catch (e) {
      if (e instanceof NetworkError && e.kind === "unsure") throw new NetworkError(`${e.message} Mira en Buffer si salió antes de reintentar.`, "unsure");
      throw e;
    }
    if (!result.post) throw new NetworkError(`Buffer no lo ha aceptado: ${result.message ?? "sin motivo"}`, "refused");
    return result.post.id;
  },

  async check(to, remoteId) {
    const { post } = await call<{ post: { status: string; error: { message: string } | null } }>(
      to.token,
      "query($input: PostInput!) { post(input: $input) { status error { message } } }",
      { input: { id: remoteId } },
    );
    if (post.status === "sent") return { state: "published" };
    if (post.status === "error") return { state: "error", message: `Buffer no ha podido publicarlo: ${post.error?.message ?? "sin motivo"}` };
    return { state: "processing" };
  },
};
