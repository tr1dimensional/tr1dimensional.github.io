// Builds video players, collages and slideshows from the links and images in a review
import { embedVideos } from './youtube';
import { onPage } from './onPage';
import { reducedMotion } from './motion';

onPage(() => {
	if (!document.querySelector('.game-thoughts')) return;
	// Runs first, so videos aren't treated as pictures
	embedVideos();

	const figureFor = (image: HTMLImageElement) => {
		const figure = document.createElement('figure');
		figure.append(image);
		image.title = image.alt;
		return figure;
	};

	// Width divided by height, used to size images within a collage
	const ratio = (image: HTMLImageElement) =>
		(Number(image.getAttribute('width')) || 16) / (Number(image.getAttribute('height')) || 9);

	const makeSlideshow = (images: HTMLImageElement[]) => {
		const show = document.createElement('div');
		show.className = 'slideshow not-content';

		const track = document.createElement('div');
		track.className = 'slides';
		for (const image of images) {
			const slide = document.createElement('figure');
			slide.append(image);
			if (image.alt) {
				const caption = document.createElement('figcaption');
				caption.textContent = image.alt;
				slide.append(caption);
			}
			track.append(slide);
		}

		const current = () => Math.round(track.scrollLeft / track.clientWidth);
		const goTo = (index: number) => {
			const next = (index + images.length) % images.length;
			track.scrollTo({ left: next * track.clientWidth, behavior: reducedMotion() ? 'auto' : 'smooth' });
		};

		const controls = document.createElement('div');
		controls.className = 'controls';
		const counter = document.createElement('span');
		counter.textContent = `1 / ${images.length}`;

		const makeButton = (symbol: string, label: string, step: number) => {
			const button = document.createElement('button');
			button.type = 'button';
			button.textContent = symbol;
			button.setAttribute('aria-label', label);
			button.addEventListener('click', () => goTo(current() + step));
			return button;
		};

		controls.append(
			makeButton('←', 'Previous image', -1),
			counter,
			makeButton('→', 'Next image', 1)
		);

		// Keeps the counter right when swiping as well as clicking
		track.addEventListener('scroll', () => {
			counter.textContent = `${current() + 1} / ${images.length}`;
		});

		show.append(track, controls);
		return show;
	};

	// Each group of images is one row, and images in a row share the same height
	const makeRows = (groups: HTMLImageElement[][]) => {
		const collage = document.createElement('div');
		collage.className = 'collage not-content';
		for (const group of groups) {
			const row = document.createElement('div');
			row.className = 'row';
			for (const image of group) {
				const figure = figureFor(image);
				figure.style.flex = `${ratio(image)} 1 0`;
				row.append(figure);
			}
			collage.append(row);
		}
		return collage;
	};

	// The first image is large, with the others stacked beside it
	const makeFeature = ([first, ...others]: HTMLImageElement[], side: string) => {
		const collage = document.createElement('div');
		collage.className = `collage feature ${side} not-content`;
		const big = figureFor(first);
		big.className = 'big';
		big.style.flex = `${ratio(first)} 1 0`;
		const stack = document.createElement('div');
		stack.className = 'stack';
		stack.style.flex = `${1 / others.reduce((sum, image) => sum + 1 / ratio(image), 0)} 1 0`;
		stack.append(...others.map(figureFor));
		collage.append(...(side === 'big-right' ? [stack, big] : [big, stack]));
		return collage;
	};

	// Puts a caption, like the slideshow ones, under a whole collage
	const withCaption = (collage: HTMLElement, text: string) => {
		if (!text) return collage;
		const figure = document.createElement('figure');
		figure.className = 'captioned-collage not-content';
		const caption = document.createElement('figcaption');
		caption.textContent = text;
		figure.append(collage, caption);
		return figure;
	};

	// Blocks labelled > [!collage] or > [!slideshow]
	document.querySelectorAll('.game-thoughts blockquote').forEach((block) => {
		const first = block.querySelector('p')?.firstChild;
		const label = first?.textContent?.match(/^\s*\[!(collage|slideshow)\]([^\n]*)/i);
		if (!first || !label) return;
		first.textContent = first.textContent!.slice(label[0].length);

		const groups = [...block.querySelectorAll('p')]
			.map((paragraph) => [...paragraph.querySelectorAll('img')])
			.filter((images) => images.length > 0);
		const images = groups.flat();
		if (images.length === 0) return;

		// The label line can hold a layout, a caption, or both: big-left | My caption
		const [, layout, caption] = label[2].trim().match(/^(big-left|big-right)?[\s|]*(.*)$/i)!;
		const option = layout?.toLowerCase();
		if (label[1].toLowerCase() === 'slideshow') {
			block.replaceWith(makeSlideshow(images));
		} else if (option && images.length > 1) {
			block.replaceWith(withCaption(makeFeature(images, option), caption));
		} else {
			block.replaceWith(withCaption(makeRows(groups), caption));
		}
	});

	// Images on consecutive lines, without a label, still become a slideshow
	document.querySelectorAll('.game-thoughts p').forEach((paragraph) => {
		const images = [...paragraph.querySelectorAll('img')];
		const onlyImages =
			[...paragraph.children].every((child) => child.matches('img, br')) &&
			paragraph.textContent?.trim() === '';
		if (images.length > 1 && onlyImages) paragraph.replaceWith(makeSlideshow(images));
	});
});
