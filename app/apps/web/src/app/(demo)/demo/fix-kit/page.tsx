import { FixKitView } from "@/app/(auth)/fix-kit/_components/fix-kit-view";
import { loadPickedBundle } from "@/lib/picked/load-bundle";

export const dynamic = "force-dynamic";

export default function DemoFixKitPage() {
	const bundle = loadPickedBundle();
	return <FixKitView bundle={bundle} basePath="/demo" isDemo />;
}
