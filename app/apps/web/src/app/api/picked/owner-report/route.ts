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
		: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" });
}

/** "3000+" stays "3,000+", as the listing shows it. */
function count(side: { reviews: number | null; reviewsText: string | null }): string {
	const n = (side.reviews ?? 0).toLocaleString("en-US");
	return side.reviewsText?.trim().endsWith("+") ? `${n}+` : n;
}

function tiles(bundle: PickedBundle): string {
	const ids = bundle.queries.map((q) => q.id);
	const rows = ENGINES.filter(([e]) => bundle.aiResults.some((r) => r.engine === e)).map(([engine, label]) => {
		const cells = ids
			.map((id) => {
				const r = bundle.aiResults.find((x) => x.engine === engine && x.queryId === id);
				if (!r) return `<span class="t none" title="No answer"></span>`;
				if (r.recommended) return `<span class="t picked" title="Recommended">${esc(r.position ?? "")}</span>`;
				if (r.businessMentioned) return `<span class="t mentioned" title="Mentioned"><i class="dot"></i></span>`;
				return `<span class="t missed" title="Not mentioned"><i class="dash"></i></span>`;
			})
			.join("");
		return `<div class="row"><span class="engine">${label}</span>${cells}</div>`;
	});
	return rows.join("");
}

function render(bundle: PickedBundle): string {
	const biz = bundle.business;
	const ov = bundle.overview;
	const rival = ov.topCompetitor;
	const total = ov.totalQueries;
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
  <p class="fix-head"><span class="pri ${esc(a.priority)}">${i + 1}</span><b>${esc(a.title)}</b>${a.noDeveloper ? ` <span class="chip">No developer needed</span>` : ""}</p>
  <p>${esc(a.reason)}</p>
  ${a.selfServeUrl ? `<p><a href="${esc(a.selfServeUrl)}">Open your ${esc(domainOf(a.selfServeUrl))} listing</a></p>` : ""}
</li>`,
		)
		.join("");
	const files = bundle.fixKit?.files.length ?? 0;
	const menuItems = bundle.fixKit?.menu.reduce((n, s) => n + s.items.length, 0) ?? 0;
	const collected = bundle.aiResults.map((r) => r.collectedAt).sort().at(-1) ?? bundle.generatedAt;

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Does AI pick ${esc(biz.name)}? PICKED report</title>
<style>
  :root { --ink:#0a0a0a; --muted:#57534e; --line:#e7e5e4; --bg:#fafaf9; --green:#059669; --amber:#d97706; --rose:#e11d48; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font:16px/1.55 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 640px; margin: 0 auto; padding: 28px 20px 48px; }
  h1 { font-size: 30px; line-height: 1.15; letter-spacing: -0.02em; margin: 6px 0 8px; }
  h2 { font-size: 18px; margin: 0 0 12px; letter-spacing: -0.01em; }
  p { margin: 0 0 8px; }
  .sub { color: var(--muted); }
  section { background:#fff; border:1px solid var(--line); border-radius:16px; padding:20px; margin-top:16px; }
  .big { font-size: 44px; font-weight: 700; letter-spacing: -0.03em; color: var(--amber); line-height: 1; }
  .stats { display:flex; gap:28px; flex-wrap:wrap; margin-top:6px; }
  .stats div { min-width: 140px; }
  .label { color: var(--muted); font-size: 14px; }
  .row { display:flex; align-items:center; gap:6px; margin:6px 0; }
  .engine { width: 84px; font-size: 14px; color: var(--muted); }
  .t { width:30px; height:30px; border-radius:8px; display:inline-flex; align-items:center; justify-content:center; font-weight:600; font-size:13px; }
  .t.picked { background: var(--green); color:#fff; }
  .t.mentioned { background:#fef3c7; color:#92400e; box-shadow: inset 0 0 0 1px rgba(217,119,6,.3); }
  .t.missed { background:#ffe4e6; color:#be123c; box-shadow: inset 0 0 0 1px rgba(225,29,72,.2); }
  .t.none { border:1px dashed #d6d3d1; }
  .dot { width:6px; height:6px; border-radius:50%; background: currentColor; display:block; }
  .dash { width:10px; height:2px; border-radius:2px; background: currentColor; display:block; }
  .legend { color: var(--muted); font-size: 13px; margin-top: 10px; }
  ul { margin:0; padding-left: 18px; }
  li { margin-bottom: 8px; }
  ol.fixes { list-style:none; padding:0; margin:0; }
  .fix { border-top:1px solid var(--line); padding:14px 0 6px; }
  .fix:first-child { border-top:0; padding-top:0; }
  .fix-head { display:grid; grid-template-columns: 24px 1fr; column-gap:10px; row-gap:6px; align-items:start; }
  .fix-head .chip { grid-column: 2; justify-self: start; }
  .fix > p:not(.fix-head) { margin-left: 34px; }
  .pri { width:24px; height:24px; border-radius:999px; display:inline-flex; align-items:center; justify-content:center; font-size:13px; font-weight:700; color:#fff; background:#78716c; }
  .pri.critical { background: var(--rose); } .pri.high { background: var(--amber); }
  .chip { font-size:12px; background:#f5f5f4; border-radius:6px; padding:2px 8px; color:#44403c; }
  a { color: var(--ink); text-underline-offset: 3px; }
  footer { color: var(--muted); font-size: 13px; margin-top: 20px; }
</style>
</head>
<body>
<main>
  <p class="sub">PICKED report for ${esc(biz.name)}, ${esc(biz.neighborhood || biz.city)}</p>
  <h1>AI recommends ${esc(biz.name)} in ${ov.recommendedCount} of ${total} answers</h1>
  <p class="sub">We asked ChatGPT, Gemini and Perplexity the ${bundle.queries.length} questions your customers ask.${rival ? ` ${esc(rival.name)} was recommended in ${rival.recommendedCount} of ${total}.` : ""}</p>

  <section>
    <div class="stats">
      <div><div class="label">Recommended</div><div class="big">${ov.recommendedCount} of ${total}</div></div>
      ${ov.averagePosition ? `<div><div class="label">Usual rank when recommended</div><div class="big" style="color:var(--ink)">About ${esc(ordinal(Math.round(Number(ov.averagePosition))))}</div></div>` : ""}
    </div>
    <div style="margin-top:18px">${tiles(bundle)}</div>
    <p class="legend">Green = recommended (number = rank). Dot = mentioned, not recommended. Dash = not mentioned. Columns are the ${bundle.queries.length} questions.</p>
  </section>

  ${sites ? `<section><h2>Where AI reads about you</h2><ul>${sites}</ul></section>` : ""}

  <section>
    <h2>Fix these first</h2>
    <ol class="fixes">${fixes}</ol>
    ${files ? `<p class="sub" style="margin-top:10px">${files} ready files with your ${menuItems}-item menu and prices are waiting for whoever runs your website.</p>` : ""}
  </section>

  <footer>Checked on ${day(collected)} by PICKED. Web data read by Olostep.</footer>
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
	const slug = bundle.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "business";
	return new Response(render(bundle), {
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			...(inline ? {} : { "Content-Disposition": `attachment; filename="${slug}-ai-report.html"` }),
		},
	});
}
