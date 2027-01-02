# TriDimensional

My website: https://tr1dimensional.github.io/ (built with Astro and Starlight).

## Commands

| Command           | Action                               |
| ----------------- | ------------------------------------ |
| `npm install`     | Install dependencies                 |
| `npm run dev`     | Preview while editing                |
| `npm run build`   | Build the site into `dist/`          |

## Where to change things

| What                               | File                                   |
| ---------------------------------- | -------------------------------------- |
| Colours (background, header, text) and fonts | `src/styles/theme.css`       |
| Home page words and boxes          | `src/components/Home.astro`            |
| Header links                       | `src/components/Header.astro`          |
| Page wipe speed, opacity, cell size | `src/lib/wipe.ts`                      |
| ASCII background patterns          | `src/lib/ascii.ts`                     |
| Reviews                            | `src/content/games/*.md`               |

## Layout of `src`

- `pages/`, `components/`: what is on each page
- `lib/`: scripts that run in the browser, plus `games.ts` for reading the reviews
- `styles/`: `theme` (colours, fonts), `base` (text, header, wipe), `boxes`, `covers`,
  `player`, and `reviews` + `media` for the year pages

## Boxes and ASCII backgrounds (any page)

```astro
<div class="box">A dashed box</div>

<div class="box" data-ascii="waves" data-ascii-colour="--sl-color-text-accent">
	A box with a moving background
</div>
```

Patterns: `wash`, `waves`, `ring`, `image` (with `data-ascii-src="/picture.png"`).
Optional: `data-ascii-strength` (0 to 1), `data-ascii-size` (pixels) and
`data-ascii-animate` (makes a `wash` drift gently).

The header's motion switch stops all CSS animation. New scripts that animate should
check `reducedMotion()` from `src/lib/motion.ts`.

In `.astro` files there is also `<Panel title="..." ascii="waves">`, a box with a title.
