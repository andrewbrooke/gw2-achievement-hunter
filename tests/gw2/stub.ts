// A stand-in for fetch that records each call and answers from a function, for tests of the API clients.
import { afterEach } from "node:test";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

export type Call = { url: URL; init?: RequestInit };

export function stub(answer: (url: URL) => Response): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    calls.push({ url, init });
    return answer(url);
  }) as typeof fetch;
  return calls;
}

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** The ids a batched request asked for. */
export const idsOf = (url: URL) => url.searchParams.get("ids")!.split(",").map(Number);
