import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { OverviewClient } from "./_components/overview-client";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
	const bundle = loadPickedBundle();
	return <OverviewClient bundle={bundle} />;
}
