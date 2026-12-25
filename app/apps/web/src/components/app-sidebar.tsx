"use client";

import {
	useWorkspaceMode,
	withWorkspaceBase,
} from "@/components/picked/workspace-mode";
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

export const NAV_ITEMS = [
	{ title: "Overview", url: "/overview", icon: LayoutGrid },
	{ title: "AI discovery", url: "/ai-discovery", icon: Compass },
	{ title: "Why you lost", url: "/why-you-lost", icon: SearchCheck },
	{ title: "What to fix", url: "/fix-kit", icon: Wrench },
	{ title: "Customer journey", url: "/customer-journey", icon: Route },
	{ title: "Setup & monitoring", url: "/monitoring", icon: SlidersHorizontal },
];

/** Only for a signed-in owner outside the public demo: start an audit of another business. */
const USER_ONLY_ITEM = {
	title: "New business audit",
	url: "/onboarding",
	icon: PlusCircle,
};

type NavItem = {
	title: string;
	url: string;
	icon: (typeof NAV_ITEMS)[number]["icon"];
};

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-900 dark:focus-visible:outline-gray-100";

const MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec",
];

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

	const domain = useMemo(
		() => domainFromUrl(business.websiteUrl),
		[business.websiteUrl],
	);
	const favicon = getFaviconUrls(domain, business.name)[0] ?? "";
	const place = [business.neighborhood, business.city]
		.filter(Boolean)
		.join(", ");

	const { reportItems, setupItems } = useMemo(() => {
		const withBase = (item: NavItem): NavItem => ({
			...item,
			url: withWorkspaceBase(basePath, item.url),
		});
		const setup: NavItem[] = NAV_ITEMS.filter((i) => i.url === "/monitoring");
		if (!isDemo && sessionUser) setup.unshift(USER_ONLY_ITEM);
		return {
			reportItems: NAV_ITEMS.filter((i) => i.url !== "/monitoring").map(
				withBase,
			),
			setupItems: setup.map(withBase),
		};
	}, [basePath, isDemo, sessionUser]);
	const lastAudit = formatAuditDate(auditMeta.generatedAt);

	const renderItem = (item: NavItem) => {
		const active = isActive(pathname, item.url);
		return (
			<SidebarMenuItem key={item.url}>
				<SidebarMenuButton
					asChild
					isActive={active}
					className={`h-9 gap-2.5 rounded-lg px-2.5 text-sm text-gray-600 ${FOCUS} hover:bg-stone-200/50 hover:text-gray-950 data-[active=true]:bg-white data-[active=true]:font-medium data-[active=true]:text-gray-950 data-[active=true]:shadow-[0_1px_2px_rgb(12_10_9/0.06)] data-[active=true]:ring-1 data-[active=true]:ring-stone-200 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-100 dark:data-[active=true]:bg-white/10 dark:data-[active=true]:text-gray-50 dark:data-[active=true]:ring-white/10 [&>svg]:text-gray-400 data-[active=true]:[&>svg]:text-gray-950 dark:data-[active=true]:[&>svg]:text-gray-100`}
				>
					<Link
						href={item.url}
						aria-current={active ? "page" : undefined}
						onClick={() => {
							if (isMobile) setOpenMobile(false);
						}}
					>
						<item.icon aria-hidden strokeWidth={1.75} />
						<span>{item.title}</span>
					</Link>
				</SidebarMenuButton>
			</SidebarMenuItem>
		);
	};

	return (
		<Sidebar className="flex h-full min-h-full flex-col self-stretch border-stone-200 bg-stone-50 dark:bg-neutral-950">
			<SidebarHeader className="gap-0 px-3 pt-3.5 pb-2">
				<Link
					href="/"
					aria-label="PICKED home page"
					className={`flex h-9 items-center gap-2.5 rounded-lg px-2 ${FOCUS}`}
				>
					<img
						src="/logo.png"
						alt=""
						className="size-6 shrink-0 rounded-md object-cover"
					/>
					<span className="font-display text-[0.9375rem] font-semibold tracking-[-0.02em] text-gray-950 dark:text-gray-50">
						PICKED
					</span>
				</Link>

				<p className="mt-3 px-2 text-xs font-medium text-gray-500 dark:text-gray-400">
					{isDemo ? "Public SMASH demo" : "Your workspace"}
				</p>
				<div className="mt-1.5 flex min-w-0 items-center gap-3 rounded-xl bg-white p-3 shadow-[0_1px_2px_rgb(12_10_9/0.04)] ring-1 ring-stone-200 dark:bg-white/5 dark:ring-white/10">
					{favicon && !faviconFailed ? (
						<img
							src={favicon}
							alt=""
							className="size-8 shrink-0 rounded-lg ring-1 ring-stone-200"
							onError={() => setFaviconFailed(true)}
						/>
					) : (
						<span
							aria-hidden
							className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-xs font-semibold text-gray-600 dark:bg-white/10 dark:text-gray-300"
						>
							{business.name.charAt(0)}
						</span>
					)}
					<div className="min-w-0 flex-1 leading-tight">
						<p className="truncate text-sm font-semibold text-gray-950 dark:text-gray-50">
							{business.name}
						</p>
						{place ? (
							<p className="mt-0.5 truncate text-xs text-gray-500 dark:text-gray-400">
								{place}
							</p>
						) : null}
					</div>
					{business.websiteUrl ? (
						<a
							href={business.websiteUrl}
							target="_blank"
							rel="noreferrer"
							title={domain}
							aria-label={`Open ${domain} (new tab)`}
							className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-stone-100 hover:text-gray-900 dark:hover:bg-white/10 dark:hover:text-gray-100 ${FOCUS}`}
						>
							<ArrowUpRight className="size-4" aria-hidden />
						</a>
					) : null}
				</div>
			</SidebarHeader>

			<SidebarContent className="flex-1 overflow-y-auto">
				<SidebarGroup className="px-3 pt-3 pb-1">
					<SidebarGroupContent>
						<nav aria-label="Main">
							<SidebarMenu className="gap-0.5">
								{reportItems.map(renderItem)}
							</SidebarMenu>
							<div
								aria-hidden
								className="mx-2.5 my-3 h-px bg-stone-200 dark:bg-white/10"
							/>
							<SidebarMenu className="gap-0.5">
								{setupItems.map(renderItem)}
							</SidebarMenu>
						</nav>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>

			<SidebarFooter className="px-5 pt-2 pb-5">
				<div className="space-y-1 text-xs leading-relaxed text-gray-500 tabular-nums dark:text-gray-400">
					<p className="font-medium text-gray-700 dark:text-gray-300">
						{auditMeta.totalQueries} AI answers, {auditMeta.evidenceCount}{" "}
						verified sources
					</p>
					{lastAudit ? (
						<p>
							Checked <time dateTime={auditMeta.generatedAt}>{lastAudit}</time>
						</p>
					) : null}
				</div>
				{sessionUser ? (
					<div className="mt-4 space-y-3 border-t border-stone-200 pt-4 dark:border-white/10">
						<Link
							href={isDemo ? "/overview" : "/demo/overview"}
							className={`inline-flex items-center gap-1 rounded-sm text-xs font-medium text-gray-700 underline decoration-stone-300 underline-offset-4 hover:text-gray-950 hover:decoration-gray-950 dark:text-gray-300 dark:hover:text-white ${FOCUS}`}
						>
							{isDemo ? "Open your workspace" : "View the SMASH demo"}
							<ArrowUpRight className="size-3" aria-hidden />
						</Link>
						<div className="flex items-center justify-between gap-2 text-xs">
							<div className="min-w-0">
								<p className="truncate font-medium text-gray-900 dark:text-gray-100">
									{sessionUser.name}
								</p>
								<p className="truncate text-gray-500 dark:text-gray-400">
									{sessionUser.email}
								</p>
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
								className={`shrink-0 rounded-md px-2 py-1 font-medium text-gray-600 hover:bg-stone-200/60 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white ${FOCUS}`}
							>
								Sign out
							</button>
						</div>
					</div>
				) : (
					<div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-stone-200 pt-4 text-xs dark:border-white/10">
						<Link
							href="/signup"
							className={`rounded-sm font-medium text-gray-900 underline decoration-stone-300 underline-offset-4 hover:decoration-gray-900 dark:text-gray-100 ${FOCUS}`}
						>
							Audit your business
						</Link>
						<Link
							href="/login"
							className={`rounded-sm text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white ${FOCUS}`}
						>
							Sign in
						</Link>
					</div>
				)}
			</SidebarFooter>
		</Sidebar>
	);
}
