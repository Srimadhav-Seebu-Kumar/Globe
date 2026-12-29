"""Connecticut OPM real-estate sales, statewide public records.

Fetch a bounded snapshot of the latest 10,000 reported records. The source
publishes annual grand-list releases; this is not a realtime sale stream.
"""
from __future__ import annotations
import json
from urllib.parse import urlencode
from ..framework import http_get
from ..models import ConfidenceLabel, FreshnessTier, NormalizedTransaction, PriceState, ProvenanceStamp, RawArtifact, utc_now_iso

SOURCE_CODE = "us-ct-sales"
API_URL = "https://data.ct.gov/resource/5mzw-sjtu.json"
BATCH_SIZE = 1000
MAX_ROWS = 10_000


class ConnecticutSalesConnector:
    source_code = SOURCE_CODE

    def fetch(self) -> list[RawArtifact]:
        artifacts = []
        fetched_at = utc_now_iso()
        for offset in range(0, MAX_ROWS, BATCH_SIZE):
            url = API_URL + "?" + urlencode({"$limit": BATCH_SIZE, "$offset": offset, "$order": "daterecorded DESC, :id ASC", "$where": "daterecorded IS NOT NULL"})
            raw = http_get(url)
            rows = json.loads(raw)
            if not isinstance(rows, list):
                raise ValueError("CT API returned a non-array response")
            if not rows:
                break
            artifacts.append(RawArtifact(f"ct-sales-{offset}.json", raw, "application/json", fetched_at, url))
            if len(rows) < BATCH_SIZE:
                break
        return artifacts

    def parse(self, artifacts: list[RawArtifact]) -> list[NormalizedTransaction]:
        result = []
        seen = set()
        for artifact in artifacts:
            rows = json.loads(artifact.content)
            if not isinstance(rows, list):
                raise ValueError("CT sales response must be an array")
            if rows and not {"serialnumber", "daterecorded", "saleamount", "town"}.issubset(set().union(*(row.keys() for row in rows))):
                raise ValueError("CT sales schema changed")
            for row in rows:
                if str(row.get("nonusecode") or "").strip():
                    continue  # source flags sales unsuitable for market analysis
                source_id = ":".join(str(row.get(key, "")) for key in ("listyear", "town", "serialnumber")) if all(row.get(key) for key in ("listyear", "town", "serialnumber")) else ""
                if source_id in seen:
                    continue
                seen.add(source_id)
                try:
                    amount = int(float(row.get("saleamount") or 0))
                except (ValueError, TypeError, OverflowError):
                    amount = 0
                observed = str(row.get("daterecorded") or "")[:10]
                result.append(NormalizedTransaction(
                    record_id=f"{SOURCE_CODE}:{source_id}", source_record_id=source_id,
                    market_code="us-ct", country_code="US", price_state=PriceState.CLOSED,
                    amount=amount, currency_code="USD", observed_at=observed,
                    freshness=FreshnessTier.SEMIANNUAL, confidence=ConfidenceLabel.HIGH,
                    provenance=ProvenanceStamp(SOURCE_CODE, observed, artifact.fetched_at, "ct-sales-v1"),
                    address={"town": str(row.get("town", "")), "street": str(row.get("address", ""))},
                    attributes={"property_type": row.get("propertytype"), "residential_type": row.get("residentialtype"),
                                "assessed_value": row.get("assessedvalue"), "list_year": row.get("listyear"),
                                "amount_basis": "total_sale_price"},
                ))
        return result
