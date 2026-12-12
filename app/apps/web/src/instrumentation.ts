export async function register() {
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
