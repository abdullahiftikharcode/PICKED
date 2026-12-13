import { readAllStageChecks, readUserStageChecks } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { getRunState, startPipeline } from "@/lib/picked/pipeline";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
	const sessionUser = await getPickedSession();
	return NextResponse.json({
		...getRunState(),
		stageChecks: sessionUser ? readUserStageChecks(sessionUser) : readAllStageChecks(),
	});
}

export async function POST(request: Request) {
	const state = getRunState();
	if (state.running) {
		return NextResponse.json({ error: `Already running ${state.stage}` }, { status: 409 });
	}
	const body = (await request.json().catch(() => ({}))) as {
		providers?: string[];
		refreshDiscovery?: boolean;
		refreshOlostep?: boolean;
		refreshJourney?: boolean;
	};
	try {
		startPipeline({ ...body, trigger: "manual" });
	} catch (err) {
		return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 400 });
	}
	return NextResponse.json({ started: true });
}
