// Picks two colours from the selected game's cover art, in the browser

// Converts a pixel to hue (0-360), saturation and lightness (0-1)
function toHsl(r: number, g: number, b: number) {
	r /= 255;
	g /= 255;
	b /= 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const l = (max + min) / 2;
	const d = max - min;
	if (d === 0) return { h: 0, s: 0, l };
	const s = d / (1 - Math.abs(2 * l - 1));
	const h = max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return { h: (h * 60) % 360, s, l };
}

function pickColours(image: HTMLImageElement): [string, string] {
	const grey = 'hsl(220 8% 55%)';
	const canvas = document.createElement('canvas');
	canvas.width = 24;
	canvas.height = 36;
	const context = canvas.getContext('2d');
	if (!context) return [grey, grey];
	context.drawImage(image, 0, 0, 24, 36);
	const pixels = context.getImageData(0, 0, 24, 36).data;

	// Group pixels into 12 hue ranges. Vivid pixels count for more
	const groups = Array.from({ length: 12 }, (_, index) => ({ index, score: 0, x: 0, y: 0, s: 0 }));
	for (let i = 0; i < pixels.length; i += 4) {
		const { h, s, l } = toHsl(pixels[i], pixels[i + 1], pixels[i + 2]);
		const weight = s * (1 - Math.abs(2 * l - 1));
		const group = groups[Math.floor(h / 30) % 12];
		group.score += weight;
		group.x += Math.cos((h * Math.PI) / 180) * weight;
		group.y += Math.sin((h * Math.PI) / 180) * weight;
		group.s += s * weight;
	}

	const ranked = [...groups].sort((a, b) => b.score - a.score);
	const first = ranked[0];
	// A black and white cover gets a neutral grey
	if (first.score < 10) return [grey, grey];

	// The second colour must look clearly different from the first
	const second =
		ranked.find((group) => {
			const apart = Math.abs(group.index - first.index);
			return Math.min(apart, 12 - apart) >= 2 && group.score > first.score * 0.15;
		}) ?? first;

	const colour = (group: typeof first) => {
		const hue = (Math.atan2(group.y, group.x) * 180) / Math.PI;
		const saturation = Math.min(Math.max((group.s / group.score) * 100, 40), 85);
		return `hsl(${Math.round((hue + 360) % 360)} ${Math.round(saturation)}% 55%)`;
	};
	return [colour(first), colour(second)];
}

// Sets --cover-1 and --cover-2 on the page whenever a different game is selected
export function watchCoverColours(signal: AbortSignal) {
	const list = document.querySelector('.game-list');
	if (!list) return;
	let current: HTMLImageElement | null = null;

	const update = async () => {
		const image = list.querySelector<HTMLImageElement>('[data-game-id].active img');
		if (image === current) return;
		current = image;

		let colours: [string, string] = ['transparent', 'transparent'];
		if (image) {
			image.loading = 'eager';
			try {
				await image.decode();
				colours = pickColours(image);
			} catch {
				// Leave the background plain if the image can't be read
			}
		}
		// Ignore this result if another game has been clicked in the meantime
		if (image !== current) return;
		colours.forEach((value, i) => document.documentElement.style.setProperty(`--cover-${i + 1}`, value));
		// Tells lib/ascii.ts to redraw with the new colours
		document.dispatchEvent(new CustomEvent('ascii:repaint'));
	};

	const watcher = new MutationObserver(update);
	watcher.observe(list, { subtree: true, attributeFilter: ['class'] });
	signal.addEventListener('abort', () => watcher.disconnect());
	update();
}
