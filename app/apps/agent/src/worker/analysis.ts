import { analysePromptsForWorkspace } from "@picked/services";
import { toErrorMessage } from "@picked/errors";
import type { Provider } from "@picked/types";
import { createProviderLogger } from "@picked/utils";

export function runAnalysisInBackground(args: {
	workspaceId: string;
	userId: string;
	provider: Provider;
	jobGroupId: string;
}): void {
	const { workspaceId, provider, jobGroupId } = args;
	const plog = createProviderLogger(provider);
	void (async () => {
		try {
			plog.log(`done for job group ${jobGroupId}, starting analysis in background...`);
			await analysePromptsForWorkspace({
				workspaceId,
				analyzeAll: true,
			});
			plog.success(`Background analysis completed for job group ${jobGroupId}`);
		} catch (err) {
			plog.error(
				`Background analysis failed for job group ${jobGroupId}:`,
				toErrorMessage(err),
			);
		}
	})();
}
