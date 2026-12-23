import { test } from "node:test";
import assert from "node:assert/strict";
import {
	activePlayers, cookingGrade, giveExploits, longestStreak, longestWinStreak, monthOf, rank
} from "../src/retro.js";

function player(values) {
	return {
		days: 10, cooked: 0, pets: 0, expeditions: 0, missions: 0, travels: 0, monsters: { won: 0 }, fights: { won: 0 }, ...values
	};
}

test("the longest streak counts days in a row, whatever their order", () => {
	assert.equal(longestStreak([]), 0);
	assert.equal(longestStreak([9, 3, 4, 5, 10]), 3);
});

test("days fall in the right month", () => {
	assert.deepEqual([0, 30, 31, 58, 59, 364].map(monthOf), [0, 0, 1, 1, 2, 11]);
});

test("the title comes from what a player does best compared with others", () => {
	const [cook, fighter] = rank([
		player({ cooked: 50, fights: { won: 1 } }),
		player({ cooked: 2, fights: { won: 80 } }),
		player({}), player({})
	]);
	assert.equal(cook.title, "cooked");
	assert.equal(cook.top.cooked, 25);
	assert.equal(fighter.title, "fights");
	assert.equal(fighter.top.cooked, 50);
});

test("a player who barely played is not ranked", () => {
	const [newcomer] = rank([player({ days: 2, cooked: 99 }), player({ cooked: 1 })]);
	assert.equal(newcomer.title, "newcomer");
	assert.deepEqual(newcomer.top, {});
});

function feats(values) {
	return {
		hunted: [], found: [], gloryRank: null, weekRank: null, league: null, guard: 0, winStreak: 0, cooking: 0,
		campaign: 0, levels: 0, home: 0, streak: 0, places: 0, expeditions: 0, ...values
	};
}

test("exploits are the rarest feats, with how many players did as well", () => {
	const [first] = giveExploits([
		feats({ hunted: ["spider", "leviathan"], weekRank: 2, levels: 30 }),
		feats({ hunted: ["spider"], weekRank: 1 }),
		feats({ levels: 40 }),
		feats({}), feats({}), feats({})
	]);
	assert.deepEqual(first.exploits, [
		{ id: "boss", value: "leviathan", holders: 1 },
		{ id: "week", value: 2, holders: 2 },
		{ id: "levels", value: 30, holders: 2 }
	]);
});

test("what most players did is not an exploit", () => {
	const records = giveExploits([feats({ hunted: ["spider"] }), feats({ hunted: ["spider"] }), feats({})]);
	assert.deepEqual(records.map(record => record.exploits), [[], [], []]);
});

test("a beginner's first boss counts", () => {
	const [beginner] = giveExploits([feats({ hunted: ["whiteWolf"] }), feats({ hunted: ["whiteWolf"] }), feats({}), feats({})]);
	assert.deepEqual(beginner.exploits, [{ id: "boss", value: "whiteWolf", holders: 2 }]);
});

test("win streaks stop at the first loss", () => {
	assert.equal(longestWinStreak([true, true, false, true, true, true]), 3);
	assert.equal(longestWinStreak([]), 0);
});

test("cooking ranks change every ten levels, as in the game", () => {
	assert.deepEqual([0, 1, 10, 11, 20, 21, 91, 150].map(cookingGrade), [0, 0, 0, 1, 1, 2, 9, 9]);
});

test("an account logged twice keeps the player that played, whichever comes first", () => {
	const records = new Map([[1, { days: 40 }], [4, { days: 0 }]]);
	const [played, empty, untouched] = [1, 2, 4].map(playerId => ({ playerId, keycloakId: "a" }));
	for (const players of [[played, empty], [empty, played], [untouched, played, empty]]) {
		assert.equal(activePlayers(players, records).get("a"), played);
	}
	assert.equal(activePlayers([empty], records).size, 0);
});
