/**
 * Static copy for the "Under the hood" tab of the How it works page: how data is fetched, stored, searched and fed to the AI.
 * Items flagged `sensitive` (or `adminNote` / `path` fields) are internal details rendered only for platform admins.
 */

export const HowItWorksTabOptions = [
  { id: "overview", label: "Overview" },
  { id: "under-the-hood", label: "Under the hood" },
] as const;

export type HowItWorksTabId = (typeof HowItWorksTabOptions)[number]["id"];

export const SensitiveMarkerLabel = "Sensitive · admins only";

export type SourceMethodKind = "API" | "HIDDEN_ENDPOINT" | "HTML_READER" | "NOT_FETCHED";

export const SourceMethodKindLabels: Record<SourceMethodKind, string> = {
  API: "Official API",
  HIDDEN_ENDPOINT: "Public endpoint",
  HTML_READER: "Page reader",
  NOT_FETCHED: "Link only",
};

export interface TechnicalSourceContent {
  name: string;
  method: string;
  kind: SourceMethodKind;
  schedule: string;
  /** Internal detail, admins only. */
  adminNote?: string;
}

export const TechnicalSources: TechnicalSourceContent[] = [
  { name: "KIMDIS (national register)", method: "The official, documented open-data API. Returns JSON for requests, notices, awards, contracts and payments.", kind: "API", schedule: "Every 3 hours", adminNote: "Documented limit is 350 req/min, but 429s start much earlier, so we cap at 40/min. Each run re-reads 2 days of overlap to catch corrections." },
  { name: "Consultations", method: "Public JSON data and the RSS feed of the consultations website.", kind: "HIDDEN_ENDPOINT", schedule: "Every 6 hours", adminNote: "Undocumented deliberationWebApi endpoints found in the site's JavaScript bundle; they can change without notice. Search returns HTTP 500 for anonymous calls, so ids are walked one by one." },
  { name: "ESIDIS Services & Public Works", method: "Fills in budget, deadline and status for tenders already found in KIMDIS, from each tender's official public page.", kind: "HTML_READER", schedule: "Every 4 hours", adminNote: "No API exists. The HTML summary page is parsed by its Greek labels. Fewer than 2 known labels aborts the run without saving; 3 such errors stop the source." },
  { name: "CPV codes", method: "Public JSON data behind the official CPV site. About 9,450 codes in Greek and English.", kind: "HIDDEN_ENDPOINT", schedule: "Weekly", adminNote: "Undocumented CpvWebApi tree endpoint found in the site's code." },
  { name: "Technical specs repository", method: "Has no usable public data feed, so the app only links to it.", kind: "NOT_FETCHED", schedule: "Not synced" },
];

export const TechnicalHttpSafeguards: string[] = [
  "About 40 requests per minute per source, shared across servers (SOURCE_MAX_REQUESTS_PER_MINUTE)",
  "Timeouts, plus retries with growing waits between attempts",
  "On HTTP 429, waits 15 to 120 seconds and honours Retry-After",
  "A source is paused for 10 minutes after 5 failures in a row",
  "Every run and error is logged and shown under Admin → Sources",
];

export interface PipelineStepContent {
  title: string;
  description: string;
}

export const TechnicalPipeline: PipelineStepContent[] = [
  { title: "Fetch", description: "Each source runs on its own timer and picks up where it stopped last time." },
  { title: "Save", description: "Raw records are converted into one common tender format." },
  { title: "Resolve", description: "The same tender, authority or supplier seen in several places is merged into one record, using reference numbers or, failing that, similar title, CPV and dates." },
  { title: "Enrich", description: "ESIDIS fills in budget, deadline and status for tenders found in KIMDIS." },
  { title: "Refresh", description: "Every 15 minutes statuses are updated, for example ACTIVE becomes CLOSED after the deadline." },
  { title: "Check health", description: "Every 10 minutes each source's health is checked and shown to admins." },
];

export interface TechnicalCardContent {
  title: string;
  description: string;
  /** Code location, admins only. */
  path?: string;
  /** Whole card is admins only. */
  sensitive?: boolean;
}

export const TechnicalPaths = {
  adapters: "api/src/integrations/procurement/adapters",
  httpClient: "api/src/integrations/procurement/http/source-http.client.ts",
  ingestion: "api/src/modules/ingestion · api/src/background/schedulers",
  persistence: "api/src/modules/ingestion/services/persistence.service.ts · api/src/modules/documents",
  matching: "api/src/modules/matching",
  documents: "api/src/modules/documents/documents.service.ts",
  assistant: "api/src/modules/assistant/assistant.service.ts",
  ai: "api/src/modules/ai/procurement-ai.service.ts",
};

export const TechnicalStorage: TechnicalCardContent[] = [
  { title: "PostgreSQL", description: "Holds everything: tenders, documents, embeddings, users, proposals. There is no separate search engine. Titles are stored lowercased and without accents, with fuzzy-text indexes for fast \"contains\" searches." },
  { title: "Redis", description: "Runs the background job queues (BullMQ) and caches AI answers and embeddings." },
  { title: "In the code but not used", description: "Elasticsearch, Twilio (SMS), Stripe (payments) and Google Maps have code, but no feature uses them today.", sensitive: true },
];

export const TechnicalFreshnessIntro =
  "We don't fetch from the government sites while you use the app. Background jobs collect the data on a timer and save it in our own database, and every page reads from that copy.";

export const TechnicalFreshness: TechnicalCardContent[] = [
  { title: "We keep our own copy", description: "Tenders, consultations, awards, contracts, payments, authorities, suppliers and CPV codes are all stored in our database. Opening a tender never contacts the government site." },
  { title: "Up to a few hours old", description: "New items appear within 3 to 6 hours, depending on the source. Deadlines and statuses are re-checked every 15 minutes, so a tender switches to Closed on time even between syncs." },
  { title: "Works when government sites are down", description: "Because you read our copy, search, matching and tender pages keep working during an outage. New data simply arrives after the site is back." },
  { title: "Documents on demand", description: "A tender's PDF is downloaded only when someone asks for it to be analysed. We keep its text so the AI can cite it, and link to the official file for the original." },
  { title: "Raw source data is kept", description: "Every record keeps the exact payload the source returned (source_records.raw), its source URL and a content_hash used to detect changes.", sensitive: true },
  { title: "PDF files aren't stored", description: "Only document metadata and the extracted text chunks are saved in Postgres; the binary is not copied to storage. Once text is extracted, the file is never downloaded again.", sensitive: true },
  { title: "No retention policy", description: "Nothing is ever deleted. Raw payloads and document chunks will become the largest tables as the database grows.", sensitive: true },
  { title: "Personal data", description: "Public records can name individuals, such as sole traders who won contracts, and we keep them indefinitely. If GDPR applies, a retention rule for raw data is worth adding.", sensitive: true },
];

export const TechnicalSearch: TechnicalCardContent[] = [
  { title: "Global search (Ctrl K)", description: "Plain \"title contains these words\" lookups across tenders, contracts, awards, authorities, suppliers, CPV codes and documents. Reference numbers match exactly.", path: "api/src/modules/search" },
  { title: "AI search", description: "The AI turns a sentence into filters (keywords, CPV codes, regions, budget). The app checks them and runs the normal list query. The AI never touches the database directly.", path: "api/src/modules/search" },
  { title: "Project filters", description: "The filter builder turns a project's rules into a database query.", path: "api/src/modules/filters" },
];

export const TechnicalMatching: TechnicalCardContent[] = [
  { title: "1. Filters pick candidates", description: "Your project's filter rules choose which tenders to look at." },
  { title: "2. Fixed scoring", description: "Points for CPV, keywords, budget, region, deadline and capability, plus one meaning-based similarity signal from AI embeddings." },
  { title: "3. AI explanation", description: "Only the strongest open matches get an AI-written explanation of why the tender fits. This keeps AI cost down." },
  { title: "Thresholds and internals", description: "AI explanation needs a rule score of 45 or more (AI_AUTO_MATCH_MIN_RULE_SCORE), status ACTIVE or UPCOMING, and is capped at 25 per run. Embedding similarity is computed in app code, and project embeddings are cached for 7 days.", sensitive: true },
];

export const TechnicalDocumentSteps: PipelineStepContent[] = [
  { title: "Download", description: "The tender PDF is downloaded only when someone asks for it to be analysed." },
  { title: "Extract", description: "Text is pulled out page by page. Scanned PDFs without text can't be read yet." },
  { title: "Chunk", description: "Text is split into pieces of about 1,800 characters that keep their page numbers, so answers can cite \"Document 2, p.14\"." },
  { title: "Retrieve", description: "The pieces that contain the most words from the question are picked." },
];

export const TechnicalAssistantSteps: PipelineStepContent[] = [
  { title: "Understand", description: "The AI turns the question into structured filters." },
  { title: "Search", description: "A normal database search runs with those filters." },
  { title: "Gather", description: "Adds the tender, your match, earlier analyses, similar contracts from the last 36 months and the best document pieces." },
  { title: "Answer", description: "The AI answers using only that material and must cite the numbered records it used." },
];

export const TechnicalAiFacts: TechnicalCardContent[] = [
  { title: "Two model tiers", description: "A fast model for quick tasks such as summaries and search, and a stronger one for heavy tasks such as bid analysis and proposals." },
  { title: "Checked output", description: "Prompts are versioned and every answer is validated against a schema before it is saved or shown." },
  { title: "Cost control", description: "Answers are cached for 24 hours, and each organization has a monthly AI quota." },
  { title: "Models in use", description: "OpenAI gpt-4o-mini (AI_MODEL_FAST), gpt-4o (AI_MODEL_SMART) and text-embedding-3-small (AI_EMBEDDING_MODEL). Cache length is AI_CACHE_TTL_SECONDS.", sensitive: true },
];

export const TechnicalLimitations: TechnicalCardContent[] = [
  { title: "Document search is keyword-only", description: "It misses synonyms and Greek word forms (\"καθαρισμός\" vs \"καθαρισμού\"). The chunk table has an embedding column, but nothing fills it yet." },
  { title: "Similarity is computed in app code", description: "Fine at today's size, but it won't scale. pgvector would let the database do it." },
  { title: "No OCR", description: "Scanned tender PDFs can't be read." },
  { title: "The ESIDIS page reader is fragile", description: "If ESIDIS renames its page labels, enrichment stops. It fails safely and shows up in admin health, but needs a fix when it happens." },
];
