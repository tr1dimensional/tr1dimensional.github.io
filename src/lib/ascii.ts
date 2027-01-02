// Draws an ASCII background behind any element that asks for one:
//
//   <div data-ascii="waves">...</div>
//
// data-ascii          wash (glow from the top corners), waves, ring (spinning), image
// data-ascii-colour   CSS variable names, e.g. "--cover-1 --cover-2"
// data-ascii-strength how visible, 0 to 1 (default 0.3)
// data-ascii-src      for "image": picture addresses, separated by |
// data-ascii-size     size of the characters in pixels (default 13)
// data-ascii-animate  add this to make a still pattern (wash) drift gently
//
// Nothing moves while the motion switch in the header is off
//
// To add a new pattern, add a function to `patterns` below.
import { onPage } from './onPage';
import { reducedMotion } from './motion';

const RAMP = ['.', '·', ':', '-', '=', '+', '*', '#', '/', 'x', '•'];
// Used for pictures: ordered from least to most ink
const SHADES = ':-=+*%#@';

interface Grid {
	context: CanvasRenderingContext2D;
	width: number;
	height: number;
	cellX: number;
	cellY: number;
	colours: string[];
	strength: number;
	time: number; // seconds
	images: HTMLImageElement[];
	from: number; // only this slice of the box needs drawing, in pixels
	to: number;
}

// Draws one character. `level` is 0 (faint) to 1 (dense)
function put(grid: Grid, x: number, y: number, level: number, colour: string, alpha = 1) {
	const index = Math.min(Math.floor(level * RAMP.length), RAMP.length - 1);
	grid.context.fillStyle = colour;
	grid.context.globalAlpha = grid.strength * alpha;
	grid.context.fillText(RAMP[Math.max(index, 0)], x, y);
}

// Calls `draw` for every character position
function cells(grid: Grid, draw: (x: number, y: number, column: number, row: number) => void) {
	const first = Math.max(Math.floor(grid.from / grid.cellY), 0);
	for (let row = first, y = (first + 0.5) * grid.cellY; y < grid.to; row++, y += grid.cellY) {
		for (let column = 0, x = grid.cellX / 2; x < grid.width; column++, x += grid.cellX) {
			draw(x, y, column, row);
		}
	}
}

// A repeatable "random" number for each character position
const noise = (x: number, y: number) => {
	const value = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
	return value - Math.floor(value);
};

const patterns: Record<string, { animated?: boolean; draw: (grid: Grid) => void }> = {
	wash: {
		draw(grid) {
			const { width, colours, time } = grid;
			cells(grid, (x, y, column, row) => {
				const left = 1 - Math.hypot(x / width, y / 520);
				const right = 1 - Math.hypot((width - x) / (width * 0.8), y / 420);
				const density = Math.max(left, right, 0.12);
				const random = noise(column, row);
				if (random > density + 0.25) return;
				const colour = colours[left >= right ? 0 : colours.length - 1];
				// Each character swells and fades at its own moment (time is 0 when still)
				const drift = time ? Math.sin(time * 0.9 + random * 40 + (column + row) * 0.15) : 0;
				const level = density * 0.85 + random * 0.15 + drift * 0.12;
				put(grid, x, y, level, colour, (0.55 + 0.45 * density) * (1 + drift * 0.25));
			});
		},
	},
	waves: {
		animated: true,
		draw(grid) {
			const { time, colours } = grid;
			cells(grid, (x, y, column, row) => {
				const value =
					(Math.sin(column * 0.22 + time) + Math.sin(row * 0.55 - time * 0.7 + column * 0.08)) / 2;
				// Stronger towards the bottom, so text at the top stays clear
				if (value > 0) put(grid, x, y, value, colours[row % colours.length], y / grid.height);
			});
		},
	},
	ring: {
		animated: true,
		draw(grid) {
			const { width, height, cellX, cellY, time, colours } = grid;
			const size = Math.min(width, height) * 0.33;
			const tilt = 0.9 + Math.sin(time * 0.4) * 0.5;
			const spin = time * 0.6;
			// Only the nearest point of the ring is kept in each character position
			const nearest = new Map<string, [number, number]>();
			for (let around = 0; around < 6.28; around += 0.05) {
				for (let tube = 0; tube < 6.28; tube += 0.2) {
					const radius = 1 + 0.4 * Math.cos(tube);
					const px = radius * Math.cos(around);
					const py = radius * Math.sin(around);
					const pz = 0.4 * Math.sin(tube);
					const ty = py * Math.cos(tilt) - pz * Math.sin(tilt);
					const depth = py * Math.sin(tilt) + pz * Math.cos(tilt);
					const sx = px * Math.cos(spin) - ty * Math.sin(spin);
					const sy = px * Math.sin(spin) + ty * Math.cos(spin);
					const key = `${Math.round((width / 2 + sx * size) / cellX)},${Math.round((height / 2 + sy * size) / cellY)}`;
					if (depth > (nearest.get(key)?.[0] ?? -Infinity)) {
						nearest.set(key, [depth, (depth + 1.4) / 2.8]);
					}
				}
			}
			for (const [key, [, level]] of nearest) {
				const [column, row] = key.split(',').map(Number);
				put(grid, column * cellX, row * cellY, level, colours[0]);
			}
		},
	},
	// Turns pictures into characters in their own colours, side by side
	image: {
		draw(grid) {
			const { context, width, height, cellX, cellY, images } = grid;
			if (!images.length) return;
			const columns = Math.ceil(width / cellX);
			const rows = Math.ceil(height / cellY);
			const sample = document.createElement('canvas');
			sample.width = columns;
			sample.height = rows;
			const picture = sample.getContext('2d', { willReadFrequently: true })!;
			const slot = columns / images.length;
			images.forEach((image, i) => {
				// Fill the slot without stretching the picture
				const ratio = (image.width / image.height) * (cellY / cellX);
				const w = Math.max(slot, rows * ratio);
				picture.save();
				picture.beginPath();
				picture.rect(i * slot, 0, images.length > 1 ? slot - 2 : slot, rows); // a gap between pictures
				picture.clip();
				picture.drawImage(image, i * slot + (slot - w) / 2, (rows - w / ratio) / 2, w, w / ratio);
				picture.restore();
			});
			const pixels = picture.getImageData(0, 0, columns, rows).data;
			cells(grid, (x, y, column, row) => {
				const at = (row * columns + column) * 4;
				const [r, g, b, a] = pixels.slice(at, at + 4);
				if (!a) return;
				const light = (0.3 * r + 0.6 * g + 0.1 * b) / 255;
				// Heavier characters and brighter colours, so pictures read on a dark page
				const index = Math.min(Math.floor(Math.sqrt(light) * SHADES.length), SHADES.length - 1);
				context.fillStyle = `rgb(${r * 1.35} ${g * 1.35} ${b * 1.35})`;
				context.globalAlpha = grid.strength;
				context.fillText(SHADES[index], x, y);
			});
		},
	},
};

function attach(element: HTMLElement, signal: AbortSignal) {
	const pattern = patterns[element.dataset.ascii ?? ''];
	if (!pattern) return;

	// A canvas is a picture, so its characters can't be selected or clicked
	const canvas = document.createElement('canvas');
	canvas.className = 'ascii-canvas';
	canvas.setAttribute('aria-hidden', 'true');
	element.prepend(canvas);
	const context = canvas.getContext('2d')!;
	const size = Number(element.dataset.asciiSize ?? 13);
	const names = (element.dataset.asciiColour ?? '--sl-color-gray-3').split(' ');
	const images: HTMLImageElement[] = [];

	// `partial` redraws only what is on screen, which keeps long boxes cheap
	const draw = (time = 0, partial = false) => {
		const width = element.clientWidth;
		const height = Math.min(element.clientHeight, 8000);
		if (!width || !height) return;
		const ratio = Math.min(devicePixelRatio || 1, 2);
		if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
			canvas.width = Math.round(width * ratio);
			canvas.height = Math.round(height * ratio);
			canvas.style.width = `${width}px`;
			canvas.style.height = `${height}px`;
		}
		const styles = getComputedStyle(element);
		const colours = names
			.map((name) => styles.getPropertyValue(name).trim())
			.filter((colour) => colour && colour !== 'transparent');
		context.setTransform(ratio, 0, 0, ratio, 0, 0);
		// Resizing a canvas wipes it, so then everything must be drawn
		const box = element.getBoundingClientRect();
		const from = partial ? Math.max(-box.top - 300, 0) : 0;
		const to = partial ? Math.min(innerHeight - box.top + 300, height) : height;
		// Start and end on whole rows, so no character is cut in half
		const row = size * 1.2;
		const top = Math.floor(from / row) * row;
		const bottom = Math.min(Math.ceil(to / row) * row, height);
		context.clearRect(0, top, width, bottom - top);
		if (!colours.length) return;
		context.font = `${size}px ${styles.getPropertyValue('--sl-font-mono')}`;
		context.textAlign = 'center';
		context.textBaseline = 'middle';
		pattern.draw({
			context,
			width,
			height,
			cellX: size * 0.8,
			cellY: size * 1.2,
			colours,
			strength: Number(element.dataset.asciiStrength ?? 0.3),
			time,
			images,
			from: top,
			to: bottom,
		});
	};

	const resizing = new ResizeObserver(() => draw());
	resizing.observe(element);
	document.addEventListener('ascii:repaint', () => draw(), { signal });
	document.fonts.ready.then(() => draw());
	signal.addEventListener('abort', () => resizing.disconnect());

	const addresses = element.dataset.asciiSrc?.split('|') ?? [];
	const loaded: HTMLImageElement[] = [];
	addresses.forEach((address, i) => {
		const image = new Image();
		image.src = address;
		image.decode().then(
			() => {
				loaded[i] = image;
				images.splice(0, images.length, ...loaded.filter(Boolean));
				draw();
			},
			() => {}, // A missing picture is simply left out
		);
	});

	// Animated boxes only run while on screen, about 12 times a second
	// (drifting ones about 6 times, as they change more slowly)
	const drifting = element.hasAttribute('data-ascii-animate');
	if (!pattern.animated && !drifting) return;
	const interval = pattern.animated ? 80 : 160;
	let visible = false;
	let last = 0;
	let frame = 0;
	const watcher = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
	watcher.observe(element);
	const tick = (now: number) => {
		if (visible && !reducedMotion() && now - last > interval) {
			last = now;
			draw(now / 1000, true);
		}
		frame = requestAnimationFrame(tick);
	};
	frame = requestAnimationFrame(tick);
	signal.addEventListener('abort', () => {
		cancelAnimationFrame(frame);
		watcher.disconnect();
	});
}

onPage((signal) => {
	document.querySelectorAll<HTMLElement>('[data-ascii]').forEach((element) => attach(element, signal));
});
