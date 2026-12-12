import fs from "node:fs";
import path from "node:path";
import {
	ensurePickedEnv,
	loadPickedBundle,
	readAllStageChecks,
	resolvePickedRoot,
	resolveStagesRoot,
} from "@/lib/picked/load-bundle";
import { isModelUnavailableStatus, modelChain } from "@/lib/picked/model-chain";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
	try {
		ensurePickedEnv();
		const bundle = loadPickedBundle();
		const stageChecks = readAllStageChecks();
		return NextResponse.json({
			business: bundle.business,
			persona: bundle.personas[0] ?? null,
			queries: bundle.queries,
			stageChecks,
		});
	} catch (error) {
		return NextResponse.json(
			{
				error:
					error instanceof Error ? error.message : "Failed to load setup state",
			},
			{ status: 500 },
		);
	}
}

export async function POST(request: Request) {
	try {
		ensurePickedEnv();
		const body = (await request.json()) as {
			action?: "save" | "generateQueries";
			business?: {
				name: string;
				websiteUrl: string;
				category: string;
				city: string;
				neighborhood?: string;
				description?: string;
				competitors: string[];
			};
			persona?: {
				name: string;
				objective: string;
				constraints: string[];
			};
			queries?: Array<{ id?: string; text: string; category?: string }>;
		};

		if (body.action === "generateQueries") {
			const biz = body.business;
			if (!biz?.name || !biz?.city) {
				return NextResponse.json(
					{ error: "Business name and city are required" },
					{ status: 400 },
				);
			}
			const apiKey =
				process.env.GEMINI_API_KEY ||
				process.env.GOOGLE_API_KEY ||
				process.env.OPENAI_API_KEY;
			if (!apiKey) {
				return NextResponse.json(
					{ error: "Missing GEMINI_API_KEY / OPENAI_API_KEY in .env" },
					{ status: 500 },
				);
			}
			const baseUrl = (
				process.env.OPENAI_BASE_URL ||
				"https://generativelanguage.googleapis.com/v1beta/openai"
			).replace(/\/$/, "");
			// Same model chain as answer scoring: a model out of quota (429), retired (404)
			// or overloaded (503) hands the request to the next one.
			const models = modelChain();
			let llmResp: Response | null = null;
			for (const model of models) {
				llmResp = await fetch(`${baseUrl}/chat/completions`, {
					method: "POST",
					headers: {
						Authorization: `Bearer ${apiKey}`,
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						model,
						temperature: 0.4,
						response_format: { type: "json_object" },
						messages: [
							{
								role: "system",
								content:
									"Return strict valid JSON with a 'queries' array of 6 realistic local customer-intent search questions (no generic SEO keywords).",
							},
							{
								role: "user",
								content: `Generate 6 realistic local customer-intent queries someone in ${biz.neighborhood || ""}, ${biz.city} would ask ChatGPT/Perplexity/Gemini when looking for ${biz.category} like ${biz.name} (competitors: ${biz.competitors.join(", ")}). Categories: recommendation, nearby, budget, comparison, family, service. Format: {"queries":[{"text":"...","category":"recommendation"}]}.`,
							},
						],
					}),
				});
				if (!isModelUnavailableStatus(llmResp.status)) break;
			}
			if (!llmResp?.ok) {
				return NextResponse.json(
					{ error: `Query generation failed (HTTP ${llmResp?.status ?? "no response"})` },
					{ status: 502 },
				);
			}
			const llmData = (await llmResp.json()) as {
				choices?: Array<{ message?: { content?: string } }>;
			};
			const content = llmData.choices?.[0]?.message?.content ?? "{}";
			const parsed = JSON.parse(content) as {
				queries?: Array<{ text: string; category?: string }>;
			};
			const generated = (parsed.queries ?? []).slice(0, 7).map((q, idx) => ({
				id: `q-0${idx + 1}`,
				text: q.text,
				category: q.category || "recommendation",
				personaId: "persona-primary",
			}));
			return NextResponse.json({ queries: generated });
		}

		// Default: save Stage 01 files + setup/questionnaire.md
		const stagesRoot = resolveStagesRoot();
		const stage01Out = path.join(
			stagesRoot,
			"01_business-and-intents",
			"output",
		);
		const pickedRoot = resolvePickedRoot();

		if (!body.business?.name || !body.business?.websiteUrl) {
			return NextResponse.json(
				{ error: "Business name and website URL are required" },
				{ status: 400 },
			);
		}

		const slug =
			body.business.name
				.toLowerCase()
				.replace(/[^a-z0-9]+/g, "-")
				.replace(/^-|-$/g, "") || "local-business";

		const businessJson = {
			id: `${slug}-${body.business.city.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
			name: body.business.name.trim(),
			websiteUrl: body.business.websiteUrl.trim(),
			category: body.business.category.trim(),
			city: body.business.city.trim(),
			neighborhood: body.business.neighborhood?.trim() || "",
			description: body.business.description?.trim() || "",
			competitors: body.business.competitors
				.map((c) => c.trim())
				.filter(Boolean),
		};

		const primaryPersona = {
			id: "persona-primary",
			name: body.persona?.name?.trim() || "Local customer",
			objective:
				body.persona?.objective?.trim() ||
				"Find pricing, location, hours, and ordering options.",
			constraints: body.persona?.constraints ?? [businessJson.city],
		};
		const personaJson = [primaryPersona];

		const queriesJson = (body.queries ?? [])
			.filter((q) => q.text.trim().length > 0)
			.map((q, idx) => ({
				id: q.id || `q-0${idx + 1}`,
				text: q.text.trim(),
				category: q.category || "recommendation",
				personaId: "persona-primary",
			}));

		fs.writeFileSync(
			path.join(stage01Out, "business.json"),
			JSON.stringify(businessJson, null, 2),
		);
		fs.writeFileSync(
			path.join(stage01Out, "personas.json"),
			JSON.stringify(personaJson, null, 2),
		);
		fs.writeFileSync(
			path.join(stage01Out, "queries.json"),
			JSON.stringify(queriesJson, null, 2),
		);
		fs.writeFileSync(
			path.join(stage01Out, "check.md"),
			`pass\nStage 01 updated via PICKED Setup UI for ${businessJson.name} (${queriesJson.length} queries).\n`,
		);

		const questionnaire = [
			"# Setup Questionnaire — One-Time Hackathon Factory Config",
			"",
			"## 1. Target Demo Business",
			`- **Business name:** ${businessJson.name}`,
			`- **Website URL:** ${businessJson.websiteUrl}`,
			`- **Category:** ${businessJson.category}`,
			`- **Neighborhood / City:** ${businessJson.neighborhood ? `${businessJson.neighborhood}, ` : ""}${businessJson.city}`,
			`- **Known local competitors:** ${businessJson.competitors.join(", ")}`,
			"",
			"## 2. Target Customer Persona",
			`- **Persona name:** ${primaryPersona.name}`,
			`- **Objective:** ${primaryPersona.objective}`,
			`- **Constraints:** ${JSON.stringify(primaryPersona.constraints)}`,
		].join("\n");
		fs.writeFileSync(
			path.join(pickedRoot, "setup", "questionnaire.md"),
			questionnaire + "\n",
		);

		return NextResponse.json({
			ok: true,
			business: businessJson,
			persona: personaJson[0],
			queries: queriesJson,
		});
	} catch (error) {
		return NextResponse.json(
			{
				error:
					error instanceof Error ? error.message : "Failed to save setup",
			},
			{ status: 500 },
		);
	}
}
