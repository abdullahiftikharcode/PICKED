# PICKED — Data Model, Scoring, and Safety Contracts

All stage handoffs use strict structured JSON saved in each stage's `output/` directory. Every external result must include a `collectedAt` ISO-8601 timestamp.

## Core schemas

```ts
Business {
  id: string
  name: string
  websiteUrl: string
  category: string
  city: string
  neighborhood?: string
  countryCode?: string // ISO 3166-1 alpha-2; Olostep asks the AI apps from this country (default US)
  description?: string
  competitors: string[]
}

Persona {
  id: string
  name: string
  objective: string
  constraints: string[] // e.g. ["Lahore", "evening", "price-sensitive"]
}

IntentQuery {
  id: string
  text: string
  category: "recommendation" | "comparison" | "nearby" | "budget" | "family" | "service"
  personaId?: string
}

Citation {
  url: string
  domain: string
  title?: string
  relevance?: number
}

AIResult {
  id: string
  businessId: string
  queryId: string
  engine: "chatgpt" | "perplexity" | "gemini"
  rawAnswer: string
  businessMentioned: boolean
  recommended: boolean
  position?: number
  competitors: string[]
  citations: Citation[]
  collectedAt: string
}

Evidence {
  sourceUrl: string
  sourceType: "citation" | "directory" | "review" | "competitor" | "business-site" | "other"
  claim: string
  supports: string[]
  collectedAt: string
}

GapExplanation {
  problem: string
  evidence: { url: string; claim: string }[]
  interpretation: string // Use "likely reason" when causality is suggestive
  recommended_action: string
}

JourneyResult {
  personaId: string
  goalCompleted: boolean
  steps: string[]
  discoveredInformation: Record<string, unknown>
  frictionPoints: string[]
  missingInformation: string[]
  ctaFound?: string
  finalRecommendation: string
  screenshots?: string[]
  collectedAt: string
}

Action {
  priority: "critical" | "high" | "medium"
  title: string
  reason: string
  evidence: Evidence[]
  expectedImpact: string
}

// Stage 03 olostep-cache.json → bundle.olostep.platformComparisons
PlatformComparison {
  domain: string            // a site AI cites, e.g. foodpanda.pk
  aiCitations: number       // links AI answers gave to pages on it
  aiAnswers: number         // distinct AI answers that used it as a source
  business: ListingSide     // the business's own listing there (Olostep /scrapes)
  competitor: ListingSide   // the top rival's listing on the same site
  collectedAt: string
}

ListingSide {
  name: string; url?: string; id?: string // id = Olostep scrape id
  rating: number | null
  reviews: number | null
  reviewsSource?: "platform" | "Google" | "page" // "Google" = Google reviews quoted on that page
  pricesVisible: number     // menu items with a price (services/menu_parse.py; deals and "similar restaurants" excluded)
  priceRange: [number, number] | null
}

// Stage 05 fix-kit.json → bundle.fixKit (services/build_fix_kit.py)
FixKit {
  source: { url: string; domain: string; rating: number | null; reviews: number | null; scrapeId?: string }
  ownSite: { url: string; pagesMapped: number; productPages: number; productPagesChecked: number;
             productPagesWithPrices: number; itemsLinkedToProductPages: number; checks: object[] }
  menu: { section: string; items: { name: string; description?: string; price: number | null; url?: string }[] }[]
  files: { id: "jsonld" | "llms" | "menu-html"; filename: string; title: string; description: string;
           language: string; content: string; whereToPut: string }[]
  notes: string[]
}
```

## Transparent visibility scoring (`visibility-summary.json`)

Do not over-engineer scoring. Compute and render human-language summaries:
- **Mention rate:** `business_mentioned / total_ai_runs`
- **Recommendation rate:** `recommended / total_ai_runs`
- **Average position:** mean `position` across runs where `recommended === true`
- **Competitor pressure:** count of runs where each competitor appears and beats the target business
- **Source influence:** citation frequency per domain/URL and count of winning competitor answers citing that source

## Customer journey simulation rules (Observer-only)

- **Allowed:** browse, click, search, inspect menus/services/prices/hours/location, fill non-submitting forms if needed.
- **Forbidden:** place real orders, submit real payments, send real messages to businesses, make irreversible bookings, or create accounts on behalf of the business.
- Stop as soon as the persona goal is answered or meaningful conversion friction is identified.
