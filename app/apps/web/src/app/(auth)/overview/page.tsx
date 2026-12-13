import { loadUserBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { OverviewClient } from "./_components/overview-client";

export const dynamic = "force-dynamic";

export default async function UserOverviewPage() {
	const sessionUser = await getPickedSession();
	const bundle = loadUserBundle(sessionUser);
	return <OverviewClient bundle={bundle} />;
}
