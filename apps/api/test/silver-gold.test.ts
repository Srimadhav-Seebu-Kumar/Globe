import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { resetDataLayerCache, markets, listings } from "../src/data-layer.js";
import { buildGoldFromSilver } from "../src/silver-gold.js";
import type { SilverSourceSnapshot } from "../src/silver-store.js";

const sampleSnapshot: SilverSourceSnapshot = {
  sourceCode: "tw-taipei-land-price",
  runId: "test-run",
  filePath: "/tmp/test.jsonl",
  records: [
    {
      record_kind: "value_zone",
      record_id: "tw-taipei-land-price:section:001",
      source_record_id: "section:001",
      market_code: "tw-taipei",
      country_code: "TW",
      value_per_sqm: 550000,
      currency_code: "TWD",
      price_state: "estimate",
      observed_at: "2026-01-01",
      freshness: "weekly",
      confidence: "high",
      provenance: {
        source_id: "tw-taipei-land-price",
        observed_at: "2026-01-01",
        ingested_at: "2026-06-16T00:00:00.000Z",
        transformation_version: "tw-taipei-land-v1"
      },
      zone_name: "Shilin",
      address: { district: "Shilin" }
    }
  ]
};

test("buildGoldFromSilver maps value zones to parcels and estimate listings", () => {
  const gold = buildGoldFromSilver([sampleSnapshot]);
  assert.equal(gold.markets.length, 1);
  assert.equal(gold.markets[0]?.id, "m-taipei-tw");
  assert.equal(gold.parcels.length, 1);
  assert.equal(gold.listings.length, 1);
  assert.equal(gold.listings[0]?.state, "estimate");
  assert.equal(gold.listings[0]?.amount, 550000);
});

test("data-layer merges silver when GLOBE_INGEST_DATA_DIR is set", () => {
  const tempRoot = mkdtempSync(path.join(tmpdir(), "globe-silver-"));
  const silverDir = path.join(tempRoot, "silver", "tw-taipei-land-price");
  mkdirSync(silverDir, { recursive: true });
  writeFileSync(
    path.join(silverDir, "run-1.jsonl"),
    `${JSON.stringify(sampleSnapshot.records[0])}\n`,
    "utf8"
  );

  const previous = process.env.GLOBE_INGEST_DATA_DIR;
  process.env.GLOBE_INGEST_DATA_DIR = tempRoot;
  resetDataLayerCache();

  const mergedMarkets = markets();
  assert.equal(mergedMarkets.some((market) => market.id === "m-taipei-tw"), true);
  const ingestedListing = listings().find((item) => item.reference.startsWith("tw-taipei-land-price:"));
  assert.ok(ingestedListing);
  assert.equal(ingestedListing.state, "estimate");

  if (previous) {
    process.env.GLOBE_INGEST_DATA_DIR = previous;
  } else {
    delete process.env.GLOBE_INGEST_DATA_DIR;
  }
  resetDataLayerCache();
});
test("HDB uses floor-area median and CT leaves per-area benchmark unavailable", () => {
  const txn = {
    record_kind: "transaction" as const, record_id: "sg:1", source_record_id: "1",
    market_code: "sg-national", country_code: "SG", price_state: "closed" as const,
    amount: 600000, currency_code: "SGD", observed_at: "2026-01-01", freshness: "daily" as const,
    confidence: "high" as const,
    provenance: { source_id: "sg-hdb-resale", observed_at: "2026-01-01", ingested_at: "2026-01-02", transformation_version: "sg-v1" },
    attributes: { floor_area_sqm: 100, area_basis: "floor_area", price_per_sqm: 6000 }
  };
  const sg: SilverSourceSnapshot = { sourceCode: "sg-hdb-resale", runId: "1", filePath: "", records: [txn] };
  const ct: SilverSourceSnapshot = { sourceCode: "us-ct-sales", runId: "1", filePath: "", records: [{ ...txn, country_code: "US", currency_code: "USD", attributes: {} }] };
  const original = process.env.GLOBE_ENABLE_CT_UNCONFIRMED_LICENSE;
  try {
    delete process.env.GLOBE_ENABLE_CT_UNCONFIRMED_LICENSE;
    assert.equal(buildGoldFromSilver([ct]).markets.length, 0);
    process.env.GLOBE_ENABLE_CT_UNCONFIRMED_LICENSE = "1";
    const gold = buildGoldFromSilver([sg, ct]);
    assert.equal(gold.markets[0]?.benchmarkPricePerSqm, 6000);
    assert.equal(gold.markets[0]?.benchmarkBasis, "floor_area");
    assert.equal(gold.markets[1]?.benchmarkPricePerSqm, 0);
    assert.equal(gold.markets[1]?.benchmarkBasis, "unavailable");
    assert.equal(gold.parcels.length, 0);
    assert.equal(gold.listings[0]?.amount, 600000);
  } finally {
    if (original === undefined) delete process.env.GLOBE_ENABLE_CT_UNCONFIRMED_LICENSE;
    else process.env.GLOBE_ENABLE_CT_UNCONFIRMED_LICENSE = original;
  }
});

test("Bogota block benchmark preserves estimate semantics and annual cadence", () => {
  const snapshot: SilverSourceSnapshot = {
    sourceCode: "co-bogota-block-value", runId: "test", filePath: "",
    records: sampleSnapshot.records.map((record) => ({
      ...record, record_id: "bogota:1", source_record_id: "1", market_code: "co-bogota",
      country_code: "CO", currency_code: "COP", observed_at: "2026-01-01",
      provenance: { ...record.provenance, source_id: "co-bogota-block-value", ingested_at: new Date().toISOString() }
    }))
  };
  const gold = buildGoldFromSilver([snapshot]);
  assert.equal(gold.markets[0]?.benchmarkBasis, "land_area");
  assert.equal(gold.markets[0]?.publisherCadence, "annual");
  assert.equal(gold.markets[0]?.activeListings, 0);
  assert.equal(gold.markets[0]?.closedTransactions, 0);
  assert.equal(gold.listings.length, 0);
  assert.equal(gold.parcels.length, 0);
  assert.equal(gold.sourceHealthRows[0]?.successRate30d, null);
});
