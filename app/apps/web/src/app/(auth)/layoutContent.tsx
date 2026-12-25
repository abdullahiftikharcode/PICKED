"use client";

import {
	AppSidebar,
	NAV_ITEMS,
	formatAuditDate,
} from "@/components/app-sidebar";
import { buttonClass } from "@/components/picked/primitives";
import { RunScanButton } from "@/components/picked/scan-controls";
import {
	useWorkspaceMode,
	withWorkspaceBase,
} from "@/components/picked/workspace-mode";
import type { PickedSessionUser } from "@/lib/picked/local-auth";
import type { PickedBusiness } from "@/lib/picked/types";
import { SidebarTrigger } from "@picked/ui";
import { ArrowRight, FileText, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-gray-900 dark:focus-visible:outline-gray-100";

export default function LayoutContent({
	children,
	business,
	sessionUser,
	auditMeta,
}: {
	children: React.ReactNode;
	business: PickedBusiness;
	sessionUser?: PickedSessionUser | null;
	auditMeta: {
		generatedAt: string;
		totalQueries: number;
		evidenceCount: number;
	};
}) {
	const lastAudit = formatAuditDate(auditMeta.generatedAt);
	const pathname = usePathname();
	const { isDemo, basePath } = useWorkspaceMode();
	const linkTo = (href: string) => withWorkspaceBase(basePath, href);
	const showUserActions = !isDemo && Boolean(sessionUser);
	const current = NAV_ITEMS.find((i) => {
		const url = linkTo(i.url);
		return pathname === url || pathname?.startsWith(`${url}/`);
	});

	return (
		<div className="web-app-shell">
			<AppSidebar
				business={business}
				sessionUser={sessionUser}
				auditMeta={auditMeta}
			/>
			<main className="web-app-main">
				<header className="web-app-header h-14 justify-between gap-3 border-stone-200 bg-white/85 py-0 pr-4 backdrop-blur-md sm:py-0 sm:pr-6 dark:border-white/10 dark:bg-neutral-950/85">
					<div className="flex min-w-0 items-center gap-2">
						<SidebarTrigger
							className={`size-9 shrink-0 rounded-lg border-transparent bg-transparent text-gray-500 shadow-none hover:bg-stone-100 hover:text-gray-900 hover:shadow-none dark:bg-transparent dark:hover:bg-white/10 ${FOCUS}`}
						/>
						<span
							aria-hidden
							className="hidden h-5 w-px bg-stone-200 sm:block dark:bg-white/10"
						/>
						<nav aria-label="Breadcrumb" className="min-w-0">
							<ol className="flex min-w-0 items-center gap-2 text-sm">
								<li className="flex shrink-0 items-center sm:hidden">
									<Link
										href="/"
										aria-label="PICKED home page"
										className={`rounded-md ${FOCUS}`}
									>
										<img src="/logo.png" alt="" className="size-6 rounded-md" />
									</Link>
								</li>
								<li className="hidden min-w-0 items-center gap-2 sm:flex">
									<Link
										href={linkTo("/overview")}
										className={`truncate rounded-sm text-gray-500 hover:text-gray-950 dark:text-gray-400 dark:hover:text-gray-100 ${FOCUS}`}
									>
										{business.name}
									</Link>
									<span
										aria-hidden
										className="text-gray-300 dark:text-gray-600"
									>
										/
									</span>
								</li>
								<li
									className="min-w-0 truncate font-medium text-gray-950 dark:text-gray-50"
									aria-current="page"
								>
									{current?.title ?? "PICKED"}
								</li>
							</ol>
						</nav>
						{isDemo ? (
							<span className="ml-1 hidden shrink-0 items-center rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 ring-1 ring-stone-200 md:inline-flex dark:bg-white/5 dark:text-gray-300 dark:ring-white/10">
								SMASH demo, read-only
							</span>
						) : null}
					</div>
					<div className="flex shrink-0 items-center gap-2 sm:gap-3">
						{lastAudit ? (
							<p className="hidden text-xs whitespace-nowrap text-gray-500 tabular-nums lg:block dark:text-gray-400">
								Last audit{" "}
								<time dateTime={auditMeta.generatedAt}>{lastAudit}</time>
							</p>
						) : null}
						<Link
							href={linkTo("/ai-discovery#ask-live")}
							className={buttonClass(
								"secondary",
								"sm",
								"hidden md:inline-flex",
							)}
						>
							<Sparkles aria-hidden />
							Ask AI live
						</Link>
						<a
							href="/api/picked/owner-report?view=1"
							target="_blank"
							rel="noreferrer"
							className={buttonClass(
								showUserActions || !sessionUser ? "secondary" : "primary",
								"sm",
							)}
							aria-label="Owner report (opens in a new tab)"
						>
							<FileText aria-hidden />
							<span className="hidden sm:inline">Owner report</span>
							<span className="sm:hidden">Report</span>
						</a>
						{showUserActions ? (
							<RunScanButton
								label="Run scan"
								className="h-8 rounded-full px-3.5 text-[0.8125rem]"
							/>
						) : sessionUser ? (
							<Link
								href="/overview"
								className={buttonClass(
									"primary",
									"sm",
									"hidden sm:inline-flex",
								)}
							>
								My workspace
								<ArrowRight aria-hidden />
							</Link>
						) : (
							<Link
								href="/signup"
								className={buttonClass(
									"primary",
									"sm",
									"hidden sm:inline-flex",
								)}
							>
								Audit your business
								<ArrowRight aria-hidden />
							</Link>
						)}
					</div>
				</header>
				<div className="web-app-scroll">{children}</div>
			</main>
		</div>
	);
}
