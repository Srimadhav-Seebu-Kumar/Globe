"""HDB resale flat transactions, data.gov.sg Open Data Licence."""
from __future__ import annotations

import csv
import hashlib
import io
import json
from collections import Counter
from urllib.parse import urlparse

from ..framework import http_get
from ..models import ConfidenceLabel, FreshnessTier, NormalizedTransaction, PriceState, ProvenanceStamp, RawArtifact, utc_now_iso

SOURCE_CODE = "sg-hdb-resale"
DATASET = "d_8b84c4ee58e3cfc0ece0d773c8ca6abc"
POLL_URL = f"https://api-open.data.gov.sg/v1/public/api/datasets/{DATASET}/poll-download"
METADATA_URL = f"https://data.gov.sg/datasets/{DATASET}/view"
REQUIRED = {"month", "town", "flat_type", "block", "street_name", "storey_range", "floor_area_sqm", "flat_model", "lease_commence_date", "remaining_lease", "resale_price"}


class SingaporeHdbConnector:
    source_code = SOURCE_CODE

    def fetch(self) -> list[RawArtifact]:
        payload = json.loads(http_get(POLL_URL))
        url = payload.get("data", {}).get("url")
        if not isinstance(url, str) or urlparse(url).scheme != "https":
            raise ValueError("HDB download API did not return an HTTPS download URL")
        return [RawArtifact("hdb-resale.csv", http_get(url, timeout_s=300), "text/csv", utc_now_iso(), METADATA_URL)]

    def parse(self, artifacts: list[RawArtifact]) -> list[NormalizedTransaction]:
        records: list[NormalizedTransaction] = []
        occurrences: Counter[str] = Counter()
        for artifact in artifacts:
            rows = csv.DictReader(io.StringIO(artifact.content.decode("utf-8-sig")))
            if not REQUIRED.issubset(set(rows.fieldnames or [])):
                raise ValueError("HDB dataset schema changed")
            for row in rows:
                try:
                    amount = int(float(row["resale_price"]))
                    floor_area = float(row["floor_area_sqm"])
                except (TypeError, ValueError, OverflowError):
                    amount, floor_area = 0, 0.0
                digest = hashlib.sha256(json.dumps({k: row[k] for k in sorted(REQUIRED)}, sort_keys=True).encode()).hexdigest()[:24]
                occurrences[digest] += 1
                source_id = f"{digest}-{occurrences[digest]}"
                observed = f"{row['month']}-01"
                attrs = {
                    "property_type": row["flat_type"],
                    "floor_area_sqm": floor_area,
                    "area_basis": "floor_area",
                    "date_precision": "month",
                    "storey_range": row["storey_range"],
                    "flat_model": row["flat_model"],
                    "lease_commence_year": row["lease_commence_date"],
                    "remaining_lease": row["remaining_lease"],
                }
                if floor_area > 0 and amount > 0:
                    attrs["price_per_sqm"] = round(amount / floor_area)
                records.append(NormalizedTransaction(
                    record_id=f"{SOURCE_CODE}:{source_id}", source_record_id=source_id,
                    market_code="sg-national", country_code="SG", price_state=PriceState.CLOSED,
                    amount=amount, currency_code="SGD", observed_at=observed,
                    freshness=FreshnessTier.DAILY, confidence=ConfidenceLabel.HIGH,
                    provenance=ProvenanceStamp(SOURCE_CODE, observed, artifact.fetched_at, "sg-hdb-v1"),
                    address={"town": row["town"], "block": row["block"], "street": row["street_name"]},
                    attributes=attrs,
                ))
        # The API read model has a bounded record cap: newest observations first.
        return sorted(records, key=lambda row: (row.observed_at, row.record_id), reverse=True)
