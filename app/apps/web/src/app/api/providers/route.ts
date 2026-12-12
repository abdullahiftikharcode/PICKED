import { ensurePickedEnv } from "@/lib/picked/load-bundle";
import { AUTH_PROVIDER_LIST, resolveAppMode } from "@picked/types";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const connectProviderSchema = z.object({
	provider: z.enum(AUTH_PROVIDER_LIST),
	action: z.enum(["connect", "refresh"]).default("connect"),
});

function isLocalProvidersMode(): boolean {
	ensurePickedEnv();
	return resolveAppMode(process.env.PICKED_APP_MODE) === "local";
}

export async function GET() {
	ensurePickedEnv();
	const { readProviderConnectionsState } = await import(
		"@/lib/provider-connections/server"
	);
	return NextResponse.json(await readProviderConnectionsState());
}

export async function POST(request: Request) {
	if (!isLocalProvidersMode()) {
		return NextResponse.json(
			{
				error:
					"Interactive provider connect and refresh are only available in local mode.",
			},
			{ status: 405 },
		);
	}

	try {
		const payload = connectProviderSchema.parse(await request.json());
		void payload.action;
		// The auth module needs no database; the package index loads the DB client and throws without DATABASE_URL.
		const { spawnProviderAuthLogin } = await import("@picked/services/agent/auth");
		return NextResponse.json(await spawnProviderAuthLogin(payload.provider));
	} catch (error) {
		return NextResponse.json(
			{
				error: error instanceof Error ? error.message : "Invalid request",
			},
			{ status: 400 },
		);
	}
}

export async function DELETE() {
	if (!isLocalProvidersMode()) {
		return NextResponse.json(
			{
				error: "Provider reset is only available in local mode.",
			},
			{ status: 405 },
		);
	}

	try {
		const { resetProviderAuthData } = await import("@picked/services/agent/auth");
		await Promise.all(
			AUTH_PROVIDER_LIST.map((authProvider) =>
				resetProviderAuthData(authProvider),
			),
		);
		return NextResponse.json({ ok: true });
	} catch (error) {
		return NextResponse.json(
			{
				error:
					error instanceof Error ? error.message : "Failed to reset providers",
			},
			{ status: 500 },
		);
	}
}
