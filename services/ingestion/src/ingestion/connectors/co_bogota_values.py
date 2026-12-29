"""Bogota UAECD official median commercial land value per m2 by city block."""
from __future__ import annotations
import json
from urllib.parse import urlparse
from ..framework import http_get
from ..models import ConfidenceLabel, FreshnessTier, NormalizedValueZone, ProvenanceStamp, RawArtifact, utc_now_iso

SOURCE_CODE = "co-bogota-block-value"
RESOURCE_ID = "a58af59e-9e8e-4e3c-a2ec-2388231edac8"
METADATA_URL = "https://datosabiertos.bogota.gov.co/api/3/action/resource_show?id=" + RESOURCE_ID


class BogotaValuesConnector:
    source_code = SOURCE_CODE

    def fetch(self) -> list[RawArtifact]:
        metadata = json.loads(http_get(METADATA_URL))
        resource = metadata.get("result", {})
        url = resource.get("url")
        if not metadata.get("success") or resource.get("id") != RESOURCE_ID or not isinstance(url, str) or urlparse(url).scheme != "https":
            raise ValueError("Bogota CKAN resource metadata did not resolve to an HTTPS download URL")
        if resource.get("format", "").lower() != "geojson":
            raise ValueError("Bogota resource format has changed")
        return [RawArtifact("bogota-block-values.geojson", http_get(url, timeout_s=300), "application/geo+json", utc_now_iso(), url)]

    def parse(self, artifacts: list[RawArtifact]) -> list[NormalizedValueZone]:
        records = []
        for artifact in artifacts:
            data = json.loads(artifact.content)
            if data.get("type") != "FeatureCollection" or not isinstance(data.get("features"), list):
                raise ValueError("Bogota expected a GeoJSON FeatureCollection")
            seen: dict[str, NormalizedValueZone] = {}
            for feature in data["features"]:
                props = {k.upper(): v for k, v in (feature.get("properties") or {}).items()}
                if not {"MANCODIGO", "V_REF", "ANO"}.issubset(props):
                    raise ValueError("Bogota official block reference schema has changed")
                # Annual values, not sale dates; publisher's dictionary defines ANO as year.
                year = str(props["ANO"])[:4]
                observed = f"{year}-01-01"
                block = str(props["MANCODIGO"] or "")
                source_id = f"{year}:{block}" if block else ""
                try:
                    value = int(float(props["V_REF"]))
                except (ValueError, TypeError, OverflowError):
                    value = 0
                geometry = feature.get("geometry") or {}
                if geometry.get("type") not in {"Polygon", "MultiPolygon"}:
                    raise ValueError("Bogota expected city-block polygons")
                prior = seen.get(source_id)
                if prior is not None:
                    if prior.value_per_sqm != value:
                        raise ValueError("Conflicting official values for the same Bogota block-year")
                    # One block may have multiple polygon components. Keep the value once.
                    def polygons(shape):
                        return [shape["coordinates"]] if shape["type"] == "Polygon" else shape["coordinates"]
                    combined = polygons(prior.geometry) + polygons(geometry)
                    prior.geometry = {"type": "MultiPolygon", "coordinates": combined}
                    continue
                record = NormalizedValueZone(
                    record_id=f"{SOURCE_CODE}:{source_id}", source_record_id=source_id,
                    market_code="co-bogota", country_code="CO", value_per_sqm=value, currency_code="COP",
                    observed_at=observed, freshness=FreshnessTier.SEMIANNUAL, confidence=ConfidenceLabel.HIGH,
                    provenance=ProvenanceStamp(SOURCE_CODE, observed, artifact.fetched_at, "co-bogota-v1"),
                    zone_name=f"City block {block}", geometry=geometry, attributes={
                        "spatial_granularity":"city_block", "area_basis":"land_area",
                        "date_precision":"year", "publisher_cadence":"annual"
                    }
                )
                records.append(record)
                if source_id:
                    seen[source_id] = record
        # Latest observation year first; source contains no parcel-specific values.
        return sorted(records, key=lambda record: (record.observed_at, record.record_id), reverse=True)
