import {
	TEXTS, formOf
} from "./retro-texts.js";
import { element } from "./retro-dom.js";
import { explorer } from "./retro-explorer.js";
import {
	drawCard, loadImage, toFile
} from "./retro-card.js";

const root = document.querySelector("[data-retro]");
const lang = root.dataset.lang === "en" ? "en" : "fr";
const base = root.dataset.base;
const t = TEXTS[lang];
const numbers = new Intl.NumberFormat(t.locale);
const format = value => numbers.format(value);
const art = name => `${base}ressources/art/${name}.webp`;

/** Which illustration goes with a title. */
const TITLE_ART = {
	fights: "soldier", monsters: "guard", missions: "king", travels: "squire", expeditions: "squire", pets: "lady", cooked: "goodies", days: "king-throne", newcomer: "herald"
};

function figure(value) {
	const text = format(value);
	const node = element("div", { className: "retro-story__figure", textContent: text });
	node.toggleAttribute("data-long", text.length > 5);
	return node;
}

function paragraph(text) {
	return text ? element("p", { textContent: text }) : null;
}

function illustration(name) {
	return element("img", { src: art(name), alt: "" });
}

function badge(percent) {
	return percent && percent <= 50 ? element("span", { className: "retro-story__top", textContent: t.top(percent) }) : null;
}

function list(entries) {
	return element("ul", { className: "retro-story__list" }, ...entries
		.filter(([value]) => value > 0)
		.map(([value, forms]) => element("li", {}, element("b", { textContent: format(value) }), element("span", { textContent: formOf(lang, value, forms) }))));
}

function monthsChart(months) {
	const highest = Math.max(...months);
	return element("div", { className: "retro-story__months" }, ...months.map((days, index) => {
		const bar = element("i");
		bar.style.height = `${80 * days / highest}%`;
		return element("span", {
			className: days === highest ? "best" : "", title: `${t.months[index]} : ${days}`
		}, bar, t.months[index][0]);
	}));
}

/** A day of 2026 counted from 0, in words. */
function dayName(day) {
	return new Date(Date.UTC(2026, 0, 1 + day)).toLocaleDateString(t.locale, {
		day: "numeric", month: "long", timeZone: "UTC"
	});
}

function petLine(pet, names) {
	const type = names.pets[pet?.id];
	return type ? paragraph(t.life.pet(type, pet.name)) : null;
}

/** The exploits in words. One whose name this page does not know, from a newer version of the game, is left out. */
function exploitTexts({ exploits, players }, names) {
	const grades = Object.values(names.grades);
	const nameOf = {
		league: value => names.leagues[value],
		cooking: value => grades[value],
		boss: value => names.monsters[value],
		item: value => {
			const [category, id] = value.split(".");
			return names.items[category]?.[id];
		}
	};
	const rarity = holders => {
		if (holders === 1) {
			return t.exploits.alone;
		}
		return holders <= 50 ? t.exploits.few(holders) : t.exploits.share(Math.ceil(100 * holders / players));
	};
	return exploits
		.map(({ id, value, holders }) => ({ name: nameOf[id] ? nameOf[id](value) : value, id, holders }))
		.filter(({ name }) => name)
		.map(({ name, id, holders }) => ({ feat: t.exploits[id](name), rarity: rarity(holders) }));
}

/** The chapters of a year. Those with nothing to tell are left out. */
function chapters({ name, retro, names }) {
	const {
		fights, monsters, place, top
	} = retro;
	const exploits = exploitTexts(retro, names);
	const life = ["missions", "expeditions", "cooked", "pets", "deaths"].map(key => [retro[key], t.life[key]]);
	return [
		{
			tone: "clay",
			content: () => [element("h2", { textContent: t.intro.title(name) }), paragraph(t.intro.text), illustration("herald")]
		},
		{
			tone: "ink",
			content: () => [
				element("h2", { textContent: t.days.before }), figure(retro.days), element("h2", { textContent: t.days.after(retro.days) }),
				badge(top.days), monthsChart(retro.months), paragraph([t.days.streak(retro.streak), retro.hour === null ? "" : t.days.hour(retro.hour)].join(" "))
			]
		},
		{
			tone: "plum",
			content: () => [
				element("h2", { textContent: t.events.before }), figure(retro.events + retro.encounters), element("h2", { textContent: t.events.after }),
				paragraph(t.events.detail(retro.events, retro.encounters)),
				list(["witch", "doNothing", "interactOtherPlayers"].map(key => [retro.anecdotes[key] ?? 0, t.events[key]]))
			]
		},
		retro.travels > 0 && {
			tone: "forest",
			content: () => [
				element("h2", { textContent: t.travels.before }), figure(retro.travels), element("h2", { textContent: t.travels.after(retro.travels) }), badge(top.travels),
				paragraph(names.places[place.id] ? t.travels.place(names.places[place.id], place.count) : ""),
				paragraph(t.travels.places(retro.places)), illustration("squire")
			]
		},
		fights.won > 0 && {
			tone: "clay",
			content: () => [
				element("h2", { textContent: t.fights.before }), figure(fights.won), element("h2", { textContent: t.fights.after(fights.won, fights.total) }), badge(top.fights),
				paragraph(fights.attack && names.attacks[fights.attack.id] ? t.fights.attack(names.attacks[fights.attack.id], fights.attack.count) : ""),
				illustration("soldier")
			]
		},
		monsters.won > 0 && {
			tone: "ink",
			content: () => [
				element("h2", { textContent: t.monsters.before }), figure(monsters.won), element("h2", { textContent: t.monsters.after(monsters.won) }), badge(top.monsters),
				paragraph(names.monsters[monsters.favourite.id] ? t.monsters.favourite(names.monsters[monsters.favourite.id], monsters.favourite.count) : ""),
				illustration("guard")
			]
		},
		retro.points > 0 && {
			tone: "gold",
			content: () => [
				element("h2", { textContent: t.riches.before }), figure(retro.points), element("h2", { textContent: t.riches.after }),
				retro.bestDay ? paragraph(t.riches.bestDay(dayName(retro.bestDay.day), format(retro.bestDay.points))) : null,
				paragraph(t.riches.money(format(retro.money))), illustration("king-throne")
			]
		},
		life.some(([value]) => value > 0) && {
			tone: "forest",
			content: () => [element("h2", { textContent: t.life.title }), list(life), petLine(retro.pet, names), illustration("lady")]
		},
		exploits.length > 0 && {
			tone: "plum",
			content: () => [
				element("h2", { textContent: t.exploits.title }),
				element("ul", { className: "retro-story__exploits" }, ...exploits.map(({ feat, rarity }) => element("li", {}, element("b", { textContent: feat }), element("span", { textContent: rarity })))),
				illustration("herald")
			]
		},
		{
			tone: "ink",
			share: true,
			content: () => [sharing({ name, retro, names })]
		}
	].filter(Boolean);
}

function cardStats(retro) {
	const values = {
		days: retro.days, points: retro.points, travels: retro.travels, fights: retro.fights.won,
		monsters: retro.monsters.won, events: retro.events, missions: retro.missions, expeditions: retro.expeditions
	};
	return Object.entries(values)
		.filter(([, value]) => value > 0)
		.map(([key, value]) => ({ figure: format(value), label: formOf(lang, value, t.share.stats[key]) }));
}

let avatarSource = null;

function sharing({ name, retro, names }) {
	const canvas = element("canvas", { ariaLabel: `${t.title.before} ${t.title.names[retro.title]}` });
	canvas.setAttribute("role", "img");
	const status = element("p", { textContent: t.share.asOf(new Date(retro.asOf).toLocaleDateString(t.locale)) });
	status.setAttribute("role", "status");
	const stats = cardStats(retro);
	const feats = exploitTexts(retro, names);

	// Someone who only passed by has no rare feat: what they did takes its place.
	const shown = feats.length > 0
		? { exploits: feats, stats }
		: { exploits: stats.slice(1, 4).map(({ figure: count, label }) => ({ feat: `${count} ${label}`, rarity: "" })), stats: stats.slice(0, 1) };
	let format_ = "wide";
	let file = null;

	const draw = async () => {
		file = null;
		const [logo, picture, avatar] = await Promise.all([
			loadImage(`${base}ressources/app/icon-192.png`), loadImage(art(TITLE_ART[retro.title])), avatarSource ? loadImage(avatarSource) : null
		]);
		const wanted = format_;
		await drawCard(canvas, {
			format: wanted,
			heading: t.share.heading,
			name,
			level: t.share.level(retro.level, names.classes[retro.class] ?? ""),
			before: t.title.before,
			title: t.title.names[retro.title],
			top: retro.top[retro.title] && retro.top[retro.title] <= 50 ? t.top(retro.top[retro.title]) : "",
			...shown,
			play: t.share.play,
			address: t.share.address,
			images: { logo, art: picture, avatar }
		});
		// Prepared ahead: Safari only opens the share sheet right after a tap.
		file = await toFile(canvas, `crownicles-2026-${wanted}.png`);
	};
	const redraw = () => draw().catch(() => {
		status.textContent = t.share.failed;
	});

	const formats = ["wide", "story"].map(key => {
		const button = element("button", { className: "retro-pill", type: "button", textContent: t.share[key] });
		button.setAttribute("aria-pressed", String(key === format_));
		button.addEventListener("click", () => {
			format_ = key;
			formats.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
			showActions();
			redraw();
		});
		return button;
	});
	const download = element("button", { className: "retro-pill", type: "button", textContent: t.share.download });
	download.addEventListener("click", () => {
		if (!file) {
			return;
		}
		const url = URL.createObjectURL(file);
		element("a", { href: url, download: file.name }).click();
		setTimeout(() => URL.revokeObjectURL(url), 10_000);
		status.textContent = t.share.saved;
	});
	const copy = (label, done, content) => {
		const button = element("button", { className: "retro-pill", type: "button", textContent: label });
		button.addEventListener("click", () => content()
			.then(() => {
				status.textContent = done;
			})
			.catch(() => {
				status.textContent = t.share.notCopied;
			}));
		return button;
	};
	const copyImage = copy(t.share.copyImage, t.share.imageCopied, async () => navigator.clipboard.write([new ClipboardItem({ "image/png": file })]));
	const copyMessage = copy(t.share.copyMessage, t.share.messageCopied, async () => navigator.clipboard.writeText(t.share.message));
	const copyLink = copy(t.share.copyLink, t.share.linkCopied, async () => navigator.clipboard.writeText(t.share.link));
	const sheet = [];
	if (navigator.canShare?.({ files: [new File([""], "a.png", { type: "image/png" })] })) {
		const share = element("button", { className: "retro-pill retro-pill--full", type: "button", textContent: t.share.share });
		share.addEventListener("click", () => {
			if (file) {
				navigator.share({ files: [file], text: t.share.message }).catch(() => {
					// Closing the share sheet is not an error.
				});
			}
		});
		sheet.push(share);
	}
	const row = element("div", { className: "retro-share__row" });

	// Instagram takes a picture and a link sticker; Discord takes a pasted picture and its message.
	const showActions = () => row.replaceChildren(...sheet, ...format_ === "story" ? [download, copyLink] : [...window.ClipboardItem ? [copyImage] : [], copyMessage, download]);
	showActions();
	redraw();
	return element("div", { className: "retro-share" },
		element("div", { className: "retro-share__row" }, ...formats), canvas,
		row, status);
}

/* ---------- The story player ---------- */

const story = document.querySelector("[data-story]");
const slide = story.querySelector("[data-story-slide]");
const bars = story.querySelector("[data-story-bars]");
const previous = story.querySelector("[data-story-previous]");
const next = story.querySelector("[data-story-next]");
const nextLabel = next.textContent;
let pages = [];
let position = 0;

function show(index) {
	position = Math.min(Math.max(index, 0), pages.length - 1);
	const page = pages[position];
	story.dataset.tone = page.tone;
	slide.replaceChildren(...page.content().filter(Boolean));
	slide.scrollTop = 0;
	slide.classList.remove("enter");
	void slide.offsetWidth; // Restarts the entrance animation
	slide.classList.add("enter");
	bars.replaceChildren(...pages.map((_, i) => element("i", { className: i <= position ? "done" : "" })));
	previous.style.visibility = position === 0 ? "hidden" : "";
	next.textContent = position === pages.length - 1 ? t.explorer.leave : nextLabel;
}

previous.addEventListener("click", () => show(position - 1));
next.addEventListener("click", () => position === pages.length - 1 ? story.close() : show(position + 1));
story.querySelector("[data-story-close]").addEventListener("click", () => story.close());
story.addEventListener("keydown", event => {
	const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
	if (step) {
		show(position + step);
	}
});
let touchStart = null;
slide.addEventListener("touchstart", event => {
	touchStart = event.touches[0].clientX;
}, { passive: true });
slide.addEventListener("touchend", event => {
	const distance = event.changedTouches[0].clientX - touchStart;
	if (Math.abs(distance) > 50) {
		show(position + (distance < 0 ? 1 : -1));
	}
});

async function loadJson(path) {
	const response = await fetch(path);
	if (!response.ok) {
		throw new Error(`${path}: HTTP ${response.status}`);
	}
	return response.json();
}

function openStory(index) {
	show(index);
	story.showModal();
	next.focus();
}

/* ---------- The page: a welcome, then the year to explore ---------- */

const SEEN_KEY = "retro-2026-seen";
const notice = root.querySelector("[data-retro-notice]");
const actions = root.querySelector("[data-retro-actions]");
const login = root.querySelector("[data-retro-login]");
const board = document.querySelector("[data-retro-explorer]");

function tell(text) {
	notice.textContent = text;
	notice.hidden = false;
}

function storySeen() {
	try {
		return localStorage.getItem(SEEN_KEY) !== null;
	}
	catch {
		return false;
	}
}

function rememberStory() {
	try {
		localStorage.setItem(SEEN_KEY, "1");
	}
	catch {
		// Storage can be blocked: the story simply opens again next time.
	}
}

function pill(label, onClick, secondary = true) {
	const button = element("button", { className: secondary ? "btn retro__secondary" : "btn", type: "button", textContent: label });
	button.addEventListener("click", onClick);
	return button;
}

async function logout() {
	await fetch("/api/retro/logout", { method: "POST" });
	location.replace(location.pathname);
}

/** Shows the year to explore, with the story over it when it is the first time. */
async function open(name, retro, { withStory, lastAction }) {
	const names = await loadJson(`${base}data/retro-names-${lang}.json`);
	pages = chapters({ name, retro, names });
	board.replaceChildren(explorer({
		name, retro, names, t, format, dayName, wordFor: (n, forms) => formOf(lang, n, forms),
		exploits: exploitTexts(retro, names),
		title: t.title.names[retro.title],
		actions: [pill(t.explorer.share, () => openStory(pages.length - 1), false), pill(t.explorer.replay, () => openStory(0)), lastAction]
	}));
	root.hidden = true;
	board.hidden = false;
	scrollTo(0, 0);
	if (withStory) {
		openStory(0);
	}
}

/** `?demo` shows the page with invented figures, to work on it without an account. */
async function openDemo() {
	await open(t.demoName, await loadJson(`${base}data/retro-demo.json`), {
		withStory: true,
		lastAction: element("a", { className: "btn retro__secondary", href: login.href, textContent: t.explorer.login })
	});
}

/** Someone without an adventure this year is offered the game, instead of an empty page. */
function inviteToPlay(name) {
	const discover = document.querySelector("[data-retro-discover]");
	root.querySelector("h1").textContent = t.empty.title(name);
	root.querySelector("[data-retro-text]").textContent = t.empty.text;
	root.querySelector("[data-retro-privacy]").textContent = t.empty.otherAccount;
	actions.replaceChildren(...discover.querySelectorAll("a"), pill(t.logout, logout));
	discover.hidden = true;
}

async function welcome() {
	const parameters = new URLSearchParams(location.search);
	if (parameters.has("demo")) {
		await openDemo();
		return;
	}
	if (parameters.has("error")) {
		history.replaceState(null, "", location.pathname);
		tell(t.errors.login);
	}
	const response = await fetch("/api/retro/me");
	if (response.status === 401 || response.status === 404) {
		return;
	}
	if (!response.ok) {
		throw new Error(`HTTP ${response.status}`);
	}
	const { name, avatar, retro } = await response.json();
	if (!retro) {
		inviteToPlay(name);
		return;
	}
	avatarSource = avatar ? "/api/retro/avatar" : null;
	const withStory = !storySeen();
	story.addEventListener("close", rememberStory, { once: true });
	await open(name, retro, { withStory, lastAction: pill(t.logout, logout) });
}

welcome().catch(() => tell(t.errors.network));
