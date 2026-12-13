import { loadUserBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { CustomerJourneyClient } from "./_components/customer-journey-client";

export const dynamic = "force-dynamic";

export default async function CustomerJourneyPage() {
	const sessionUser = await getPickedSession();
	const bundle = loadUserBundle(sessionUser);
	return <CustomerJourneyClient bundle={bundle} />;
}
