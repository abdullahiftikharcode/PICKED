import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { CustomerJourneyClient } from "./_components/customer-journey-client";

export const dynamic = "force-dynamic";

export default function CustomerJourneyPage() {
	const bundle = loadPickedBundle();
	return <CustomerJourneyClient bundle={bundle} />;
}
