import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { AIDiscoveryClient } from "./_components/ai-discovery-client";

export const dynamic = "force-dynamic";

export default function AIDiscoveryPage() {
	const bundle = loadPickedBundle();
	return <AIDiscoveryClient bundle={bundle} />;
}
