// Turns YouTube and YouTube Music links in reviews into embedded players

// Returns the video ID and start time, or null if this isn't a YouTube video link
export function parseYouTube(address: string) {
	try {
		const url = new URL(address);
		const host = url.hostname.replace(/^(www|m|music)\./, '');
		let id: string | null | undefined = null;
		if (host === 'youtu.be') {
			id = url.pathname.slice(1);
		} else if (host === 'youtube.com') {
			id = url.searchParams.get('v') ?? url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
		}
		if (!id || !/^[\w-]{11}$/.test(id)) return null;

		// Accepts times written as 90, 90s or 1m30s
		const time = url.searchParams.get('t') ?? url.searchParams.get('start') ?? '';
		const parts = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
		const start = parts
			? Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0)
			: 0;
		return { id, start };
	} catch {
		return null;
	}
}

// A paragraph holding nothing but this element
const isAlone = (element: Element) =>
	element.parentElement?.tagName === 'P' &&
	element.parentElement.children.length === 1 &&
	element.parentElement.textContent?.trim() === element.textContent?.trim();

function replaceWithPlayer(element: Element, address: string, caption: string) {
	const figure = document.createElement('figure');
	figure.className = 'video not-content';
	const player = document.createElement('div');
	player.className = 'yt-player';
	player.dataset.youtube = address;
	figure.append(player);
	if (caption) {
		const text = document.createElement('figcaption');
		text.textContent = caption;
		figure.append(text);
	}
	(isAlone(element) ? element.parentElement! : element).replaceWith(figure);
}

// Players only exist in the review being read, so switching games stops playback
function syncPlayers(review: Element) {
	const active = review.classList.contains('active');
	review.querySelectorAll<HTMLElement>('.yt-player').forEach((player) => {
		if (!active) return player.replaceChildren();
		const video = parseYouTube(player.dataset.youtube!);
		if (!video || player.firstChild) return;

		const frame = document.createElement('iframe');
		frame.title = 'YouTube video player';
		frame.allow = 'encrypted-media; picture-in-picture; fullscreen';
		frame.referrerPolicy = 'strict-origin-when-cross-origin';
		frame.src = `https://www.youtube-nocookie.com/embed/${video.id}?start=${video.start}`;
		player.append(frame);
	});
}

export function embedVideos() {
	// Written as ![caption](link), which also previews in Obsidian
	document.querySelectorAll<HTMLImageElement>('.game-thoughts img').forEach((image) => {
		const address = image.getAttribute('src') ?? '';
		if (parseYouTube(address)) replaceWithPlayer(image, address, image.alt);
	});

	// A link on a line of its own
	document.querySelectorAll<HTMLAnchorElement>('.game-thoughts p > a').forEach((link) => {
		if (!isAlone(link) || !parseYouTube(link.href)) return;
		const text = link.textContent?.trim() ?? '';
		replaceWithPlayer(link, link.href, /^(https?:|www\.)/.test(text) ? '' : text);
	});

	document.querySelectorAll('.game-thoughts').forEach((review) => {
		syncPlayers(review);
		new MutationObserver(() => syncPlayers(review)).observe(review, { attributeFilter: ['class'] });
	});
}
