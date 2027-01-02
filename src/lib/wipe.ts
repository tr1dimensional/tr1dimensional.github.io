// A wipe from top to bottom, made of character cells: each cell blanks with a flash
// of a line-drawing symbol, then the cells clear again from the top down.
// The broken, rippled edge is modelled on the page transition at elvismao.com.

import { reducedMotion } from './motion';

const DURATION = 600; // milliseconds for each half
const CELL = 17; // size of each cell, in pixels
const BAND = 0.18; // depth of the band of symbols, as a share of the screen
const SYMBOLS = ['┼', '─', '└', '┐', '╱', '+', '·'];
const OPACITY = 0.975; // background behind the symbols: 0 is see-through, 1 is solid

// Kept outside <body>, which is replaced on every page change
const canvas = document.createElement('canvas');
canvas.className = 'page-wipe';
canvas.setAttribute('aria-hidden', 'true');
document.documentElement.append(canvas);
const context = canvas.getContext('2d')!;

let covered = false;

const ease = (x: number) => {
	const t = Math.min(Math.max(x, 0), 1);
	return t * t * (3 - 2 * t);
};

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

// Each cell's place in the queue, from 0 (first) to 1 (last)
let cells: { x: number; y: number; turn: number; symbol: string; accent: boolean }[] = [];
let startY = 0; // the wipe begins just below the header

function layOutCells() {
	cells = [];
	startY = Math.round(document.querySelector('.header')?.getBoundingClientRect().bottom ?? 0);
	const columns = Math.ceil(innerWidth / CELL);
	const rows = Math.ceil((innerHeight - startY) / CELL);
	const seed = Math.floor(Math.random() * 100); // a different edge each time
	for (let row = 0; row < rows; row++) {
		for (let column = 0; column < columns; column++) {
			const u = column / columns;
			const v = row / rows;
			// Two sets of rings interfering, plus a finer blocky pattern
			const ripple =
				(Math.sin(Math.hypot(u - 0.2, (v - 0.3) * 0.65) * 70 + seed) *
					Math.cos(Math.hypot(u - 0.8, (v - 0.6) * 0.65) * 65) +
					1) /
				2;
			const blocks = (((column + row * 3) ^ (column * 3 - row)) & 31) / 31;
			cells.push({
				x: column * CELL,
				y: startY + row * CELL,
				// Mostly top to bottom, roughened by the two patterns
				turn: clamp(v * 0.72 + ripple * 0.18 + blocks * 0.1),
				symbol: SYMBOLS[(((column + row) ^ (seed + column - row)) & 63) % SYMBOLS.length] ?? '·',
				accent: ((column ^ row) & 7) < 2,
			});
		}
	}
}

function draw(revealing: boolean, progress: number) {
	const front = ease(progress) * (1 + BAND);
	const covered = (turn: number) => (revealing ? turn > front : turn <= front);

	const styles = getComputedStyle(document.documentElement);
	const colour = (name: string) => styles.getPropertyValue(name).trim();
	const background = colour('--sl-color-bg');
	const text = colour('--sl-color-text');
	const accent = colour('--sl-color-text-accent');
	const font = colour('--sl-font-mono');

	context.clearRect(0, 0, innerWidth, innerHeight);
	context.textAlign = 'center';
	context.textBaseline = 'middle';

	context.font = `${CELL - 1}px ${font}`;
	for (const cell of cells) {
		if (!covered(cell.turn)) continue;
		context.globalAlpha = OPACITY;
		context.fillStyle = background;
		context.fillRect(cell.x, cell.y, CELL, CELL);
		// Symbols show only near the moving edge, fading with distance from it
		const glow = 1 - clamp(Math.abs(front - cell.turn) / BAND);
		if (glow > 0) {
			context.globalAlpha = glow * 0.75;
			context.fillStyle = cell.accent ? accent : text;
			context.fillText(cell.symbol, cell.x + CELL / 2, cell.y + CELL / 2);
		}
	}
	context.globalAlpha = 1;
}

function sweep(revealing: boolean) {
	return new Promise<void>((resolve) => {
		const start = performance.now();
		const frame = (now: number) => {
			const progress = Math.min((now - start) / DURATION, 1);
			draw(revealing, progress);
			if (progress < 1) requestAnimationFrame(frame);
			else resolve();
		};
		requestAnimationFrame(frame);
	});
}

function show() {
	const ratio = devicePixelRatio || 1;
	canvas.width = innerWidth * ratio;
	canvas.height = innerHeight * ratio;
	context.setTransform(ratio, 0, 0, ratio, 0, 0);
	layOutCells();
	canvas.classList.add('active');
}

// The first part of an address: '' for home, 'games' for the log and its years
const section = (address: URL) => address.pathname.split('/')[1] ?? '';

document.addEventListener('astro:before-preparation', (event) => {
	// Only wipe when moving between sections, not within one
	if (reducedMotion() || section(event.from) === section(event.to)) return;
	const load = event.loader;
	event.loader = async () => {
		show();
		covered = true;
		await Promise.all([sweep(false), load()]);
	};
});

document.addEventListener('astro:page-load', async () => {
	if (!covered) return;
	covered = false;
	await sweep(true);
	if (!covered) canvas.classList.remove('active');
});