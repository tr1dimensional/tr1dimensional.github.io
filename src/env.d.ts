// Tells the editor that Starlight's built-in components exist
declare module 'virtual:starlight/components/*' {
	const Component: (props: Record<string, unknown>) => any;
	export default Component;
}