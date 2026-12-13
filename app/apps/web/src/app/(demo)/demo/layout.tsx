import "../../../styles/globals.css";
import LayoutContent from "@/app/(auth)/layoutContent";
import { WorkspaceModeProvider } from "@/components/picked/workspace-mode";
import { appIcons } from "@/lib/app-metadata";
import { loadPickedBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { SidebarProvider } from "@picked/ui";
import type { Metadata } from "next";
import { cookies } from "next/headers";

export const metadata: Metadata = {
	title: "PICKED — Live SMASH Demo",
	description:
		"Explore the live SMASH Gulberg audit: ChatGPT, Gemini, and Perplexity rankings, Olostep web evidence, Browser Use shopper friction, and AI fix kit.",
	icons: appIcons,
};

export const dynamic = "force-dynamic";

export default async function DemoShellLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	const cookieStore = await cookies();
	const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
	const bundle = loadPickedBundle();
	const sessionUser = await getPickedSession();

	return (
		<WorkspaceModeProvider mode="demo" basePath="/demo" sessionUser={sessionUser}>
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
		</WorkspaceModeProvider>
	);
}
