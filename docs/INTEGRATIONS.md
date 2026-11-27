# Procurement source integrations

How each Greek public procurement service is integrated. Discovery followed the spec's order of preference: official API → structured endpoints found by inspecting the public site → browser automation only if unavoidable. No authentication, CAPTCHA or access control is bypassed. Everything runs server-side behind `api/src/integrations/procurement`.

All HTTP traffic goes through `SourceHttpClient`:

- **Throttling.** Requests are spaced evenly within each process, and a Redis per-minute cap applies across instances (`SOURCE_MAX_REQUESTS_PER_MINUTE`, default 40).
- **Timeouts and retries.** Requests time out, and failures are retried with exponential backoff and jitter.
- **Rate limits.** An HTTP 429 triggers a long backoff (15s → 120s) that honours `Retry-After`. It also pauses all calls to that source.
- **Circuit breaker.** 5 consecutive failures open a 10-minute circuit.
- **Health and errors.** Health, error rate and errors are recorded on `procurement_sources`, `sync_jobs` and `integration_errors`, and shown in Admin → Sources and Errors.

| Source | Method | Role | Schedule (Europe/Athens) |
|---|---|---|---|
| KIMDIS Open Data API | Official documented API | Discovery: requests, notices, awards, contracts, payments | every 3h |
| Preliminary Consultations | JSON endpoint + RSS (from public SPA) | Discovery: consultations | every 6h |
| ESIDIS Procurement & Services | WADL REST resource → official tender page | Enrichment of active tenders | every 4h |
| ESIDIS Public Works | WADL REST resource → official tender page | Enrichment of active tenders | every 4h |
| CPV Service | JSON endpoint (from public SPA) | Reference data | weekly |
| Technical Specifications | ADF page (session-bound) | Lookup only | — |

## KIMDIS (ΚΗΜΔΗΣ) Open Data API

- Docs: https://cerpp.eprocurement.gov.gr/khmdhs-opendata/help (OpenAPI at `/khmdhs-opendata/v3/api-docs`).
- Endpoints: `POST /{request|notice|auction|contract|payment}?page=N` with search criteria JSON, `GET /{dataset}/attachment/{ADAM}` (official PDF), `GET /adamChain/{ADAM}` (linked acts), `GET /pde?pdeNumber=`.
- Pagination: Spring `Page` responses, 50 records per page, `page` is 0-based, `totalPages` and `totalElements` are in the body.
- Filtering: `dateFrom`/`dateTo` filter on the KIMDIS **submission date**. The request flags `isApproved` and `isApproval` are ignored server-side, so approved requests are filtered client-side (`KIMDIS_SYNC_REQUESTS=approved|all|none`).
- Rate limit: documented as 350 req/min. In practice, 429s start well below that, so the client defaults to 40/min and backs off hard.
- Data refresh: daily (every 24h).
- Incremental sync: the checkpoint walks one submission day at a time and stores the day plus the page within it. Each run re-reads 2 days of overlap to pick up in-place corrections. The first run backfills `SYNC_BACKFILL_DAYS`.
- Mapping:
  - Notices (PROC) become canonical **opportunities**. `finalSubmissionDate` decides ACTIVE vs CLOSED.
  - Approved requests (REQ) become **UPCOMING** opportunities. When a notice later arrives that references the request, the request is promoted to that tender.
  - Awards (AWRD), contracts (SYMV) and payments (PAY) become historical records. They are linked to the canonical opportunity by ADAM references, with a fuzzy fallback on same authority, CPV group, title similarity and date order. Lifecycle status then advances AWARDED → CONTRACTED → PAID.
- Notices carry `systemicNumbers`, the ESIDIS system number used by the ESIDIS enrichment.

## Preliminary consultations (Διαβουλεύσεις)

- Public UI: https://cerpp.eprocurement.gov.gr/deliberation/. It is a React SPA backed by `https://cerpp.eprocurement.gov.gr/deliberationWebApi/` (found in the JS bundle).
- Used: `GET /rss/deliberations` (public RSS, latest items), `GET /deliberation/{dbid}` (detail JSON), `GET /file/invitation/{dbid}` (invitation PDF).
- `POST /deliberation/search` returns HTTP 500 for anonymous calls, so it is not used.
- Incremental sync walks sequential `dbid`s forward from the checkpoint, bounded by the newest RSS id, and stops after 15 consecutive missing ids. Open consultations are re-read every 12h.
- CPV codes and an indicative budget are extracted from the title and description text where stated. Confidential consultations are skipped. Comments are submitted via CAPTCHA and are not retrieved.

## ESIDIS — Procurement & Services / Public Works

- The search UIs (`…/faces/active_search_main.jspx`) are stateful Oracle ADF applications without JSON endpoints, and they are **not crawled**.
- Each portal's Jersey WADL (`/resources/application.wadl`) exposes `GET /resources/search/{systemNumber}`. That resource 303-redirects to the official tender summary page.
- Tenders are discovered through KIMDIS notices: every procurement must be published there, and notices carry the ESIDIS system number and the bidding platform (`ΕΣΗΔΗΣ ΠΥ` → Services, `ΕΣΗΔΗΣ ΔΕ` → Works).
- The summary page is parsed **by visible Greek labels**, not by DOM ids, for budget, publication date, submission deadline, award amount, CPV and authority.
  - If fewer than 2 known labels are found, the adapter raises `SourceStructureChangedError`. The run then fails gracefully without writing anything, and stops after 3 such errors.
  - Restricted (invite-only) procedures return a "no such procedure" page and are skipped.
- Enrichment adds ESIDIS as a second `source_record` of the same canonical opportunity, so there is no duplicate, and it updates deadline and status.

## CPV service

- Public UI https://cerpp.eprocurement.gov.gr/cpv/main is backed by `https://cerpp.eprocurement.gov.gr/CpvWebApi`.
- `GET /cpv/main/tree/{EL|EN}` returns the full hierarchy (≈9,454 codes). Both languages are merged into the `cpvs` table with parent/child links and level.
- Used for search (code prefix or EL/EN description, trigram-indexed), the hierarchical picker and CPV-tree filters.

## Technical specifications repository

- https://nepps-search.eprocurement.gov.gr/techSpecs/faces/techSpecs_data.jspx is an Oracle ADF table. Its rows are delivered only through partial-page-rendering postbacks bound to a server session, and no public structured endpoint exists.
- Simulating a browser session against a government system is the last resort in the spec and was judged unnecessary for the core product. The adapter therefore reports the repository as reachable (DEGRADED by design) and returns "Data unavailable" for row-level data, with a link to the official repository.
- AI requirement analysis uses the tender's own documents instead.

## ESPD (ΕΕΕΣ)

The platform does not submit ESPD documents. Opportunity detail shows two things:

- An indicative "ESPD likely required" flag, derived from the procedure type and the ν.4412/2016 legal context.
- The submission-document checklist from the AI requirements extraction, with a link to https://espd.eprocurement.gov.gr/.

## Adding a source or country

1. Implement `ProcurementSourceAdapter` (discovery) or `EnrichmentSourceAdapter` (enrichment) in `integrations/procurement/adapters/<name>/`.
2. Register it in `integrations/procurement/config/source-registry.ts`: country, system, source, base URL env, method, role and schedule.
3. Add any vocabulary mappings in `mappings/procurement-mappings.ts`, and NUTS regions in `shared/config/geography/nuts-regions.ts`.
4. Wire it into `SyncService.runSource` and `SourceHealthService`.
