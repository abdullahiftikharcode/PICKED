import { extractSourcesFromChatgpt } from "./lib/extractSources.js";
import { dismissChatgptAuthModal } from "./lib/dismissAuthModal.js";
import { extractAssistantMarkdown } from "../../../lib/input/markdown/toMarkdown.js";
import { openSourcesPanel } from "../../../lib/input/sources/openPanel.js";
import { findSourcesButton } from "../../../lib/input/sources/findButton.js";
import { waitForAssistantToFinish } from "../../../lib/input/response/waitForFinish.js";
import type { ProviderConfig } from "../types.js";
import { CHATGPT_URL, resetChatgptPage } from "./lib/pageLifecycle.js";

export const chatgptConfig: ProviderConfig = {
	url: CHATGPT_URL,
	label: "ChatGPT",
	displayName: "ChatGPT",
	waitForResponse: (page) => waitForAssistantToFinish(page, "chatgpt"),
	extractResponse: (page) => extractAssistantMarkdown(page, "chatgpt"),
	beforePromptHook: (page) =>
		dismissChatgptAuthModal(page, { waitForAppearanceMs: 500 }),
	afterTypingHook: (page) =>
		dismissChatgptAuthModal(page, { waitForAppearanceMs: 1500 }),
	beforeSubmitHook: (page) =>
		dismissChatgptAuthModal(page, { waitForAppearanceMs: 1500 }),
	afterSubmitHook: (page) =>
		dismissChatgptAuthModal(page, { waitForAppearanceMs: 1500 }),
	beforeRetryHook: resetChatgptPage,
	extractSources: async (page) => {
		const btn = await Promise.race([
			findSourcesButton(page),
			page.waitForTimeout(4000).then(() => null),
		]);
		if (btn) {
			await openSourcesPanel(page, btn);
			const panelSources = await extractSourcesFromChatgpt(page, btn);
			if (panelSources.length > 0) return panelSources;
		}
		// Guest /uc/ responses may render inline external citation links directly inside the answer block.
		return await page.evaluate(() => {
			const seen = new Set<string>();
			const out: Array<{ url: string; title: string; domain: string; cited_text: string }> = [];
			const root =
				document.querySelector('[data-assistant-markdown-root]') ||
				document.querySelector('section[aria-label="DIL content"]') ||
				document;
			for (const a of Array.from(root.querySelectorAll('a[href^="http"]'))) {
				if (!(a instanceof HTMLAnchorElement)) continue;
				const href = a.href.replace(/#.*$/, "");
				if (!href) continue;
				try {
					const host = new URL(href).hostname;
					if (host.endsWith("chatgpt.com") || host.endsWith("openai.com")) continue;
					if (seen.has(href)) continue;
					seen.add(href);
					out.push({
						url: href,
						title: (a.textContent || host).trim(),
						domain: host.replace(/^www\./, ""),
						cited_text: (a.textContent || "").trim(),
					});
				} catch {}
			}
			return out;
		}, null);
	},
};
