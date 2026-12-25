"use client";

import { Fragment, useState } from "react";
import { FOCUS, cx } from "./ui";

type Lang = "en" | "ur";

const LANGS: Array<{ id: Lang; label: string; htmlLang: string }> = [
	{ id: "en", label: "English", htmlLang: "en" },
	{ id: "ur", label: "Roman Urdu", htmlLang: "ur-Latn" },
];

/** WhatsApp formatting: *text* is bold. Line breaks are kept by the container's pre-wrap. */
function WhatsAppText({ text }: { text: string }) {
	const parts = text.split(/(\*[^*\n]+\*)/g);
	return (
		<>
			{parts.map((p, i) =>
				p.length > 2 && p.startsWith("*") && p.endsWith("*") ? (
					<strong key={i} className="font-semibold">
						{p.slice(1, -1)}
					</strong>
				) : (
					<Fragment key={i}>{p}</Fragment>
				),
			)}
		</>
	);
}

/** Phone preview of the weekly WhatsApp report, with an English / Roman Urdu switch. */
export function KitReportPreview({
	en,
	ur,
	date,
}: { en: string; ur: string; date: string }) {
	const [lang, setLang] = useState<Lang>("en");
	const text: Record<Lang, string> = { en, ur };

	return (
		<div className="mx-auto w-full max-w-[22rem]">
			<div
				role="group"
				aria-label="Report language"
				className="mx-auto flex w-fit rounded-full bg-white p-1 ring-1 ring-stone-200"
			>
				{LANGS.map((l) => {
					const active = l.id === lang;
					return (
						<button
							key={l.id}
							type="button"
							aria-pressed={active}
							onClick={() => setLang(l.id)}
							className={cx(
								"h-11 rounded-full px-5 font-medium text-sm transition-colors duration-150 sm:h-9 sm:px-4",
								active
									? "bg-gray-950 text-white"
									: "text-gray-600 hover:text-gray-950",
								FOCUS,
							)}
						>
							{l.label}
						</button>
					);
				})}
			</div>

			<div className="mt-5 rounded-[2.5rem] bg-white p-2.5 ring-1 ring-stone-200">
				<div className="overflow-hidden rounded-[2rem] ring-1 ring-stone-200">
					<div className="bg-white px-4 pt-2.5 pb-3">
						<div
							aria-hidden="true"
							className="mx-auto h-[22px] w-[84px] rounded-full bg-gray-950"
						/>
						<div className="mt-3 flex items-center gap-3">
							<img
								src="/logo.png"
								alt=""
								className="size-9 shrink-0 rounded-full"
							/>
							<div className="min-w-0">
								<p className="font-semibold text-[0.9375rem] text-gray-950 leading-tight">
									PICKED
								</p>
								<p className="text-gray-600 text-xs leading-tight">
									Weekly AI report
								</p>
							</div>
						</div>
					</div>
					<div className="border-stone-200 border-t bg-stone-100 px-3 pt-4 pb-6">
						{date ? (
							<p className="mx-auto w-fit rounded-md bg-white px-2 py-0.5 font-medium text-[0.6875rem] text-gray-600">
								{date}
							</p>
						) : null}
						{/* Both texts share one grid cell so switching language never changes the height. */}
						<div className="mt-3 grid">
							{LANGS.map((l) => {
								const active = l.id === lang;
								return (
									<div
										key={l.id}
										lang={l.htmlLang}
										aria-hidden={!active}
										className={cx(
											"col-start-1 row-start-1 self-start",
											active ? "visible" : "invisible",
										)}
									>
										<div className="w-[92%] whitespace-pre-wrap break-words rounded-2xl rounded-tl-md bg-white px-3.5 py-3 text-[0.8125rem] text-gray-950 leading-[1.55] ring-1 ring-stone-200/80">
											<WhatsAppText text={text[l.id]} />
										</div>
									</div>
								);
							})}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
