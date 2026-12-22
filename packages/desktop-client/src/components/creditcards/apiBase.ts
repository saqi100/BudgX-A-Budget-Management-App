/** `https://host/` -> `https://host/cc-api`, so paths never start with `//`. */
export function apiBase(serverUrl: string | null | undefined) {
  return `${(serverUrl ?? '').replace(/\/+$/, '')}/cc-api`;
}
