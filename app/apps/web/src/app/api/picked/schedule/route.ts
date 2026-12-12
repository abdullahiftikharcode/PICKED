import { scheduleStatus, updateSchedule } from "@/lib/picked/schedule";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
	enabled: z.boolean().optional(),
	language: z.enum(["en", "ur"]).optional(),
});

/** The weekly check: whether it is on, when it runs next, and every past result. */
export async function GET() {
	return NextResponse.json(scheduleStatus());
}

/** Turn the weekly check on or off. Turning it on schedules the first run a week from now, never immediately. */
export async function POST(request: Request) {
	const parsed = patchSchema.safeParse(await request.json().catch(() => ({})));
	if (!parsed.success) {
		return NextResponse.json({ error: "Send { enabled?: boolean, language?: \"en\" | \"ur\" }." }, { status: 400 });
	}
	updateSchedule(parsed.data);
	return NextResponse.json(scheduleStatus());
}
