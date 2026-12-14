/**
 * OAuth 1.0a request signing (RFC 5849, HMAC-SHA1), with Web Crypto so it runs
 * the same in Node and in a Worker. Used by the MobileSentrix driver: its REST
 * API is signed this way with a consumer key/secret and an access token/secret.
 */

export type OAuth1Keys = {
  consumerKey: string;
  consumerSecret: string;
  token: string;
  tokenSecret: string;
};

/** RFC 3986 percent-encoding, which encodeURIComponent is not quite. */
export function percentEncode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** The signature base string: METHOD&url&sorted-params (section 3.4.1). */
export function signatureBase(
  method: string,
  url: string,
  params: readonly (readonly [string, string])[],
): string {
  const parsed = new URL(url);
  // URL already lower-cases the host and drops a default port (3.4.1.2).
  const baseUrl = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  const all: [string, string][] = [...params.map(([k, v]) => [k, v] as [string, string])];
  parsed.searchParams.forEach((value, key) => all.push([key, value]));
  const normalized = all
    .map(([key, value]) => [percentEncode(key), percentEncode(value)] as const)
    .sort(([ak, av], [bk, bv]) => (ak === bk ? (av < bv ? -1 : av > bv ? 1 : 0) : ak < bk ? -1 : 1))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  return [method.toUpperCase(), percentEncode(baseUrl), percentEncode(normalized)].join("&");
}

async function hmacSha1(key: string, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(message)),
  );
  let binary = "";
  for (const byte of signature) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/**
 * The `Authorization: OAuth ...` header for one request.
 *
 * `bodyParams` are form-encoded body parameters, which RFC 5849 signs too; a
 * JSON body is not signed. `nonce` and `timestamp` are injectable for tests.
 */
export async function oauth1Header(
  method: string,
  url: string,
  keys: OAuth1Keys,
  options: {
    bodyParams?: readonly (readonly [string, string])[];
    nonce?: string;
    timestamp?: number;
  } = {},
): Promise<string> {
  const oauth: [string, string][] = [
    ["oauth_consumer_key", keys.consumerKey],
    ["oauth_nonce", options.nonce ?? crypto.randomUUID().replace(/-/g, "")],
    ["oauth_signature_method", "HMAC-SHA1"],
    ["oauth_timestamp", String(options.timestamp ?? Math.floor(Date.now() / 1000))],
    ["oauth_token", keys.token],
    ["oauth_version", "1.0"],
  ];
  const base = signatureBase(method, url, [...oauth, ...(options.bodyParams ?? [])]);
  const signingKey = `${percentEncode(keys.consumerSecret)}&${percentEncode(keys.tokenSecret)}`;
  const signature = await hmacSha1(signingKey, base);
  return `OAuth ${[...oauth, ["oauth_signature", signature] as [string, string]]
    .map(([key, value]) => `${percentEncode(key)}="${percentEncode(value)}"`)
    .join(", ")}`;
}
