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
			completion: z.enum(['100%', 'completed']).nullish(),
			started: z.date(),
			platform: z.string().nullish(),
			rating: z.number().nullish(),
			cover: image().nullish(),
		}),
});

export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
	games,
	
};
