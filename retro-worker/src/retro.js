/** What can earn a title, the rarest pursuits first: they win when two are as good. */
const PURSUITS = ["cooked", "pets", "expeditions", "monsters", "fights", "missions", "travels", "days"];

/** Below this many days played, a player is not part of the comparison. */
export const MIN_DAYS_RANKED = 5;

const MEASURES = {
	cooked: record => record.cooked,
	pets: record => record.pets,
	expeditions: record => record.expeditions,
	monsters: record => record.monsters.won,
	fights: record => record.fights.won,
	missions: record => record.missions,
	travels: record => record.travels,
	days: record => record.days
};

export function longestStreak(days) {
	const sorted = [...days].sort((a, b) => a - b);
	let best = 0;
	let current = 0;
	sorted.forEach((day, index) => {
		current = index > 0 && day === sorted[index - 1] + 1 ? current + 1 : 1;
		best = Math.max(best, current);
	});
	return best;
}

/** The month, from 0 to 11, of a day of 2026 counted from 0. */
export function monthOf(day) {
	return new Date(Date.UTC(2026, 0, 1 + day)).getUTCMonth();
}

/** Adds to each record its "top x %" per pursuit, and the title it earned. */
export function rank(records) {
	const compared = records.filter(record => record.days >= MIN_DAYS_RANKED);
	const sorted = Object.fromEntries(PURSUITS.map(name => [name, compared.map(MEASURES[name]).sort((a, b) => b - a)]));
	records.forEach(record => {
		record.compared = compared.length;
		record.top = {};
		if (record.days < MIN_DAYS_RANKED) {
			record.title = "newcomer";
			return;
		}
		PURSUITS.forEach(name => {
			const value = MEASURES[name](record);
			if (value > 0) {
				record.top[name] = Math.max(1, Math.ceil(100 * (sorted[name].indexOf(value) + 1) / compared.length));
			}
		});
		record.title = PURSUITS
			.filter(name => name in record.top)
			.reduce((best, name) => best === null || record.top[name] < record.top[best] ? name : best, null) ?? "newcomer";
	});
	return records;
}

export function longestWinStreak(results) {
	let best = 0;
	let current = 0;
	results.forEach(won => {
		current = won ? current + 1 : 0;
		best = Math.max(best, current);
	});
	return best;
}

/** How many ranks the game has, from kitchen helper to royal grand chef. */
const COOKING_GRADES = 10;

/** The rank of a cook, from 0: a new one every ten levels. */
export function cookingGrade(level) {
	return Math.min(COOKING_GRADES - 1, Math.floor(Math.max(0, level - 1) / 10));
}

/**
 * What a player can boast about, the most prestigious first: it decides between two exploits as rare.
 * `value` is what they reached, from `from` on; `lower` when the first rank is the best.
 */
const REACHED = [
	{ id: "glory", value: record => record.gloryRank, lower: true },
	{ id: "week", value: record => record.weekRank, lower: true },
	{ id: "league", value: record => record.league, from: 3 },
	{ id: "guard", value: record => record.guard, from: 1 },
	{ id: "winStreak", value: record => record.winStreak, from: 3 },
	{ id: "cooking", value: record => record.cooking, from: 1 },
	{ id: "campaign", value: record => record.campaign, from: 5 },
	{ id: "levels", value: record => record.levels, from: 3 },
	{ id: "home", value: record => record.home, from: 2 },
	{ id: "streak", value: record => record.streak, from: 5 },
	{ id: "places", value: record => record.places, from: 10 },
	{ id: "expeditions", value: record => record.expeditions, from: 5 }
];
const EXPLOITS_SHOWN = 3;

function rarest(ids, holders) {
	return ids.reduce((best, id) => best === null || holders.get(id) < holders.get(best) ? id : best, null);
}

function holdersOf(records, list) {
	const holders = new Map();
	records.flatMap(list).forEach(id => holders.set(id, (holders.get(id) ?? 0) + 1));
	return holders;
}

/** Gives each player their rarest feats, with how many players did as well. A feat of most players is not one. */
export function giveExploits(records) {
	const hunters = holdersOf(records, record => record.hunted);
	const finders = holdersOf(records, record => record.found);
	records.forEach(record => {
		const boss = rarest(record.hunted, hunters);
		const item = rarest(record.found, finders);
		const reached = REACHED
			.filter(({ value, from }) => (value(record) ?? null) !== null && value(record) >= (from ?? 1))
			.map(({ id, value, lower }) => ({
				id,
				value: value(record),
				holders: records.filter(other => (value(other) ?? null) !== null && (lower ? value(other) <= value(record) : value(other) >= value(record))).length
			}));
		const exploits = [
			...reached,
			...boss ? [{ id: "boss", value: boss, holders: hunters.get(boss) }] : [],
			...item ? [{ id: "item", value: item, holders: finders.get(item) }] : []
		];
		record.players = records.length;
		record.exploits = exploits
			.filter(({ holders }) => holders === 1 || holders <= records.length / 2)
			.sort((a, b) => a.holders - b.holders)
			.slice(0, EXPLOITS_SHOWN);
	});
	return records;
}

/**
 * The player of each account. The logs can hold several for one account, all but one of them empty:
 * the one kept is the one that played.
 */
export function activePlayers(players, records) {
	return new Map(players
		.filter(({ playerId }) => records.get(playerId)?.days > 0)
		.map(player => [player.keycloakId, player]));
}
