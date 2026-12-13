"use client";

import { Card, CardContent } from "@picked/ui";
import { cn } from "@picked/utils";
import Link from "next/link";
import type { ReactNode } from "react";

type AuthFormChromeProps = React.ComponentProps<"div"> & {
	title?: string;
	description?: string;
	googleLabel?: string;
	switchText: string;
	switchLabel: string;
	switchHref: string;
	onGoogleClick?: () => void | Promise<void>;
	children: ReactNode;
};

export const formSurfaceClassName =
	"min-w-0 overflow-hidden rounded-2xl border border-gray-200/80 bg-white py-0 shadow-[0_12px_34px_-24px_rgba(15,23,42,0.18)] dark:border-white/10 dark:bg-neutral-900 dark:shadow-[0_14px_36px_-24px_rgba(0,0,0,0.58)]";

export const formPanelClassName =
	"rounded-2xl border border-gray-200/80 bg-white shadow-[0_12px_34px_-24px_rgba(15,23,42,0.16)] dark:border-white/10 dark:bg-neutral-900";

export const formFieldClassName =
	"h-11 rounded-xl border border-gray-200 bg-white px-3.5 text-sm text-gray-950 placeholder:text-gray-400 focus-visible:border-gray-900 focus-visible:ring-gray-900/15 sm:text-[15px] dark:border-white/15 dark:bg-neutral-950 dark:text-gray-100 dark:placeholder:text-gray-500";

export const formTextareaClassName =
	"min-h-[7rem] rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-950 placeholder:text-gray-400 sm:text-[15px] dark:border-white/15 dark:bg-neutral-950 dark:text-gray-100";

export const formLabelClassName =
	"text-sm font-medium text-gray-800 dark:text-gray-200";

export const formPrimaryButtonClassName =
	"h-11 w-full rounded-xl bg-gray-950 px-4 text-sm font-medium text-white transition-colors hover:bg-gray-800 sm:text-[15px] dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200";

export const formSecondaryButtonClassName =
	"h-10 rounded-xl border border-gray-200 bg-white px-4 text-sm font-medium text-gray-800 transition-colors hover:bg-stone-100 dark:border-white/15 dark:bg-neutral-950 dark:text-gray-200 dark:hover:bg-neutral-800";

export const formToolbarButtonClassName =
	"inline-flex h-9 justify-center rounded-lg border border-gray-200 bg-white px-3.5 text-sm font-medium text-gray-700 hover:bg-stone-100 hover:text-gray-950 dark:border-white/15 dark:bg-neutral-950 dark:text-gray-200 dark:hover:bg-neutral-900";

export const formToolbarGhostButtonClassName =
	"inline-flex h-9 justify-center rounded-lg border border-transparent bg-transparent px-3 text-sm text-gray-600 hover:bg-stone-100 hover:text-gray-950 dark:text-gray-400 dark:hover:bg-neutral-900 dark:hover:text-gray-100";

export const formToolbarSelectClassName =
	"h-9 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700 dark:border-white/15 dark:bg-neutral-950 dark:text-gray-200";

export const formHintClassName =
	"text-xs leading-relaxed text-gray-500 dark:text-gray-400";

export const formDialogContentClassName =
	"min-w-0 w-full max-w-[min(100vw-1rem,32rem)] overflow-hidden rounded-2xl border border-gray-200 bg-white p-0 shadow-xl dark:border-white/10 dark:bg-neutral-950";

export const formDialogHeaderClassName = "space-y-1 px-5 pt-5 pb-0 text-left";
export const formDialogBodyClassName = "grid gap-3 px-5 py-4";
export const formDialogFieldGroupClassName = "grid gap-2.5";
export const formDialogSupportCardClassName =
	"rounded-xl bg-stone-50 px-4 py-3 text-left dark:bg-neutral-900/80";
export const formDialogStickyTopClassName =
	"sticky top-0 z-10 border-b border-gray-100 bg-white/95 px-5 pt-5 pb-4 backdrop-blur-sm dark:border-white/10 dark:bg-neutral-950/95";
export const formDialogScrollBodyClassName = "flex-1 space-y-3.5 overflow-y-auto px-5 pt-4 pb-2";
export const formDialogFooterClassName =
	"flex-col-reverse gap-2.5 border-t border-gray-100 px-5 py-4 sm:flex-row sm:justify-end dark:border-white/10";
export const formSectionTitleClassName = "text-base font-semibold tracking-tight text-gray-950 dark:text-gray-50";
export const formSectionDescriptionClassName = "text-sm leading-6 text-gray-500 dark:text-gray-400";
export const formResponsePreviewCardClassName =
	"rounded-2xl border border-gray-200/70 bg-white px-6 py-6 dark:border-white/10 dark:bg-neutral-900";
export const formResponseMetricsPanelClassName = "rounded-xl bg-transparent px-1 py-1";
export const formSubtleActionClassName =
	"inline-flex items-center text-xs font-medium text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-100";

export function AuthFormChrome({
	switchText,
	switchLabel,
	switchHref,
	children,
	className,
	...props
}: AuthFormChromeProps): React.JSX.Element {
	return (
		<div className={cn("flex flex-col gap-4", className)} {...props}>
			<Card className={formSurfaceClassName}>
				<CardContent className="p-6 sm:p-7">
					<div className="grid min-w-0 gap-5">
						{children}
						<div className="border-t border-gray-100 pt-4 text-center text-sm text-gray-600 dark:border-white/10 dark:text-gray-400">
							{switchText}{" "}
							<Link
								href={switchHref}
								className="font-medium text-gray-950 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-950 dark:text-white dark:decoration-gray-600"
							>
								{switchLabel}
							</Link>
						</div>
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
