export async function register() {
	// PICKED weekly check: runs while the dashboard (or its Docker container) is running.
	if (process.env.NEXT_RUNTIME === "nodejs") {
		const { startScheduler } = await import("./lib/picked/schedule");
		startScheduler();
	}
	// Only run scheduler DB hook if explicitly enabled with a live Postgres DB.
	if (
		process.env.NEXT_RUNTIME === "nodejs" &&
		process.env.ENABLE_PICKED_SCHEDULER === "1" &&
		process.env.DATABASE_URL
	) {
		const { configureSchedulerSecrets } = await import("@picked/services");
		await configureSchedulerSecrets();
	}
}
