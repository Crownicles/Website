import { test } from "node:test";
import assert from "node:assert/strict";
import {
	TEXTS, formOf
} from "../../public/js/retro-texts.js";

test("words agree with their number in each language", () => {
	assert.equal(formOf("fr", 1, TEXTS.fr.life.missions), "mission accomplie");
	assert.equal(formOf("fr", 0, TEXTS.fr.share.stats.days), "jour de jeu");
	assert.equal(formOf("fr", 1_000_000, TEXTS.fr.share.stats.points), "points gagnés");
	assert.equal(formOf("en", 1, TEXTS.en.life.pets), "new pet");
	assert.equal(formOf("en", 0, TEXTS.en.share.stats.days), "days played");
	assert.equal(TEXTS.fr.fights.after(1, 1), "victoire en 1 combat classé");
	assert.equal(TEXTS.en.monsters.favourite("Spider", 1), "Your favourite victim: Spider, 1 time.");
});

test("every counted label has a singular and a plural", () => {
	for (const { life, events, share } of Object.values(TEXTS)) {
		for (const forms of [life.missions, life.expeditions, life.cooked, life.pets, life.deaths, events.witch, events.doNothing, events.interactOtherPlayers, ...Object.values(share.stats)]) {
			assert.equal(Array.isArray(forms) && forms.length, 2);
		}
	}
});
