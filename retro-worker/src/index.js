import {
	groupOf, randomToken, recordKey, seal, unseal
} from "./crypto.js";

const API = "/api/retro";
const DISCORD = "https://discord.com/api/v10";
const SESSION_COOKIE = "retro_session";
const STATE_COOKIE = "retro_state";
const SESSION_SECONDS = 24 * 60 * 60;
const STATE_SECONDS = 60 * 60;
const PAGES = {
	fr: "/retro/",
	en: "/en/retro/"
};

function cookie(name, value, maxAge) {
	return `${name}=${value}; Path=${API}; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
}

function readCookie(request, name) {
	const found = (request.headers.get("Cookie") ?? "")
		.split(/;\s*/)
		.find(part => part.startsWith(`${name}=`));
	return found?.slice(name.length + 1);
}

function json(body, status = 200) {
	return Response.json(body, {
		status, headers: { "Cache-Control": "private, no-store" }
	});
}

function redirect(location, cookies = []) {
	const headers = new Headers({
		Location: location, "Cache-Control": "no-store"
	});
	cookies.forEach(value => headers.append("Set-Cookie", value));
	return new Response(null, {
		status: 302, headers
	});
}

function pageOf(lang) {
	return PAGES[lang] ?? PAGES.fr;
}

async function login(url, env) {
	const lang = url.searchParams.get("lang") === "en" ? "en" : "fr";
	const nonce = randomToken();
	const authorize = new URL("https://discord.com/oauth2/authorize");
	authorize.search = new URLSearchParams({
		client_id: env.DISCORD_CLIENT_ID,
		response_type: "code",
		redirect_uri: `${url.origin}${API}/callback`,
		scope: "identify",
		state: nonce
	}).toString();
	const state = await seal(env.RETRO_SECRET, {
		nonce, lang, until: Date.now() + STATE_SECONDS * 1000
	});
	return redirect(authorize.toString(), [cookie(STATE_COOKIE, state, STATE_SECONDS)]);
}

/** Who signed in. Its errors name the step refused and the status of Discord: a 401 on the code means a wrong client secret. The Discord token is only used here, and never kept. */
async function identify(code, url, env) {
	const answer = await fetch(`${DISCORD}/oauth2/token`, {
		method: "POST",
		headers: { "Content-Type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({
			client_id: env.DISCORD_CLIENT_ID,
			client_secret: env.DISCORD_CLIENT_SECRET,
			grant_type: "authorization_code",
			code,
			redirect_uri: `${url.origin}${API}/callback`
		})
	});
	if (!answer.ok) {
		throw new Error(`code-${answer.status}`);
	}
	const { access_token: token } = await answer.json();
	const user = await fetch(`${DISCORD}/users/@me`, { headers: { Authorization: `Bearer ${token}` } });
	if (!user.ok) {
		throw new Error(`user-${user.status}`);
	}
	return user.json();
}

async function callback(request, url, env) {
	const state = await unseal(env.RETRO_SECRET, readCookie(request, STATE_COOKIE));
	const page = pageOf(state?.lang);
	const forgetState = cookie(STATE_COOKIE, "", 0);
	const code = url.searchParams.get("code");
	if (!state || state.until < Date.now() || state.nonce !== url.searchParams.get("state") || !code) {
		return redirect(`${page}?error=state`, [forgetState]);
	}
	try {
		const user = await identify(code, url, env);
		const session = await seal(env.RETRO_SECRET, {
			id: user.id,
			name: user.global_name ?? user.username,
			avatar: user.avatar,
			until: Date.now() + SESSION_SECONDS * 1000
		});
		return redirect(page, [forgetState, cookie(SESSION_COOKIE, session, SESSION_SECONDS)]);
	}
	catch (error) {
		console.error("Signing in failed", error.message);
		return redirect(`${page}?error=${encodeURIComponent(error.message)}`, [forgetState]);
	}
}

async function sessionOf(request, env) {
	const session = await unseal(env.RETRO_SECRET, readCookie(request, SESSION_COOKIE));
	return session?.id && session.until > Date.now() ? session : null;
}

async function me(request, env) {
	const session = await sessionOf(request, env);
	if (!session) {
		return json({ error: "signedOut" }, 401);
	}
	const key = await recordKey(env.RETRO_SECRET, session.id);
	const group = await env.RETRO.get(groupOf(key), "json");

	// The rest of the group belongs to others: only this one leaves the Worker.
	const retro = group && Object.hasOwn(group, key) ? group[key] : null;
	return json({
		name: session.name, avatar: Boolean(session.avatar), retro
	});
}

/** The picture goes through here so that the page may draw it on the shared image. */
async function avatar(request, env) {
	const session = await sessionOf(request, env);
	if (!session?.avatar) {
		return new Response(null, { status: 404 });
	}
	const picture = await fetch(`https://cdn.discordapp.com/avatars/${session.id}/${session.avatar}.png?size=256`);
	if (!picture.ok) {
		return new Response(null, { status: 404 });
	}
	return new Response(picture.body, {
		headers: {
			"Content-Type": "image/png", "Cache-Control": "private, max-age=3600"
		}
	});
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		switch (`${request.method} ${url.pathname}`) {
			case `GET ${API}/login`:
				return login(url, env);
			case `GET ${API}/callback`:
				return callback(request, url, env);
			case `GET ${API}/me`:
				return me(request, env);
			case `GET ${API}/avatar`:
				return avatar(request, env);
			case `POST ${API}/logout`:
				return new Response(null, {
					status: 204, headers: { "Set-Cookie": cookie(SESSION_COOKIE, "", 0) }
				});
			default:
				return json({ error: "notFound" }, 404);
		}
	}
};
