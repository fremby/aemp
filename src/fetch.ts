import { decodeFleet } from "./decode.js";
import type { Fleet } from "./types.js";

export interface FetchOptions {
  /** Extra request headers, e.g. Authorization. */
  headers?: Record<string, string>;
  /** Replacement for the global fetch, mainly for tests. */
  fetch?: typeof fetch;
  /** Upper bound on pages followed. Default 1000. */
  maxPages?: number;
}

export interface FleetPage {
  url: string;
  fleet: Fleet;
}

/**
 * Fetch a fleet document and every page after it, following the `Links` entry
 * with rel `next` as ISO 15143-3 describes. Stops when there is no next link,
 * when the next link repeats a page already seen, or at `maxPages`.
 */
export async function* fetchFleet(url: string, options: FetchOptions = {}): AsyncGenerator<FleetPage> {
  const doFetch = options.fetch ?? fetch;
  const maxPages = options.maxPages ?? 1000;
  const seen = new Set<string>();
  let next: string | undefined = url;
  while (next !== undefined && seen.size < maxPages) {
    if (seen.has(next)) return;
    seen.add(next);
    const response = await doFetch(next, {
      headers: { Accept: "application/json, application/xml;q=0.9", ...options.headers },
    });
    if (!response.ok) {
      throw new Error(`${response.status} ${response.statusText} from ${next}`);
    }
    const fleet = decodeFleet(await response.text());
    yield { url: next, fleet };
    next = nextLink(fleet, next);
  }
}

/** Resolve the rel=next link of a page against the page's own URL. */
export function nextLink(fleet: Fleet, base: string): string | undefined {
  const link = (fleet.Links ?? []).find((l) => l.rel.toLowerCase() === "next");
  if (!link || link.href === "") return undefined;
  try {
    return new URL(link.href, base).toString();
  } catch {
    return undefined;
  }
}

/** Authorization header helpers for the two schemes AEMP endpoints use. */
export function basicAuth(user: string, password: string): Record<string, string> {
  return { Authorization: "Basic " + Buffer.from(`${user}:${password}`).toString("base64") };
}

export function bearerAuth(token: string): Record<string, string> {
  return { Authorization: `Bearer ${token}` };
}
