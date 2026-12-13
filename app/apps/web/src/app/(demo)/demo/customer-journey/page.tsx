import { CustomerJourneyClient } from "@/app/(auth)/customer-journey/_components/customer-journey-client";
import { loadPickedBundle } from "@/lib/picked/load-bundle";

export const dynamic = "force-dynamic";

export default function DemoCustomerJourneyPage() {
	const bundle = loadPickedBundle();
	return <CustomerJourneyClient bundle={bundle} />;
}
