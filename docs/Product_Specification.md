# Build a Multi-User Public Procurement Intelligence Platform

## 1. Role

You are a senior full-stack product engineer and software architect.

You are working inside an **existing project template** that already contains:

- React frontend
- NestJS backend/API
- PostgreSQL database
- Redis
- OpenAI API key/configuration
- Existing authentication/project infrastructure where applicable

Your job is to transform this existing project into a complete, production-quality **multi-user Public Procurement Intelligence Platform**.

Do **not** create a separate standalone application or replace the existing architecture unnecessarily.

First inspect the existing codebase, understand its architecture, conventions, authentication, database patterns, reusable components, and infrastructure, then extend it consistently.

---

# 2. Product Concept

Build a generic platform that helps companies and professionals monitor, discover, analyze and pursue **public procurement opportunities**.

The platform must NOT be designed specifically for software companies.

It should work for any business that wants to monitor public procurement opportunities, for example:

- construction
- IT/software
- consulting
- security
- medical equipment
- transportation
- catering
- engineering
- cleaning
- maintenance
- equipment
- professional services
- supplies
- education
- energy
- telecommunications
- etc.

The user defines what they are interested in through **Projects and Filters**.

The system continuously collects information from Greek public procurement sources, normalizes it, analyzes it with AI, and alerts users when potentially relevant opportunities appear.

---

# 3. Core Data Flow

The platform should conceptually follow the entire procurement lifecycle:

```text
Preliminary Market Consultation
        ↓
Potential Upcoming Procurement
        ↓
Tender / Procurement Procedure
        ↓
Submission Deadline
        ↓
Award / Decision
        ↓
Contract
        ↓
Payment
        ↓
Historical / Market Intelligence
```

The platform should allow users to monitor different stages.

---

# 4. Official Procurement Services to Integrate

The application should integrate with the available Greek public procurement services discussed below.

## A. Preliminary Consultations

Source:

```text
https://cerpp.eprocurement.gov.gr/deliberation/
```

Purpose:

Find upcoming procurement activity before the final competition is published.

The application should retrieve information such as:

- consultation title
- contracting authority
- consultation ID
- publication date
- submission/comment deadline
- description
- documents
- technical specifications
- related procurement information
- status
- relevant CPV codes
- comments where publicly available

This data should be associated with potential future opportunities.

---

# 5. ESPD / eEEEΣ

Source:

```text
https://espd.eprocurement.gov.gr/
```

Purpose:

Support understanding and handling of the European Single Procurement Document where relevant.

The platform does not necessarily need to automate submission of official legal documents unless technically and legally appropriate.

Instead, provide useful information around:

- whether an opportunity requires ESPD
- relevant procurement documentation
- requirements extracted from tender documents
- checklist of documents the user may need

Do not represent the application as an official government submission system.

---

# 6. ESIDIS — Procurement & Services

Source:

```text
https://nepps-search.eprocurement.gov.gr/actSearch/faces/active_search_main.jspx
```

This is one of the most important integrations.

Purpose:

Find active electronic procurement procedures where users may potentially submit an offer.

Retrieve as much publicly available information as possible, including:

- competition/procedure ID
- title
- contracting authority
- procurement type
- procedure type
- publication date
- submission deadline
- estimated budget
- VAT information
- CPV codes
- description
- technical requirements
- participation requirements
- award criteria
- documents
- tender specifications
- related procedures
- status
- links to official source documents

The platform must clearly distinguish:

```text
ACTIVE
CLOSED
AWARDED
CANCELLED
UNKNOWN
```

Never present a closed competition as an opportunity that can still be bid on.

---

# 7. ESIDIS — Public Works

Source:

```text
https://publicworks.eprocurement.gov.gr/
```

Search:

```text
https://pwgopendata.eprocurement.gov.gr/actSearchErgwn/faces/active_search_main.jspx
```

Integrate this service as a separate procurement source.

It should cover:

- public works
- engineering projects
- studies
- technical services
- related scientific services

Use the same normalized internal opportunity model where possible, but preserve source-specific information.

---

# 8. KIMDIS / KΗΜΔΗΣ

Source:

```text
https://cerpp.eprocurement.gov.gr/upgkimdis/unprotected/home.xhtml
```

This is the historical/public procurement registry.

The platform should use it for:

- previous procurement procedures
- awards
- contracts
- decisions
- payments
- historical procurement intelligence
- contracting authorities
- awarded suppliers
- contract values
- CPV information
- dates
- related procurement records

This is essential for historical analysis.

The user should be able to answer questions such as:

> What similar procurements happened during the last 3 years?

> Which companies won these competitions?

> What was the typical contract value?

> Which public organizations repeatedly buy this type of service?

> How many competitions were awarded below/above the initial budget?

> Which suppliers appear most frequently?

---

# 9. KIMDIS Open Data API

Source/documentation:

```text
https://cerpp.eprocurement.gov.gr/khmdhs-opendata/help
```

Use the official Open Data API whenever possible.

Do NOT scrape KIMDIS HTML unnecessarily if an official API provides the required data.

Implement a dedicated backend integration layer for KIMDIS.

The integration should support relevant datasets such as:

- requests
- invitations
- announcements
- declarations
- awards
- contracts
- payments
- related acts

The exact available endpoints and schemas must be discovered from the current official API documentation rather than guessed.

---

# 10. CPV Service

Source:

```text
https://cerpp.eprocurement.gov.gr/cpv/main
```

Use CPV as a core classification system.

Users must be able to:

- search CPV codes
- search CPV descriptions
- select CPV codes for a project
- select parent/child CPV categories
- save CPV filters
- combine multiple CPV codes
- understand CPV hierarchy

Do not hardcode a tiny list of CPV codes.

Build a proper CPV reference-data system.

---

# 11. Technical Specifications Repository

Source:

```text
https://nepps-search.eprocurement.gov.gr/techSpecs/faces/techSpecs_data.jspx
```

Use this service where publicly accessible and technically feasible.

Purpose:

Help users discover technical specifications related to procurement categories.

The platform should allow AI to compare:

```text
User project requirements
        ↓
Technical specifications
        ↓
Tender requirements
```

and identify potential matches.

---

# 12. API vs Browser Integration Strategy

This is critical.

For every government service:

### First preference

Use an official documented API or Open Data interface.

### Second preference

If no public API exists, inspect the public website's network/browser behavior using the available **Browser MCP**.

Determine whether the public search UI communicates with:

- REST endpoints
- JSON endpoints
- GraphQL
- AJAX endpoints
- search APIs
- downloadable datasets
- other structured public endpoints

If an endpoint is discovered, create a proper backend integration around it.

### Third preference

If no structured endpoint exists, use browser automation only when necessary.

Do not rely on fragile DOM scraping if structured data is available.

---

# 13. Important Browser MCP Rules

When investigating a government service:

1. Open the official website.
2. Inspect the search interface.
3. Identify the network requests or structured endpoints used by the search.
4. Determine request parameters.
5. Determine pagination.
6. Determine filtering.
7. Determine response structure.
8. Test whether the endpoint is publicly accessible.
9. Document the integration.
10. Implement it behind a backend adapter.

Never bypass:

- authentication
- CAPTCHA
- access controls
- rate limits
- security restrictions

Do not attempt to circumvent protections.

Only retrieve information that is publicly accessible and permitted by the service.

Respect:

- robots/rate limits where applicable
- terms of use
- reasonable request frequency
- government service availability

Implement caching and throttling rather than aggressively polling government systems.

---

# 14. Integration Architecture

Do not hardcode procurement logic directly into controllers.

Create an integration architecture similar to:

```text
ProcurementSource
    │
    ├── KIMDIS API Adapter
    ├── ESIDIS Services Adapter
    ├── ESIDIS Public Works Adapter
    ├── Preliminary Consultations Adapter
    ├── CPV Adapter
    ├── Technical Specifications Adapter
    └── Other future sources
```

Each source should expose normalized data.

For example:

```text
ProcurementOpportunity
ProcurementAuthority
ProcurementDocument
ProcurementAward
ProcurementContract
ProcurementPayment
ProcurementCategory
```

The system must preserve:

- source
- original ID
- original URL
- retrieval timestamp
- source-specific raw data where appropriate

---

# 15. Multi-Tenant Architecture

The application must be genuinely multi-user and support multiple organizations.

Hierarchy:

```text
Platform
   ↓
Organization
   ↓
Users / Members
   ↓
Projects
   ↓
Filters
   ↓
Opportunities
```

Users should never see another organization's private data.

Implement proper authorization at backend level.

Support:

- organization owner
- admin
- member
- viewer

The architecture should be ready for additional roles later.

---

# 16. Projects

Projects are the core user-defined monitoring objects.

A user should be able to create multiple projects.

Example:

```text
Project:
"Municipal IT Opportunities"

Description:
"Track Greek municipal IT procurement opportunities."

Keywords:
CRM
ERP
software
digital platform
AI
automation

CPV:
72230000-6
72262000-9
72000000-5

Budget:
€10,000 - €100,000

Regions:
Crete
Attica

Authorities:
Municipalities

Procurement stages:
Active
Upcoming
Historical

Notification:
Email + in-app
```

Another project could be:

```text
"Construction Opportunities in Crete"
```

with completely different filters.

The application must therefore remain **generic**.

---

# 17. Project Filter Builder

Create a powerful filter builder.

Filters should support:

### Text

- keywords
- phrases
- excluded keywords

### CPV

- exact CPV
- CPV parent category
- multiple CPVs

### Financial

- minimum budget
- maximum budget
- estimated value
- contract value

### Geography

- region
- municipality
- authority location

### Contracting Authority

- specific authority
- authority type

### Procurement stage

- consultation
- active competition
- awarded
- contract
- payment
- historical

### Dates

- publication date
- deadline
- award date
- contract date

### Procedure

- open
- restricted
- direct award
- negotiated
- other

### AI semantic criteria

Example:

> "Find opportunities related to digitizing citizen services even if the exact words 'digital transformation' are not present."

---

# 18. AI Opportunity Matching

Use OpenAI for semantic analysis.

Every newly imported opportunity should be analyzed against relevant projects.

Generate:

```text
Match Score: 0-100
```

and explain:

- why it matches
- relevant requirements
- relevant CPVs
- budget fit
- geographic fit
- deadline fit
- capability fit
- potential problems
- missing requirements

Example:

```text
Match: 91/100

Why:
- Exact CPV match
- Budget inside project range
- Requires custom software
- Located in user's target region

Risks:
- Requires previous experience with 3 similar projects
- Requires ISO 9001
- Deadline is only 18 days away
```

AI output must be clearly labeled as analysis, not official legal advice.

---

# 19. Opportunity Dashboard

Create a central dashboard.

Show:

- new opportunities
- highly relevant opportunities
- deadlines approaching
- consultations
- active competitions
- awarded competitions
- historical opportunities
- estimated market value
- saved opportunities
- opportunities by project

Use cards, tables, charts and filters.

---

# 20. Opportunity Details

Every opportunity should have a detailed page.

Include:

### Overview

- title
- authority
- value
- dates
- status
- source

### Classification

- CPV
- category
- procurement type

### Requirements

Extract:

- technical requirements
- eligibility requirements
- experience requirements
- certifications
- financial requirements
- personnel requirements
- deadlines

### Documents

Show downloadable/public documents.

### AI Analysis

Include:

- summary
- opportunity score
- fit score
- important requirements
- risks
- recommended next actions

### Competition History

If related historical data exists, show it.

---

# 21. Historical Competition Explorer

Create a dedicated section for completed procurement activity.

Users should be able to search historical data by:

- CPV
- keyword
- authority
- supplier
- region
- budget
- date range
- procurement type

Show:

- number of competitions
- average value
- median value
- minimum
- maximum
- winning suppliers
- frequency
- award rate
- budget vs final value
- historical timeline

---

# 22. Statistics & Market Intelligence

Create analytics dashboards.

Examples:

### Market by CPV

```text
Category
Number of competitions
Total value
Average value
Median value
```

### Authority analytics

```text
Authority
Number of procurements
Total spending
Average procurement
Most common category
```

### Supplier analytics

```text
Supplier
Contracts won
Total contract value
Average contract
Categories
Authorities
```

### Competition analytics

```text
Year
Number of competitions
Total value
Average value
```

Charts should support filtering by project.

---

# 23. Competitor Intelligence

Where public data supports it, allow users to investigate historical winners.

For example:

> "Show the top suppliers winning similar competitions during the last 24 months."

Display:

- supplier
- number of awards
- total value
- average value
- relevant CPVs
- relevant authorities
- recent wins

Do not expose private/personal information that is not lawfully public.

---

# 24. AI Procurement Search

Create a natural-language AI search interface.

Examples:

> "Find active competitions in Crete under €50,000 related to software."

> "Show me similar competitions that were won during the last two years."

> "Which municipalities bought similar services?"

> "What was the average winning price?"

> "Find upcoming opportunities that match my company."

The AI should translate natural-language questions into structured searches against the internal normalized data.

Do not allow the AI to directly execute arbitrary SQL.

Use safe query construction.

---

# 25. AI Proposal Generator

Create an AI-powered proposal assistant.

For a selected opportunity, allow:

```text
Generate Proposal
```

The AI should analyze:

- tender description
- requirements
- technical specifications
- evaluation criteria
- historical similar competitions
- previous winning prices
- estimated budget
- user's organization information
- user's project/capabilities

Then generate a proposal draft.

Sections may include:

- executive summary
- understanding of requirements
- proposed solution
- methodology
- implementation plan
- timeline
- deliverables
- team
- support
- assumptions
- pricing

Clearly distinguish between:

```text
Generated draft
```

and legally/contractually approved content.

---

# 26. AI Price Recommendation

This is a major feature.

When historical data exists, calculate pricing intelligence.

Example:

```text
Estimated procurement budget:
€80,000

Historical comparable contracts:
€55,000
€61,000
€68,000
€72,000
€74,000

AI recommendation:
Suggested range: €63,000 - €70,000

Recommended bid:
€66,500

Confidence:
72%

Reasoning:
Comparable contracts generally fall below the estimated budget.
```

Do NOT pretend that AI can predict the winning price with certainty.

Use:

- comparable historical contracts
- median
- percentile analysis
- competition type
- authority
- CPV similarity
- contract scope
- budget

Show the underlying comparable records.

The user must always be able to understand why the recommendation was produced.

---

# 27. Bid / No-Bid Analysis

For every active opportunity provide:

```text
BID
NO BID
REVIEW
```

with a score.

Evaluate:

- strategic fit
- technical fit
- financial fit
- qualification requirements
- previous experience
- certifications
- deadline
- estimated effort
- competition level
- expected margin
- historical pricing

Example:

```text
BID SCORE: 84/100

Strong:
✓ Excellent service match
✓ Budget fits
✓ Relevant experience

Risks:
⚠ ISO certification required
⚠ 15-day deadline

Recommendation:
BID, subject to confirming certification requirement.
```

---

# 28. Notifications

Users must be able to configure notifications per project.

Examples:

```text
Notify me when:
- new opportunity matches
- opportunity score > 80
- budget > €50,000
- deadline is within 14 days
- new consultation appears
- similar historical competition appears
- competition status changes
```

Channels:

- in-app
- email

Redis should be used for background jobs, queues, caching and scheduled synchronization where appropriate.

---

# 29. Background Data Synchronization

Create scheduled jobs.

For example:

```text
Daily:
KIMDIS synchronization

Multiple times per day:
Active opportunity synchronization

Daily:
Consultation synchronization

Periodic:
CPV reference synchronization
```

Do not hammer government systems.

Use:

- incremental synchronization
- pagination
- deduplication
- retries
- exponential backoff
- caching
- rate limiting

Store:

```text
lastSyncedAt
sourceUpdatedAt
syncStatus
syncError
```

---

# 30. Data Deduplication

The same procurement may appear across multiple sources.

Create canonical entity matching.

Use:

- source ID
- procedure number
- authority
- title similarity
- CPV
- dates
- related identifiers

Do not create duplicate opportunities when the same procurement appears in multiple sources.

Maintain source relationships.

---

# 31. Search

Implement global search across:

- opportunities
- consultations
- contracts
- awards
- authorities
- suppliers
- CPVs
- documents
- projects

Use PostgreSQL full-text search where appropriate.

AI semantic search can be added for deeper matching.

---

# 32. Documents

Documents should be associated with their procurement record.

Store metadata such as:

- document name
- source URL
- document type
- publication date
- source
- retrieval date

Where legally/technically appropriate, download and process public documents.

Extract text from PDFs.

Use AI to analyze documents.

Examples:

> "Summarize this tender."

> "List all mandatory requirements."

> "What documents must I submit?"

> "What are the evaluation criteria?"

> "Find the pricing rules."

---

# 33. AI Document Analysis

For each important tender document, allow:

- summary
- requirements extraction
- deadlines
- eligibility extraction
- technical specification extraction
- financial conditions
- evaluation criteria
- risks
- clarification questions

Keep source references/page numbers where possible.

The AI should not fabricate requirements.

---

# 34. User Organization Profile

Each organization should have a profile containing:

- company name
- description
- industries
- services
- products
- geographic coverage
- CPVs of interest
- keywords
- capabilities
- certifications
- previous projects
- employees/team
- annual turnover where the user chooses to provide it
- relevant experience

This information is used by AI matching and bid analysis.

---

# 35. Saved Searches

Allow users to save reusable searches.

Example:

```text
"IT projects under €100k in Crete"
```

Users can:

- run manually
- schedule automatically
- attach notifications
- share within organization

---

# 36. Projects vs Saved Searches

Keep these concepts separate.

### Project

A long-term monitoring workspace with:

- goals
- filters
- organization context
- notifications
- opportunities
- analytics
- AI analysis

### Saved Search

A reusable query.

A project may contain multiple saved searches.

---

# 37. Multi-User Collaboration

Users within the same organization should be able to:

- assign opportunities
- comment
- add notes
- change status
- create tasks
- mention other users
- track bid decisions

Opportunity workflow:

```text
NEW
↓
REVIEWING
↓
QUALIFIED
↓
BID / NO BID
↓
PROPOSAL
↓
SUBMITTED
↓
WON / LOST
```

---

# 38. Internal Tasks

For each opportunity users can create:

- task
- owner
- due date
- priority
- status

Example:

```text
Review technical specifications
Owner: John
Due: 12/12/2026
```

---

# 39. AI Assistant

Create a persistent AI assistant within the platform.

It should understand:

- current organization
- current project
- selected opportunity
- filters
- historical data

Examples:

> "Find me the 10 most promising opportunities."

> "Why is this one a good fit?"

> "What are the biggest risks?"

> "Find similar competitions."

> "What prices were used historically?"

> "Create a proposal."

> "Create a bid/no-bid analysis."

---

# 40. AI Must Use Internal Data

Do not let the AI answer procurement-specific questions from its general model knowledge when relevant internal data exists.

Use a retrieval architecture:

```text
User question
      ↓
Intent detection
      ↓
Structured database search
      ↓
Relevant procurement records
      ↓
Document retrieval
      ↓
OpenAI
      ↓
Answer + sources
```

AI responses should cite the underlying procurement records/documents when possible.

---

# 41. Database

Use PostgreSQL.

Create a normalized data model.

Likely entities:

```text
User
Organization
Membership
Project
ProjectFilter
SavedSearch
Opportunity
Consultation
Tender
Award
Contract
Payment
ProcurementAuthority
Supplier
CPV
Document
DocumentChunk
OpportunityMatch
BidAnalysis
PriceAnalysis
Proposal
Notification
NotificationRule
Comment
Task
Search
SyncJob
Source
```

Design relationships carefully.

Avoid unnecessary duplication.

Maintain source IDs and canonical IDs.

---

# 42. Redis

Use Redis for:

- background jobs
- synchronization queues
- caching
- notification processing
- rate limiting
- AI response caching where appropriate
- temporary job state

Use a proper queue architecture.

Do not perform long-running government data synchronization inside HTTP request handlers.

---

# 43. Security

Implement:

- authentication
- organization isolation
- authorization
- role-based access
- input validation
- rate limiting
- secure secrets
- API protection
- audit logs

Never expose the OpenAI API key to the frontend.

All external integrations should run server-side.

---

# 44. Audit Log

Track important actions:

- login
- project creation
- filter changes
- opportunity status changes
- bid/no-bid decisions
- proposal creation
- price recommendation
- organization changes

---

# 45. Admin Area

Create an administration dashboard for platform administrators.

Show:

- organizations
- users
- source integrations
- sync status
- failed jobs
- API errors
- data volume
- AI usage
- notifications
- system health

Allow administrators to inspect synchronization errors.

---

# 46. Source Health Monitoring

Each procurement source should have:

```text
ONLINE
DEGRADED
OFFLINE
```

Show:

- last successful synchronization
- last failed synchronization
- number of records retrieved
- API response time
- error rate

If a source changes its website/API structure, synchronization should fail gracefully rather than corrupt existing data.

---

# 47. Integration Discovery System

Build integrations in a way that makes future sources easy to add.

Interface concept:

```text
ProcurementSourceAdapter

discover()
authenticate()
search()
getDetails()
getDocuments()
getUpdates()
normalize()
healthCheck()
```

Each source adapter should implement the interface.

---

# 48. Generic Procurement Source Model

Do not hardcode Greece-specific concepts throughout the application.

The initial implementation is for Greece, but the architecture should support future countries.

For example:

```text
Country
ProcurementSystem
ProcurementSource
```

This makes future EU expansion possible.

---

# 49. Frontend UX

Use the existing React application.

Create a professional B2B SaaS interface.

Main navigation:

```text
Dashboard

Projects
    ├── Project Overview
    ├── Opportunities
    ├── Consultations
    ├── Saved Searches
    ├── Analytics
    └── Alerts

Opportunities

Consultations

Competitions

Historical Intelligence

Market Analytics

AI Assistant

Proposals

Tasks

Organization

Settings
```

---

# 50. Dashboard

The main dashboard should immediately answer:

```text
What opportunities appeared?
Which ones matter?
What deadlines are approaching?
What should I investigate?
What is happening in my market?
```

Include:

- new opportunities
- top matches
- upcoming deadlines
- consultations
- active bids
- recent awards
- market trends

---

# 51. Opportunity Card

Each opportunity card should display:

```text
Title

Authority

Status

Estimated value

Deadline

CPV

Location

Match score

Risk level

Project

Actions:
View
Save
Assign
Bid Analysis
Generate Proposal
```

---

# 52. Advanced Filtering

Filters should be combinable with AND/OR logic.

Example:

```text
CPV = IT
AND
Region = Crete
AND
Budget >= €10,000
AND
Budget <= €100,000
AND
Deadline > Today
```

Allow users to save this filter.

---

# 53. Notifications Center

Provide:

- unread notifications
- notification history
- notification preferences
- project-specific notification rules

Do not spam users.

Group similar notifications.

---

# 54. Proposal Workspace

Create a proposal editor.

Allow users to:

- generate AI draft
- edit manually
- regenerate sections
- adjust pricing
- attach documents
- export proposal
- save versions

Maintain proposal version history.

---

# 55. Pricing Workspace

Show:

```text
Government estimated budget
Historical comparable contracts
Average
Median
25th percentile
75th percentile
Recommended price
Suggested range
Confidence
```

Allow the user to manually override the recommendation.

---

# 56. Explainability

Every AI recommendation must show:

```text
Why?
```

For example:

```text
Price recommendation based on:
- 8 comparable contracts
- same CPV
- same authority type
- similar budget
- last 24 months
```

Users should be able to inspect the source records.

---

# 57. No Fabricated Procurement Data

This is extremely important.

Never invent:

- competitions
- budgets
- deadlines
- authorities
- suppliers
- CPVs
- awards
- contracts

If source data cannot be retrieved:

```text
Data unavailable
```

rather than guessing.

---

# 58. Current Data vs Historical Data

Clearly distinguish:

```text
ACTIVE
UPCOMING
CLOSED
AWARDED
CONTRACTED
PAID
HISTORICAL
```

Do not confuse historical competitions with active opportunities.

---

# 59. Sync Strategy

Implement incremental synchronization.

Avoid importing the entire historical database repeatedly.

Store cursors/checkpoints where supported.

Example:

```text
lastSuccessfulSync
lastSourceDate
lastPage
sourceCursor
```

Support manual synchronization for administrators.

---

# 60. Error Handling

External services will sometimes fail.

Implement:

- timeout
- retry
- exponential backoff
- circuit breaker where appropriate
- logging
- alerting
- partial failure handling

One broken source must not bring down the entire platform.

---

# 61. Performance

The application should remain responsive even with a large procurement database.

Use:

- indexes
- pagination
- database query optimization
- Redis caching
- background jobs
- asynchronous document processing
- lazy loading
- efficient full-text search

Do not load thousands of records into the browser.

---

# 62. Development Process

Before writing substantial code:

1. Inspect the existing React application.
2. Inspect the existing NestJS application.
3. Inspect PostgreSQL configuration.
4. Inspect Redis configuration.
5. Inspect authentication.
6. Inspect existing reusable UI components.
7. Inspect environment configuration.
8. Identify existing modules that can be reused.
9. Create an implementation plan.
10. Then begin implementation.

Do not unnecessarily rewrite existing infrastructure.

---

# 63. Build in Phases

Implement the product in logical phases.

## Phase 1

Foundation:

- authentication
- organization
- users
- projects
- database schema
- basic dashboard

## Phase 2

Procurement integrations:

- KIMDIS API
- ESIDIS search
- Preliminary Consultations
- Public Works

## Phase 3

Normalization:

- opportunities
- authorities
- suppliers
- CPV
- contracts
- awards
- documents

## Phase 4

Search/filtering:

- advanced filters
- saved searches
- project matching

## Phase 5

AI:

- opportunity matching
- natural-language search
- document analysis
- bid/no-bid
- price intelligence

## Phase 6

Proposal system:

- proposal generation
- pricing
- versions
- export

## Phase 7

Analytics:

- market statistics
- supplier analytics
- authority analytics
- historical trends

## Phase 8

Notifications:

- project alerts
- deadline alerts
- opportunity alerts
- consultation alerts

## Phase 9

Production hardening:

- security
- monitoring
- audit logs
- performance
- error handling
- testing

---

# 64. Testing

Create tests for:

### Unit tests

- CPV matching
- filters
- normalization
- scoring
- pricing calculations

### Integration tests

- procurement adapters
- database
- Redis
- OpenAI integration

### End-to-end tests

Test workflows such as:

```text
Create organization
↓
Create project
↓
Add filters
↓
Synchronize procurement data
↓
Opportunity appears
↓
AI calculates match
↓
User opens opportunity
↓
AI generates bid/no-bid
↓
AI generates pricing
↓
User generates proposal
```

---

# 65. Configuration

Do not hardcode:

- API keys
- government endpoints
- OpenAI keys
- Redis credentials
- database credentials
- notification configuration

Use environment configuration.

Provide an example environment file.

---

# 66. AI Model Architecture

Create a dedicated AI service in NestJS.

Example responsibilities:

```text
AIService
├── summarizeOpportunity()
├── analyzeRequirements()
├── calculateMatch()
├── analyzeBid()
├── compareHistoricalContracts()
├── recommendPrice()
├── generateProposal()
├── answerProcurementQuestion()
└── classifyDocument()
```

Keep prompts versioned and maintainable.

Do not scatter OpenAI calls throughout controllers.

---

# 67. Cost Control

AI can become expensive.

Implement:

- caching
- model selection based on task complexity
- batch processing where possible
- token limits
- document chunking
- embeddings only where useful
- avoiding repeated analysis of unchanged documents

Store AI analysis versions.

If source data has not changed, do not unnecessarily regenerate the same analysis.

---

# 68. Search Architecture

Use PostgreSQL initially.

If the project grows significantly, design the search layer so it can later support:

- PostgreSQL FTS
- pgvector
- Elasticsearch/OpenSearch

Do not introduce unnecessary infrastructure unless required.

---

# 69. Data Provenance

Every important piece of procurement data should have:

```text
source
sourceRecordId
sourceUrl
retrievedAt
publishedAt
lastUpdatedAt
```

AI-generated fields should also indicate:

```text
generatedByAI
model
generatedAt
sourceDataVersion
```

---

# 70. Legal / Disclaimer UX

The platform is an intelligence and workflow tool.

It is NOT:

- the Greek government procurement system
- an official tender submission platform
- a legal advisor

Show appropriate disclaimers where necessary.

Users must verify official tender documents and deadlines on the official procurement platform before submitting an offer.

---

# 71. Important Product Principle

The application should not simply be:

> "A scraper dashboard."

It should become:

> **A procurement intelligence and opportunity management platform.**

The value comes from combining:

```text
Government procurement data
+
Historical competition data
+
User-defined projects
+
AI matching
+
Market statistics
+
Price intelligence
+
Bid/no-bid analysis
+
Proposal generation
+
Notifications
```

---

# 72. Final Acceptance Criteria

The application is considered complete when a new user can:

1. Create an account.
2. Create an organization.
3. Create a project.
4. Define what procurement opportunities they want.
5. Add keywords.
6. Add CPVs.
7. Add budget range.
8. Add geographic filters.
9. Enable notifications.
10. Search active competitions.
11. Search preliminary consultations.
12. Search historical competitions.
13. View contracts and awards.
14. See relevant opportunities automatically.
15. Receive an AI match score.
16. Understand why an opportunity matches.
17. Analyze requirements.
18. View comparable historical competitions.
19. See historical prices.
20. Generate a recommended bid price.
21. Generate a bid/no-bid analysis.
22. Generate an AI proposal.
23. Save the opportunity.
24. Assign it to a team member.
25. Track the opportunity through the internal workflow.
26. Receive deadline notifications.
27. View market statistics.
28. Ask the AI questions about the procurement data.
29. Create multiple independent projects with completely different monitoring criteria.
30. Have all organization data securely isolated from other organizations.

The application should be production-oriented, modular, maintainable and extensible.

Do not stop after creating the UI.

Implement the actual backend, database models, synchronization architecture, procurement integrations, AI functionality, background jobs, notifications, filtering, analytics and multi-user permissions required to make the product functional.