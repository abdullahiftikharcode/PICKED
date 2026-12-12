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
	/** How the answer was collected: Olostep AI-engine parser or a local browser. */
	collector?: "olostep" | "browser";
	olostep?: {
		parser: string;
		via: "scrape" | "batch";
		requestId: string | null;
		requestUrl: string;
		country?: string;
	};
	/** Business cards the engine showed (ChatGPT locations, Perplexity places). */
	places?: string[];
	/** Web searches the engine ran before answering. */
	searchTrace?: string[];
}

export interface PickedOlostepRequest {
	endpoint: "maps" | "searches" | "answers" | "scrapes";
	id: string;
	credits: number | null;
	target: string;
	collectedAt: string;
}

export interface PickedOlostepScrape {
	id?: string;
	url: string;
	domain: string;
	title?: string;
	origin?: string;
	/** How many links Stage 02 AI answers gave to this page's domain. */
	aiCitations?: number;
	/** How many distinct AI answers cited this domain. */
	aiAnswers?: number;
	mentionsBusiness?: boolean;
	competitorsMentioned?: string[];
	markdownLength: number;
	error?: string;
	collectedAt: string;
}

/** One side of a "you vs rival" comparison on a platform AI cites (Olostep scrape of the listing). */
export interface PickedListingSide {
	name: string;
	url?: string;
	id?: string;
	chars?: number;
	rating: number | null;
	reviews: number | null;
	reviewsText: string | null;
	/** "platform" = the site's own count; "Google" = Google reviews quoted on the page. */
	reviewsSource?: "platform" | "Google" | "page" | null;
	/** Menu items with a price (shared menu parser; deals and "similar restaurants" excluded). */
	pricesVisible: number;
	priceRange: [number, number] | null;
	error?: string;
}

export interface PickedPlatformComparison {
	domain: string;
	/** How many links AI answers gave to pages on this domain. */
	aiCitations: number;
	/** How many distinct AI answers cited this platform. */
	aiAnswers?: number;
	business: PickedListingSide;
	competitor: PickedListingSide;
	collectedAt: string;
}

export interface PickedFixKitMenuItem {
	name: string;
	description?: string;
	price: number | null;
	/** true when the listing shows "from Rs. X" (the price depends on options). */
	priceFrom?: boolean;
	url?: string;
}

export interface PickedFixKitFile {
	id: "jsonld" | "llms" | "menu-html";
	filename: string;
	title: string;
	description: string;
	language: "json" | "markdown" | "html";
	content: string;
	whereToPut: string;
}

/** Ready-to-publish files that make the business's menu and prices readable by AI. */
export interface PickedFixKit {
	generatedAt: string;
	/** Where the menu and prices were read from (an Olostep scrape). */
	source: {
		url: string;
		domain: string;
		rating: number | null;
		reviews: number | null;
		scrapeId?: string;
	};
	ownSite: {
		url: string;
		/** Pages Olostep /maps found on the website. */
		pagesMapped: number;
		productPages: number;
		/** Product pages Olostep /scrapes read, and how many of them show any price. */
		productPagesChecked: number;
		productPagesWithPrices: number;
		itemsLinkedToProductPages: number;
		checks: Array<{
			url: string;
			scrapeId?: string;
			chars?: number;
			pricesVisible: number;
			error?: string;
			collectedAt: string;
		}>;
		/** Olostep /crawls of the whole website: how many pages an AI crawler can read a price on. */
		crawl?: {
			id: string;
			startUrl: string;
			pagesCrawled: number;
			pagesRead: number;
			pagesWithPrices: number;
			productPagesRead: number;
			productPagesWithPrices: number;
			medianChars: number;
			pages: Array<{ url: string; chars: number; pricesVisible: number; error?: string }>;
			collectedAt: string;
		} | null;
	};
	/** Fixes the owner can make from a phone, read off the listings Olostep scraped. */
	quickWins?: Array<{ id: string; title: string; why: string; url: string | null; domain: string }>;
	/** Ready-to-send WhatsApp text for whoever manages the website. */
	developerMessage?: string;
	menu: Array<{ section: string; items: PickedFixKitMenuItem[] }>;
	files: PickedFixKitFile[];
	notes: string[];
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
	/** One plain sentence for the owner: what a customer runs into (Stage 05). */
	headline?: string;
	/** The robot shopper's notes in plain words, index for index with frictionPoints, missingInformation and steps. */
	plain?: { headline?: string; friction?: string[]; missing?: string[]; steps?: string[]; advice?: string };
}

export interface PickedActionItem {
	id: string;
	priority: "critical" | "high" | "medium";
	title: string;
	reason: string;
	evidence: PickedEvidenceItem[];
	expectedImpact: string;
	/** The owner can do this from a phone (it matches a fix-kit quick win). */
	noDeveloper?: boolean;
	/** Direct link to the listing to change, when there is one. */
	selfServeUrl?: string | null;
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
		questionsCount?: number;
		enginesTested?: string[];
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
		scrapes?: PickedOlostepScrape[];
		requests?: PickedOlostepRequest[];
		aiCitedDomains?: Array<{ domain: string; citations: number; answers?: number }>;
		platformComparisons?: PickedPlatformComparison[];
		evidence: PickedEvidenceItem[];
		gapExplanations: PickedGapExplanation[];
	};
	customerJourneys: PickedJourneyResult[];
	actions: PickedActionItem[];
	fixKit?: PickedFixKit | null;
}
