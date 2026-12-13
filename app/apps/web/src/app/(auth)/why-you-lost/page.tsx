import { loadUserBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { WhyYouLostClient } from "./_components/why-you-lost-client";

export const dynamic = "force-dynamic";

export default async function WhyYouLostPage() {
	const sessionUser = await getPickedSession();
	const bundle = loadUserBundle(sessionUser);
	return <WhyYouLostClient bundle={bundle} />;
}
