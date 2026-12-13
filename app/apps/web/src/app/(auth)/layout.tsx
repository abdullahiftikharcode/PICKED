import "../../styles/globals.css";
import { WorkspaceModeProvider } from "@/components/picked/workspace-mode";
import { appIcons } from "@/lib/app-metadata";
import { loadUserBundle } from "@/lib/picked/load-bundle";
import { getPickedSession } from "@/lib/picked/local-auth";
import { SidebarProvider } from "@picked/ui";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import LayoutContent from "./layoutContent";

export const metadata: Metadata = {
	title: "PICKED — Workspace",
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
	const sessionUser = await getPickedSession();
	if (!sessionUser) {
		redirect("/login");
	}

	const cookieStore = await cookies();
	const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";
	const bundle = loadUserBundle(sessionUser);

	return (
		<WorkspaceModeProvider mode="user" basePath="" sessionUser={sessionUser}>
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
