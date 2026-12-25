const PATH = "/api/launch";
const LANGS = ["fr", "en"];

/** The longest address the mail standard allows. */
const EMAIL_MAX_LENGTH = 254;
const BODY_MAX_LENGTH = 1_000;

/** Only rules out what cannot be an address: whether it exists, only a mail can tell. */
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;.]+(?:\.[^\s@<>"',;.]+)+$/u;

function answer(status, error) {
	return Response.json(error ? { error } : { ok: true }, {
		status, headers: { "Cache-Control": "no-store" }
	});
}

async function readBody(request) {
	const text = await request.text();
	if (text.length > BODY_MAX_LENGTH) {
		return null;
	}
	try {
		const body = JSON.parse(text);
		return body && typeof body === "object" ? body : null;
	}
	catch {
		return null;
	}
}

function emailOf(body) {
	const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
	return email.length <= EMAIL_MAX_LENGTH && EMAIL.test(email) ? email : null;
}

async function subscribe(request, env) {
	const { success } = await env.LIMITER.limit({ key: request.headers.get("CF-Connecting-IP") ?? "unknown" });
	if (!success) {
		return answer(429, "tooMany");
	}
	const body = await readBody(request);
	const email = body && emailOf(body);
	if (!email) {
		return answer(400, "invalidEmail");
	}

	// People do not see this field, robots fill it in: they are told it worked, and nothing is kept.
	if (body.website) {
		return answer(200);
	}

	// An address already there gets the same answer: the form does not tell who signed up.
	await env.DB.prepare("INSERT INTO subscribers (email, lang) VALUES (?, ?) ON CONFLICT (email) DO UPDATE SET lang = excluded.lang")
		.bind(email, LANGS.includes(body.lang) ? body.lang : "en")
		.run();
	return answer(200);
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		if (url.pathname !== PATH) {
			return answer(404, "notFound");
		}
		if (request.method !== "POST") {
			return answer(405, "method");
		}

		// Another site cannot sign its visitors up without their knowing.
		if (request.headers.get("Origin") !== url.origin) {
			return answer(403, "origin");
		}
		try {
			return await subscribe(request, env);
		}
		catch (error) {
			console.error("Sign-up not saved:", error.message);
			return answer(500, "server");
		}
	}
};
