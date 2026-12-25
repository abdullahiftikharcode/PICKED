import { resolveAppMode } from "@picked/types";
import { redirect } from "next/navigation";

/**
 * Local mode has no database or self-host workspaces, so the self-host pages (settings, prompts, people,
 * sources, schedule, workspace, providers) cannot load there. Their layouts call this to send the visitor
 * to the PICKED page that does the same job. Login, signup and onboarding use PICKED's local sign-in and
 * stay reachable. Self-host mode is untouched.
 */
export function redirectInLocalMode(to: string): void {
	if (
		resolveAppMode(
			process.env.PICKED_APP_MODE ?? process.env.NEXT_PUBLIC_PICKED_APP_MODE,
		) === "local"
	) {
		redirect(to);
	}
}
