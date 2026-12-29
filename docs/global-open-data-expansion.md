# Global open data expansion (December 2026)

## Baseline and scope

Before this branch, 37 sources were registered and 8 had adapters:
England/Wales (sales), Korea (land trades, API key), Tokyo (land reference
points), NRW Germany (value zones), Taiwan (county statistics), Taipei (parcel
values), Czech Republic (district statistics, distribution URL), and BIS
(global price indices, not land prices). Registered was not the same as live
or countrywide coverage. New total: 38 registered sources, 11 implemented
adapters (one local research-only pending license review).

## Integrated

| Source | Coverage | Publisher cadence | Reuse, attribution | What it actually measures |
|---|---|---|---|---|
| Singapore HDB resale | Singapore, public-housing resale flats, Jan 2017 onward | Daily | [Singapore Open Data Licence](https://data.gov.sg/open-data-licence); HDB/data.gov.sg, attribution required | Completed flat sale totals in SGD; disclosed floor area allows price/floor sqm (not land sqm). No exact unit or day. |
| Bogota UAECD | Urban/expansion city blocks (not individual parcels) | Annual (check twice a year) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), UAECD/IDECA; normalized by Globe | Official median commercial land value/COP per sqm by block, not a closing price. Excludes protected/public land. |
| Connecticut OPM | Statewide reported sales, bounded latest 10k source rows | Annual grand-list release | [Connecticut Open Data Portal terms](https://data.ct.gov/terms), public records, commercial redistribution permission not explicit | Closed sale totals in USD only; excludes non-use coded transactions. No area denominator. Local research adapter, not exposed by default. |

Publisher references:
- [Singapore HDB dataset](https://data.gov.sg/datasets/d_8b84c4ee58e3cfc0ece0d773c8ca6abc/view) and [developer API](https://developers.data.gov.sg/): keyless poll-download endpoint resolves fresh CSV download URLs.
- [Bogota municipal catalogue](https://datosabiertos.bogota.gov.co/dataset/valor-de-referencia-por-metro-cuadrado-de-terreno), [GeoJSON resource](https://datosabiertos.bogota.gov.co/dataset/valor-de-referencia-por-metro-cuadrado-de-terreno/resource/a58af59e-9e8e-4e3c-a2ec-2388231edac8), [official field dictionary, p. 11](https://www.ideca.gov.co/sites/default/files/DDUAECD.pdf#page=11). CKAN resource_show resolves the download URL. Repeated block polygons with identical official values become one multigeometry; conflicts abort.
- [Connecticut records dataset and schema](https://data.ct.gov/Housing-and-Development/Real-Estate-Sales-2001-2024-GL/5mzw-sjtu); keyless Socrata JSON.

## Run and verify

From services/ingestion, set PYTHONPATH=src (Windows PowerShell:
$env:PYTHONPATH='src') then:
- python -m ingestion.main run sg-hdb-resale
- python -m ingestion.main run co-bogota-block-value
- python -m ingestion.main run us-ct-sales (research only, no publishing)
- python -m ingestion.main health

Raw bytes and SHA-256 lineage manifests are stored in ignored runtime files,
then normalized records pass QA before silver JSONL publication. API reads
the latest snapshot; set GLOBE_INGEST_DATA_DIR if using a custom root.
The default read model loads 10,000 rows per source; set
GLOBE_SILVER_MAX_RECORDS deliberately for larger snapshots. Singapore and
Bogota sort newest-first, so a capped median is not a full-population metric.
No new source invents parcel geometry or area. Singapore's median is explicitly
floor-area price; exclude it from land price interpolation. Bogota's local
COP values are not converted to fictitious USD by a missing FX rate; its
individual city-block polygons are retained in silver, not exposed as parcels.
CT is disabled by default in the API; GLOBE_ENABLE_CT_UNCONFIRMED_LICENSE=1
is a local-research-only override, not authorization for commercial display.

## Candidate backlog: no fabricated global coverage

| Region | Official candidate | Next action |
|---|---|---|
| UAE | [Dubai Land Department open data](https://dubailand.gov.ae/en/open-data/real-estate-data/) | Download is protected by CAPTCHA and historical data APIs require account/access. Use an authorized export or credentials through official access; no bypass. |
| Australia | [NSW Valuer General PSI access](https://www.nsw.gov.au/housing-and-construction/land-values-nsw/how-to-find-property-sales-information) | Bulk PSI is CC BY-NC-ND 4.0; commercial rights must be obtained. Registry corrected. [Land value summaries](https://data.nsw.gov.au/data/en/dataset/http-www-valuergeneral-nsw-gov-au-land-value-summaries-lv-php) are a separate source, verify access/licence and geometry. |
| Canada | [Vancouver property tax report](https://opendata.vancouver.ca/explore/dataset/property-tax-report/) | Open Government Licence - Vancouver; assessed land/improvement totals, not transactions or per-area prices. Add typed assessment model before integrating; do not call it sale data. |
| Africa | [Statistics South Africa residential property price index](https://www.statssa.gov.za/?page_id=1854&PPN=P0160) | National/city aggregate index; useful for market visibility, needs typed index layer before integrating, never parcel pricing. |
| Europe | [France DVF](https://www.data.gouv.fr/datasets/demandes-de-valeurs-foncieres/) and [Ireland PSRA](https://www.propertypriceregister.ie/) | Open/reuse terms, EUR sale totals. France records may repeat total by parcel/room; group transaction IDs before computing metrics. Ireland missing area and non-market/non-full-price flags. |
| Americas | NYC DOF, additional city/national cadastral sources | Verify per-publisher data license and area semantics; no restricted listing scraping. |

## Live results and known concerns

- HDB official feed: 247,884 normalized records, zero rejected.
- Bogota official feed: 41,858 raw polygon fragments, 41,823 unique block-years,
  zero numerical conflicts; 41,823 accepted after multipart normalization.
- CT official feed: 10,000 rows fetched, 7,626 candidate records after
  excluding unsuitable sales / duplicate identifiers; 7,624 accepted, 2
  missing-date rows QA-rejected from the initially downloaded payload. The
  final request also filters missing dates at the source.
- Existing API still merges demo and ingested data and has legacy fabricated
  per-area benchmark/parcel semantics in other source adapters; those are not
  copied into new integrations. Broader typed benchmark/index/assessment read
  model and live FX are a follow-on, not completed here.
- No production deployment, no credentials changes or paid source access.
