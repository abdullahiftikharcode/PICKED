import { OverviewClient } from "@/app/(auth)/overview/_components/overview-client";
import { loadPickedBundle } from "@/lib/picked/load-bundle";

export const dynamic = "force-dynamic";

export default function DemoOverviewPage() {
	const bundle = loadPickedBundle();
	return <OverviewClient bundle={bundle} />;
}
