import { MonitoringClient } from "@/app/(auth)/monitoring/_components/monitoring-client";
import { loadPickedBundle, readAllStageChecks } from "@/lib/picked/load-bundle";

export const dynamic = "force-dynamic";

export default function DemoMonitoringPage() {
	const bundle = loadPickedBundle();
	const stageChecks = readAllStageChecks();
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
