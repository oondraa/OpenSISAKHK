// Calls to OpenŠtudent (friends.ts, menza.ts). It's a Worker on this same Cloudflare account, and a plain fetch() from
// one Worker to another same-account *.workers.dev Worker is refused with error 1042 (global_fetch_strictly_public
// doesn't help). The OPENSTUDENT service binding reaches it directly; without one (tests, local dev) it's a normal fetch.

let binding: Fetcher | undefined;

/** Set per request from env.OPENSTUDENT. */
export function setOpenStudent(b: Fetcher | undefined) {
  binding = b;
}

/** fetch(), routed through the service binding when the URL is OpenŠtudent's own workers.dev host. */
export function upstream(url: string, init?: RequestInit): Promise<Response> {
  if (binding && new URL(url).hostname.startsWith("openstudent.")) return binding.fetch(url, init);
  return fetch(url, init);
}
