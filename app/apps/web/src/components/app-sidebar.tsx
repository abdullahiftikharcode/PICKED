"use client";

import type { PickedBusiness } from "@/lib/picked/types";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@picked/ui";
import { formatDate, getFaviconUrls } from "@picked/utils";
import {
	Activity,
	Compass,
	ExternalLink,
	LayoutGrid,
	Route,
	SearchCheck,
	SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

const NAV_ITEMS = [
	{
		title: "Overview",
		url: "/dashboard",
		icon: LayoutGrid,
	},
	{
		title: "AI Discovery",
		url: "/ai-discovery",
		icon: Compass,
	},
	{
		title: "Why You Lost",
		url: "/why-you-lost",
		icon: SearchCheck,
	},
	{
		title: "Customer Journey",
		url: "/customer-journey",
		icon: Route,
	},
	{
		title: "Setup & Monitoring",
		url: "/monitoring",
		icon: SlidersHorizontal,
	},
];

export function AppSidebar({
	business,
	auditMeta,
}: {
	business: PickedBusiness;
	auditMeta: {
		generatedAt: string;
		totalQueries: number;
		evidenceCount: number;
	};
}) {
	const pathname = usePathname();
	const [faviconFailed, setFaviconFailed] = useState(false);

	const domain = useMemo(() => {
		try {
			return new URL(business.websiteUrl).hostname.replace(/^www\./, "");
		} catch {
			return business.websiteUrl;
		}
	}, [business.websiteUrl]);

	const favicon = getFaviconUrls(domain, business.name)[0] ?? "";

	return (
		<Sidebar className="flex h-full min-h-full flex-col self-stretch bg-white dark:bg-neutral-950">
			<SidebarHeader className="p-3">
				<div className="flex items-center justify-between px-2 py-1.5">
					<div className="flex items-center gap-2.5">
						<img
							src="/logo.png"
							alt="PICKED logo"
							className="h-7 w-7 shrink-0 rounded-lg object-cover shadow-xs"
						/>
						<div className="flex flex-col">
							<span className="text-sm font-semibold tracking-tight text-gray-950 dark:text-gray-50">
								PICKED
							</span>
							<span className="text-[11px] text-muted-foreground">
								Does AI pick your business?
							</span>
						</div>
					</div>
				</div>

				<div className="mt-2 rounded-[var(--app-radius)] border border-gray-200/80 bg-stone-50/80 p-3 dark:border-gray-800 dark:bg-neutral-900/60">
					<div className="flex items-center gap-2.5 min-w-0">
						{favicon && !faviconFailed ? (
							<img
								src={favicon}
								alt=""
								className="h-5 w-5 shrink-0 rounded-[var(--app-radius)]"
								onError={() => setFaviconFailed(true)}
							/>
						) : (
							<LayoutGrid className="h-4 w-4 shrink-0 text-gray-500" />
						)}
						<div className="min-w-0 flex-1">
							<p className="truncate text-sm font-semibold text-gray-950 dark:text-gray-50">
								{business.name}
							</p>
							<p className="truncate text-[11px] text-muted-foreground">
								{business.neighborhood
									? `${business.neighborhood}, ${business.city}`
									: business.city}
							</p>
						</div>
						<a
							href={business.websiteUrl}
							target="_blank"
							rel="noreferrer"
							className="text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
							title={business.websiteUrl}
						>
							<ExternalLink className="h-3.5 w-3.5" />
						</a>
					</div>
				</div>
			</SidebarHeader>

			<SidebarContent className="flex-1 overflow-y-auto">
				<SidebarGroup>
					<SidebarGroupLabel className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
						Intelligence Views
					</SidebarGroupLabel>
					<SidebarGroupContent>
						<SidebarMenu>
							{NAV_ITEMS.map((item) => (
								<SidebarMenuItem key={item.title}>
									<SidebarMenuButton
										asChild
										isActive={pathname === item.url}
										className="h-11 rounded-[var(--app-radius)] px-4 text-[13px] font-medium"
									>
										<Link href={item.url}>
											<item.icon />
											<span>{item.title}</span>
										</Link>
									</SidebarMenuButton>
								</SidebarMenuItem>
							))}
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>

			<SidebarFooter className="p-3 pt-1">
				<div className="rounded-[var(--app-radius)] border border-gray-200/70 bg-stone-50/70 px-3 py-2.5 text-[11px] text-muted-foreground dark:border-gray-800 dark:bg-neutral-900/50">
					<div className="flex items-center gap-1.5 font-medium text-gray-700 dark:text-gray-300">
						<Activity className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
						<span>Latest snapshot</span>
					</div>
					<p className="mt-1 leading-relaxed tabular-nums">
						{auditMeta.totalQueries} searches · {auditMeta.evidenceCount} verified sources
					</p>
					{auditMeta.generatedAt && (
						<p className="mt-0.5 text-[10px] text-muted-foreground/80">
							Updated {formatDate(auditMeta.generatedAt)}
						</p>
					)}
				</div>
			</SidebarFooter>
		</Sidebar>
	);
}
