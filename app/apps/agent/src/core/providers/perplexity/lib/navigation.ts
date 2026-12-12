import type { ProviderConfig } from "../../types.js";
import { resetProviderPage } from "../../_shared/resetProviderPage.js";

const PERPLEXITY_URL = "https://www.perplexity.ai/";

function isPerplexitySearchUrl(rawUrl: string): boolean {
	try {
		const url = new URL(rawUrl);
		const isSearch =
			url.pathname.startsWith("/search/") &&
			url.pathname.length > "/search/".length;
		const isSession =
			url.pathname.startsWith("/session/") &&
			url.pathname.length > "/session/".length;
		return url.hostname.endsWith("perplexity.ai") && (isSearch || isSession);
	} catch {
		return false;
	}
}

export async function waitForPerplexitySearchUrl(
	page: Parameters<ProviderConfig["waitForResponse"]>[0],
	preSubmitUrl: string,
): Promise<boolean | undefined> {
	if (isPerplexitySearchUrl(preSubmitUrl)) {
		return undefined;
	}

	const deadline = Date.now() + 4500;
	while (Date.now() < deadline) {
		const curUrl = await page.getUrl().catch(() => page.url());
		if (isPerplexitySearchUrl(curUrl)) {
			return true;
		}
		await page.waitForTimeout(120);
	}

	return undefined;
}

export async function perplexityPostNavigationHook(
	page: Parameters<NonNullable<ProviderConfig["postNavigationHook"]>>[0],
): Promise<void> {
	const delay = 1000 + Math.floor(Math.random() * 1000);
	await page.waitForTimeout(delay);
}

export async function resetPerplexityPage(
	page: Parameters<ProviderConfig["waitForResponse"]>[0],
): Promise<void> {
	await resetProviderPage(page, "perplexity", PERPLEXITY_URL, {
		postNavigationHook: perplexityPostNavigationHook,
	});
}

export { PERPLEXITY_URL };
