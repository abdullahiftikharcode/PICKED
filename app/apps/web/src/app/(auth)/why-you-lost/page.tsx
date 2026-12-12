import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { WhyYouLostClient } from "./_components/why-you-lost-client";

export const dynamic = "force-dynamic";

export default function WhyYouLostPage() {
	const bundle = loadPickedBundle();
	return <WhyYouLostClient bundle={bundle} />;
}
