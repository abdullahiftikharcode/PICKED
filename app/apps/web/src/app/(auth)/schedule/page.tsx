import { resolveAppMode } from "@picked/types";
import SchedulePageClient from "./schedule-page-client";

export default async function SchedulePage({
	searchParams,
}: {
	searchParams?: Promise<{ workspace?: string }>;
}) {
	const appMode = resolveAppMode(process.env.PICKED_APP_MODE);
	const params = await searchParams;

	return (
		<SchedulePageClient appMode={appMode} workspaceId={params?.workspace} />
	);
}
