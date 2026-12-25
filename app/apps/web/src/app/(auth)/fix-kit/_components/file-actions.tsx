"use client";

import { buttonClass } from "@/components/picked/primitives";
import { cn } from "@picked/utils";
import { Check, ChevronDown, Copy, Download } from "lucide-react";
import {
	createContext,
	useContext,
	useEffect,
	useId,
	useRef,
	useState,
} from "react";
import type { ReactNode } from "react";

export interface KitFile {
	id: string;
	filename: string;
	content: string;
	mime: string;
}

/** The kit's files, sent to the browser once and shared by every button that copies, downloads or shows them. */
const FilesContext = createContext<KitFile[]>([]);

export function FixKitFiles({
	files,
	children,
}: { files: KitFile[]; children: ReactNode }) {
	return (
		<FilesContext.Provider value={files}>{children}</FilesContext.Provider>
	);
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

async function copyText(text: string): Promise<boolean> {
	try {
		if (!navigator.clipboard?.writeText)
			throw new Error("Clipboard unavailable");
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return copyWithTextarea(text);
	}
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

/** A pill that copies `text` and says so for two seconds. */
export function CopyButton({
	text,
	label = "Copy",
	ariaLabel,
	size = "sm",
	className,
}: {
	text: string;
	label?: string;
	ariaLabel?: string;
	size?: "sm" | "md";
	className?: string;
}) {
	const [status, flash] = useFlash<"idle" | "copied" | "failed">("idle");
	return (
		<button
			type="button"
			onClick={async () => flash((await copyText(text)) ? "copied" : "failed")}
			aria-label={ariaLabel}
			className={cn(
				buttonClass("secondary", size),
				status === "copied" && "text-emerald-700 dark:text-emerald-400",
				status === "failed" && "text-rose-700 dark:text-rose-400",
				className,
			)}
		>
			{status === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
			<span aria-live="polite">
				{status === "copied"
					? "Copied"
					: status === "failed"
						? "Copy failed"
						: label}
			</span>
		</button>
	);
}

/**
 * One row of the file browser: the server-rendered `head` (icon, name, description),
 * Copy / Download / View pills, and, when opened, where the file goes plus its code.
 */
export function FileItem({
	id,
	head,
	where,
}: { id: string; head: ReactNode; where: ReactNode }) {
	const file = useContext(FilesContext).find((f) => f.id === id);
	const [open, setOpen] = useState(false);
	const panelId = useId();
	if (!file) return null;
	const lines = file.content.split("\n").length;

	return (
		<li className="px-6 py-5 sm:px-8">
			<div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-8">
				<div className="min-w-0 flex-1">{head}</div>
				<div className="flex flex-wrap items-center gap-1.5 md:pt-0.5">
					<CopyButton
						text={file.content}
						ariaLabel={`Copy ${file.filename}`}
						className="md:min-w-[5.75rem]"
					/>
					<button
						type="button"
						onClick={() => downloadFile(file)}
						aria-label={`Download ${file.filename}`}
						className={buttonClass("secondary", "sm")}
					>
						<Download aria-hidden />
						Download
					</button>
					<button
						type="button"
						onClick={() => setOpen((v) => !v)}
						aria-expanded={open}
						aria-controls={panelId}
						className={buttonClass("ghost", "sm", "md:min-w-[4.75rem]")}
					>
						{open ? "Hide" : "View"}
						<ChevronDown
							aria-hidden
							className={cn(
								"transition-transform duration-200 motion-reduce:transition-none",
								open && "rotate-180",
							)}
						/>
					</button>
				</div>
			</div>

			<div id={panelId} hidden={!open} className="mt-4 space-y-3 md:ml-14">
				{open ? (
					<>
						<div className="text-sm leading-relaxed">
							<p className="text-gray-500 dark:text-gray-400">
								Where to put it
							</p>
							<p className="mt-0.5 max-w-[72ch] text-gray-800 dark:text-gray-200">
								{where}
							</p>
						</div>
						<div className="overflow-hidden rounded-xl bg-stone-50 ring-1 ring-stone-200/70 ring-inset dark:bg-white/[0.04] dark:ring-white/10">
							<div className="flex items-center justify-between gap-4 border-b border-stone-200/70 px-4 py-2 text-xs text-gray-500 dark:border-white/10 dark:text-gray-400">
								<span className="truncate font-mono">{file.filename}</span>
								<span className="shrink-0 tabular-nums">
									{lines.toLocaleString("en-US")}{" "}
									{lines === 1 ? "line" : "lines"}
								</span>
							</div>
							<pre
								tabIndex={0}
								aria-label={`${file.filename} contents`}
								className="max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap text-gray-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-950 dark:text-gray-300"
							>
								{file.content}
							</pre>
						</div>
					</>
				) : null}
			</div>
		</li>
	);
}

/** Every file, downloaded one after another. */
export function DownloadAll({
	variant = "secondary",
	size = "sm",
	className,
}: {
	variant?: "primary" | "secondary";
	size?: "sm" | "md";
	className?: string;
}) {
	const files = useContext(FilesContext);
	const [status, flash, setStatus] = useFlash<"idle" | "busy" | "done">("idle");
	if (files.length === 0) return null;
	const label =
		files.length === 1
			? "Download the file"
			: `Download all ${files.length} files`;

	async function onDownloadAll() {
		setStatus("busy");
		for (let i = 0; i < files.length; i++) {
			if (i > 0) await new Promise((resolve) => setTimeout(resolve, 400));
			downloadFile(files[i] as KitFile);
		}
		flash("done");
	}

	return (
		<button
			type="button"
			onClick={onDownloadAll}
			disabled={status === "busy"}
			className={cn(
				buttonClass(variant, size),
				"disabled:opacity-60",
				status === "done" &&
					variant === "secondary" &&
					"text-emerald-700 dark:text-emerald-400",
				className,
			)}
		>
			{status === "done" ? <Check aria-hidden /> : <Download aria-hidden />}
			<span aria-live="polite">
				{status === "busy"
					? "Downloading…"
					: status === "done"
						? `Downloaded ${files.length} ${files.length === 1 ? "file" : "files"}`
						: label}
			</span>
		</button>
	);
}
