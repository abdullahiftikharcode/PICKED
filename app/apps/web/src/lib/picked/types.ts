export interface PickedBusiness {
	id: string;
	name: string;
	websiteUrl: string;
	category: string;
	city: string;
	neighborhood?: string;
	description?: string;
	competitors: string[];
}

export interface PickedPersona {
	id: string;
	name: string;
	objective: string;
	constraints: string[];
}

export interface PickedQuery {
	id: string;
	text: string;
	category: string;
	personaId?: string;
}

export interface PickedCompetitorRow {
	name: string;
	domain: string | null;
	appearances: number;
	shareRate: number;
	sharePct: number;
	beatTargetCount: number;
	recommendedCount: number;
	avgPosition: number | null;
	avgSentiment: number;
	avgVisibility: number;
}

export interface PickedAIResult {
	id: string;
	businessId: string;
	queryId: string;
	queryText: string;
	queryCategory: string;
	engine: "chatgpt" | "perplexity" | "gemini";
	rawAnswer: string;
	businessMentioned: boolean;
	recommended: boolean;
	position: number | null;
	competitors: string[];
	citations: Array<{ url: string; domain: string; title?: string }>;
	analysis: {
		geoScore: { overall: number };
		presence: { mentioned: boolean; visibility: number };
		position: { rankPosition: number | null };
		sentiment: { score: number };
		recommendation: { type: string };
		perception?: {
			coreClaims?: string[];
			differentiators?: string[];
			bestKnownFor?: string | null;
			pricingPerception?: string;
		};
	};
	collectedAt: string;
}

export interface PickedEvidenceItem {
	sourceUrl: string;
	title?: string;
	sourceType: string;
	claim: string;
	supports: string[];
	relation?: string;
	collectedAt: string;
}

export interface PickedGapExplanation {
	id: string;
	lostTo: string;
	queryId: string;
	queryText: string;
	problem: string;
	evidence: Array<{
		url: string;
		title?: string;
		claim: string;
		collectedAt: string;
	}>;
	interpretation: string;
	recommended_action: string;
}

export interface PickedJourneyResult {
	personaId: string;
	personaName: string;
	personaObjective: string;
	websiteUrl: string;
	goalCompleted: boolean;
	steps: string[];
	discoveredInformation: Record<string, unknown>;
	frictionPoints: string[];
	missingInformation: string[];
	ctaFound?: string;
	finalRecommendation: string;
	stepCount?: number;
	durationSeconds?: number;
	collectedAt: string;
}

export interface PickedActionItem {
	id: string;
	priority: "critical" | "high" | "medium";
	title: string;
	reason: string;
	evidence: PickedEvidenceItem[];
	expectedImpact: string;
}

export interface PickedBundle {
	generatedAt: string;
	business: PickedBusiness;
	personas: PickedPersona[];
	queries: PickedQuery[];
	overview: {
		aiVisibilityPct: number;
		mentionRatePct: number;
		recommendedCount: number;
		totalQueries: number;
		averagePosition: number | null;
		topCompetitor: PickedCompetitorRow | null;
		whatsHappening: string;
		topAction: PickedActionItem | null;
	};
	competitors: PickedCompetitorRow[];
	aiResults: PickedAIResult[];
	olostep: {
		map: {
			url: string;
			urlsCount: number;
			urls: string[];
			collectedAt: string;
		} | null;
		searchesCount: number;
		answersCount: number;
		scrapesCount: number;
		evidence: PickedEvidenceItem[];
		gapExplanations: PickedGapExplanation[];
	};
	customerJourneys: PickedJourneyResult[];
	actions: PickedActionItem[];
}
