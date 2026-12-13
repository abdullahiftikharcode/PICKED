import { loadUserBundle, readUserStageChecks } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { MonitoringClient } from "./_components/monitoring-client";

export const dynamic = "force-dynamic";

export default async function MonitoringPage() {
	const sessionUser = await getPickedSession();
	const bundle = loadUserBundle(sessionUser);
	const stageChecks = readUserStageChecks(sessionUser);
	return (
		<MonitoringClient
			initialBusiness={bundle.business}
			initialPersona={bundle.personas[0] ?? null}
			initialQueries={bundle.queries}
			initialStageChecks={stageChecks}
			initialAuditSummary={{
				generatedAt: bundle.generatedAt,
				aiVisibilityPct: bundle.overview.aiVisibilityPct,
				recommendedCount: bundle.overview.recommendedCount,
				totalQueries: bundle.overview.totalQueries,
			}}
		/>
	);
}
