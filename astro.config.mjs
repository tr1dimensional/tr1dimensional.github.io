// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

// https://astro.build/config
export default defineConfig({
	site: 'https://tr1dimensional.github.io',
	integrations: [
		starlight({
			title: 'TriDimensional',
			logo: {
				light: './src/assets/Logo.png', // shown in light mode (use a dark logo)
				dark: './src/assets/LogoWhite.png',   // shown in dark mode (use a light logo)
				replacesTitle: true,
			},
			favicon: '/LogoWhite.png',
			// Removes the "On this page" contents list
			tableOfContents: false,
			// Removes the left sidebar
			routeMiddleware: './src/routeData.ts',
			components: {
				Header: './src/components/Header.astro',
				Footer: './src/components/Footer.astro',
				Head: './src/components/Head.astro',
				ThemeProvider: './src/components/ThemeProvider.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			customCss: ['@fontsource-variable/inter', '@fontsource-variable/space-grotesk', './src/styles/custom.css',
				'./src/styles/effects.css', './src/styles/ascii.css'
			],
		}),
	],
});
