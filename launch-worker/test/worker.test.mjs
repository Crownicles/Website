import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../src/index.js";

const ORIGIN = "https://crownicles.com";
let db;
let env;

beforeEach(() => {
	db = new DatabaseSync(":memory:");
	db.exec(readFileSync(new URL("../schema.sql", import.meta.url), "utf8"));
	env = {
		LIMITER: { limit: async () => ({ success: true }) },
		DB: { prepare: sql => ({ bind: (...values) => ({ run: async () => db.prepare(sql).run(...values) }) }) }
	};
});

function send(body, { origin = ORIGIN, method = "POST", path = "/api/launch" } = {}) {
	return worker.fetch(new Request(`${ORIGIN}${path}`, {
		method, headers: { Origin: origin }, ...method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}
	}), env);
}

function saved() {
	return db.prepare("SELECT email, lang FROM subscribers").all().map(row => ({ ...row }));
}

test("keeps the address, tidied, and the language of the page", async () => {
	assert.equal((await send({ email: " Alice@Example.com ", lang: "fr" })).status, 200);
	assert.deepEqual(saved(), [{ email: "alice@example.com", lang: "fr" }]);
});

test("signing up twice keeps one address and answers the same", async () => {
	const first = await (await send({ email: "a@example.com", lang: "fr" })).text();
	const second = await (await send({ email: "A@example.com", lang: "en" })).text();
	assert.equal(first, second);
	assert.deepEqual(saved(), [{ email: "a@example.com", lang: "en" }]);
});

test("refuses what is not an address", async () => {
	for (const email of ["", "alice", "alice@home", "a b@example.com", "a@example.com,b@example.com", "a@b..com", `${"a".repeat(250)}@example.com`, 12, null]) {
		assert.equal((await send({ email })).status, 400, String(email));
	}
	assert.equal((await send("not json")).status, 400);
	assert.deepEqual(saved(), []);
});

test("a robot filling the hidden field is told it worked, and nothing is kept", async () => {
	assert.equal((await send({ email: "bot@example.com", website: "https://spam.example" })).status, 200);
	assert.deepEqual(saved(), []);
});

test("only answers its own page, and one visitor cannot flood it", async () => {
	assert.equal((await send({ email: "a@example.com" }, { origin: "https://evil.example" })).status, 403);
	assert.equal((await send(null, { method: "GET" })).status, 405);
	assert.equal((await send({ email: "a@example.com" }, { path: "/api/launch/list" })).status, 404);
	env.LIMITER.limit = async () => ({ success: false });
	assert.equal((await send({ email: "a@example.com" })).status, 429);
	assert.deepEqual(saved(), []);
});

test("says so when the address could not be saved", async () => {
	env.DB.prepare = () => { throw new Error("down"); };
	assert.equal((await send({ email: "a@example.com" })).status, 500);
});
