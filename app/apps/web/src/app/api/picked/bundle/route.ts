import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
	try {
		const bundle = loadPickedBundle();
		return NextResponse.json(bundle);
	} catch (error) {
		return NextResponse.json(
			{
				error:
					error instanceof Error
						? error.message
						: "Failed to load PICKED stage outputs",
			},
			{ status: 500 },
		);
	}
}
