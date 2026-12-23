/*
 * Works out the retrospective of every player and writes them to out/retro.json, ready for
 * `wrangler kv bulk put`. Only reads the databases.
 *
 * DATABASE_URL  mysql://user:password@host:port, an account that can read the three schemas
 * RETRO_SECRET  the same secret as the Worker, which finds a player's figures with it
 */
import {
	mkdir, readFile, writeFile
} from "node:fs/promises";
import mysql from "mysql2/promise";
import { groupOf, recordKey } from "../src/crypto.js";
import {
	cookingGrade, giveExploits, longestStreak, longestWinStreak, monthOf, rank
} from "../src/retro.js";

const LEGENDARIES = JSON.parse(await readFile(new URL("../src/legendaries.json", import.meta.url), "utf8"));

const { DATABASE_URL, RETRO_SECRET } = process.env;
if (!DATABASE_URL || !RETRO_SECRET) {
	throw new Error("DATABASE_URL and RETRO_SECRET are required");
}
const GAME = process.env.GAME_SCHEMA ?? "draftbot_game";
const LOGS = process.env.LOGS_SCHEMA ?? "draftbot_logs";
const KEYCLOAK = process.env.KEYCLOAK_SCHEMA ?? "keycloak";

/** 2026 in Paris, and the bounds of its summer time. */
const YEAR = "date >= 1767222000 AND date < 1798758000";
const PARIS = "(date + IF(date >= 1774746000 AND date < 1792890000, 7200, 3600))";
const DAY = `FLOOR((${PARIS} - 1767225600) / 86400)`;
const HOUR = `FLOOR(MOD(${PARIS}, 86400) / 3600)`;

/** Steps of the journey to the islands that are not places to visit: the sea and the boat back. */
const NOT_PLACES = "33, 1999";
const ANECDOTES = ["witch", "doNothing", "interactOtherPlayers"];


/** What the graphs follow day by day. */
const DAILY = ["adventures", "points", "money", "travels", "fights"];
const DAYS_IN_YEAR = 365;
const FAVOURITES_SHOWN = 8;

const db = await mysql.createConnection({ uri: DATABASE_URL });

// The server refuses any write from this session, and stops a query that would weigh on the game.
await db.query("SET SESSION TRANSACTION READ ONLY");
await db.query("SET SESSION max_statement_time = 60");

async function select(sql, values) {
	const [rows] = await db.query(sql, values);
	return rows;
}

const records = new Map();

function recordOf(playerId) {
	if (!records.has(playerId)) {
		records.set(playerId, {
			days: 0, streak: 0, months: Array(12).fill(0), hour: null, hours: Array(24).fill(0),
			events: 0, encounters: 0, anecdotes: {},
			points: 0, money: 0,
			travels: 0, places: 0, place: null,
			fights: { total: 0, won: 0, attack: null },
			monsters: { total: 0, won: 0, favourite: null },
			expeditions: 0, deaths: 0, pets: 0, missions: 0, cooked: 0,
			league: null, gloryRank: null, weekRank: null, winStreak: 0, levels: 0, campaign: 0, home: 0, guard: 0, bestDay: null,
			daily: Object.fromEntries(DAILY.map(metric => [metric, Array(DAYS_IN_YEAR).fill(0)])),
			favourites: { places: [], monsters: [], attacks: [] },
			hunted: [], found: []
		});
	}
	return records.get(playerId);
}

async function each(sql, apply, values) {
	(await select(sql, values)).forEach(row => apply(recordOf(row.playerId), row));
}

/** One figure per player: how many rows of a table are theirs this year. */
function count(table, field, condition = "TRUE") {
	return each(`SELECT playerId, COUNT(*) AS n FROM ${LOGS}.${table} WHERE ${YEAR} AND ${condition} GROUP BY playerId`, (record, row) => {
		record[field] = Number(row.n);
	});
}

/** One figure per player and day, added to what the day already counts. */
function perDay(metric, source, value = "COUNT(*)") {
	return each(`SELECT playerId, ${DAY} AS day, ${value} AS n FROM ${source} GROUP BY playerId, day`, (record, row) => {
		record.daily[metric][Number(row.day)] += Number(row.n ?? 0);
	});
}

function inYear(table, condition = "TRUE") {
	return `${LOGS}.${table} WHERE ${YEAR} AND ${condition}`;
}

/** Logs hold the balance after each change: what was earned is the sum of its rises. */
function earned(metric, table) {
	return perDay(
		metric,
		`(SELECT playerId, date, value - LAG(value) OVER (PARTITION BY playerId ORDER BY date) AS change_ FROM ${inYear(table)}) AS changes`,
		"SUM(GREATEST(change_, 0))"
	);
}

function sum(values) {
	return values.reduce((total, value) => total + value, 0);
}

await perDay("adventures", inYear("players_small_events"));
await perDay("adventures", inYear("players_possibilities"));
await perDay("travels", inYear("players_travels", `mapLinkId NOT IN (SELECT id FROM ${LOGS}.map_links WHERE map_links.end IN (${NOT_PLACES}))`));
await perDay("fights", `(SELECT fightInitiatorId AS playerId, date FROM ${inYear("fights_results", "friendly = 0 AND winner = 1")}) AS wins`);
await earned("points", "players_score");
await earned("money", "players_money");
records.forEach(record => {
	const { adventures, points, money } = record.daily;
	const days = adventures.flatMap((n, day) => n > 0 ? [day] : []);
	record.days = days.length;
	record.streak = longestStreak(days);
	days.forEach(day => record.months[monthOf(day)]++);
	record.points = sum(points);
	record.money = sum(money);
	const most = Math.max(...points);
	record.bestDay = most > 0 ? { day: points.indexOf(most), points: most } : null;
});

await each(`SELECT playerId, ${HOUR} AS hour, COUNT(*) AS n FROM ${inYear("players_possibilities")} GROUP BY playerId, hour ORDER BY n`, (record, row) => {
	record.hour = Number(row.hour);
	record.hours[record.hour] = Number(row.n);
});
await count("players_possibilities", "events");
await count("players_small_events", "encounters");
await each(`SELECT playerId, name, COUNT(*) AS n FROM ${LOGS}.players_small_events JOIN ${LOGS}.small_events ON small_events.id = smallEventId
	WHERE ${YEAR} AND name IN (?) GROUP BY playerId, name`, (record, row) => {
	record.anecdotes[row.name] = Number(row.n);
}, [ANECDOTES]);

// Rows come from the least to the most frequent: the last one written is the favourite.
await each(`SELECT playerId, map_links.end AS place, COUNT(*) AS n FROM ${LOGS}.players_travels JOIN ${LOGS}.map_links ON map_links.id = mapLinkId
	WHERE ${YEAR} AND map_links.end NOT IN (${NOT_PLACES}) GROUP BY playerId, map_links.end ORDER BY n`, (record, row) => {
	record.travels += Number(row.n);
	record.places++;
	record.place = { id: String(row.place), count: Number(row.n) };
	record.favourites.places.unshift(record.place);
});

const RANKED_FIGHTS = `SELECT id, date, winner, fightInitiatorId AS playerId, 1 AS side FROM ${LOGS}.fights_results WHERE friendly = 0 AND ${YEAR}`;
await each(`SELECT playerId, COUNT(*) AS n, SUM(winner = side) AS won FROM (${RANKED_FIGHTS}) AS fights GROUP BY playerId`, (record, row) => {
	record.fights.total = Number(row.n);
	record.fights.won = Number(row.won);
});
await each(`SELECT playerId, name, SUM(used.count) AS n FROM (${RANKED_FIGHTS}) AS fights
	JOIN ${LOGS}.fights_actions_used AS used ON used.fightId = fights.id AND used.player = fights.side
	JOIN ${LOGS}.fights_actions ON fights_actions.id = used.actionId
	WHERE name NOT IN ('none', 'resting') GROUP BY playerId, name ORDER BY n`, (record, row) => {
	record.fights.attack = { id: row.name, count: Number(row.n) };
	record.favourites.attacks.unshift(record.fights.attack);
});
await each(`SELECT playerId, monsterId, COUNT(*) AS n, SUM(winner = 1) AS won FROM ${LOGS}.pve_fights_results WHERE ${YEAR}
	GROUP BY playerId, monsterId ORDER BY won`, (record, row) => {
	record.monsters.total += Number(row.n);
	record.monsters.won += Number(row.won);
	if (Number(row.won) > 0) {
		record.monsters.favourite = { id: row.monsterId, count: Number(row.won) };
		record.hunted.push(row.monsterId);
		record.favourites.monsters.unshift(record.monsters.favourite);
	}
});

await count("expeditions", "expeditions", "action = 'complete' AND success = 1");
await count("players_standard_alterations", "deaths", `alterationId IN (SELECT id FROM ${LOGS}.alterations WHERE alteration = 'dead')`);
await count("players_new_pets", "pets");
await count("missions_finished", "missions");
await count("cooking_uses", "cooked", "success = 1");

/** One figure per player: the best value they reached. */
function best(table, field, value, condition = "TRUE") {
	return each(`SELECT playerId, ${value} AS n FROM ${LOGS}.${table} WHERE ${YEAR} AND ${condition} GROUP BY playerId`, (record, row) => {
		record[field] = Number(row.n);
	});
}

// The first level logged this year was itself gained this year.
await best("players_level", "levels", "MAX(level) - MIN(level) + 1");
await best("league_rewards", "league", "MAX(leagueLastSeason)");
await best("home_upgrades", "home", "MAX(toLevel)");
await best("king_guard_fights_results", "guard", "MAX(guardLevel)", "winner = 1");
await count("missions_campaign_progresses", "campaign");

// Both rankings are also logged during the week: only the ones a week ended with count.
await best("players_15_best_season", "gloryRank", "MIN(position)",
	`EXISTS (SELECT 1 FROM ${LOGS}.season_ends WHERE season_ends.date BETWEEN players_15_best_season.date AND players_15_best_season.date + 600)`);
await best("players_15_best_topweek", "weekRank", "MIN(position)",
	`EXISTS (SELECT 1 FROM ${LOGS}.top_week_ends WHERE top_week_ends.date BETWEEN players_15_best_topweek.date AND players_15_best_topweek.date + 600)`);

const attacks = new Map();
await each(`SELECT fightInitiatorId AS playerId, winner = 1 AS won FROM ${LOGS}.fights_results WHERE friendly = 0 AND ${YEAR} ORDER BY date, id`, (record, row) => {
	const results = attacks.get(record) ?? [];
	results.push(Boolean(row.won));
	attacks.set(record, results);
});
attacks.forEach((results, record) => {
	record.winStreak = longestWinStreak(results);
});

for (const [category, table] of Object.entries({ weapons: "items_gains_weapon", armors: "items_gains_armor", objects: "items_gains_object" })) {
	await each(`SELECT DISTINCT playerId, itemId FROM ${LOGS}.${table} WHERE ${YEAR} AND itemId IN (?)`, (record, row) => {
		record.found.push(`${category}.${row.itemId}`);
	}, [LEGENDARIES[category]]);
}

const active = [...records.values()].filter(record => record.days > 0);

const players = await select(`SELECT logged.id AS playerId, logged.keycloakId, players.level, players.class, players.cookingLevel,
		pet_entities.typeId AS petType, pet_entities.sex AS petSex, pet_entities.nickname AS petName
	FROM ${LOGS}.players AS logged JOIN ${GAME}.players ON players.keycloakId = logged.keycloakId
	LEFT JOIN ${GAME}.pet_entities ON pet_entities.id = players.petId`);
players.forEach(player => {
	const record = records.get(player.playerId);
	if (record) {
		record.cooking = cookingGrade(player.cookingLevel);
		record.pet = player.petType ? {
			id: `${player.petType}_${player.petSex === "f" ? "female" : "male"}`, name: player.petName
		} : null;
	}
});

active.forEach(({ favourites }) => {
	Object.values(favourites).forEach(list => list.splice(FAVOURITES_SHOWN));
});
rank(active);
giveExploits(active);

// Keycloak names its tables in capitals or not, depending on how the server was set up.
const tables = Object.fromEntries((await select("SELECT table_name AS name FROM information_schema.tables WHERE table_schema = ?", [KEYCLOAK]))
	.map(({ name }) => [name.toLowerCase(), `${KEYCLOAK}.${name}`]));
const claimed = await select(`SELECT user_id AS keycloakId, value AS discordId FROM ${tables.user_attribute} WHERE name = 'discordId'`);
const linked = await select(`SELECT user_id AS keycloakId, federated_user_id AS discordId FROM ${tables.federated_identity} WHERE identity_provider = 'discord'`);
await db.end();

/** What was only needed to compare players stays here. */
function withoutWorkings({ hunted, found, ...record }) {
	return record;
}

// One Discord account opens one retrospective. The link proven by a Discord login wins over the attribute.
const owners = new Map([...claimed, ...linked].map(({ discordId, keycloakId }) => [discordId, keycloakId]));
const playersByAccount = new Map(players.map(player => [player.keycloakId, player]));
const asOf = new Date().toISOString().slice(0, 10);
const groups = {};
let written = 0;
for (const [discordId, keycloakId] of owners) {
	const player = playersByAccount.get(keycloakId);
	const record = player && records.get(player.playerId);
	if (record?.days) {
		const key = await recordKey(RETRO_SECRET, discordId);
		(groups[groupOf(key)] ??= {})[key] = {
			...withoutWorkings(record), level: player.level, class: player.class, asOf
		};
		written++;
	}
}

await mkdir(new URL("../out/", import.meta.url), { recursive: true });
await writeFile(new URL("../out/retro.json", import.meta.url), JSON.stringify(Object.entries(groups).map(([key, group]) => ({ key, value: JSON.stringify(group) }))));
console.log(`${written} retrospectives written to out/retro.json`);
