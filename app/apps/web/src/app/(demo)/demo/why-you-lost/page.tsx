import { WhyYouLostClient } from "@/app/(auth)/why-you-lost/_components/why-you-lost-client";
import { loadPickedBundle } from "@/lib/picked/load-bundle";

export const dynamic = "force-dynamic";

export default function DemoWhyYouLostPage() {
	const bundle = loadPickedBundle();
	return <WhyYouLostClient bundle={bundle} />;
}
