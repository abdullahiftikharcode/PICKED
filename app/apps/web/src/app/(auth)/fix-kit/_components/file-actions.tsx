"use client";

import { cn } from "@picked/utils";
import { Check, Copy, Download } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

const BUTTON =
	"inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 motion-reduce:transition-none dark:focus-visible:outline-gray-100 [&_svg]:size-4 [&_svg]:shrink-0";

const PRIMARY = "bg-gray-950 text-white hover:bg-gray-800 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-200";

const SECONDARY =
	"bg-white text-gray-800 ring-1 ring-gray-200 ring-inset hover:bg-stone-50 hover:text-gray-950 dark:bg-white/5 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-white/10";

export interface KitFile {
	id: string;
	filename: string;
	content: string;
	mime: string;
}

/** The kit's files, sent to the browser once and shared by every button that copies or downloads them. */
const FilesContext = createContext<KitFile[]>([]);

export function FixKitFiles({ files, children }: { files: KitFile[]; children: ReactNode }) {
	return <FilesContext.Provider value={files}>{children}</FilesContext.Provider>;
}

function downloadFile(file: KitFile) {
	const blob = new Blob([file.content], { type: `${file.mime};charset=utf-8` });
	const href = URL.createObjectURL(blob);
	const link = document.createElement("a");
	link.href = href;
	link.download = file.filename;
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
	setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function copyWithTextarea(text: string): boolean {
	const area = document.createElement("textarea");
	area.value = text;
	area.setAttribute("readonly", "");
	area.style.position = "fixed";
	area.style.opacity = "0";
	document.body.appendChild(area);
	area.select();
	let ok = false;
	try {
		ok = document.execCommand("copy");
	} catch {
		ok = false;
	}
	document.body.removeChild(area);
	return ok;
}

/** A status that falls back to "idle" two seconds after it was set. */
function useFlash<T extends string>(idle: T) {
	const [status, setStatus] = useState<T>(idle);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(
		() => () => {
			if (timer.current) clearTimeout(timer.current);
		},
		[],
	);
	function flash(next: T, ms = 2000) {
		setStatus(next);
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => setStatus(idle), ms);
	}
	return [status, flash, setStatus] as const;
}

/** Copy and Download for one fix-kit file. */
export function FileActions({ id, className }: { id: string; className?: string }) {
	const file = useContext(FilesContext).find((f) => f.id === id);
	const [status, flash] = useFlash<"idle" | "copied" | "failed">("idle");
	if (!file) return null;

	async function onCopy() {
		if (!file) return;
		try {
			if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
			await navigator.clipboard.writeText(file.content);
			flash("copied");
		} catch {
			flash(copyWithTextarea(file.content) ? "copied" : "failed");
		}
	}

	return (
		<div className={cn("flex shrink-0 items-center gap-2", className)}>
			<button
				type="button"
				onClick={onCopy}
				aria-label={`Copy ${file.filename}`}
				className={cn(
					BUTTON,
					SECONDARY,
					"min-w-[6.5rem]",
					status === "copied" && "text-emerald-700 dark:text-emerald-400",
					status === "failed" && "text-rose-700 dark:text-rose-400",
				)}
			>
				{status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
				<span aria-live="polite">
					{status === "copied" ? "Copied" : status === "failed" ? "Copy failed" : "Copy"}
				</span>
			</button>
			<button
				type="button"
				onClick={() => downloadFile(file)}
				aria-label={`Download ${file.filename}`}
				className={cn(BUTTON, SECONDARY)}
			>
				<Download aria-hidden />
				Download
			</button>
		</div>
	);
}

/** "Send to your developer": a prefilled WhatsApp message plus every file, downloaded one after another. */
export function HandoffActions({ whatsappHref }: { whatsappHref: string | null }) {
	const files = useContext(FilesContext);
	const [status, flash, setStatus] = useFlash<"idle" | "busy" | "done">("idle");
	const label = files.length === 1 ? "Download the file" : `Download all ${files.length} files`;

	async function onDownloadAll() {
		setStatus("busy");
		for (let i = 0; i < files.length; i++) {
			if (i > 0) await new Promise((resolve) => setTimeout(resolve, 400));
			downloadFile(files[i] as KitFile);
		}
		flash("done");
	}

	if (files.length === 0) return null;

	return (
		<div className="flex flex-col gap-2 sm:flex-row">
			{whatsappHref ? (
				<a
					href={whatsappHref}
					target="_blank"
					rel="noreferrer"
					className={cn(BUTTON, PRIMARY, "h-auto min-h-9 py-2 text-center leading-snug whitespace-normal sm:whitespace-nowrap")}
				>
					Send to your developer on WhatsApp
				</a>
			) : null}
			<button
				type="button"
				onClick={onDownloadAll}
				disabled={status === "busy"}
				className={cn(
					BUTTON,
					whatsappHref ? SECONDARY : PRIMARY,
					"disabled:opacity-60",
					status === "done" && whatsappHref && "text-emerald-700 dark:text-emerald-400",
				)}
			>
				{status === "done" ? <Check aria-hidden /> : <Download aria-hidden />}
				<span aria-live="polite">
					{status === "busy" ? "Downloading…" : status === "done" ? `Downloaded ${files.length} files` : label}
				</span>
			</button>
		</div>
	);
}
