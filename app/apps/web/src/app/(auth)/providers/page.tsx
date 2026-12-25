import { ProvidersScreen } from "@/components/providers-screen";
import { env } from "@/env";
import { getPostProvidersContinuePath } from "@/lib/auth/redirect";
import { redirectInLocalMode } from "@/lib/picked/local-redirect";
import { resolveAppMode } from "@picked/types";

export default async function ProvidersPage({
	searchParams,
}: {
	searchParams?: Promise<{ next?: string; onboarding?: string }>;
}) {
	// Local mode signs in to the AI apps from Setup & monitoring; this page needs the database.
	redirectInLocalMode("/monitoring");
	let workspace = null;
	try {
		// Loaded here, after the local-mode redirect: the workspace module needs the database.
		const { getWorkspace } = await import("@/lib/workspace/getWorkspace");
		workspace = await getWorkspace();
	} catch {
		workspace = null;
	}
	const params = await searchParams;
	const showOnboardingActions = params?.onboarding === "1";
	const nextHref = showOnboardingActions
		? getPostProvidersContinuePath({
				rawNext: params?.next,
				workspaceId: workspace?.id ?? null,
			})
		: null;
	const appMode = resolveAppMode(env.NEXT_PUBLIC_PICKED_APP_MODE);
	const isSelfHost = appMode === "self-host";

	return (
		<ProvidersScreen
			description={isSelfHost ? null : undefined}
			nextHref={nextHref}
			showSetupNotice
			showOnboardingActions={showOnboardingActions}
			workspaceId={workspace?.id ?? null}
			watchForExternalUpdates={isSelfHost}
		/>
	);
}
