import { element } from "./retro-dom.js";

const LEVELS = 4;

function sum(values) {
	return values.reduce((total, value) => total + value, 0);
}

function dateOf(day) {
	return new Date(Date.UTC(2026, 0, 1 + day));
}

/** Days of the year, from 0, that belong to each month. */
const DAYS_OF_MONTH = Array.from({ length: 12 }, () => []);
for (let day = 0; day < 365; day++) {
	DAYS_OF_MONTH[dateOf(day).getUTCMonth()].push(day);
}

function card(title, className, ...content) {
	return element("section", { className: `retro-sheet ${className}` }, element("h2", { textContent: title }), ...content);
}

/** Buttons of which one is chosen. */
function choices(options, chosen, onChoose) {
	const buttons = Object.entries(options).map(([key, label]) => {
		const button = element("button", { className: "retro-tab", type: "button", textContent: label });
		button.setAttribute("aria-pressed", String(key === chosen));
		button.addEventListener("click", () => {
			buttons.forEach(other => other.setAttribute("aria-pressed", String(other === button)));
			onChoose(key);
		});
		return button;
	});
	return element("div", { className: "retro-tabs" }, ...buttons);
}

/**
 * Upright bars. Pointing at one, or reaching it with the keyboard, tells its figure.
 * @param bars [{label, value, text}] `label` stands under the bar, `text` is what it tells
 * @param tell called with the text of a bar, or nothing when leaving
 * @param onChoose called with the index of the bar pressed
 */
function barChart(bars, tell, onChoose = () => {}) {
	const highest = Math.max(1, ...bars.map(({ value }) => value));
	const chart = element("div", { className: "retro-bars" }, ...bars.map(({ label, value, text }, index) => {
		const fill = element("i");
		fill.style.height = `${100 * value / highest}%`;
		const bar = element("button", { className: "retro-bars__bar", type: "button", ariaLabel: text }, element("span", { className: "retro-bars__track" }, fill), element("small", { textContent: label }));
		["pointerenter", "focus"].forEach(type => bar.addEventListener(type, () => tell(text)));
		bar.addEventListener("click", () => {
			tell(text);
			onChoose(index);
		});
		return bar;
	}));
	chart.addEventListener("pointerleave", () => tell());
	return chart;
}

function readout(text = "") {
	const node = element("p", { className: "retro-sheet__readout", textContent: text });
	node.setAttribute("aria-live", "polite");
	return node;
}

/** The year by month, then a month by day, for the figure chosen. */
function evolution({ retro, t, format, dayName }) {
	const said = readout();
	const chart = element("div");
	const back = element("button", { className: "retro-tab", type: "button", textContent: `← ${t.explorer.wholeYear}` });
	const hint = element("p", { className: "retro-sheet__hint", textContent: t.explorer.hint });
	let metric = "adventures";
	let month = null;

	const shortMonth = index => dateOf(DAYS_OF_MONTH[index][0]).toLocaleDateString(t.locale, {
		month: "short", timeZone: "UTC"
	}).replace(".", "");

	const draw = () => {
		const days = retro.daily[metric];
		const total = month === null ? sum(days) : sum(DAYS_OF_MONTH[month].map(day => days[day]));
		const period = month === null ? "2026" : `${t.months[month]} 2026`;
		const resting = `${period} : ${format(total)}`;
		const tell = text => {
			said.textContent = text ?? resting;
		};
		const bars = month === null
			? DAYS_OF_MONTH.map((list, index) => {
				const value = sum(list.map(day => days[day]));
				return { label: shortMonth(index), value, text: `${t.months[index]} : ${format(value)}` };
			})
			: DAYS_OF_MONTH[month].map((day, index) => ({
				label: index % 5 === 0 ? String(index + 1) : "", value: days[day], text: `${dayName(day)} : ${format(days[day])}`
			}));
		chart.replaceChildren(barChart(bars, tell, index => {
			if (month === null) {
				month = index;
				draw();
				back.focus();
			}
		}));
		back.hidden = month === null;
		hint.hidden = month !== null;
		tell();
	};
	back.addEventListener("click", () => {
		month = null;
		draw();
	});
	const metrics = Object.fromEntries(Object.entries(t.explorer.metrics).filter(([key]) => sum(retro.daily[key]) > 0));
	draw();
	return card(
		t.explorer.evolution, "retro-sheet--wide",
		choices(metrics, metric, key => {
			metric = key;
			draw();
		}),
		said, chart, hint, back
	);
}

/** One square per day, a column per week. The strongest colour goes to the busiest quarter of the days played. */
function calendar({ retro, t, format, dayName }) {
	const days = retro.daily.adventures;
	const played = days.filter(value => value > 0).sort((a, b) => a - b);
	const levelOf = value => value === 0 ? 0 : 1 + Math.min(LEVELS - 1, Math.floor(LEVELS * played.indexOf(value) / played.length));
	const said = readout(t.explorer.calendarHint);
	const grid = element("div", { className: "retro-calendar" });
	grid.setAttribute("role", "img");
	grid.setAttribute("aria-label", `${t.explorer.calendar} : ${retro.days}`);

	// Weeks start on a Monday, and 2026 on a Thursday.
	const offset = (dateOf(0).getUTCDay() + 6) % 7;
	days.forEach((value, day) => {
		const square = element("i");
		square.dataset.level = levelOf(value);
		square.dataset.day = day;
		if (day === 0) {
			square.style.gridRow = offset + 1;
		}
		grid.append(square);
	});
	const tell = event => {
		const { day } = event.target.dataset;
		said.textContent = day === undefined ? t.explorer.calendarHint : `${dayName(Number(day))} : ${t.explorer.adventures(days[day], format(days[day]))}`;
	};
	grid.addEventListener("pointerover", tell);
	grid.addEventListener("click", tell);
	grid.addEventListener("pointerleave", () => {
		said.textContent = t.explorer.calendarHint;
	});
	return card(t.explorer.calendar, "retro-sheet--wide", said, element("div", { className: "retro-calendar__scroll" }, grid));
}

function hours({ retro, t, format }) {
	const said = readout(t.explorer.hoursHint);
	const bars = retro.hours.map((value, hour) => ({
		label: hour % 6 === 0 ? `${hour} h` : "", value, text: `${hour} h : ${t.explorer.eventsAt(value, format(value))}`
	}));
	return card(t.explorer.hours, "", said, barChart(bars, text => {
		said.textContent = text ?? t.explorer.hoursHint;
	}));
}

function favourites({ retro, names, t, format }) {
	const lists = Object.fromEntries(Object.entries(t.explorer.lists).filter(([key]) => retro.favourites[key].length > 0));
	const first = Object.keys(lists)[0];
	if (!first) {
		return null;
	}
	const rows = element("ol", { className: "retro-ranking" });
	const draw = key => {
		const entries = retro.favourites[key].filter(({ id }) => names[key][id]);
		rows.replaceChildren(...entries.map(({ id, count }) => {
			const fill = element("i");
			fill.style.width = `${100 * count / entries[0].count}%`;
			return element("li", {}, element("span", { textContent: names[key][id] }), element("b", { textContent: format(count) }), fill);
		}));
	};
	draw(first);
	return card(t.explorer.favourites, "", choices(lists, first, draw), rows);
}

function feats({ exploits, t }) {
	return exploits.length === 0
		? null
		: card(t.explorer.exploits, "", element("ul", { className: "retro-feats" }, ...exploits.map(({ feat, rarity }) => element("li", {}, element("b", { textContent: feat }), element("span", { textContent: rarity })))));
}

function figures({
	retro, t, format, wordFor
}) {
	const entries = [
		...["missions", "expeditions", "cooked", "pets", "deaths"].map(key => [retro[key], t.life[key]]),
		...["witch", "doNothing", "interactOtherPlayers"].map(key => [retro.anecdotes[key] ?? 0, t.events[key]])
	].filter(([value]) => value > 0);
	return entries.length === 0
		? null
		: card(t.explorer.figures, "retro-sheet--wide", element("dl", { className: "retro-figures" }, ...entries.map(([value, forms]) => element("div", {}, element("dt", { textContent: wordFor(value, forms) }), element("dd", { textContent: format(value) })))));
}

/** The year as graphs to explore. */
export function explorer(options) {
	const {
		name, title, retro, names, t, actions
	} = options;
	return element("div", { className: "retro-explorer__inner" },
		element("header", { className: "retro-explorer__head" },
			element("div", {},
				element("h1", { textContent: t.explorer.title(name) }),
				element("p", { textContent: `${title} · ${t.share.level(retro.level, names.classes[retro.class] ?? "")}` })),
			element("div", { className: "buttons" }, ...actions)),
		element("div", { className: "retro-explorer__grid" }, ...[
			evolution(options), calendar(options),
			element("div", { className: "retro-explorer__column" }, feats(options), hours(options)),
			element("div", { className: "retro-explorer__column" }, favourites(options)),
			figures(options)
		].filter(Boolean)));
}
