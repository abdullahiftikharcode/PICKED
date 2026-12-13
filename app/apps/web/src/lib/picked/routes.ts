/** Prefixes internal dashboard paths with `basePath` (e.g. `/demo/overview`) safely in both Server and Client Components. */
export function withWorkspaceBase(basePath: string, href: string): string {
	if (!basePath || !href.startsWith("/")) return href;
	if (href === basePath || href.startsWith(`${basePath}/`)) return href;
	return `${basePath}${href}`;
}
