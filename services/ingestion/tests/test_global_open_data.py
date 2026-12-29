from datetime import datetime, timezone
import json
from ingestion.connectors.sg_hdb_resale import SingaporeHdbConnector
from ingestion.connectors.us_ct_sales import ConnecticutSalesConnector
from ingestion.models import RawArtifact
from ingestion.registry import get_source
from ingestion.qa import validate_records

NOW = datetime.now(timezone.utc).isoformat()

def artifact(content, kind="text/csv"):
    return RawArtifact("fixture", content, kind, NOW, "https://example.com/source")

def test_singapore_preserves_duplicate_disclosed_transactions_and_floor_area():
    lines = b"month,town,flat_type,block,street_name,storey_range,floor_area_sqm,flat_model,lease_commence_date,remaining_lease,resale_price\n2025-12,ANG MO KIO,4 ROOM,123,ANG MO KIO AVE 1,04 TO 06,90,Model A,1990,64 years,540000\n2025-12,ANG MO KIO,4 ROOM,123,ANG MO KIO AVE 1,04 TO 06,90,Model A,1990,64 years,540000\n"
    rows = SingaporeHdbConnector().parse([artifact(lines)])
    assert len(rows) == 2 and rows[0].record_id != rows[1].record_id
    assert rows[0].observed_at == "2025-12-01"
    assert rows[0].attributes["price_per_sqm"] == 6000
    assert rows[0].attributes["area_basis"] == "floor_area"
    assert rows[0].attributes["date_precision"] == "month"
    assert rows[0].currency_code == "SGD"
    assert validate_records(rows)[1].accepted_records == 2

def test_ct_sells_are_totals_and_non_market_sales_excluded():
    payload = [
        {"serialnumber":"240001","listyear":"2024","daterecorded":"2025-02-01T00:00:00.000","town":"Hartford","address":"1 Main St","saleamount":"350000","propertytype":"Residential"},
        {"serialnumber":"240002","listyear":"2024","daterecorded":"2025-02-01T00:00:00.000","town":"Hartford","address":"2 Main St","saleamount":"70000","nonusecode":"01 - Family"},
    ]
    rows = ConnecticutSalesConnector().parse([artifact(json.dumps(payload).encode(), "application/json")])
    assert len(rows) == 1 and rows[0].amount == 350000
    assert rows[0].country_code == "US" and rows[0].currency_code == "USD"
    assert "price_per_sqm" not in rows[0].attributes
    assert validate_records(rows)[1].accepted_records == 1

def test_registry_flags():
    assert get_source("sg-hdb-resale").connector_implemented
    assert get_source("us-ct-sales").connector_implemented
    assert not get_source("au-nsw-psi").license.commercial_use

def test_bogota_is_block_estimate_not_parcel_or_sale():
    from ingestion.connectors.co_bogota_values import BogotaValuesConnector
    data = {"type":"FeatureCollection", "features":[{"type":"Feature",
        "properties":{"MANCODIGO":"001000001","V_REF":1700000,"ANO":"2026"},
        "geometry":{"type":"Polygon","coordinates":[[[-74.1,4.6],[-74.11,4.6],[-74.1,4.61],[-74.1,4.6]]]}}]}
    rows = BogotaValuesConnector().parse([artifact(json.dumps(data).encode(),"application/geo+json")])
    assert len(rows) == 1
    assert rows[0].value_per_sqm == 1700000 and rows[0].currency_code == "COP"
    assert rows[0].attributes["spatial_granularity"] == "city_block"
    assert rows[0].attributes["date_precision"] == "year"
    assert rows[0].geometry["type"] == "Polygon"
    assert rows[0].to_dict()["price_state"] == "estimate"
    assert get_source("co-bogota-block-value").connector_implemented

def test_bogota_disjoint_blocks_do_not_inflate_median():
    from ingestion.connectors.co_bogota_values import BogotaValuesConnector
    props = {"MANCODIGO":"000000001","V_REF":1200000,"ANO":"2026-01-01"}
    ring = [[-74,4.6],[-74.1,4.6],[-74,4.7],[-74,4.6]]
    feat = {"type":"Feature","properties":props,"geometry":{"type":"Polygon","coordinates":[ring]}}
    data = {"type":"FeatureCollection","features":[feat,feat]}
    records = BogotaValuesConnector().parse([artifact(json.dumps(data).encode())])
    assert len(records) == 1 and records[0].geometry["type"] == "MultiPolygon"
    assert len(records[0].geometry["coordinates"]) == 2
