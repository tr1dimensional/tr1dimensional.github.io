// The motion switch in the header. The choice is remembered, and until one is made
// the device's "reduce motion" setting is followed (see ThemeProvider.astro).
//
// CSS:     :root[data-motion='reduced'] ...
// Scripts: reducedMotion()

export const reducedMotion = () => document.documentElement.dataset.motion === 'reduced';

function show() {
	document.querySelectorAll('.motion-toggle').forEach((button) => {
		button.setAttribute('aria-pressed', String(reducedMotion()));
	});
}

// Listens on the whole document, so it keeps working after page changes
document.addEventListener('click', (event) => {
	if (!(event.target as Element).closest('.motion-toggle')) return;
	const choice = reducedMotion() ? 'full' : 'reduced';
	document.documentElement.dataset.motion = choice;
	try {
		localStorage.setItem('motion', choice);
	} catch {}
	show();
	document.dispatchEvent(new CustomEvent('ascii:repaint'));
});

document.addEventListener('astro:page-load', show);
