import { loadUserBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { FixKitView } from "./_components/fix-kit-view";

export const dynamic = "force-dynamic";

export default async function FixKitPage() {
	const sessionUser = await getPickedSession();
	const bundle = loadUserBundle(sessionUser);
	return <FixKitView bundle={bundle} />;
}
