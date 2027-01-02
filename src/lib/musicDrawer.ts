// A small player window that can be dragged anywhere and collapsed.
// It keeps playing as you move between reviews and pages.
import { parseYouTube } from './youtube';

// Kept outside <body> so that changing page doesn't reload the player
const player = document.createElement('aside');
player.className = 'music-window';
player.setAttribute('aria-label', 'Favourite track player');
player.hidden = true;
player.innerHTML = `
	<div class="music-bar">
		<button type="button" class="music-handle" aria-label="Move the player (drag, or use the arrow keys)">::</button>
		<span class="music-title"></span>
		<button type="button" class="music-toggle"></button>
		<button type="button" class="music-stop" aria-label="Stop and close the player">[x]</button>
	</div>
	<div class="music-frame"></div>`;
document.documentElement.append(player);

const bar = player.querySelector<HTMLElement>('.music-bar')!;
const handle = player.querySelector<HTMLButtonElement>('.music-handle')!;
const toggle = player.querySelector<HTMLButtonElement>('.music-toggle')!;
const title = player.querySelector('.music-title')!;
const holder = player.querySelector('.music-frame')!;
let loaded = '';

// Where the window sits. Starts in the bottom right and is remembered
let position = { x: Infinity, y: Infinity };
try {
	position = JSON.parse(localStorage.getItem('music-position') ?? '') ?? position;
} catch {}

// Keeps the whole window on screen
function place(x = position.x, y = position.y) {
	if (player.hidden) return;
	const clamp = (value: number, size: number, space: number) =>
		Math.max(8, Math.min(value ?? Infinity, space - size - 8));
	position = {
		x: clamp(x, player.offsetWidth, document.documentElement.clientWidth),
		y: clamp(y, player.offsetHeight, innerHeight),
	};
	player.style.left = `${position.x}px`;
	player.style.top = `${position.y}px`;
}

function remember() {
	try {
		localStorage.setItem('music-position', JSON.stringify(position));
	} catch {}
}

const command = (func: 'playVideo' | 'pauseVideo') =>
	holder
		.querySelector('iframe')
		?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args: [] }), '*');

function setCollapsed(collapsed: boolean) {
	player.classList.toggle('collapsed', collapsed);
	toggle.textContent = collapsed ? '[+]' : '[–]';
	toggle.setAttribute('aria-expanded', String(!collapsed));
	toggle.setAttribute('aria-label', collapsed ? 'Show the player' : 'Hide and pause the player');
	// YouTube doesn't allow playback from a hidden player, so pause while it's collapsed
	command(collapsed ? 'pauseVideo' : 'playVideo');
	place();
}

function play(address: string, game: string, trackName: string) {
	const video = parseYouTube(address);
	if (!video) return void window.open(address, '_blank', 'noopener');

	if (loaded !== address) {
		const frame = document.createElement('iframe');
		frame.title = `Favourite track from ${game}`;
		frame.allow = 'autoplay; encrypted-media';
		frame.referrerPolicy = 'strict-origin-when-cross-origin';
		frame.src = `https://www.youtube-nocookie.com/embed/${video.id}?start=${video.start}&autoplay=1&enablejsapi=1`;
		holder.replaceChildren(frame);
		title.textContent = `♫ ${trackName}`;
		loaded = address;
	}
	player.hidden = false;
	setCollapsed(false);
}

toggle.addEventListener('click', () => setCollapsed(!player.classList.contains('collapsed')));

player.querySelector('.music-stop')!.addEventListener('click', () => {
	holder.replaceChildren();
	loaded = '';
	player.hidden = true;
});

// Dragging by the title bar
let grab: { x: number; y: number } | null = null;
bar.addEventListener('pointerdown', (event) => {
	const button = (event.target as Element).closest('button');
	if (event.button !== 0 || (button && button !== handle)) return;
	grab = { x: event.clientX - position.x, y: event.clientY - position.y };
	bar.setPointerCapture(event.pointerId);
	event.preventDefault();
});
bar.addEventListener('pointermove', (event) => {
	if (grab) place(event.clientX - grab.x, event.clientY - grab.y);
});
for (const type of ['pointerup', 'pointercancel']) {
	bar.addEventListener(type, () => {
		if (grab) remember();
		grab = null;
	});
}

handle.addEventListener('keydown', (event) => {
	const steps: Record<string, [number, number]> = {
		ArrowLeft: [-20, 0],
		ArrowRight: [20, 0],
		ArrowUp: [0, -20],
		ArrowDown: [0, 20],
	};
	const step = steps[event.key];
	if (!step) return;
	event.preventDefault();
	place(position.x + step[0], position.y + step[1]);
	remember();
});

window.addEventListener('resize', () => place());

// Any button with a data-track attribute opens the player
document.addEventListener('click', (event) => {
	const button = (event.target as Element).closest<HTMLElement>('[data-track]');
	if (button) play(button.dataset.track!, button.dataset.title ?? '', button.dataset.track_name ?? '');
});
