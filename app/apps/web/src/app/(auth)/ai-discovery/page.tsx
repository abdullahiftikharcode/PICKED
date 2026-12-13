import { loadUserBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { AIDiscoveryClient } from "./_components/ai-discovery-client";

export const dynamic = "force-dynamic";

export default async function AIDiscoveryPage() {
	const sessionUser = await getPickedSession();
	const bundle = loadUserBundle(sessionUser);
	return <AIDiscoveryClient bundle={bundle} />;
}
