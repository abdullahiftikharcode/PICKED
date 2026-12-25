import { loadPickedBundle } from "@/lib/picked/load-bundle";
import type { PickedAIResult, PickedBundle } from "@/lib/picked/types";

export const dynamic = "force-dynamic";

/**
 * A one-page report for the owner: a single HTML file that opens on any phone, with no login and no setup.
 * Whoever runs PICKED downloads it from What to fix and sends it on WhatsApp.
 */

const ENGINES: Array<[PickedAIResult["engine"], string]> = [
	["chatgpt", "ChatGPT"],
	["gemini", "Gemini"],
	["perplexity", "Perplexity"],
];

function ordinal(n: number): string {
	const s = ["th", "st", "nd", "rd"];
	const v = n % 100;
	return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}

function esc(value: unknown): string {
	return String(value ?? "")
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function domainOf(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return url;
	}
}

function day(iso: string): string {
	const d = new Date(iso);
	return Number.isNaN(d.getTime())
		? ""
		: d.toLocaleDateString("en-GB", {
				day: "numeric",
				month: "short",
				year: "numeric",
				timeZone: "Asia/Karachi",
			});
}

/** "3000+" stays "3,000+", as the listing shows it. */
function count(side: {
	reviews: number | null;
	reviewsText: string | null;
}): string {
	const n = (side.reviews ?? 0).toLocaleString("en-US");
	return side.reviewsText?.trim().endsWith("+") ? `${n}+` : n;
}

const OUTCOME_LABEL = {
	picked: "Recommended",
	mentioned: "Mentioned, not recommended",
	missed: "Not mentioned",
	none: "No answer",
} as const;

/** The 18-answer grid: one row per assistant, one column per customer question. */
function tiles(bundle: PickedBundle): string {
	const ids = bundle.queries.map((q) => q.id);
	const head = `<div class="row head" aria-hidden="true"><span class="engine"></span>${ids
		.map((_, i) => `<span class="qn">${i + 1}</span>`)
		.join("")}</div>`;
	const rows = ENGINES.filter(([e]) =>
		bundle.aiResults.some((r) => r.engine === e),
	).map(([engine, label]) => {
		const cells = ids
			.map((id, i) => {
				const r = bundle.aiResults.find(
					(x) => x.engine === engine && x.queryId === id,
				);
				const name = (outcome: keyof typeof OUTCOME_LABEL, extra = "") =>
					`role="img" aria-label="${esc(`${label}, question ${i + 1}: ${OUTCOME_LABEL[outcome]}${extra}`)}" title="${esc(`${OUTCOME_LABEL[outcome]}${extra}`)}"`;
				if (!r) return `<span class="t none" ${name("none")}></span>`;
				if (r.recommended)
					return `<span class="t picked" ${name("picked", r.position ? `, rank ${r.position}` : "")}>${esc(r.position ?? "")}</span>`;
				if (r.businessMentioned)
					return `<span class="t mentioned" ${name("mentioned")}><i class="dot"></i></span>`;
				return `<span class="t missed" ${name("missed")}><i class="dash"></i></span>`;
			})
			.join("");
		return `<div class="row"><span class="engine">${label}</span>${cells}</div>`;
	});
	return `<div class="grid" style="--cols:${ids.length}">${head}${rows.join("")}</div>`;
}

const PRIORITY_LABEL: Record<
	PickedBundle["actions"][number]["priority"],
	string
> = {
	critical: "Critical",
	high: "High",
	medium: "Medium",
};

function render(bundle: PickedBundle): string {
	const biz = bundle.business;
	const ov = bundle.overview;
	const rival = ov.topCompetitor;
	const total = ov.totalQueries;
	const place = biz.neighborhood || biz.city;
	const sites = (bundle.olostep.platformComparisons ?? [])
		.filter((c) => c.aiAnswers)
		.map(
			(c) =>
				`<li><b>${esc(c.domain)}</b> was a source in ${c.aiAnswers} of ${total} answers.${
					c.business.reviews && c.competitor.reviews
						? ` There: ${esc(biz.name)} ${esc(count(c.business))} ${c.business.reviewsSource === "Google" ? "Google reviews" : "ratings"}, ${esc(c.competitor.name)} ${esc(count(c.competitor))}.`
						: ""
				}</li>`,
		)
		.join("");
	const fixes = bundle.actions
		.map(
			(a, i) => `<li class="fix">
      <span class="num" aria-hidden="true">${i + 1}</span>
      <div class="fix-body">
        <h3><span class="sr">Fix ${i + 1}: </span>${esc(a.title)}</h3>
        <p class="tags"><span class="pill ${esc(a.priority)}"><i></i><span class="sr">Priority: </span>${esc(PRIORITY_LABEL[a.priority] ?? a.priority)}</span>${a.noDeveloper ? `<span class="pill easy">No developer needed</span>` : ""}</p>
        <p class="reason">${esc(a.reason)}</p>
        ${a.selfServeUrl ? `<p class="go"><a href="${esc(a.selfServeUrl)}">Open your ${esc(domainOf(a.selfServeUrl))} listing</a></p>` : ""}
      </div>
    </li>`,
		)
		.join("");
	const files = bundle.fixKit?.files.length ?? 0;
	const menuItems =
		bundle.fixKit?.menu.reduce((n, s) => n + s.items.length, 0) ?? 0;
	const collected =
		bundle.aiResults
			.map((r) => r.collectedAt)
			.sort()
			.at(-1) ?? bundle.generatedAt;
	const checked = day(collected);
	const engines = ENGINES.filter(([e]) =>
		bundle.aiResults.some((r) => r.engine === e),
	);
	const hasGap = engines.some(([e]) =>
		bundle.queries.some(
			(q) =>
				!bundle.aiResults.some((r) => r.engine === e && r.queryId === q.id),
		),
	);
	const questions = bundle.queries
		.map((q) => `<li>${esc(q.text)}</li>`)
		.join("");

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>Does AI pick ${esc(biz.name)}? PICKED report</title>
<style>
  :root {
    --ink:#0c0a09; --text:#44403c; --muted:#78716c; --line:#e7e5e4; --tint:#fafaf9;
    --green:#059669; --green-ink:#047857; --amber:#d97706; --amber-ink:#b45309; --rose:#e11d48; --rose-ink:#be123c;
    --display:"Bricolage Grotesque", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    --body:"Geist", "Inter", ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body { margin:0; background:#fff; color:var(--ink); font:16px/1.6 var(--body); -webkit-font-smoothing: antialiased; }
  main { max-width: 720px; margin: 0 auto; padding: 24px 20px 56px; }
  h1, h2, h3 { font-family: var(--display); color: var(--ink); margin: 0; }
  h1 { font-size: clamp(30px, 7.4vw, 42px); line-height: 1.06; letter-spacing: -0.035em; font-weight: 650; text-wrap: balance; margin: 14px 0 12px; }
  h2 { font-size: 20px; line-height: 1.25; letter-spacing: -0.02em; font-weight: 650; margin-bottom: 16px; }
  h3 { font-size: 17px; line-height: 1.3; letter-spacing: -0.01em; font-weight: 600; text-wrap: pretty; }
  p { margin: 0; }
  a { color: var(--ink); text-decoration: underline; text-decoration-color: #d6d3d1; text-underline-offset: 4px; }
  a:hover { text-decoration-color: var(--muted); }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }

  .top { display:flex; align-items:center; justify-content:space-between; gap:16px; padding-bottom:16px; border-bottom:1px solid var(--line); }
  .brand { font-family: var(--display); font-weight: 700; letter-spacing: -0.02em; font-size: 17px; }
  .top time { color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  header.intro { padding: 28px 0 32px; }
  .for { color: var(--muted); font-size: 14px; }
  .lede { color: var(--text); font-size: 17px; line-height: 1.6; max-width: 60ch; text-wrap: pretty; }

  section { border-top: 1px solid var(--line); padding: 32px 0; }

  .stats { display:grid; grid-template-columns: repeat(2, minmax(0, 1fr)); margin-bottom: 28px; }
  .stats > div { padding: 0 20px; border-left: 1px solid var(--line); display:flex; flex-direction:column; justify-content:space-between; }
  .stats > div:first-child { padding-left: 0; border-left: 0; }
  .label { color: var(--muted); font-size: 13px; }
  .big { font-family: var(--display); font-size: 40px; font-weight: 650; letter-spacing: -0.035em; line-height: 1.05; margin-top: 6px; font-variant-numeric: tabular-nums; }
  .big.watch { color: var(--amber-ink); }

  .well { width: fit-content; max-width: 100%; background: var(--tint); border-radius: 16px; box-shadow: inset 0 0 0 1px var(--line); padding: 18px 22px 18px 18px; overflow-x: auto; }
  .grid { display:grid; gap:6px; width:max-content; }
  .row { display:grid; grid-template-columns: 84px repeat(var(--cols), 32px); gap:6px; align-items:center; }
  .row.head { margin-bottom: -2px; }
  .qn { text-align:center; font-size:12px; color: var(--muted); font-variant-numeric: tabular-nums; }
  .engine { font-size: 14px; font-weight: 500; color: var(--text); }
  .t { width:32px; height:32px; border-radius:8px; display:inline-flex; align-items:center; justify-content:center; font-weight:600; font-size:13px; font-variant-numeric: tabular-nums; }
  .t.picked { background: var(--green); color:#fff; }
  .t.mentioned { background:#fef3c7; color:#92400e; box-shadow: inset 0 0 0 1px rgba(217,119,6,.3); }
  .t.missed { background:#ffe4e6; color:var(--rose-ink); box-shadow: inset 0 0 0 1px rgba(225,29,72,.2); }
  .t.none { border:1px dashed #d6d3d1; }
  .dot { width:6px; height:6px; border-radius:50%; background: currentColor; display:block; }
  .dash { width:10px; height:2px; border-radius:2px; background: currentColor; display:block; }
  .legend { list-style:none; padding:0; margin:16px 0 0; display:flex; flex-wrap:wrap; gap:8px 20px; color: var(--muted); font-size: 13px; }
  .legend li { display:flex; align-items:center; gap:8px; }
  .legend .t { width:16px; height:16px; border-radius:4px; font-size:10px; }
  .legend .dot { width:4px; height:4px; } .legend .dash { width:7px; }
  .note { color: var(--muted); font-size: 13px; margin-top: 10px; }
  .questions { margin: 18px 0 0; padding: 0; list-style: none; counter-reset: q; border-top: 1px solid var(--line); }
  .questions li { counter-increment: q; display:grid; grid-template-columns: 24px 1fr; gap: 8px; padding: 10px 0; border-bottom: 1px solid var(--line); font-size: 14px; color: var(--text); line-height: 1.5; }
  .questions li::before { content: counter(q); color: var(--muted); font-variant-numeric: tabular-nums; }

  .sites { list-style:none; margin:0; padding:0; border-top:1px solid var(--line); }
  .sites li { padding: 14px 0; border-bottom: 1px solid var(--line); color: var(--text); font-size: 15px; text-wrap: pretty; }
  .sites b { font-weight: 600; color: var(--ink); }
  .questions li:last-child, .sites li:last-child, .fix:last-child { border-bottom: 0; }
  .questions li:last-child { padding-bottom: 0; }

  ol.fixes { list-style:none; padding:0; margin:0; border-top: 1px solid var(--line); }
  .fix { display:grid; grid-template-columns: 32px 1fr; gap: 14px; padding: 20px 0; border-bottom: 1px solid var(--line); }
  .num { width:32px; height:32px; border-radius:999px; background:#f5f5f4; display:flex; align-items:center; justify-content:center; font-weight:600; font-size:14px; font-variant-numeric: tabular-nums; margin-top: -3px; }
  .fix-body { min-width: 0; }
  .tags { display:flex; flex-wrap:wrap; gap:8px; margin: 10px 0 0; }
  .pill { display:inline-flex; align-items:center; gap:6px; border-radius:999px; padding: 3px 10px; font-size: 12px; font-weight: 500; white-space: nowrap; background:#f9fafb; color:#374151; box-shadow: inset 0 0 0 1px rgba(17,24,39,.1); }
  .pill i { width:6px; height:6px; border-radius:50%; background:#9ca3af; display:block; }
  .pill.critical { background:#fff1f2; color: var(--rose-ink); box-shadow: inset 0 0 0 1px rgba(225,29,72,.15); }
  .pill.critical i { background:#f43f5e; }
  .pill.high { background:#fffbeb; color:#92400e; box-shadow: inset 0 0 0 1px rgba(217,119,6,.15); }
  .pill.high i { background:#f59e0b; }
  .pill.easy { background:#ecfdf5; color: var(--green-ink); box-shadow: inset 0 0 0 1px rgba(5,150,105,.15); }
  .reason { color: var(--text); font-size: 15px; margin-top: 10px; text-wrap: pretty; }
  .go { margin-top: 10px; font-size: 15px; font-weight: 500; }
  .files { margin-top: 18px; background: var(--tint); border-radius: 12px; box-shadow: inset 0 0 0 1px var(--line); padding: 14px 16px; color: var(--text); font-size: 15px; }

  footer { border-top: 1px solid var(--line); padding-top: 18px; color: var(--muted); font-size: 13px; }

  @media (max-width: 480px) {
    main { padding: 18px 18px 48px; }
    header.intro { padding: 24px 0 28px; }
    .lede { font-size: 16px; }
    section { padding: 28px 0; }
    .stats > div { padding: 0 0 0 16px; }
    .stats > div:first-child { padding-left: 0; }
    .big { font-size: 30px; }
    .well { padding: 14px 16px 14px 14px; }
    .row { grid-template-columns: 76px repeat(var(--cols), 30px); gap: 5px; }
    .grid { gap: 5px; }
    .t { width:30px; height:30px; }
    }

  @media print {
    @page { margin: 14mm; }
    body { font-size: 11pt; }
    main { max-width: none; padding: 0; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    section, .fix, .sites li, .well, .stats { break-inside: avoid; }
    h2 { break-after: avoid; }
    a { text-decoration: none; }
    .go a::after { content: " (" attr(href) ")"; color: var(--muted); font-weight: 400; font-size: 9pt; word-break: break-all; }
    .well { overflow: visible; }
  }
</style>
</head>
<body>
<main>
  <div class="top">
    <span class="brand">PICKED</span>
    ${checked ? `<time datetime="${esc(collected)}">Checked ${esc(checked)}</time>` : ""}
  </div>

  <header class="intro">
    <p class="for">PICKED report for ${esc(biz.name)}, ${esc(place)}</p>
    <h1>AI recommends ${esc(biz.name)} in ${ov.recommendedCount} of ${total} answers</h1>
    <p class="lede">We asked ChatGPT, Gemini and Perplexity the ${bundle.queries.length} questions your customers ask.${rival ? ` ${esc(rival.name)} was recommended in ${rival.recommendedCount} of ${total}.` : ""}</p>
  </header>

  <section aria-label="Every answer">
    <div class="stats">
      <div><p class="label">Recommended</p><p class="big watch">${ov.recommendedCount} of ${total}</p></div>
      ${ov.averagePosition ? `<div><p class="label">Usual rank when recommended</p><p class="big">About ${esc(ordinal(Math.round(Number(ov.averagePosition))))}</p></div>` : ""}
    </div>
    <div class="well">${tiles(bundle)}</div>
    <ul class="legend">
      <li><span class="t picked" aria-hidden="true">1</span>Recommended (number = rank)</li>
      <li><span class="t mentioned" aria-hidden="true"><i class="dot"></i></span>Mentioned, not recommended</li>
      <li><span class="t missed" aria-hidden="true"><i class="dash"></i></span>Not mentioned</li>${
				hasGap
					? `\n      <li><span class="t none" aria-hidden="true"></span>No answer</li>`
					: ""
			}
    </ul>
    <p class="note">Columns are the ${bundle.queries.length} questions:</p>
    <ol class="questions">${questions}</ol>
  </section>

  ${sites ? `<section><h2>Where AI reads about you</h2><ul class="sites">${sites}</ul></section>` : ""}

  <section>
    <h2>Fix these first</h2>
    <ol class="fixes">${fixes}</ol>
    ${files ? `<p class="files">${files} ready files with your ${menuItems}-item menu and prices are waiting for whoever runs your website.</p>` : ""}
  </section>

  <footer>Checked on ${checked} by PICKED. Web data read by Olostep.</footer>
</main>
</body>
</html>`;
}

export async function GET(request: Request) {
	const bundle = loadPickedBundle();
	if (!bundle.overview.totalQueries) {
		return new Response("Run an audit first.", { status: 404 });
	}
	const inline = new URL(request.url).searchParams.get("view") === "1";
	const slug =
		bundle.business.name
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-|-$/g, "") || "business";
	return new Response(render(bundle), {
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			...(inline
				? {}
				: {
						"Content-Disposition": `attachment; filename="${slug}-ai-report.html"`,
					}),
		},
	});
}
