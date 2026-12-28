# Globe architecture and implementation specification

**Scope:** current repository implementation and the interfaces future work should preserve. Status labels: **Implemented** means supporting source exists; **Partial** means a working subset or prototype with material gaps; **Planned** means a proposal, not a shipped feature. Tests listed are present in source, not newly executed for this documentation update.

## Problem and design commitments

Land and property data differs by jurisdiction, format, currency, geographic resolution, licensing and freshness. A useful platform must provide comparable market views without hiding those differences. Globe models coverage and provenance explicitly, separates observed transactions from asking prices/estimates, and treats data quality and legal display policies as launch gates. There is no claim of equal worldwide market depth.

### Runtime boundaries

| Boundary | Current status | Responsibility / source |
|---|---|---|
| User web | Implemented prototype | Next.js globe and property-market UI, coverage/freshness indicators; [apps/web](../apps/web/) |
| Admin | Implemented prototype | Operator source health, intake and review surfaces; [apps/admin](../apps/admin/) |
| HTTP API | Implemented prototype | Node/TypeScript routing, auth and role checks, body parsing, typed DTOs; [router](../apps/api/src/router.ts), [server](../apps/api/src/server.ts) |
| Ingestion and storage | Implemented | Python fetch/parse adapters, local raw manifests, silver JSONL, health and checksums; [framework](../services/ingestion/src/ingestion/framework.py), [store](../services/ingestion/src/ingestion/storage.py) |
| API read model | Partial | Loads available silver snapshots and merges results with mock fixtures; [data layer](../apps/api/src/data-layer.ts), [mapper](../apps/api/src/silver-gold.ts) |
| Durable spatial database | Partial | Initial PostgreSQL/PostGIS migrations and concepts; file-backed current data path is not a production PostGIS implementation. [schema guide](../db/README.md) |
| Valuation | Placeholder | Bootstrap response; no trained model or validated prediction accuracy. [valuation service](../services/valuation/src/valuation/main.py) |
| Cloud deployment | Partial | Docker/ECR/App Runner workflows available; latest inspected AWS credential setup failed. [deployment](../infra/aws/README.md) |

Shared TypeScript packages provide the common domain types/contracts (`packages/types`), geographic helpers (`packages/geo`), environment/configuration defaults (`packages/config`), and component primitives (`packages/ui`).

## Source ingestion specification

The [registry](../services/ingestion/src/ingestion/registry.py) enumerates 37 source definitions, including 8 implemented connectors. Registry membership by itself is not evidence that a source has a working adapter or that records have been successfully retrieved.

| Implemented connector | Data scope |
|---|---|
| uk-hmlr-ppd | England and Wales price-paid transactions |
| kr-molit-land | Korean land transactions |
| jp-mlit-koji | Japanese official land-price points |
| de-nrw-boris | German NRW value zones |
| tw-moi-land-stats | Taiwan county land statistics |
| tw-taipei-land-price | Taipei announced land and parcel values |
| cz-csu-avg-prices | Czech district average property prices |
| global-bis-rppi | Global residential property price index fallback |

Licenses, environment variables, cadence and specific instructions are maintained in the [ingestion guide](../services/ingestion/README.md). Source terms must be reviewed before live acquisition or redistribution. The presence of a connector does not establish complete or currently fresh coverage.

### Run lifecycle

1. Resolve connector by registered source ID. Fetch external input with bounded retry/backoff for transient failures.
2. Preserve an immutable raw artifact and manifest with source identity and checksum.
3. Skip publication when the last successful payload checksum is unchanged, unless explicitly forced.
4. Parse into canonical transaction/value-zone records, retaining source record identity, observed/ingested timestamps and transformation version.
5. Evaluate validation and quality gates; hard failures prevent publication, warnings remain observable.
6. On success publish silver JSONL; record published checksum and source-run health. A failed or rejected run must not advance the successful checksum.
7. API reads the available silver artifacts and projects typed market/parcel/listing/source-health DTOs. The current prototype merges with demo data; consumers must not interpret fixture entries as verified transactions.

This checksum skip is **input-level idempotency**, not proof of database-level exactly-once delivery or a distributed job scheduler. The files under the ingestion data root are local development artifacts; remote object-store publication and queue orchestration are future work.

## Domain and API contracts

- Coverage tiers: Tier A global/aggregate visibility, Tier B market-level depth, Tier C parcel-level depth. [Market rollout framework](market-rollout-framework.md) defines entry and exit requirements.
- Price state stays separate: asking, closed, estimated and broker-verified are not interchangeable observations. Display confidence and age rather than inferring accuracy.
- Normalized records support source ID, stable source-record ID, market/country, observed time, ingest time, price representation and currency, freshness, confidence and transformation provenance. Consult [canonical Python models](../services/ingestion/src/ingestion/models.py) and [TypeScript contracts](../packages/types/src/contracts.ts) for exact fields.
- HTTP routing is centralized in `apps/api/src/router.ts`; access control/validation should remain at the boundary. Server body parsing has a bounded size; authorization is explicit per route. Market/parcel/listing reads are currently prototype read-model operations, not database query SLAs.

## Verification and release boundaries

Existing source artifacts:

| Evidence | Covered behavior |
|---|---|
| [Ingestion framework tests](../services/ingestion/tests/test_framework.py) | Successful fixture publication; unchanged input skip; forced replay; changed input publication; zero-record rejection; fetch failure health |
| [Connector tests](../services/ingestion/tests/test_connectors.py) | Fixture parsing for registered sources |
| [QA tests](../services/ingestion/tests/test_qa.py) | Quality-gate behavior |
| [API silver/gold tests](../apps/api/test/silver-gold.test.ts) | Fixture data projection and merged read model |
| [API router tests](../apps/api/test/router.test.ts) | HTTP routing behavior |

Use `npm run lint`, `npm run typecheck`, `npm run test`, `npm run build`, and the ingestion directory's `python -m pytest -q` for local checks. Tests in source are not a report of success on the latest head. No load/latency/coverage benchmark has been independently measured for this audit.

**Production release gates (planned):** licensed source manifest, explicit fixture exclusion, durable PostGIS publication, pagination and query bounds, scheduler/backpressure, role and tenant isolation as applicable, audit trail, secret management, deployment health and rollback validation. Record a concrete evidence artifact for each gate.

## Target architecture (planned; not current runtime)

- PostgreSQL + PostGIS as durable spatial source of truth, with versioned spatial migrations and transactional publication.
- Redis for bounded caches, queue primitives and rate limits; OpenSearch for large-scale text/geo retrieval if demand justifies it.
- S3-compatible storage for immutable raw, normalized, tile and export artifacts with retention and lineage.
- Asynchronous source scheduling, backpressure, dead-letter/replay controls, source freshness alerts and controlled market rollouts.
- A valuation system with versioned model lineage and market-specific validation, disclosed uncertainty, and an abstention path when coverage is insufficient.
- A map stack designed for reliable licensed tiles rather than assuming production availability of public hosted tiles.

These target components are architectural decisions to validate, not evidence of a live deployment. See the [roadmap](roadmap.md) for proposed milestone acceptance criteria.
