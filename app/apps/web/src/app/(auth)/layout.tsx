import "../../styles/globals.css";
import { appIcons } from "@/lib/app-metadata";
import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { SidebarProvider } from "@picked/ui";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import LayoutContent from "./layoutContent";

export const metadata: Metadata = {
	title: "PICKED — Does AI pick your business?",
	description:
		"See whether ChatGPT, Perplexity, and Gemini pick your local business, why competitors win via Olostep evidence, and where your customer journey gets stuck.",
	icons: appIcons,
};

export const dynamic = "force-dynamic";

export default async function PickedShellLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const cookieStore = await cookies();
	const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
	const bundle = loadPickedBundle();
	const sessionUser = await getPickedSession();

	return (
		<SidebarProvider defaultOpen={defaultOpen}>
			<LayoutContent
				business={bundle.business}
				sessionUser={sessionUser}
				auditMeta={{
					generatedAt: bundle.generatedAt,
					totalQueries: bundle.overview.totalQueries,
					evidenceCount: bundle.olostep.evidence.length,
				}}
			>
				{children}
			</LayoutContent>
		</SidebarProvider>
	);
}
