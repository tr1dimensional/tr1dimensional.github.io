import { getCollection, type CollectionEntry } from 'astro:content';

export type Game = CollectionEntry<'games'>;

// Returns the newest year first, with each year's games in the order you started them
export async function getGamesByYear() {
	const games = await getCollection('games');
	games.sort((a, b) => a.data.started.getTime() - b.data.started.getTime());

	const years = new Map<number, Game[]>();
	for (const game of games) {
		const year = game.data.started.getUTCFullYear();
		years.set(year, [...(years.get(year) ?? []), game]);
	}
	return [...years].sort(([a], [b]) => b - a);
}
