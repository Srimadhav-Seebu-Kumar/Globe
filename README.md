# Globe — land intelligence with traceable data

Globe is a full-stack prototype for exploring land and property markets across countries. It brings heterogeneous public data into a consistent model, makes source attribution and data freshness visible, and exposes market and parcel information through interactive user and operator interfaces.

The engineering focus is **trustworthy data ingestion and incremental market rollout**, rather than claiming to have a complete global property database. A market with only country-level benchmarks is intentionally distinguished from one with district or parcel-level coverage.

## What works today

| Capability | Implementation and evidence |
|---|---|
| Source catalog | A typed registry defines 38 sources, of which 11 have implemented connectors (including one Connecticut research-only adapter excluded from the API by default). It records licensing, expected cadence, attribution and fallback relationships. ([registry](services/ingestion/src/ingestion/registry.py)) |
| Reusable ingestion | Fetch, snapshot, checksum, normalize, validate and publish local artifacts; unchanged inputs can be skipped, failed quality checks block publication, and transient HTTP failures can retry with backoff. ([pipeline](services/ingestion/src/ingestion/framework.py)) |
| Property-data integration | The API reads normalized silver JSONL and maps it into typed market, parcel, listing and source-health payloads. It currently merges those records with demo fixtures. ([read model](apps/api/src/data-layer.ts)) |
| Product experience | Next.js user and admin applications with globe/map interfaces, market filters, confidence/coverage labels, watchlists and review surfaces; TypeScript HTTP API with route definitions and authentication/role checks. ([routes](apps/api/src/router.ts)) |
| Deployment design | Docker images, GitHub Actions and AWS App Runner/ECR deployment automation for API, web and admin. A configured workflow is not evidence of a successful deployment. ([deployment guide](infra/aws/README.md)) |

### Documented live ingestion results

The December 2026 expansion validated two official property-data feeds:

| Source | Ingestion result | Meaning of the data |
|---|---|---|
| Singapore HDB resale | **247,884 normalized records, zero rejected** | Completed public-housing resale prices in SGD, with floor area for price per square metre. |
| Bogotá municipal land values | **41,858 polygon fragments consolidated into 41,823 unique block-year records**, zero numerical conflicts | Official estimated land value per square metre in COP by city block, not completed sales. |

The pipeline preserves source attribution and raw snapshot checksums. It keeps floor-area resale prices separate from estimated land values, rather than treating the two as interchangeable. The API reads a configurable subset of normalized records (10,000 per source by default) and still merges demo fixtures. These are documented ingestion results, not production traffic, coverage, valuation accuracy or latency benchmarks. See the [live-run notes and source terms](docs/global-open-data-expansion.md).

**Status:** Working prototype with implemented ingestion adapters. No verified production deployment, active-user count, product transaction volume, valuation accuracy or latency benchmark is claimed. The latest inspected deployment workflow attempts failed during AWS credential configuration. Valuation is a bootstrap placeholder, not a trained appraisal model. See the [implementation and architecture specification](docs/architecture.md) and [roadmap](docs/roadmap.md) for the boundary between current functionality and proposed work.

## System design

```mermaid
flowchart LR
    Sources["Registered data sources"] --> Ingest["Python ingestion service"]
    Ingest --> Raw["Local raw snapshot + manifest"]
    Ingest --> QA{"Normalize + QA"}
    QA -->|Pass| Silver["Silver JSONL"]
    QA -->|Fail| State["Run health / rejection state"]
    Silver --> Read["TypeScript API read model"]
    Fixtures["Demo fixtures"] --> Read
    Read --> Web["Next.js map / market UI"]
    Read --> Admin["Next.js operator UI"]
```

- **TypeScript/Node.js**: HTTP API, shared domain contracts, geo helpers, UI and configuration packages.
- **Next.js / React**: user and operator interfaces.
- **Python 3.11+**: ingestion source adapters and artifact/quality pipeline.
- **PostgreSQL / PostGIS**: initial schema exists; replacing file-backed read and publication paths is planned, not a production dependency established by this README.
- **AWS**: deployment automation exists; activation, permissions, operational monitoring and end-to-end validation remain release gates.

## Repository map

| Path | Purpose |
|---|---|
| [apps/web](apps/web/) | Market and parcel exploration, data visualization |
| [apps/admin](apps/admin/) | Data-source health and review workflows |
| [apps/api](apps/api/) | HTTP routes, authorization, typed read models |
| [services/ingestion](services/ingestion/) | Source registry, connectors, provenance, quality and publication |
| [services/valuation](services/valuation/) | Valuation boundary; bootstrap implementation |
| [packages](packages/) | Shared types, geo, configuration and UI |
| [db](db/) | Initial Postgres/PostGIS schema |
| [infra](infra/) | Local and cloud deployment assets |

## Run locally

Requirements: Node.js 20.11+, npm 10+, Python 3.11+ for ingestion. Run the workspace commands from the repository root.

```bash
npm install
npm run lint
npm run typecheck
npm run test
npm run build
```

Open separate terminals for each application:

```bash
npm run dev:api
npm run dev:web
npm run dev:admin
```

The API defaults to port 4000. See application configuration and the [AWS deployment guide](infra/aws/README.md) for endpoint/environment details. With no published ingestion artifacts, the API can serve demo fixtures.

To inspect the source registry and run the isolated Python test suite:

```bash
cd services/ingestion
python -m venv .venv
# Activate .venv for your platform first.
python -m pip install -e . pytest
python -m ingestion.main list
python -m pytest -q
```

Live source ingestion is an opt-in operation; it can require external access, source credentials and applicable license compliance. The [ingestion guide](services/ingestion/README.md) documents the individual connectors and local artifact layout. Never commit API keys or cloud credentials.

## Verification and next milestones

The repository contains workspace test commands and Python ingestion tests covering publication, unchanged-input skipping, forced replay, QA rejection and failed-run health recording. The API also has fixture-based tests for silver-to-gold mapping. These tests are committed source evidence; this documentation revision does not report a new execution or benchmark.

- [Architecture and implementation status](docs/architecture.md) — current runtime, contracts, data quality and constraints.
- [Delivery roadmap and acceptance criteria](docs/roadmap.md) — prioritized engineering milestones, validation protocol and proposed targets.
- [Market rollout framework](docs/market-rollout-framework.md) — coverage tiers and launch gates.
- [Feature registry](feature-list.json) — detailed product backlog; roadmap entries are not implementation claims.
