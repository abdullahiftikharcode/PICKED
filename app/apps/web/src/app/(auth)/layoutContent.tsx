"use client";

import { AppSidebar, formatAuditDate } from "@/components/app-sidebar";
import { RunScanButton } from "@/components/picked/scan-controls";
import { useWorkspaceMode } from "@/components/picked/workspace-mode";
import type { PickedSessionUser } from "@/lib/picked/local-auth";
import type { PickedBusiness } from "@/lib/picked/types";
import { SidebarTrigger } from "@picked/ui";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

const FOCUS =
	"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-solid focus-visible:outline-emerald-600 dark:focus-visible:outline-emerald-400";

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
	const { isDemo } = useWorkspaceMode();
	const showUserActions = !isDemo && Boolean(sessionUser);

	return (
		<div className="web-app-shell">
			<AppSidebar business={business} sessionUser={sessionUser} auditMeta={auditMeta} />
			<main className="web-app-main">
				<header className="web-app-header h-13 justify-between gap-3 border-b border-gray-200/70 bg-stone-50/90 py-0 pr-4 backdrop-blur-md sm:py-0 sm:pr-6 dark:border-white/10 dark:bg-neutral-950/90">
					<div className="flex min-w-0 items-center gap-2.5">
						<SidebarTrigger
							className={`size-9 shrink-0 rounded-md border-transparent bg-transparent text-gray-500 shadow-none hover:bg-stone-200/60 hover:text-gray-900 hover:shadow-none dark:bg-transparent dark:hover:bg-white/10 ${FOCUS}`}
						/>
						<span className="flex items-center gap-2 md:hidden">
							<img src="/logo.png" alt="" className="size-5 shrink-0 rounded" />
							<span className="font-display text-sm font-semibold tracking-tight text-gray-950 dark:text-gray-50">
								PICKED
							</span>
						</span>
						{isDemo ? (
							<span className="hidden items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 sm:inline-flex dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-300">
								<span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
								SMASH live demo · Read-only
							</span>
						) : null}
					</div>

					<div className="flex items-center gap-2.5 sm:gap-3">
						{lastAudit ? (
							<p className="hidden shrink-0 text-xs whitespace-nowrap text-gray-500 tabular-nums lg:block dark:text-gray-400">
								Last audit <time dateTime={auditMeta.generatedAt}>{lastAudit}</time>
							</p>
						) : null}

						{showUserActions ? (
							<>
								<Link
									href="/onboarding"
									className="hidden h-8 items-center rounded-full border border-gray-200 bg-white px-3.5 text-xs font-medium text-gray-800 transition-colors hover:bg-stone-100 sm:inline-flex dark:border-white/15 dark:bg-neutral-900 dark:text-gray-200 dark:hover:bg-neutral-800"
								>
									New business
								</Link>
								<RunScanButton label="Run scan" className="h-8 rounded-full px-3.5 text-xs" />
							</>
						) : sessionUser ? (
							<Link
								href="/overview"
								className="inline-flex h-8 items-center gap-1.5 rounded-full bg-gray-950 px-3.5 text-xs font-medium text-white transition-colors hover:bg-gray-800 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200"
							>
								My workspace
								<ArrowRight className="size-3.5" aria-hidden />
							</Link>
						) : (
							<>
								<Link
									href="/login"
									className="hidden h-8 items-center px-2.5 text-xs font-medium text-gray-700 hover:text-gray-950 sm:inline-flex dark:text-gray-300 dark:hover:text-white"
								>
									Sign in
								</Link>
								<Link
									href="/signup"
									className="inline-flex h-8 items-center gap-1.5 rounded-full bg-gray-950 px-3.5 text-xs font-medium text-white transition-colors hover:bg-gray-800 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
								>
									Audit your business
									<ArrowRight className="size-3.5" aria-hidden />
								</Link>
							</>
						)}
					</div>
				</header>
				<div className="web-app-scroll">{children}</div>
			</main>
		</div>
	);
}
