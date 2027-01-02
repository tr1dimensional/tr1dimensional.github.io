import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';

const games = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/games' }),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			developer: z.union([z.string(), z.array(z.string())]).nullish(),
			publisher: z.union([z.string(), z.array(z.string())]).nullish(),
			released: z.number().nullish(),
			completion: z.enum(['100%', 'backlog', 'progress', 'complete', 'finished']).nullish(),
			started: z.date().nullish(),
			finished: z.number().nullish(),
			order: z.number().nullish(),
			platform: z.string().nullish(),
			rating: z.number().nullish(),
			rank: z.number().nullish(),
			cover: image().nullish(),
			track: z.url({ protocol: /^https?$/ }).nullish(),
			track_name: z.string().nullish(),

		})
		.refine((data) => data.completion === 'backlog' || data.started, {
			message: 'Add a started date, or set completion to backlog',
			path: ['started'],
		}),
});


const guestbook = defineCollection({
	loader: glob({ pattern: '**/*.md', base: './src/content/guestbook' }),
	schema: z.object({
		name: z.string(),
		date: z.date(),
		link: z.url({ protocol: /^https?$/ }).nullish(),
	}),
});

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
	games,
	guestbook,
};