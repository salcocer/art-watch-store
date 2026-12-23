// Buffer's API (https://developers.buffer.com): it publishes to Instagram, TikTok
// and Facebook for us. Each call takes the account's API key.

import type { SocialNetwork } from "@/db/schema";

export class BufferError extends Error {
  /** True when Buffer answered and refused, so nothing was created. */
  constructor(
    message: string,
    public refused = false,
  ) {
    super(message);
  }
}

async function call<T>(key: string, query: string, variables: Record<string, unknown> = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch("https://api.buffer.com", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (e) {
    console.error("buffer unreachable", e);
    throw new BufferError("No se ha podido hablar con Buffer. Vuelve a intentarlo.");
  }
  const body = (await res.json().catch(() => null)) as { data?: T; errors?: { message: string }[] } | null;
  if (res.status === 401 || res.status === 403) throw new BufferError("Buffer no acepta la clave. Revísala o crea una nueva.", true);
  if (res.status === 429) throw new BufferError("Buffer pide esperar: se han hecho demasiadas peticiones.", true);
  if (body?.errors?.length) throw new BufferError(body.errors[0]!.message, true);
  if (!res.ok || !body?.data) throw new BufferError(`Buffer no responde (${res.status}).`);
  return body.data;
}

export type Channel = { id: string; name: string; service: SocialNetwork };

/** The Instagram, TikTok and Facebook channels connected to the account, with their organization. */
export async function channels(key: string) {
  const { account } = await call<{ account: { organizations: { id: string; name: string }[] } }>(key, "query { account { organizations { id name } } }");
  let found: { organization: string; channels: Channel[] } | null = null;
  for (const org of account.organizations) {
    const data = await call<{ channels: { id: string; name: string; service: string }[] }>(
      key,
      "query($input: ChannelsInput!) { channels(input: $input) { id name service } }",
      { input: { organizationId: org.id } },
    );
    const ours = data.channels.filter((c): c is Channel => ["instagram", "tiktok", "facebook"].includes(c.service));
    if (!found || ours.length > found.channels.length) found = { organization: org.name, channels: ours };
  }
  return found ?? { organization: "", channels: [] };
}

export type NewPost = {
  channelId: string;
  network: SocialNetwork;
  kind: "reel" | "carousel";
  text: string;
  dueAt: Date;
  media: string[];
  coverMs: number | null;
};

/** The request Buffer expects for one publication at a set time. */
export function postInput(p: NewPost) {
  const type = p.kind === "reel" ? "reel" : "post";
  // The pictures are made with AI, so the networks are told.
  const metadata = {
    instagram: { instagram: { type, shouldShareToFeed: true, isAiGenerated: true } },
    tiktok: { tiktok: { isAiGenerated: true } },
    facebook: { facebook: { type } },
  }[p.network];
  return {
    channelId: p.channelId,
    text: p.text,
    schedulingType: "automatic",
    mode: "customScheduled",
    dueAt: p.dueAt.toISOString(),
    needsApproval: false,
    assets:
      p.kind === "reel"
        ? p.media.map((url) => ({ video: { url, ...(p.coverMs == null ? {} : { metadata: { thumbnailOffset: p.coverMs } }) } }))
        : p.media.map((url) => ({ image: { url } })),
    metadata,
  };
}

export async function createPost(key: string, post: NewPost) {
  const { createPost: result } = await call<{ createPost: { post?: { id: string }; message?: string } }>(
    key,
    "mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }",
    { input: postInput(post) },
  );
  if (!result.post) throw new BufferError(result.message ?? "Buffer no ha aceptado la publicación.", true);
  return result.post.id;
}

export async function getPost(key: string, id: string) {
  const { post } = await call<{ post: { status: string; error: { message: string } | null } }>(
    key,
    "query($input: PostInput!) { post(input: $input) { status error { message } } }",
    { input: { id } },
  );
  return post;
}

export async function deletePost(key: string, id: string) {
  const { deletePost: result } = await call<{ deletePost: { id?: string; message?: string } }>(
    key,
    "mutation($input: DeletePostInput!) { deletePost(input: $input) { ... on DeletePostSuccess { id } ... on VoidMutationError { message } } }",
    { input: { id } },
  );
  if (!result.id) throw new BufferError(result.message ?? "Buffer no ha podido borrar la publicación.", true);
}
