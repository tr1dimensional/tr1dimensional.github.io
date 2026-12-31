import { getCollection, type CollectionEntry } from 'astro:content';

// This year and everything before it share one section
export const OLDEST_YEAR = 2022;

export type Game = CollectionEntry<'games'>;

// A game that definitely has a start date
export type StartedGame = Game & { data: { started: Date } };

const isStarted = (game: Game): game is StartedGame =>
	game.data.completion !== 'backlog' && game.data.started instanceof Date;

// Returns the newest year first, with each year's games in the order you started them
export async function getGamesByYear() {
	const games = (await getCollection('games')).filter(isStarted);
	// Lowest number first. Games without a number go last, alphabetically
	games.sort(
		(a, b) =>
			(a.data.order ?? Infinity) - (b.data.order ?? Infinity) ||
			a.data.title.localeCompare(b.data.title)
	);

	const years = new Map<number, StartedGame[]>();
	for (const game of games) {
		// Use the finished year if there is one, otherwise the year you started
		const year = Math.max(game.data.finished ?? game.data.started.getUTCFullYear(), OLDEST_YEAR);
		years.set(year, [...(years.get(year) ?? []), game]);
	}
	return [...years].sort(([a], [b]) => b - a);
}

// Games I haven't started yet, in alphabetical order
export async function getBacklog() {
	const games = await getCollection('games', ({ data }) => data.completion === 'backlog');
	return games.sort((a, b) => a.data.title.localeCompare(b.data.title));
}

export async function getFavourites() {
	const games = await getCollection('games', ({ data }) => data.rank === 1);
	return games.sort((a, b) => a.data.title.localeCompare(b.data.title));
}

// The address of a game's review. Backlog games don't have one yet
export function gameUrl(game: Game) {
	if (!isStarted(game)) return undefined;
	const year = Math.max(game.data.finished ?? game.data.started.getUTCFullYear(), OLDEST_YEAR);
	return `/games/${year}/#${game.id}`;
}