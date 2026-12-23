/** The picture to share, drawn on the visitor's device: no figure leaves it unless they send it. */
const CLAY = "#A44F3D";
const GOLD = "#F0C878";
const WHITE = "#FFFFFF";

/** The empty space between a text and the character. */
const ART_MARGIN = 24;

function font(weight, size) {
	return `${weight} ${size}px Inter, sans-serif`;
}

export function loadImage(source) {
	return new Promise(resolve => {
		const image = new Image();
		image.onload = () => resolve(image);
		image.onerror = () => resolve(null);
		image.src = source;
	});
}

/** Writes one line, made smaller when it would not fit. */
function write(context, text, {
	x, y, weight = 500, size, width = Infinity, color = WHITE, align = "left"
}) {
	let current = size;
	context.font = font(weight, current);
	while (context.measureText(text).width > width && current > 18) {
		current -= 2;
		context.font = font(weight, current);
	}
	context.fillStyle = color;
	context.textAlign = align;
	context.fillText(text, x, y);
}

function drawAvatar(context, avatar, x, y, size) {
	context.save();
	context.beginPath();
	context.arc(x + size / 2, y + size / 2, size / 2, 0, Math.PI * 2);
	context.clip();
	context.drawImage(avatar, x, y, size, size);
	context.restore();
}

/** Draws the character, and tells where it starts: no text may go further beside it. */
function drawArt(context, art, { right, bottom, height, maxWidth = Infinity }) {
	const scale = Math.min(height / art.height, maxWidth / art.width);
	const width = art.width * scale;
	context.drawImage(art, right - width, bottom - art.height * scale, width, art.height * scale);
	return right - width;
}

function drawPlayer(context, { name, level, images }, { x, y, width }) {
	const textX = images.avatar ? x + 124 : x;
	if (images.avatar) {
		drawAvatar(context, images.avatar, x, y, 100);
	}
	write(context, name, { x: textX, y: y + 44, weight: 700, size: 46, width: width - (textX - x) });
	write(context, level, { x: textX, y: y + 88, size: 30, width: width - (textX - x) });
}

function drawExploits(context, exploits, { x, y, width, narrow = width, step, size }) {
	exploits.forEach(({ feat, rarity }, index) => {
		const top = y + index * step;
		const room = index === 0 ? width : narrow;
		write(context, feat, { x, y: top, weight: 800, size, width: room });
		write(context, rarity, { x, y: top + size * 0.95, weight: 600, size: size * 0.66, width: room, color: GOLD });
	});
}

function drawStats(context, stats, { x, y, step, size }) {
	stats.forEach(({ figure, label }, index) => {
		write(context, figure, { x: x + index * step, y, weight: 800, size, width: step - 24 });
		write(context, label, { x: x + index * step, y: y + size * 0.72, size: size * 0.46, width: step - 24 });
	});
}

/** 9:16. Instagram covers the top and the bottom of a story with its own buttons: they stay empty. */
function drawStory(context, card) {
	const x = 80;
	const width = 920;
	context.drawImage(card.images.logo, x, 230, 72, 72);
	write(context, "Crownicles", { x: x + 92, y: 280, weight: 700, size: 38 });
	write(context, card.heading, { x: x + width, y: 280, size: 32, align: "right" });
	drawPlayer(context, card, { x, y: 372, width });
	write(context, card.before, { x, y: 580, size: 34 });
	write(context, card.title, { x, y: 696, weight: 800, size: 112, width, color: GOLD });
	const beside = drawArt(context, card.images.art, { right: x + width + 10, bottom: 1500, height: 560, maxWidth: 340 }) - ART_MARGIN - x;
	drawExploits(context, card.exploits, { x, y: 830, width, narrow: beside, step: 150, size: 52 });
	drawStats(context, card.stats.slice(0, 2), { x, y: 1390, step: Math.min(310, beside / 2), size: 66 });
	context.fillStyle = GOLD;
	context.fillRect(x, 1500, width, 4);
	write(context, card.play, { x, y: 1580, weight: 600, size: 40 });
	write(context, card.address, { x: x + width, y: 1580, weight: 800, size: 52, align: "right", color: GOLD });
}

/** 16:9, which Discord shows whole in a channel. */
function drawWide(context, card) {
	const x = 60;
	context.drawImage(card.images.logo, x, 40, 52, 52);
	write(context, `Crownicles · ${card.heading}`, { x: x + 68, y: 77, weight: 600, size: 28 });
	const width = drawArt(context, card.images.art, { right: 1160, bottom: 600, height: 500 }) - ART_MARGIN - x;
	write(context, `${card.name} · ${card.level}`, { x, y: 146, weight: 600, size: 30, width });
	write(context, card.title, { x, y: 226, weight: 800, size: 80, width, color: GOLD });
	drawExploits(context, card.exploits, { x, y: 292, width, step: 78, size: 34 });
	drawStats(context, card.stats.slice(0, 3), { x, y: 540, step: Math.min(230, width / 3), size: 42 });
	context.fillStyle = GOLD;
	context.fillRect(0, 600, 1200, 75);
	write(context, card.play, { x, y: 648, weight: 600, size: 30, color: "#0B0B0C" });
	write(context, card.address, { x: 1140, y: 648, weight: 800, size: 34, align: "right", color: "#0B0B0C" });
}

const FORMATS = {
	story: { width: 1080, height: 1920, draw: drawStory },
	wide: { width: 1200, height: 675, draw: drawWide }
};

/**
 * @param canvas
 * @param card what to show: format, heading, name, level, before, title, exploits [{feat, rarity}], stats [{figure, label}], play, address, and the images
 */
export async function drawCard(canvas, card) {
	const { width, height, draw } = FORMATS[card.format];
	await Promise.all([500, 600, 700, 800].map(weight => document.fonts.load(font(weight, 40), card.title)));
	canvas.width = width;
	canvas.height = height;
	const context = canvas.getContext("2d");
	context.fillStyle = CLAY;
	context.fillRect(0, 0, width, height);
	draw(context, card);
}

export function toFile(canvas, name) {
	return new Promise((resolve, reject) => {
		canvas.toBlob(blob => blob ? resolve(new File([blob], name, { type: "image/png" })) : reject(new Error("No picture")), "image/png");
	});
}
