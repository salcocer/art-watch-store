// What every network's calls share (networks.ts, buffer.ts).

export class NetworkError extends Error {
  constructor(
    message: string,
    /** "refused": it answered no, so nothing was published. "auth": the same, because the account must be connected again. "unsure": no clear answer. */
    public kind: "refused" | "auth" | "unsure",
  ) {
    super(message);
  }
}

export async function request(label: string, url: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> | null }> {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
    return { status: res.status, body: (await res.json().catch(() => null)) as Record<string, unknown> | null };
  } catch (e) {
    // The error can carry the address, and that the token: only its name is logged.
    console.error(`${label} unreachable`, e instanceof Error ? e.name : "");
    throw new NetworkError(`No se ha podido hablar con ${label}.`, "unsure");
  }
}
