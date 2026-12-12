import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { FixKitView } from "./_components/fix-kit-view";

export const dynamic = "force-dynamic";

export default function FixKitPage() {
	const bundle = loadPickedBundle();
	return <FixKitView bundle={bundle} />;
}
