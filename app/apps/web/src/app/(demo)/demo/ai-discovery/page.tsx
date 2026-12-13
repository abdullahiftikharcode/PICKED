import { AIDiscoveryClient } from "@/app/(auth)/ai-discovery/_components/ai-discovery-client";
import { loadPickedBundle } from "@/lib/picked/load-bundle";

export const dynamic = "force-dynamic";

export default function DemoAIDiscoveryPage() {
	const bundle = loadPickedBundle();
	return <AIDiscoveryClient bundle={bundle} />;
}
