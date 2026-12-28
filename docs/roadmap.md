# Globe delivery roadmap

This is a prioritized implementation plan, not a release announcement. It complements the detailed [feature registry](../feature-list.json) and [market rollout checklist](market-rollout-framework.md). Record actual results, timestamp, code revision, dataset provenance and test configuration when a gate is passed. Proposed numeric targets below are not achieved measurements.

## Delivery order

| Milestone | Scope | Exit evidence |
|---|---|---|
| M0 — Reproducible baseline | Lock down workspace and Python build/test commands, document environment setup, repair cloud identity configuration. | Clean-clone test/build report, local smoke requests for API and UIs, CI job results and a separately verified staging deployment health/rollback check. |
| M1 — Reliable ingest | Fixture contracts for all 8 implemented connectors; licensing manifest per source; deterministic normalized IDs; fetch retries, explicit QA reject reason and preserved prior successful snapshot. | Fixture test report per connector; replay test yields no duplicate publication on identical input; invalid input fails closed; credentialed live test only where authorized. |
| M2 — Durable spatial data | Stream approved silver records into versioned PostGIS tables, indexes and transactional versioned publication; map coverage and units explicitly; retain lineage. | Migration/rollback trial on disposable database, exact row-count/reconciliation report and provenance roundtrip; duplicate source-record test; spatial query correctness against fixture. |
| M3 — API and UI trust | Separate fixture/demo from real data; add stable cursor pagination and bounded search; freshness and coverage indicators; negative authorization tests for operator routes; bounded list rendering. | Test that no fixture is presented as real, duplicate/lost record pagination check, stale-source display case, API/UI smoke and responsive test. |
| M4 — Operations | Scheduled ingestion with per-source rate limits, retry budget, backpressure, quarantine/replay controls, job health alerts, traceable deployments and backup/restore. | Simulated outages and queue retry tests, restore drill, staging deployment and rollback, documented recovery for source schema/credential errors. |
| M5 — Market expansion | Onboard more cataloged sources only when their terms, quality and coverage gates are satisfied; add geographic drilldown and parcels only where licensed. | Per-market provenance, licensing and coverage artifact; source-specific completeness report; human review before promoting coverage tier. |
| M6 — Validated valuation (future product) | Replace bootstrap placeholder with a transparent baseline, evaluate geographically and temporally separated holdouts, provide uncertainty and abstention. | Dataset/model cards, market-specific baseline comparisons, error distribution and coverage, reproducible holdout results, human review. No valuation claims before this gate. |

## Proposed engineering acceptance targets

The numbers below are **initial test targets**, to adjust after measuring a baseline; they are not performance or adoption claims.

| Target | Measurement |
|---|---|
| 100% lineage | For approved fixture records, validate required provenance fields and linkage to original artifact/transform version. |
| 0 duplicate publications | Rerun the same versioned fixture twice; verify stable IDs/counts and a successful checksum skip. |
| 0 silently accepted hard-QA failures | Inject malformed rows/schema drift and verify no successful-version advancement plus explicit reject reason. |
| 100k normalized-record load fixture | Use synthetic/licensed test data, document machine/DB versions, measure batch ingest duration/memory, row reconciliation, indexed query p50/p95, and errors. |
| 100% distinction of fixture and observation | Automated contract/UI assertions verify test/demo records cannot be counted or shown as verified real market observations. |

For the first performance run, save workload definitions and input checksums, environment details, operation counts, elapsed time, p50/p95/p99, errors and resource utilization. Report actual numbers whether they meet a target or not. Compare before/after only on matching workloads. Do not substitute registry count for active market count, fixture count for users, or deployment configuration for production uptime.

## Risks to address before external use

- License and attribution compliance per source, source downtime/schema drift, and appropriate coverage or abstention.
- Currency/unit/tenure comparability, geographic accuracy and confidence labels.
- Credential management, least-privilege deployment identity, authorization and sensitive data handling.
- Durable publication and source freshness verification; read-model caching and bounded queries.
- Independent valuation evaluation and monitoring; no automated appraisal or financial decision claims from a placeholder.

Keep implementation scope, measured evidence and planned capabilities distinct in releases, demos and portfolio descriptions.
