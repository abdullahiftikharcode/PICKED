import fs from "node:fs";
import path from "node:path";
import { getRunState, readHistory, stage06Dir, startPipeline } from "@/lib/picked/pipeline";
import type { HistoryPoint } from "@/lib/picked/pipeline";

/**
 * The weekly check: re-asks the AI apps, re-reads the sites with Olostep, rebuilds the plan,
 * adds a point to the history and sends the WhatsApp report. It runs while PICKED is running
 * (the dashboard process or the Docker container), checking every 15 minutes whether a run is due.
 */

export type Schedule = {
	enabled: boolean;
	everyDays: number;
	language: "en" | "ur";
	lastRunAt: string | null;
	nextRunAt: string | null;
};

const DEFAULT_SCHEDULE: Schedule = {
	enabled: false,
	everyDays: 7,
	language: "en",
	lastRunAt: null,
	nextRunAt: null,
};
const CHECK_EVERY_MS = 15 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function scheduleFile(): string {
	return path.join(stage06Dir(), "schedule.json");
}

export function readSchedule(): Schedule {
	try {
		const file = scheduleFile();
		return fs.existsSync(file)
			? { ...DEFAULT_SCHEDULE, ...(JSON.parse(fs.readFileSync(file, "utf8")) as Partial<Schedule>) }
			: DEFAULT_SCHEDULE;
	} catch {
		return DEFAULT_SCHEDULE;
	}
}

function writeSchedule(schedule: Schedule): Schedule {
	fs.mkdirSync(stage06Dir(), { recursive: true });
	fs.writeFileSync(scheduleFile(), `${JSON.stringify(schedule, null, 2)}\n`);
	return schedule;
}

/** Turning the check on schedules the first run one interval from now, never immediately. */
export function updateSchedule(patch: { enabled?: boolean; language?: "en" | "ur" }): Schedule {
	const current = readSchedule();
	const enabled = patch.enabled ?? current.enabled;
	const nextRunAt = enabled
		? current.enabled && current.nextRunAt
			? current.nextRunAt
			: new Date(Date.now() + current.everyDays * DAY_MS).toISOString()
		: null;
	return writeSchedule({ ...current, enabled, language: patch.language ?? current.language, nextRunAt });
}

export function scheduleStatus(): { schedule: Schedule; history: HistoryPoint[] } {
	return { schedule: readSchedule(), history: readHistory() };
}

function ownerPhone(): string {
	try {
		const file = path.join(stage06Dir(), "config.json");
		const config = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as { recipientPhone?: string }) : {};
		return (config.recipientPhone ?? "").replace(/\D/g, "");
	} catch {
		return "";
	}
}

/** Start the weekly run when it is due. Safe to call often. */
export function runScheduleIfDue(now = Date.now()): boolean {
	const schedule = readSchedule();
	if (!schedule.enabled || !schedule.nextRunAt || Date.parse(schedule.nextRunAt) > now) return false;
	if (getRunState().running) return false;
	try {
		const phone = ownerPhone();
		startPipeline({
			refreshDiscovery: true,
			refreshOlostep: true,
			trigger: "schedule",
			sendReport: phone ? { phone, language: schedule.language } : null,
		});
	} catch (err) {
		// Missing keys: try again next interval rather than every 15 minutes.
		console.error("[picked] weekly check could not start:", err instanceof Error ? err.message : err);
	}
	writeSchedule({
		...schedule,
		lastRunAt: new Date(now).toISOString(),
		nextRunAt: new Date(now + schedule.everyDays * DAY_MS).toISOString(),
	});
	return true;
}

const timers = globalThis as unknown as { __pickedScheduler?: ReturnType<typeof setInterval> };

export function startScheduler(): void {
	if (timers.__pickedScheduler) return;
	timers.__pickedScheduler = setInterval(() => {
		try {
			runScheduleIfDue();
		} catch (err) {
			console.error("[picked] weekly check failed:", err);
		}
	}, CHECK_EVERY_MS);
	timers.__pickedScheduler.unref?.();
}
