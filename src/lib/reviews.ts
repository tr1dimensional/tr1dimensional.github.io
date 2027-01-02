// The year pages: picking a review from the covers, and sizing the sidebar
import { onPage } from './onPage';
import { reducedMotion } from './motion';
import { watchCoverColours } from './coverColours';

onPage((signal) => {
	if (!document.querySelector('.game-layout')) return;
	watchCoverColours(signal);

	// Retrieve the sidebar, game covers and review articles
	const sidebar = document.querySelector<HTMLElement>('.game-sidebar');
	const reviews = document.querySelectorAll<HTMLElement>('.game-thoughts');
	const links = document.querySelectorAll<HTMLAnchorElement>('[data-game-id]');

	// Extract and decode the game ID from a URL fragment
	function getIdFromHash(hash: string): string {
		try {
			return decodeURIComponent(hash.replace(/^#/, ''));
		} catch {
			return hash.replace(/^#/, '');
		}
	}

	const layout = document.querySelector<HTMLElement>('.game-layout')!;
	const narrowScreen = window.matchMedia('(max-width: 60rem)');

	// Choose the number of columns that gives the largest covers
	// while still fitting every game in the window
	function fitCovers() {
		if (!sidebar) return;
		sidebar.classList.remove('scrolls');
		if (narrowScreen.matches) return;

		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
		const gap = 0.4 * rem;
		const smallest = 3 * rem; // Covers never shrink below this
		const largest = 8 * rem;
		const coverRatio = 264 / 374; // Width divided by height

		const top = layout.getBoundingClientRect().top + window.scrollY;
		const height = window.innerHeight - top - 2 * rem;
		const maxWidth = Math.min(layout.clientWidth * 0.36, 30 * rem);

		let columns = 2;
		let width = 0;
		for (let c = 2; c <= 3; c++) {
			const rows = Math.ceil(links.length / c);
			const size = Math.min(
				(maxWidth - (c - 1) * gap) / c,
				((height - (rows - 1) * gap) / rows) * coverRatio,
				largest,
			);
			if (size > width + 0.5) {
				columns = c;
				width = size;
			}
		}

		// Too many games for this window: keep them legible and allow scrolling
		if (width < smallest) {
			width = smallest;
			columns = 3;
			sidebar.classList.add('scrolls');
		}

		layout.style.setProperty('--columns', String(columns));
		layout.style.setProperty('--cover-width', `${Math.floor(width)}px`);
	}

	fitCovers();
	window.addEventListener('resize', fitCovers, { signal });
	document.fonts.ready.then(fitCovers);

	// Return the main webpage to the top
	function scrollPageToTop() {

		window.scrollTo({
			top: 0,
			behavior: reducedMotion() ? 'auto' : 'smooth',
		});
	}

	// Scroll the sidebar to keep the selected cover visible.
	// Works vertically on desktop and horizontally on mobile.
	function scrollSidebarToLink(link: HTMLAnchorElement) {
		if (!sidebar) return;

		const sidebarRect = sidebar.getBoundingClientRect();
		const linkRect = link.getBoundingClientRect();

		const topDelta =
			linkRect.top < sidebarRect.top
				? linkRect.top - sidebarRect.top
				: linkRect.bottom > sidebarRect.bottom
					? linkRect.bottom - sidebarRect.bottom
					: 0;

		const leftDelta =
			linkRect.left < sidebarRect.left
				? linkRect.left - sidebarRect.left
				: linkRect.right > sidebarRect.right
					? linkRect.right - sidebarRect.right
					: 0;

		if (topDelta !== 0 || leftDelta !== 0) {

			sidebar.scrollBy({
				top: topDelta,
				left: leftDelta,
				behavior: reducedMotion() ? 'auto' : 'smooth',
			});
		}
	}

	// Display the selected review and update the active cover
	function selectReview(id: string, scroll = true) {
		const selected = Array.from(reviews).find((review) => review.id === id);

		if (!selected) return;

		// CSS handles the fade transition between reviews
		reviews.forEach((review) => {
			review.classList.toggle('active', review === selected);
		});

		// Update the selected cover and accessibility attributes
		let selectedLink: HTMLAnchorElement | undefined;

		links.forEach((link) => {
			const active = link.dataset.gameId === id;

			link.classList.toggle('active', active);

			if (active) {
				link.setAttribute('aria-current', 'true');
				selectedLink = link;
			} else {
				link.removeAttribute('aria-current');
			}
		});

		// Automatically scroll the sidebar when necessary
		if (scroll && selectedLink) {
			scrollSidebarToLink(selectedLink);
		}
	}

	// Handle clicks on game covers
	sidebar?.addEventListener('click', (event) => {
		if (!(event.target instanceof Element)) return;

		const link = event.target.closest<HTMLAnchorElement>('[data-game-id]');

		if (!link) return;

		// Preserve normal browser behaviour for modified clicks
		if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
			return;

		event.preventDefault();

		// Retrieve the game ID independently of the link destination
		const id = link.dataset.gameId;

		if (!id) return;

		// Update the URL without reloading the page
		// Keeping history.state lets the Back button work with page transitions
		history.pushState(history.state, '', `#${encodeURIComponent(id)}`);

		// Display the selected review
		selectReview(id);

		// Return the main webpage to the top
		scrollPageToTop();
	});

	// Support browser back and forward navigation
	window.addEventListener(
		'popstate',
		() => {
			const id = getIdFromHash(window.location.hash);

			// Check that the URL contains a valid game ID
			const validId = Array.from(reviews).some((review) => review.id === id);

			// Display the appropriate review
			selectReview(validId ? id : (reviews[0]?.id ?? ''), true);

			// Return the main webpage to the top
			scrollPageToTop();
		},
		{ signal },
	);

	// Display the requested review when opening a direct link.
	// Otherwise, display the first game by default.
	const initialId = getIdFromHash(window.location.hash);
	const initialReview = Array.from(reviews).some((review) => review.id === initialId);

	if (initialReview) {
		selectReview(initialId, true);
		scrollPageToTop();
	} else if (reviews.length > 0) {
		selectReview(reviews[0].id, false);
	}
});
