import fs from "node:fs";
import path from "node:path";
import {
	ensurePickedEnv,
	loadPickedBundle,
	resolveStagesRoot,
} from "@/lib/picked/load-bundle";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function getWahaConfig() {
	ensurePickedEnv();
	return {
		baseUrl: (process.env.WAHA_URL || "http://localhost:3001").replace(/\/$/, ""),
		apiKey: (process.env.WAHA_API_KEY || "").trim(),
		session: "default",
	};
}

function wahaHeaders(apiKey: string): Record<string, string> {
	const h: Record<string, string> = { "Content-Type": "application/json" };
	if (apiKey) h["X-Api-Key"] = apiKey;
	return h;
}

function readLocalAlertState() {
	const stage06Out = path.join(
		resolveStagesRoot(),
		"06_monitoring-and-alerts",
		"output",
	);
	const configFile = path.join(stage06Out, "config.json");
	const receiptFile = path.join(stage06Out, "alert-receipt.json");
	const payloadFile = path.join(stage06Out, "alert-payload.json");

	const config = fs.existsSync(configFile)
		? (JSON.parse(fs.readFileSync(configFile, "utf8")) as {
				recipientPhone?: string;
			})
		: { recipientPhone: "" };
	const lastReceipt = fs.existsSync(receiptFile)
		? JSON.parse(fs.readFileSync(receiptFile, "utf8"))
		: null;
	const lastPayload = fs.existsSync(payloadFile)
		? JSON.parse(fs.readFileSync(payloadFile, "utf8"))
		: null;

	return { stage06Out, configFile, config, lastReceipt, lastPayload };
}

type AlertLanguage = "en" | "ur";

/** WhatsApp alert text. "ur" is Roman Urdu, the way most Lahore owners text. */
function buildAlertPreview(language: AlertLanguage = "en"): string {
	const bundle = loadPickedBundle();
	const biz = bundle.business;
	const ov = bundle.overview;
	const topComp = ov.topCompetitor;
	const topAction = bundle.actions[0];
	// Sites AI used in the most answers (a link count would favour one long answer).
	const citedSites = [...(bundle.olostep.aiCitedDomains ?? [])]
		.sort((a, b) => (b.answers ?? 0) - (a.answers ?? 0) || b.citations - a.citations)
		.slice(0, 3)
		.map((d) => d.domain);
	const engines = (ov.enginesTested ?? [])
		.map((e) => ({ chatgpt: "ChatGPT", perplexity: "Perplexity", gemini: "Gemini" })[e] ?? e)
		.join(", ")
		.replace(/, ([^,]*)$/, language === "ur" ? " aur $1" : " and $1");
	const questions = ov.questionsCount ?? bundle.queries.length;

	if (ov.totalQueries === 0) {
		return "";
	}

	const rivalPicks = topComp ? (topComp.recommendedCount ?? topComp.beatTargetCount) : 0;

	if (language === "ur") {
		const lines = [
			`*PICKED AI report: ${biz.name}* (${biz.neighborhood || biz.city})`,
			"",
			`Humne ${engines || "AI apps"} se wohi ${questions} sawal pooche jo aap ke customers poochte hain.`,
			"",
			`• AI ne ${ov.totalQueries} jawabon mein se ${ov.recommendedCount} mein ${biz.name} ko chuna.`,
		];
		if (topComp && rivalPicks) {
			lines.push(`• ${topComp.name} ko ${rivalPicks} mein chuna.`);
		}
		if (citedSites.length > 0) {
			lines.push(`• AI ne sab se zyada yeh sites parhi: ${citedSites.join(", ")}`);
		}
		if (topAction) {
			lines.push(`• Sab se pehle yeh karein: ${topAction.title}`);
		}
		lines.push("", 'PICKED kholein aur "What to fix" mein tayyar files dekhein.');
		return lines.join("\n");
	}

	const lines = [
		`*PICKED AI report: ${biz.name}* (${biz.neighborhood || biz.city})`,
		"",
		`We asked ${engines || "AI apps"} the ${questions} questions your customers ask.`,
		"",
		`• AI picked ${biz.name} in ${ov.recommendedCount} of ${ov.totalQueries} answers.`,
	];
	if (topComp && rivalPicks) {
		lines.push(`• ${topComp.name} was picked in ${rivalPicks}.`);
	}
	if (citedSites.length > 0) {
		lines.push(`• AI read these sites most: ${citedSites.join(", ")}`);
	}
	if (topAction) {
		lines.push(`• Fix this first: ${topAction.title}`);
	}
	lines.push("", 'Open PICKED and go to "What to fix" for the ready files.');
	return lines.join("\n");
}

export async function GET(request: Request) {
	const { searchParams } = new URL(request.url);
	const wantQr = searchParams.get("qr") === "1";
	const { baseUrl, apiKey, session } = getWahaConfig();

	if (wantQr) {
		try {
			const qrResp = await fetch(`${baseUrl}/api/${session}/auth/qr?format=image`, {
				headers: wahaHeaders(apiKey),
				cache: "no-store",
			});
			if (!qrResp.ok) {
				return NextResponse.json(
					{ error: `WAHA QR unavailable (${qrResp.status})` },
					{ status: qrResp.status },
				);
			}
			const buf = await qrResp.arrayBuffer();
			return new NextResponse(buf, {
				headers: {
					"Content-Type": qrResp.headers.get("content-type") || "image/png",
					"Cache-Control": "no-store",
				},
			});
		} catch (error) {
			return NextResponse.json(
				{ error: error instanceof Error ? error.message : "WAHA unreachable" },
				{ status: 502 },
			);
		}
	}

	const { config, lastReceipt, lastPayload } = readLocalAlertState();
	let sessionStatus = "UNREACHABLE";
	let me: unknown = null;
	let wahaError: string | null = null;

	try {
		const resp = await fetch(`${baseUrl}/api/sessions/${session}`, {
			headers: wahaHeaders(apiKey),
			cache: "no-store",
			signal: AbortSignal.timeout(2500),
		});
		if (resp.status === 404) {
			sessionStatus = "STOPPED";
		} else if (resp.ok) {
			const data = (await resp.json()) as { status?: string; me?: unknown };
			sessionStatus = data.status || "UNKNOWN";
			me = data.me ?? null;
		} else {
			sessionStatus = `HTTP_${resp.status}`;
			wahaError = await resp.text();
		}
	} catch (error) {
		wahaError = error instanceof Error ? error.message : "WAHA container offline";
	}

	const storedPhone =
		(config.recipientPhone || "").trim() ||
		String(lastReceipt?.recipient || "").replace(/@c\.us$/i, "");

	return NextResponse.json({
		wahaUrl: baseUrl,
		session,
		sessionStatus,
		me,
		wahaError,
		recipientPhone: storedPhone,
		previewText: buildAlertPreview("en"),
		previewTextUrdu: buildAlertPreview("ur"),
		lastReceipt,
		lastPayload,
	});
}

export async function POST(request: Request) {
	const { baseUrl, apiKey, session } = getWahaConfig();
	const { stage06Out, configFile } = readLocalAlertState();

	try {
		const body = (await request.json()) as {
			action: "start" | "logout" | "savePhone" | "send";
			recipientPhone?: string;
			language?: AlertLanguage;
		};

		if (body.recipientPhone !== undefined) {
			fs.writeFileSync(
				configFile,
				JSON.stringify({ recipientPhone: body.recipientPhone.trim() }, null, 2),
			);
		}

		if (body.action === "savePhone") {
			return NextResponse.json({ ok: true });
		}

		if (body.action === "start") {
			// Check existing session state so re-clicking never fails with 422 "already exists"
			const checkResp = await fetch(`${baseUrl}/api/sessions/${session}`, {
				headers: wahaHeaders(apiKey),
				cache: "no-store",
			});

			if (checkResp.status === 404) {
				const createResp = await fetch(`${baseUrl}/api/sessions`, {
					method: "POST",
					headers: wahaHeaders(apiKey),
					body: JSON.stringify({ name: session, start: true }),
				});
				if (!createResp.ok) {
					const txt = await createResp.text();
					return NextResponse.json(
						{ error: `Failed to create WAHA session: ${txt}` },
						{ status: 502 },
					);
				}
				return NextResponse.json({ ok: true, status: "STARTING" });
			}

			if (!checkResp.ok) {
				const txt = await checkResp.text();
				return NextResponse.json(
					{ error: `WAHA status check failed (${checkResp.status}): ${txt}` },
					{ status: 502 },
				);
			}

			const existing = (await checkResp.json()) as { status?: string };
			const curStatus = existing.status || "";

			if (curStatus === "WORKING" || curStatus === "SCAN_QR_CODE" || curStatus === "STARTING") {
				return NextResponse.json({ ok: true, status: curStatus });
			}

			const endpoint =
				curStatus === "STOPPED"
					? `${baseUrl}/api/sessions/${session}/start`
					: `${baseUrl}/api/sessions/${session}/restart`;

			const startResp = await fetch(endpoint, {
				method: "POST",
				headers: wahaHeaders(apiKey),
			});
			if (!startResp.ok) {
				const txt = await startResp.text();
				return NextResponse.json(
					{ error: `Failed to start WAHA session: ${txt}` },
					{ status: 502 },
				);
			}
			return NextResponse.json({ ok: true, status: "STARTING" });
		}

		if (body.action === "logout") {
			await fetch(`${baseUrl}/api/sessions/${session}/logout`, {
				method: "POST",
				headers: wahaHeaders(apiKey),
			});
			return NextResponse.json({ ok: true });
		}

		if (body.action === "send") {
			const phone = (body.recipientPhone || "").replace(/\D/g, "");
			if (!phone) {
				return NextResponse.json(
					{ error: "Enter a recipient WhatsApp phone number (e.g. 923001234567)" },
					{ status: 400 },
				);
			}
			const chatId = `${phone}@c.us`;
			const text = buildAlertPreview(body.language === "ur" ? "ur" : "en");
			const payload = { session, chatId, text };

			fs.writeFileSync(
				path.join(stage06Out, "alert-payload.json"),
				JSON.stringify(
					{
						...payload,
						generatedAt: new Date().toISOString(),
					},
					null,
					2,
				),
			);

			const sendResp = await fetch(`${baseUrl}/api/sendText`, {
				method: "POST",
				headers: wahaHeaders(apiKey),
				body: JSON.stringify(payload),
			});
			const sendRaw = await sendResp.text();
			if (!sendResp.ok) {
				return NextResponse.json(
					{ error: `WAHA sendText failed (${sendResp.status}): ${sendRaw}` },
					{ status: 502 },
				);
			}

			const receipt = {
				status: sendResp.status,
				recipient: chatId,
				session,
				response: sendRaw ? JSON.parse(sendRaw) : {},
				sentAt: new Date().toISOString(),
			};
			fs.writeFileSync(
				path.join(stage06Out, "alert-receipt.json"),
				JSON.stringify(receipt, null, 2),
			);
			fs.writeFileSync(
				path.join(stage06Out, "check.md"),
				`pass\nStage 06 WAHA WhatsApp alert sent to ${chatId} (HTTP ${receipt.status}) at ${receipt.sentAt}\n`,
			);

			return NextResponse.json({ ok: true, receipt });
		}

		return NextResponse.json({ error: "Unknown action" }, { status: 400 });
	} catch (error) {
		return NextResponse.json(
			{ error: error instanceof Error ? error.message : "WAHA action failed" },
			{ status: 500 },
		);
	}
}
