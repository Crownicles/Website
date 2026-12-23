const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes) {
	return btoa(String.fromCharCode(...new Uint8Array(bytes)))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replaceAll("=", "");
}

function fromBase64Url(text) {
	return Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), char => char.charCodeAt(0));
}

function importKey(secret) {
	return crypto.subtle.importKey("raw", encoder.encode(secret), {
		name: "HMAC", hash: "SHA-256"
	}, false, ["sign", "verify"]);
}

export async function hmac(secret, text) {
	return toBase64Url(await crypto.subtle.sign("HMAC", await importKey(secret), encoder.encode(text)));
}

/** The storage key of a player: the store alone does not tell whose figures it holds. */
export function recordKey(secret, discordId) {
	return hmac(secret, `record:${discordId}`);
}

/** Where a record is stored: 64 groups, since the free plan of Cloudflare counts 1,000 writes a day. */
export function groupOf(key) {
	return `group:${key[0]}`;
}

/** A value the browser can carry but not change. */
export async function seal(secret, value) {
	const body = toBase64Url(encoder.encode(JSON.stringify(value)));
	return `${body}.${await hmac(secret, `seal:${body}`)}`;
}

export async function unseal(secret, sealed) {
	const [body, signature] = (sealed ?? "").split(".");
	if (!body || !signature) {
		return null;
	}
	try {
		const genuine = await crypto.subtle.verify("HMAC", await importKey(secret), fromBase64Url(signature), encoder.encode(`seal:${body}`));
		return genuine ? JSON.parse(decoder.decode(fromBase64Url(body))) : null;
	}
	catch {
		return null;
	}
}

export function randomToken() {
	return toBase64Url(crypto.getRandomValues(new Uint8Array(24)));
}
