"use client";

import { withWorkspaceBase, useWorkspaceMode } from "@/components/picked/workspace-mode";
import type { PickedSessionUser } from "@/lib/picked/local-auth";
import type { PickedBusiness } from "@/lib/picked/types";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@picked/ui";
import { getFaviconUrls } from "@picked/utils";
import {
	ArrowUpRight,
	Compass,
	LayoutGrid,
	PlusCircle,
	Route,
	SearchCheck,
	SlidersHorizontal,
	Wrench,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

const BASE_NAV_ITEMS = [
	{ title: "Overview", url: "/overview", icon: LayoutGrid },
	{ title: "AI discovery", url: "/ai-discovery", icon: Compass },
	{ title: "Why you lost", url: "/why-you-lost", icon: SearchCheck },
	{ title: "What to fix", url: "/fix-kit", icon: Wrench },
	{ title: "Customer journey", url: "/customer-journey", icon: Route },
	{ title: "Setup & monitoring", url: "/monitoring", icon: SlidersHorizontal },
];

const USER_ONLY_ITEM = { title: "New business audit", url: "/onboarding", icon: PlusCircle };

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-emerald-600 dark:focus-visible:outline-emerald-400";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "12:19 am, 13 Dec": the one time format on every page. Built by hand so server and browser render the same text. */
export function formatAuditDate(iso: string | null | undefined): string | null {
	if (!iso) return null;
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return null;
	const h = d.getHours();
	const m = String(d.getMinutes()).padStart(2, "0");
	return `${h % 12 || 12}:${m} ${h >= 12 ? "pm" : "am"}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function domainFromUrl(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

function isActive(pathname: string | null, url: string): boolean {
	if (!pathname) return false;
	return pathname === url || pathname.startsWith(`${url}/`);
}

export function AppSidebar({
	business,
	sessionUser,
	auditMeta,
}: {
	business: PickedBusiness;
	sessionUser?: PickedSessionUser | null;
	auditMeta: {
		generatedAt: string;
		totalQueries: number;
		evidenceCount: number;
	};
}) {
	const pathname = usePathname();
	const { isMobile, setOpenMobile } = useSidebar();
	const { isDemo, basePath } = useWorkspaceMode();
	const [faviconFailed, setFaviconFailed] = useState(false);

	const navItems = useMemo(() => {
		const items = BASE_NAV_ITEMS.map((item) => ({
			...item,
			url: withWorkspaceBase(basePath, item.url),
		}));
		if (!isDemo && sessionUser) {
			items.splice(items.length - 1, 0, USER_ONLY_ITEM);
		}
		return items;
	}, [basePath, isDemo, sessionUser]);

	const domain = useMemo(() => domainFromUrl(business.websiteUrl), [business.websiteUrl]);
	const favicon = getFaviconUrls(domain, business.name)[0] ?? "";
	const place = [business.neighborhood, business.city].filter(Boolean).join(", ");

	return (
		<Sidebar className="flex h-full min-h-full flex-col self-stretch border-r border-gray-200/75 bg-white dark:border-white/10 dark:bg-neutral-950">
			<SidebarHeader className="gap-0 px-3 pt-4 pb-2">
				<Link href="/" className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-stone-100/70 dark:hover:bg-white/5">
					<img src="/logo.png" alt="" className="size-6 shrink-0 rounded-md object-cover" />
					<div className="min-w-0 leading-tight">
						<p className="font-display text-sm font-semibold tracking-tight text-gray-950 dark:text-gray-50">PICKED</p>
						<p className="truncate text-xs text-gray-500 dark:text-gray-400">Does AI pick your business?</p>
					</div>
				</Link>

				<div className="mt-4 space-y-2 rounded-xl border border-gray-200/70 bg-stone-50/70 px-3 py-2.5 dark:border-white/10 dark:bg-neutral-900">
					<div className="flex items-center justify-between gap-2">
						<span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
							<span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
							{isDemo ? "Public SMASH demo" : "Your workspace"}
						</span>
					</div>
					<div className="flex min-w-0 items-center gap-2.5">
						{favicon && !faviconFailed ? (
							<img
								src={favicon}
								alt=""
								className="size-5 shrink-0 rounded-md"
								onError={() => setFaviconFailed(true)}
							/>
						) : (
							<span
								aria-hidden
								className="flex size-5 shrink-0 items-center justify-center rounded-md bg-gray-100 text-[10px] font-semibold text-gray-600 dark:bg-white/10 dark:text-gray-300"
							>
								{business.name.charAt(0)}
							</span>
						)}
						<div className="min-w-0 flex-1 leading-tight">
							<p className="truncate text-sm font-medium text-gray-900 dark:text-gray-100">{business.name}</p>
							{place ? <p className="truncate text-xs text-gray-500 dark:text-gray-400">{place}</p> : null}
							{business.websiteUrl ? (
								<a
									href={business.websiteUrl}
									target="_blank"
									rel="noreferrer"
									title={business.websiteUrl}
									className={`group inline-flex min-h-9 max-w-full items-center gap-0.5 rounded-sm text-xs text-gray-500 hover:text-gray-900 md:min-h-0 dark:text-gray-400 dark:hover:text-gray-100 ${FOCUS}`}
								>
									<span className="truncate">{domain}</span>
									<ArrowUpRight className="size-3 shrink-0 text-gray-400 group-hover:text-gray-700" aria-hidden />
								</a>
							) : null}
						</div>
					</div>
				</div>
			</SidebarHeader>

			<SidebarContent className="flex-1 overflow-y-auto">
				<SidebarGroup className="px-3 py-2">
					<SidebarGroupContent>
						<nav aria-label="Main">
							<SidebarMenu className="gap-0.5">
								{navItems.map((item) => {
									const active = isActive(pathname, item.url);
									return (
										<SidebarMenuItem key={item.url}>
											<SidebarMenuButton
												asChild
												isActive={active}
												className={`h-9 gap-2.5 rounded-lg px-2.5 text-sm text-gray-600 ${FOCUS} hover:bg-stone-100/80 hover:text-gray-950 data-[active=true]:bg-emerald-50 data-[active=true]:font-medium data-[active=true]:text-emerald-950 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-100 dark:data-[active=true]:bg-emerald-500/15 dark:data-[active=true]:text-emerald-300 [&>svg]:text-gray-400 data-[active=true]:[&>svg]:text-emerald-700 dark:data-[active=true]:[&>svg]:text-emerald-300`}
											>
												<Link
													href={item.url}
													aria-current={active ? "page" : undefined}
													onClick={() => {
														if (isMobile) setOpenMobile(false);
													}}
												>
													<item.icon aria-hidden />
													<span>{item.title}</span>
												</Link>
											</SidebarMenuButton>
										</SidebarMenuItem>
									);
								})}
							</SidebarMenu>
						</nav>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>

			<SidebarFooter className="space-y-3 border-t border-gray-100 px-5 pt-3.5 pb-5 dark:border-white/10">
				<div className="space-y-0.5 text-xs leading-relaxed text-gray-500 tabular-nums dark:text-gray-400">
					<p>
						{auditMeta.totalQueries} AI answers, {auditMeta.evidenceCount} verified sources
					</p>
				</div>
				{sessionUser ? (
					<div className="space-y-2.5">
						{!isDemo ? (
							<Link
								href="/demo/overview"
								className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
							>
								View SMASH demo <ArrowUpRight className="size-3" aria-hidden />
							</Link>
						) : (
							<Link
								href="/overview"
								className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
							>
								Open your workspace <ArrowUpRight className="size-3" aria-hidden />
							</Link>
						)}
						<div className="flex items-center justify-between gap-2 text-xs">
							<div className="min-w-0">
								<p className="truncate font-medium text-gray-900 dark:text-gray-100">{sessionUser.name}</p>
								<p className="truncate text-gray-500 dark:text-gray-400">{sessionUser.email}</p>
							</div>
							<button
								type="button"
								onClick={async () => {
									await fetch("/api/picked/auth", {
										method: "POST",
										headers: { "Content-Type": "application/json" },
										body: JSON.stringify({ action: "signout" }),
									});
									window.location.href = "/";
								}}
								className="shrink-0 rounded-md px-2 py-1 font-medium text-gray-600 hover:bg-stone-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white"
							>
								Sign out
							</button>
						</div>
					</div>
				) : (
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
						<Link
							href="/signup"
							className="font-medium text-emerald-700 underline decoration-emerald-300 underline-offset-4 hover:decoration-emerald-700 dark:text-emerald-400"
						>
							Audit your business
						</Link>
						<Link
							href="/login"
							className="text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
						>
							Sign in
						</Link>
					</div>
				)}
			</SidebarFooter>
		</Sidebar>
	);
}
