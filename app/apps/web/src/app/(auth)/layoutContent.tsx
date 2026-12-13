"use client";

import { AppSidebar, formatAuditDate } from "@/components/app-sidebar";
import type { PickedSessionUser } from "@/lib/picked/local-auth";
import type { PickedBusiness } from "@/lib/picked/types";
import { SidebarTrigger } from "@picked/ui";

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

	return (
		<div className="web-app-shell">
			<AppSidebar business={business} sessionUser={sessionUser} auditMeta={auditMeta} />
			<main className="web-app-main">
				<header className="web-app-header h-12 justify-between gap-3 bg-stone-50/90 py-0 pr-4 sm:py-0 sm:pr-6 dark:bg-neutral-950/90">
					<div className="flex min-w-0 items-center gap-2">
						<SidebarTrigger
							className={`size-9 shrink-0 rounded-md border-transparent bg-transparent text-gray-500 shadow-none hover:bg-stone-200/60 hover:text-gray-900 hover:shadow-none dark:bg-transparent dark:hover:bg-white/10 ${FOCUS}`}
						/>
						<span className="flex items-center gap-2 md:hidden">
							<img src="/logo.png" alt="" className="size-5 shrink-0 rounded" />
							<span className="text-sm font-semibold tracking-tight text-gray-950 dark:text-gray-50">PICKED</span>
						</span>
					</div>
					{lastAudit ? (
						<p className="shrink-0 text-xs whitespace-nowrap text-gray-500 tabular-nums dark:text-gray-400">
							Last audit <time dateTime={auditMeta.generatedAt}>{lastAudit}</time>
						</p>
					) : null}
				</header>
				<div className="web-app-scroll">{children}</div>
			</main>
		</div>
	);
}
