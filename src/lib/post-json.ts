/** What our API routes answer: `{ ok: true, ... }` or `{ ok: false, error }` with a message for people. */
export type Reply<T> = ({ ok: true } & T) | { ok: false; error: string };

const OFFLINE = "We couldn't reach the server. Check your connection and try again.";

/** Posts JSON from the browser. A network failure comes back as a reply, not an exception. */
export async function postJson<T>(url: string, body: unknown): Promise<Reply<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await res.json()) as Reply<T>;
  } catch {
    return { ok: false, error: OFFLINE };
  }
}
