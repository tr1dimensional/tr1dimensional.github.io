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
			// Replaces the standard header with our own
			components: {
				Header: './src/components/Header.astro',
				Footer: './src/components/Footer.astro',
			},
			customCss: ['@fontsource-variable/inter', '@fontsource-variable/space-grotesk', './src/styles/custom.css'],
		}),
	],
});
