import {
	afterEach, beforeEach, test
} from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import {
	groupOf, recordKey, seal
} from "../src/crypto.js";

const ORIGIN = "https://crownicles.com";
const SECRET = "test-secret";
const ALICE = { days: 12 };
const BOB = { days: 200 };
const realFetch = globalThis.fetch;
let env;

beforeEach(async () => {
	const [alice, bob] = await Promise.all(["1", "2"].map(id => recordKey(SECRET, id)));

	// Both in each group, as when two players share one: the Worker still has to tell them apart.
	const store = new Map([alice, bob].map(key => [groupOf(key), { [alice]: ALICE, [bob]: BOB }]));
	env = {
		RETRO_SECRET: SECRET, DISCORD_CLIENT_ID: "app", DISCORD_CLIENT_SECRET: "hidden", RETRO: { get: async key => store.get(key) ?? null }
	};
});

afterEach(() => {
	globalThis.fetch = realFetch;
});

function call(path, cookies = "", method = "GET") {
	return worker.fetch(new Request(`${ORIGIN}/api/retro${path}`, { method, headers: { Cookie: cookies } }), env);
}

async function sessionFor(id, { secret = SECRET, until = Date.now() + 60_000 } = {}) {
	return `retro_session=${await seal(secret, { id, name: `player ${id}`, until })}`;
}

function cookieOf(response, name) {
	return response.headers.getSetCookie().map(value => value.split(";")[0]).find(value => value.startsWith(`${name}=`));
}

function discordAnswers(user) {
	globalThis.fetch = async url => Response.json(String(url).endsWith("/token") ? { access_token: "token" } : user);
}

test("without signing in, nothing is shown", async () => {
	assert.equal((await call("/me")).status, 401);
	assert.equal((await call("/avatar")).status, 404);
});

test("a player only gets their own figures", async () => {
	assert.deepEqual((await (await call("/me", await sessionFor("1"))).json()).retro, ALICE);
	assert.deepEqual((await (await call("/me", await sessionFor("2"))).json()).retro, BOB);
});

test("a player with no figures gets none, whoever shares their group", async () => {
	const stranger = await call("/me", await sessionFor("3"));
	assert.equal((await stranger.json()).retro, null);
	const everybody = { get: async () => ({ someone: BOB }) };
	const response = await worker.fetch(new Request(`${ORIGIN}/api/retro/me`, { headers: { Cookie: await sessionFor("3") } }), { ...env, RETRO: everybody });
	assert.equal((await response.json()).retro, null);
});

test("asking for somebody else in the address changes nothing", async () => {
	const response = await call("/me?id=2&discordId=2", await sessionFor("1"));
	assert.deepEqual((await response.json()).retro, ALICE);
	assert.equal((await call("/me/2", await sessionFor("1"))).status, 404);
});

test("a session that was forged, edited or is too old is refused", async () => {
	assert.equal((await call("/me", await sessionFor("2", { secret: "guess" }))).status, 401);
	assert.equal((await call("/me", await sessionFor("2", { until: Date.now() - 1 }))).status, 401);
	const signature = (await sessionFor("1")).split(".")[1];
	const body = (await sessionFor("2")).split(".")[0];
	assert.equal((await call("/me", `${body}.${signature}`)).status, 401);
	assert.equal((await call("/me", "retro_session=%%%.???")).status, 401);
});

test("figures are never cached", async () => {
	assert.equal((await call("/me", await sessionFor("1"))).headers.get("Cache-Control"), "private, no-store");
});

test("signing in with Discord opens the session of that account", async () => {
	const login = await call("/login?lang=en");
	const authorize = new URL(login.headers.get("Location"));
	assert.equal(authorize.searchParams.get("scope"), "identify");
	assert.equal(authorize.searchParams.get("redirect_uri"), `${ORIGIN}/api/retro/callback`);

	discordAnswers({ id: "2", username: "bob" });
	const back = await call(`/callback?code=abc&state=${authorize.searchParams.get("state")}`, cookieOf(login, "retro_state"));
	assert.equal(back.headers.get("Location"), "/en/retro/");
	const session = back.headers.getSetCookie().find(value => value.startsWith("retro_session="));
	assert.match(session, /HttpOnly; Secure; SameSite=Lax/);
	assert.deepEqual((await (await call("/me", session.split(";")[0])).json()).retro, BOB);
});

test("a callback this browser did not ask for opens nothing", async () => {
	discordAnswers({ id: "2", username: "bob" });
	const login = await call("/login");
	for (const response of [
		await call("/callback?code=abc&state=other", cookieOf(login, "retro_state")),
		await call("/callback?code=abc&state=undefined"),
		await call("/callback?error=access_denied", cookieOf(login, "retro_state"))
	]) {
		assert.equal(response.headers.get("Location"), "/retro/?error=state");
		assert.equal(cookieOf(response, "retro_session"), undefined);
	}
});

test("a refusal from Discord says which step failed", async () => {
	globalThis.fetch = async () => new Response(null, { status: 401 });
	const login = await call("/login");
	const { searchParams } = new URL(login.headers.get("Location"));
	const response = await call(`/callback?code=abc&state=${searchParams.get("state")}`, cookieOf(login, "retro_state"));
	assert.equal(response.headers.get("Location"), "/retro/?error=code-401");
	assert.equal(cookieOf(response, "retro_session"), undefined);
});

test("a session cannot stand in for a login state", async () => {
	discordAnswers({ id: "2", username: "bob" });
	const sealed = (await sessionFor("1")).replace("retro_session", "retro_state");
	const response = await call("/callback?code=abc", sealed);
	assert.equal(cookieOf(response, "retro_session"), undefined);
});
