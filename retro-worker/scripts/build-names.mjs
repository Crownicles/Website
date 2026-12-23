/* Copies from the game the names the retrospective shows. Usage: npm run names -- <path to the Crownicles repository> */
import {
	readFile, readdir, writeFile
} from "node:fs/promises";
import { join } from "node:path";

const game = process.argv[2];
if (!game) {
	throw new Error("Give the path to the Crownicles repository");
}

function named(entries) {
	return Object.fromEntries(Object.entries(entries)
		.map(([id, value]) => [id, typeof value === "string" ? value : value.name ?? value.name_one])
		.filter(([, name]) => name && !name.includes("{")));
}

const LEGENDARY = 7;
const ITEMS = ["weapons", "armors", "objects"];

/** The ids of the legendary and mythical items of a category. */
async function legendaries(category) {
	const folder = join(game, "Core", "resources", category);
	const ids = [];
	for (const file of await readdir(folder)) {
		if (JSON.parse(await readFile(join(folder, file), "utf8")).rarity >= LEGENDARY) {
			ids.push(Number(file.replace(".json", "")));
		}
	}
	return ids.sort((a, b) => a - b);
}

const rare = Object.fromEntries(await Promise.all(ITEMS.map(async category => [category, await legendaries(category)])));
await writeFile(new URL("../src/legendaries.json", import.meta.url), `${JSON.stringify(rare)}\n`);

for (const lang of ["fr", "en"]) {
	const models = JSON.parse(await readFile(join(game, "Lang", lang, "models.json"), "utf8"));
	const names = {
		places: named(models.map_locations),
		monsters: named(models.monsters),
		attacks: named(models.fight_actions),
		classes: models.classes,
		leagues: models.leagues,
		grades: models.cooking.grades,
		pets: named(models.pets),
		items: Object.fromEntries(ITEMS.map(category => [category, Object.fromEntries(rare[category].map(id => [id, models[category][id]]))]))
	};
	await writeFile(new URL(`../../public/data/retro-names-${lang}.json`, import.meta.url), `${JSON.stringify(names, null, "\t")}\n`);
}
