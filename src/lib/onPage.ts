// Runs `setup` on first load and again after every page change.
// The signal is aborted when you leave the page, which removes any listeners given it
export function onPage(setup: (signal: AbortSignal) => void) {
	document.addEventListener('astro:page-load', () => {
		const leaving = new AbortController();
		document.addEventListener('astro:before-swap', () => leaving.abort(), { once: true });
		setup(leaving.signal);
	});
}
