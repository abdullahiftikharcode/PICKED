"use client";

import { AppSidebar } from "@/components/app-sidebar";
import type { PickedBusiness } from "@/lib/picked/types";
import { SidebarTrigger } from "@picked/ui";
import { usePathname } from "next/navigation";

function getPageHeader(pathname: string | null): string {
	if (!pathname) return "Overview";
	if (pathname.startsWith("/ai-discovery")) return "AI Discovery";
	if (pathname.startsWith("/why-you-lost")) return "Why You Lost";
	if (pathname.startsWith("/customer-journey")) return "Customer Journey";
	if (pathname.startsWith("/monitoring")) return "Setup & Monitoring";
	return "Overview";
}

export default function LayoutContent({
	children,
	business,
	auditMeta,
}: {
	children: React.ReactNode;
	business: PickedBusiness;
	auditMeta: {
		generatedAt: string;
		totalQueries: number;
		evidenceCount: number;
	};
}) {
	const pathname = usePathname();
	const pageHeader = getPageHeader(pathname);

	return (
		<div className="web-app-shell">
			<AppSidebar business={business} auditMeta={auditMeta} />
			<main className="web-app-main">
				<header className="web-app-header justify-between pr-4 sm:pr-6">
					<div className="flex min-w-0 items-center gap-2.5">
						<SidebarTrigger className="size-8 shrink-0 rounded-none border-transparent bg-transparent p-0 shadow-none hover:bg-transparent dark:hover:bg-transparent" />
						<h1 className="truncate text-[0.95rem] font-semibold tracking-[-0.01em] text-gray-950 dark:text-gray-50">
							{pageHeader}
						</h1>
					</div>
					<span className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-gray-200/80 bg-white px-3 py-1 text-xs font-medium text-gray-700 dark:border-gray-800 dark:bg-neutral-900 dark:text-gray-300 sm:inline-flex">
						<span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
						{business.name}
						{(business.neighborhood || business.city) &&
							` · ${business.neighborhood ? `${business.neighborhood}, ${business.city}` : business.city}`}
					</span>
				</header>
				<div className="web-app-scroll">{children}</div>
			</main>
		</div>
	);
}
