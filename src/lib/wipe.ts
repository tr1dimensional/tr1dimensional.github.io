// A diagonal band sweeps from the top left to the bottom right: its front edge
// blanks the screen, then its back edge reveals the new page.
// The lines inside it turn as each edge passes them.

const DURATION = 600; // milliseconds for each half
const LANE = 4; // thickness of the coloured edge
const CELL = 50; // spacing of the lines
const OPACITY = 0.95; // background behind the lines: 0 is see-through, 1 is solid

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

// Fills the part of the screen before (or after) the 45 degree line x + y = edge
function region(edge: number, after: boolean, colour: string) {
	const far = (innerWidth + innerHeight) * 2;
	context.beginPath();
	context.moveTo(edge, 0);
	if (after) {
		context.lineTo(far, 0);
		context.lineTo(far, far);
		context.lineTo(0, far);
	} else {
		context.lineTo(0, 0);
	}
	context.lineTo(0, edge);
	context.closePath();
	context.fillStyle = colour;
	context.fill();
}

function draw(revealing: boolean, progress: number) {
	const width = innerWidth;
	const height = innerHeight;
	const size = width + height;
	const edge = ease(progress) * (size + LANE);

	const styles = getComputedStyle(document.documentElement);
	const colour = (name: string) => styles.getPropertyValue(name).trim();

	context.clearRect(0, 0, width, height);
	context.save();
	region(revealing ? edge - LANE : edge, revealing, colour('--sl-color-text-accent'));
	const blank = revealing ? edge : edge - LANE;
	// Removes the accent colour from the blank part, so it can't show through
	context.globalCompositeOperation = 'destination-out';
	region(blank, revealing, '#000');
	context.globalCompositeOperation = 'source-over';
	context.globalAlpha = OPACITY;
	region(blank, revealing, colour('--sl-color-black'));
	context.globalAlpha = 1;
	context.clip(); // lines only appear on the blank part

	context.fillStyle = colour('--sl-color-gray-4');
	context.font = '18px ui-monospace, Consolas, monospace';
	context.textAlign = 'center';
	context.textBaseline = 'middle';
	const ratio = devicePixelRatio || 1;

	for (let y = CELL / 2; y < height; y += CELL) {
		for (let x = CELL / 2; x < width; x += CELL) {
			const position = (x + y) / size; // 0 at the top left, 1 at the bottom right
			const first = revealing ? 1 : ease((edge / size - position) * 2.5);
			const second = revealing ? ease((edge / size - position) * 2.5) : 0;
			// Starts across the swipe, turns to point along it, then turns past it
			const angle = Math.PI * (0.75 - 0.5 * first - 0.5 * second);
			context.setTransform(ratio, 0, 0, ratio, x * ratio, y * ratio);
			context.rotate(angle);
			context.fillText('*', 0, 0);
		}
	}
	context.restore();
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
	canvas.classList.add('active');
}

document.addEventListener('astro:before-preparation', (event) => {
	if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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