"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import maplibregl, {
  type ExpressionSpecification,
  type FilterSpecification,
  type GeoJSONSource,
  type MapLayerMouseEvent,
  type MapMouseEvent,
  type MapTouchEvent,
  type StyleSpecification
} from "maplibre-gl";
import {
  GRID_MAX_ZOOM,
  GRID_MIN_ZOOM,
  SQM_TO_SQFT as SHARED_SQM_TO_SQFT
} from "../lib/constants";
import type { CoverageTier } from "@globe/types";
import type { GlobeMetric } from "./ui/MetricToggle";

interface MarketMapItem {
  id: string;
  name: string;
  center: {
    lng: number;
    lat: number;
  };
  coverageTier: CoverageTier;
  activityScore: number;
  benchmarkPricePerSqm: number;
  benchmarkBasis?: "floor_area" | "land_area" | "unavailable";
  benchmarkCurrency: string;
}

interface GlobeCanvasProps {
  markets: MarketMapItem[];
  pricePoints: MapPricePoint[];
  selectedMarketId: string;
  metric: GlobeMetric;
  onSelectMarket: (marketId: string) => void;
  onViewportStats?: (min: number, max: number) => void;
}

export interface MapPricePoint {
  id: string;
  label: string;
  source: "listing_observation" | "market_benchmark";
  lng: number;
  lat: number;
  pricePerSqftUsd: number;
  confidenceWeight: number;
}

interface LandPolygon {
  outer: [number, number][];
  holes: [number, number][][];
  minLng: number;
  maxLng: number;
  minLat: number;
  maxLat: number;
}

interface MajorCity {
  name: string;
  country: string;
  lng: number;
  lat: number;
}

interface MarketPoint {
  id: string;
  label: string;
  source: "listing_observation" | "market_benchmark";
  lng: number;
  lat: number;
  pricePerSqftUsd: number;
  confidenceWeight: number;
}

type RateConfidenceBand = "local" | "regional" | "inferred";

interface GridViewportHint {
  centerLng: number;
  centerLat: number;
  lngSpan: number;
  latSpan: number;
}

interface GridCellMeta {
  id: string;
  centerLng: number;
  centerLat: number;
  baseHeightMeters: number;
  avgPricePerSqft: number;
  contributorCount: number;
  stepDegrees: number;
  approxCellAreaSqft: number;
  nearestDistanceKm: number;
  nearestPointLabel: string;
  nearestPointSource: "listing_observation" | "market_benchmark";
  rateConfidence: RateConfidenceBand;
}

interface HoverLiftTarget {
  lng: number;
  lat: number;
  zoom: number;
  centerGridId?: string;
  pointerX?: number;
  pointerY?: number;
}

interface HoverPointerState {
  x: number;
  y: number;
  lng: number;
  lat: number;
}

interface LandSpatialIndex {
  buckets: Map<string, LandPolygon[]>;
}

interface GridRenderSnapshot {
  centerLng: number;
  centerLat: number;
  zoom: number;
  stepDegrees: number;
  marketVersion: number;
  viewportVersion: number;
}

const EMPTY_GRID_FILTER: FilterSpecification = ["==", ["get", "gridId"], ""];

const GRID_HOVER_HEIGHT_EXPRESSION: ExpressionSpecification = [
  "*",
  ["get", "baseHeightMeters"],
  ["+", 1, ["*", ["coalesce", ["feature-state", "hoverLift"], 0], 2.5]]
];

const clearGridHoverFeatureState = (map: maplibregl.Map, affectedIds: Set<string>): void => {
  if (!map.getSource("land-grid")) {
    affectedIds.clear();
    return;
  }

  for (const cellId of affectedIds) {
    map.removeFeatureState({ source: "land-grid", id: cellId }, "hoverLift");
  }
  affectedIds.clear();
};

const style: StyleSpecification = {
  version: 8,
  name: "land-intelligence-globe",
  projection: { type: "globe" },
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {},
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": "#031327"
      }
    }
  ]
};

const LANDMASS_GEOJSON_URL = "/data/ne_110m_land.geojson";
const MAJOR_CITIES_GEOJSON_URL = "/data/ne_110m_populated_places_simple.json";
const PLACE_LABELS_GEOJSON_URL = "/data/ne_10m_populated_places_simple.geojson";
// Esri World Imagery — free tile service, no API key required, native max zoom 19.
// Attribution is mandatory per Esri's terms of use.
const SATELLITE_TILE_URLS = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
];
// Esri World Boundaries and Places reference overlay (country borders + place labels).
const SATELLITE_LABELS_TILE_URLS = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"
];
const SATELLITE_ATTRIBUTION =
  'Tiles © <a href="https://www.esri.com/">Esri</a> — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community';
const SATELLITE_LAYER_ID = "satellite-imagery";
// Esri World Transportation — road network reference overlay.
const SATELLITE_ROADS_TILE_URLS = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}"
];
const SATELLITE_REFERENCE_ATTRIBUTION =
  'Reference © <a href="https://www.esri.com/">Esri</a> — World Boundaries & Places, World Transportation';
/** Esri World Imagery native max zoom. */
const SATELLITE_MAX_NATIVE_ZOOM = 19;
const SATELLITE_LABELS_LAYER_ID = "satellite-reference-labels";
const SATELLITE_ROADS_LAYER_ID = "satellite-reference-roads";
const SATELLITE_REFERENCE_LAYER_IDS = [SATELLITE_ROADS_LAYER_ID, SATELLITE_LABELS_LAYER_ID] as const;
const DARK_BASE_LAYER_IDS = ["landmass-fill", "landmass-outline", "graticule-lines", "ocean-mask-fill"] as const;
const SQM_TO_SQFT = SHARED_SQM_TO_SQFT;
const EARTH_RADIUS_KM = 6371;
const GRID_MAX_FEATURES = 3500;
const MIN_RENDER_LAT = -82;
const MAX_RENDER_LAT = 84;
const MAX_MERCATOR_LAT = 85.05112878;
const GRID_INDEX_BUCKET_DEGREES = 0.02;
const GRID_LNG_BUCKET_COUNT = Math.ceil(360 / GRID_INDEX_BUCKET_DEGREES);
const GRID_LAT_BUCKET_COUNT = Math.ceil(180 / GRID_INDEX_BUCKET_DEGREES);
const LAND_INDEX_BUCKET_DEGREES = 1;
const LAND_INDEX_LNG_BUCKET_COUNT = Math.ceil(360 / LAND_INDEX_BUCKET_DEGREES);
const LAND_INDEX_LAT_BUCKET_COUNT = Math.ceil(180 / LAND_INDEX_BUCKET_DEGREES);
const GRID_UPDATE_MIN_INTERVAL_MS = 300;
const INTERPOLATION_NEIGHBOR_COUNT = 4;
const INTERPOLATION_DISTANCE_OFFSET_KM = 24;
const INTERPOLATION_DISTANCE_POWER = 1.35;
const HOVER_SPREAD_MULTIPLIER = 4;
const MAX_HOVER_INFLUENCE_CELLS = 1200;
const sqftNumberFormatter = new Intl.NumberFormat("en-US");
const FX_TO_USD: Record<string, number> = {
  USD: 1,
  AED: 0.2723,
  GBP: 1.28,
  SGD: 0.74,
  BRL: 0.2,
  NGN: 0.00063
};
const popupFormatterCache = new Map<string, Intl.NumberFormat>();

const toUsd = (value: number, currencyCode: string): number => {
  const fx = FX_TO_USD[currencyCode.toUpperCase()] ?? 1;
  return value * fx;
};

const fromUsd = (value: number, currencyCode: string): number => {
  const fx = FX_TO_USD[currencyCode.toUpperCase()] ?? 1;
  return fx > 0 ? value / fx : value;
};

const formatPopupCurrency = (value: number, currencyCode: string): string => {
  const code = currencyCode.toUpperCase();
  let formatter = popupFormatterCache.get(code);
  if (!formatter) {
    try {
      formatter = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: code,
        maximumFractionDigits: 2
      });
      popupFormatterCache.set(code, formatter);
    } catch {
      return `${code} ${value.toFixed(2)}`;
    }
  }

  return formatter.format(value);
};

const emptyPolygonCollection: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: "FeatureCollection",
  features: []
};

const emptyOceanMaskCollection: GeoJSON.FeatureCollection<GeoJSON.Polygon> = {
  type: "FeatureCollection",
  features: []
};

const getGridStepDegrees = (zoom: number): number => {
  const normalizedZoom = Math.max(GRID_MIN_ZOOM, Math.min(zoom, GRID_MAX_ZOOM));
  const computedStep = 3 / Math.pow(2, Math.max(0, normalizedZoom - 2));
  return Math.max(0.00008, Number(computedStep.toFixed(6)));
};

// Continuous blend radius (km) across the full zoom range. Prior implementation
// used a step function which produced visible grid jumps at integer boundaries.
// Keyed anchor points: z1 → 2200km, z4 → 1200km, z8 → 520km, z12 → 220km,
// z16 → 120km, z19 → 80km. Piecewise linear between these anchors.
const BLEND_RADIUS_ANCHORS: ReadonlyArray<readonly [number, number]> = [
  [1, 2200],
  [4, 1200],
  [8, 520],
  [12, 220],
  [16, 120],
  [19, 80]
];

const getBlendRadiusKm = (zoom: number): number => {
  const clampedZoom = Math.max(GRID_MIN_ZOOM, Math.min(zoom, GRID_MAX_ZOOM));
  for (let i = 0; i < BLEND_RADIUS_ANCHORS.length - 1; i += 1) {
    const left = BLEND_RADIUS_ANCHORS[i];
    const right = BLEND_RADIUS_ANCHORS[i + 1];
    if (!left || !right) continue;
    const [z0, r0] = left;
    const [z1, r1] = right;
    if (clampedZoom >= z0 && clampedZoom <= z1) {
      const t = (clampedZoom - z0) / (z1 - z0);
      return r0 + (r1 - r0) * t;
    }
  }
  return BLEND_RADIUS_ANCHORS[BLEND_RADIUS_ANCHORS.length - 1]?.[1] ?? 160;
};

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const normalizeLongitude = (lng: number): number => {
  const normalized = ((((lng + 180) % 360) + 360) % 360) - 180;
  return normalized === -180 ? 180 : normalized;
};

const haversineKm = (lngA: number, latA: number, lngB: number, latB: number): number => {
  const latDiff = toRadians(latB - latA);
  const lngDiff = toRadians(lngB - lngA);
  const originLat = toRadians(latA);
  const targetLat = toRadians(latB);

  const a =
    Math.sin(latDiff / 2) * Math.sin(latDiff / 2) +
    Math.sin(lngDiff / 2) * Math.sin(lngDiff / 2) * Math.cos(originLat) * Math.cos(targetLat);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
};

const pointInRing = (lng: number, lat: number, ring: [number, number][]): boolean => {
  let inside = false;

  for (let index = 0, prevIndex = ring.length - 1; index < ring.length; prevIndex = index, index += 1) {
    const current = ring[index];
    const previous = ring[prevIndex];
    if (!current || !previous) {
      continue;
    }

    const [lngA, latA] = current;
    const [lngB, latB] = previous;
    const intersects =
      latA > lat !== latB > lat &&
      lng < ((lngB - lngA) * (lat - latA)) / (latB - latA + Number.EPSILON) + lngA;

    if (intersects) {
      inside = !inside;
    }
  }

  return inside;
};

const pointInPolygon = (lng: number, lat: number, polygon: LandPolygon): boolean => {
  if (lng < polygon.minLng || lng > polygon.maxLng || lat < polygon.minLat || lat > polygon.maxLat) {
    return false;
  }

  if (!pointInRing(lng, lat, polygon.outer)) {
    return false;
  }

  for (const hole of polygon.holes) {
    if (pointInRing(lng, lat, hole)) {
      return false;
    }
  }

  return true;
};

const parseRing = (coordinates: number[][]): [number, number][] =>
  coordinates
    .filter((coordinate) => coordinate.length >= 2)
    .map((coordinate) => [Number(coordinate[0]), Number(coordinate[1])]);

const buildLandPolygon = (coordinates: number[][][]): LandPolygon | null => {
  if (coordinates.length === 0) {
    return null;
  }

  const [outerRing, ...holeRings] = coordinates;
  if (!outerRing) {
    return null;
  }

  const outer = parseRing(outerRing);
  if (outer.length < 4) {
    return null;
  }

  const holes = holeRings.map(parseRing).filter((ring) => ring.length >= 4);

  let minLng = Number.POSITIVE_INFINITY;
  let maxLng = Number.NEGATIVE_INFINITY;
  let minLat = Number.POSITIVE_INFINITY;
  let maxLat = Number.NEGATIVE_INFINITY;

  for (const [lng, lat] of outer) {
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  return {
    outer,
    holes,
    minLng,
    maxLng,
    minLat,
    maxLat
  };
};

const toLandLngBucket = (lng: number): number => {
  const normalized = normalizeLongitude(lng);
  const bucket = Math.floor((normalized + 180) / LAND_INDEX_BUCKET_DEGREES);
  return Math.max(0, Math.min(LAND_INDEX_LNG_BUCKET_COUNT - 1, bucket));
};

const toLandLatBucket = (lat: number): number => {
  const clamped = Math.max(-90, Math.min(90, lat));
  const bucket = Math.floor((clamped + 90) / LAND_INDEX_BUCKET_DEGREES);
  return Math.max(0, Math.min(LAND_INDEX_LAT_BUCKET_COUNT - 1, bucket));
};

const wrapLandLngBucket = (bucket: number): number => ((bucket % LAND_INDEX_LNG_BUCKET_COUNT) + LAND_INDEX_LNG_BUCKET_COUNT) % LAND_INDEX_LNG_BUCKET_COUNT;

const getLandBucketKey = (lngBucket: number, latBucket: number): string => `${lngBucket}:${latBucket}`;

const buildLandSpatialIndex = (polygons: LandPolygon[]): LandSpatialIndex => {
  const buckets = new Map<string, LandPolygon[]>();

  for (const polygon of polygons) {
    const minLatBucket = toLandLatBucket(polygon.minLat);
    const maxLatBucket = toLandLatBucket(polygon.maxLat);
    const lngSpan = polygon.maxLng - polygon.minLng;

    const addPolygonToBucket = (lngBucket: number, latBucket: number) => {
      const key = getLandBucketKey(lngBucket, latBucket);
      const bucketPolygons = buckets.get(key);
      if (bucketPolygons) {
        bucketPolygons.push(polygon);
      } else {
        buckets.set(key, [polygon]);
      }
    };

    for (let latBucket = minLatBucket; latBucket <= maxLatBucket; latBucket += 1) {
      if (lngSpan >= 359.5) {
        for (let lngBucket = 0; lngBucket < LAND_INDEX_LNG_BUCKET_COUNT; lngBucket += 1) {
          addPolygonToBucket(lngBucket, latBucket);
        }
        continue;
      }

      const minLngBucket = toLandLngBucket(polygon.minLng);
      const maxLngBucket = toLandLngBucket(polygon.maxLng);
      if (minLngBucket <= maxLngBucket) {
        for (let lngBucket = minLngBucket; lngBucket <= maxLngBucket; lngBucket += 1) {
          addPolygonToBucket(lngBucket, latBucket);
        }
        continue;
      }

      for (let lngBucket = minLngBucket; lngBucket < LAND_INDEX_LNG_BUCKET_COUNT; lngBucket += 1) {
        addPolygonToBucket(lngBucket, latBucket);
      }
      for (let lngBucket = 0; lngBucket <= maxLngBucket; lngBucket += 1) {
        addPolygonToBucket(lngBucket, latBucket);
      }
    }
  }

  return { buckets };
};

const getLandPolygonCandidates = (lng: number, lat: number, index: LandSpatialIndex): LandPolygon[] => {
  const lngBucket = wrapLandLngBucket(toLandLngBucket(lng));
  const latBucket = toLandLatBucket(lat);
  return index.buckets.get(getLandBucketKey(lngBucket, latBucket)) ?? [];
};

const ensureClosedRing = (ring: [number, number][]): [number, number][] => {
  if (ring.length === 0) {
    return ring;
  }

  const first = ring[0];
  const last = ring[ring.length - 1];
  if (!first || !last) {
    return ring;
  }

  // GeoJSON coordinates have ~6 decimal places of precision (~11cm at the
  // equator); 1e-6 is a realistic epsilon for ring closure.
  if (Math.abs(last[0] - first[0]) < 1e-6 && Math.abs(last[1] - first[1]) < 1e-6) {
    return ring;
  }

  return [...ring, first];
};

const extractLandPolygons = (featureCollection: GeoJSON.FeatureCollection<GeoJSON.Geometry>): LandPolygon[] => {
  const polygons: LandPolygon[] = [];

  for (const feature of featureCollection.features) {
    const { geometry } = feature;
    if (!geometry) {
      continue;
    }

    if (geometry.type === "Polygon") {
      const polygon = buildLandPolygon(geometry.coordinates as number[][][]);
      if (polygon) {
        polygons.push(polygon);
      }
      continue;
    }

    if (geometry.type === "MultiPolygon") {
      for (const polygonCoordinates of geometry.coordinates as number[][][][]) {
        const polygon = buildLandPolygon(polygonCoordinates);
        if (polygon) {
          polygons.push(polygon);
        }
      }
    }
  }

  return polygons;
};

const createOceanMaskFeatureCollection = (polygons: LandPolygon[]): GeoJSON.FeatureCollection<GeoJSON.Polygon> => {
  if (polygons.length === 0) {
    return emptyOceanMaskCollection;
  }

  const worldRing: [number, number][] = [
    [-180, -90],
    [180, -90],
    [180, 90],
    [-180, 90],
    [-180, -90]
  ];

  const landOuterRings = polygons.map((polygon) => ensureClosedRing(polygon.outer)).filter((ring) => ring.length >= 4);

  const features: GeoJSON.Feature<GeoJSON.Polygon>[] = [
    {
      type: "Feature",
      geometry: {
        type: "Polygon",
        coordinates: [worldRing, ...landOuterRings]
      },
      properties: {
        mask: "ocean"
      }
    }
  ];

  for (const polygon of polygons) {
    for (const hole of polygon.holes) {
      const lakeRing = ensureClosedRing(hole);
      if (lakeRing.length < 4) {
        continue;
      }

      features.push({
        type: "Feature",
        geometry: {
          type: "Polygon",
          coordinates: [lakeRing]
        },
        properties: {
          mask: "lake"
        }
      });
    }
  }

  return {
    type: "FeatureCollection",
    features
  };
};

const extractMajorCities = (featureCollection: GeoJSON.FeatureCollection<GeoJSON.Geometry>): MajorCity[] => {
  const cities: MajorCity[] = [];

  for (const feature of featureCollection.features) {
    const { geometry, properties } = feature;
    if (!geometry || geometry.type !== "Point") {
      continue;
    }

    const coordinates = geometry.coordinates as number[];
    if (!Array.isArray(coordinates) || coordinates.length < 2) {
      continue;
    }

    const worldcity = Number(properties?.worldcity ?? 0);
    const megacity = Number(properties?.megacity ?? 0);
    const scalerank = Number(properties?.scalerank ?? 10);
    if (!(worldcity === 1 || megacity === 1 || scalerank <= 4)) {
      continue;
    }

    cities.push({
      name: String(properties?.nameascii ?? properties?.name ?? "Unknown city"),
      country: String(properties?.adm0name ?? properties?.sov0name ?? ""),
      lng: Number(coordinates[0]),
      lat: Number(coordinates[1])
    });
  }

  return cities;
};

const findNearestMajorCity = (lng: number, lat: number, cities: MajorCity[]): (MajorCity & { distanceKm: number }) | null => {
  if (cities.length === 0) {
    return null;
  }

  let nearest: (MajorCity & { distanceKm: number }) | null = null;

  for (const city of cities) {
    const distanceKm = haversineKm(lng, lat, city.lng, city.lat);
    if (!nearest || distanceKm < nearest.distanceKm) {
      nearest = {
        ...city,
        distanceKm
      };
    }
  }

  return nearest;
};

const isLandCoordinate = (lng: number, lat: number, polygons: LandPolygon[], landIndex?: LandSpatialIndex): boolean => {
  const candidatePolygons = landIndex ? getLandPolygonCandidates(lng, lat, landIndex) : polygons;
  if (candidatePolygons.length === 0) {
    return false;
  }

  for (const polygon of candidatePolygons) {
    if (pointInPolygon(lng, lat, polygon)) {
      return true;
    }
  }

  return false;
};

const isLandCell = (
  west: number,
  east: number,
  south: number,
  north: number,
  polygons: LandPolygon[],
  landIndex?: LandSpatialIndex
): boolean => {
  const cellWidth = east - west;
  const cellHeight = north - south;
  const samplePoints: [number, number][] = [
    [0.5, 0.5],
    [0.18, 0.18],
    [0.82, 0.18],
    [0.18, 0.82],
    [0.82, 0.82],
    [0.5, 0.18],
    [0.5, 0.82],
    [0.18, 0.5],
    [0.82, 0.5]
  ];

  for (const [xRatio, yRatio] of samplePoints) {
    const sampleLng = normalizeLongitude(west + cellWidth * xRatio);
    const sampleLat = south + cellHeight * yRatio;
    if (isLandCoordinate(sampleLng, sampleLat, polygons, landIndex)) {
      return true;
    }
  }

  return false;
};

const getLongitudeRanges = (bounds: maplibregl.LngLatBounds): [number, number][] => {
  const westRaw = bounds.getWest();
  const eastRaw = bounds.getEast();

  if (eastRaw - westRaw >= 350) {
    return [[-180, 180]];
  }

  const west = normalizeLongitude(westRaw);
  const east = normalizeLongitude(eastRaw);

  if (west <= east) {
    return [[west, east]];
  }

  return [
    [west, 180],
    [-180, east]
  ];
};

const getLongitudeRangesFromCenter = (centerLng: number, lngSpan: number): [number, number][] => {
  if (lngSpan >= 359.5) {
    return [[-180, 180]];
  }

  const halfSpan = Math.max(0.01, Math.min(179.75, lngSpan / 2));
  const west = normalizeLongitude(centerLng - halfSpan);
  const east = normalizeLongitude(centerLng + halfSpan);

  if (west <= east) {
    return [[west, east]];
  }

  return [
    [west, 180],
    [-180, east]
  ];
};

const latToWorldY = (lat: number, worldSize: number): number => {
  const clampedLat = Math.max(-MAX_MERCATOR_LAT, Math.min(MAX_MERCATOR_LAT, lat));
  const sinLat = Math.sin(toRadians(clampedLat));
  return (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * worldSize;
};

const worldYToLat = (y: number, worldSize: number): number => {
  const mercatorY = Math.PI * (1 - (2 * y) / worldSize);
  return (Math.atan(Math.sinh(mercatorY)) * 180) / Math.PI;
};

const buildGridViewportHint = (map: maplibregl.Map, zoom: number): GridViewportHint => {
  const center = map.getCenter();
  const canvas = map.getCanvas();
  const width = Math.max(1, canvas.clientWidth || canvas.width || 1);
  const height = Math.max(1, canvas.clientHeight || canvas.height || 1);
  const worldSize = 256 * Math.pow(2, zoom);

  const lngSpan = Math.min(360, ((360 * width) / worldSize) * 1.2);
  const centerY = latToWorldY(center.lat, worldSize);
  const halfHeight = (height * 1.2) / 2;
  const northLat = worldYToLat(Math.max(0, centerY - halfHeight), worldSize);
  const southLat = worldYToLat(Math.min(worldSize, centerY + halfHeight), worldSize);

  return {
    centerLng: normalizeLongitude(center.lng),
    centerLat: Math.max(MIN_RENDER_LAT, Math.min(MAX_RENDER_LAT, center.lat)),
    lngSpan,
    latSpan: Math.max(0.01, Math.abs(northLat - southLat))
  };
};

const shortestLongitudeDelta = (lngA: number, lngB: number): number => {
  const rawDelta = Math.abs(normalizeLongitude(lngA) - normalizeLongitude(lngB));
  return rawDelta > 180 ? 360 - rawDelta : rawDelta;
};

const planarDistanceKm = (lngA: number, latA: number, lngB: number, latB: number): number => {
  const meanLatRadians = toRadians((latA + latB) / 2);
  const deltaLng = shortestLongitudeDelta(lngA, lngB);
  const deltaLat = Math.abs(latA - latB);
  const dx = deltaLng * 111.32 * Math.max(0.2, Math.cos(meanLatRadians));
  const dy = deltaLat * 111.32;
  return Math.sqrt(dx * dx + dy * dy);
};

const getHoverPointerRadiusKm = (zoom: number, stepKm: number): number => {
  if (zoom < 3) {
    return Math.max(stepKm * 3.2, 22);
  }
  if (zoom < 6) {
    return Math.max(stepKm * 2.45, 9);
  }
  if (zoom < 9) {
    return Math.max(stepKm * 1.95, 3);
  }
  if (zoom < 12) {
    return Math.max(stepKm * 1.5, 0.9);
  }
  return Math.max(stepKm * 1.2, 0.35);
};

const getHoverInfluenceRadiusKm = (zoom: number, pointerRadiusKm: number, stepKm: number): number => {
  if (zoom < 4) {
    return Math.max(pointerRadiusKm * 1.65, stepKm * 4.8);
  }
  if (zoom < 8) {
    return Math.max(pointerRadiusKm * 1.5, stepKm * 3.8);
  }
  if (zoom < 12) {
    return Math.max(pointerRadiusKm * 1.35, stepKm * 3.1);
  }
  return Math.max(pointerRadiusKm * 1.25, stepKm * 2.4);
};

const getHoverLevel = (stepDistance: number): number => {
  if (stepDistance <= 4.6) {
    return 0.75;
  }
  if (stepDistance <= 8.6) {
    return 0.5;
  }
  if (stepDistance <= 12.6) {
    return 0.25;
  }
  return 0;
};

const METRIC_GRID_COLOR_EXPRESSIONS: Record<GlobeMetric, ExpressionSpecification> = {
  ask: [
    "interpolate",
    ["linear"],
    ["coalesce", ["get", "colorScore"], 0.5],
    0,
    "#1e3a5f",
    0.35,
    "#c9a96e",
    0.72,
    "#f97316",
    1,
    "#dc2626"
  ],
  closed: [
    "interpolate",
    ["linear"],
    ["coalesce", ["get", "colorScore"], 0.5],
    0,
    "#064e3b",
    0.45,
    "#10b981",
    0.8,
    "#f59e0b",
    1,
    "#ef4444"
  ],
  activity: [
    "interpolate",
    ["linear"],
    ["min", 1, ["*", 0.25, ["coalesce", ["get", "contributorCount"], 0]]],
    0,
    "#1e293b",
    0.4,
    "#f59e0b",
    1,
    "#ef4444"
  ],
  confidence: [
    "case",
    ["==", ["get", "rateConfidence"], "local"],
    "#10b981",
    ["==", ["get", "rateConfidence"], "regional"],
    "#f59e0b",
    "#4b5563"
  ]
};

const buildHeatmapColorExpression = (stops: Array<[number, string]>): ExpressionSpecification => {
  const expression: unknown[] = ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)"];
  for (const [density, color] of stops) {
    expression.push(density, color);
  }
  return expression as ExpressionSpecification;
};

const METRIC_HEATMAP_COLOR_EXPRESSIONS: Record<GlobeMetric, ExpressionSpecification> = {
  ask: buildHeatmapColorExpression([
    [0.1, "#1e3a5f"],
    [0.35, "#c9a96e"],
    [0.72, "#f97316"],
    [1, "#dc2626"]
  ]),
  closed: buildHeatmapColorExpression([
    [0.1, "#064e3b"],
    [0.45, "#10b981"],
    [0.8, "#f59e0b"],
    [1, "#ef4444"]
  ]),
  activity: buildHeatmapColorExpression([
    [0.1, "#1e293b"],
    [0.4, "#f59e0b"],
    [1, "#ef4444"]
  ]),
  confidence: buildHeatmapColorExpression([
    [0.1, "#4b5563"],
    [0.5, "#f59e0b"],
    [1, "#10b981"]
  ])
};

const METRIC_HEATMAP_WEIGHT_EXPRESSIONS: Record<GlobeMetric, ExpressionSpecification> = {
  ask: ["interpolate", ["linear"], ["get", "benchmarkPricePerSqm"], 0, 0, 30000, 1],
  closed: ["interpolate", ["linear"], ["get", "benchmarkPricePerSqm"], 0, 0, 30000, 1],
  activity: ["interpolate", ["linear"], ["get", "activityScore"], 0, 0, 100, 1],
  confidence: ["interpolate", ["linear"], ["get", "activityScore"], 0, 0.15, 100, 1]
};

const applyMetricPaint = (map: maplibregl.Map, metric: GlobeMetric): void => {
  const gridColor = METRIC_GRID_COLOR_EXPRESSIONS[metric];
  const heatmapColor = METRIC_HEATMAP_COLOR_EXPRESSIONS[metric];
  const heatmapWeight = METRIC_HEATMAP_WEIGHT_EXPRESSIONS[metric];

  if (map.getLayer("land-grid-fill")) {
    map.setPaintProperty("land-grid-fill", "fill-extrusion-color", gridColor);
  }
  if (map.getLayer("market-heatmap")) {
    map.setPaintProperty("market-heatmap", "heatmap-color", heatmapColor);
    map.setPaintProperty("market-heatmap", "heatmap-weight", heatmapWeight);
  }
};

const getGridStepDistance = (centerCell: GridCellMeta, cell: GridCellMeta): number => {
  const stepDegrees = Math.max(0.00008, centerCell.stepDegrees || cell.stepDegrees || 0.00008);
  const lngSteps = shortestLongitudeDelta(centerCell.centerLng, cell.centerLng) / stepDegrees;
  const latSteps = Math.abs(centerCell.centerLat - cell.centerLat) / stepDegrees;
  return Math.max(lngSteps, latSteps);
};

const computeBaseHeightMeters = (avgPricePerSqft: number, contributorCount: number): number => {
  const normalizedPrice = Math.max(0, Math.min(1.7, avgPricePerSqft / 95));
  const contributorBoost = Math.max(0, Math.min(1, contributorCount / 4));
  const base = 16 + normalizedPrice * 185 + contributorBoost * 26;
  return Number(base.toFixed(2));
};

const computeQuantile = (sortedValues: number[], quantile: number): number => {
  if (sortedValues.length === 0) {
    return 0;
  }

  const safeQuantile = Math.max(0, Math.min(1, quantile));
  const position = (sortedValues.length - 1) * safeQuantile;
  const lowerIndex = Math.floor(position);
  const upperIndex = Math.ceil(position);
  const lowerValue = sortedValues[lowerIndex] ?? sortedValues[sortedValues.length - 1] ?? 0;
  const upperValue = sortedValues[upperIndex] ?? lowerValue;
  const fraction = position - lowerIndex;

  return lowerValue + (upperValue - lowerValue) * fraction;
};

const toGridLngBucket = (lng: number): number => {
  const normalized = normalizeLongitude(lng);
  const bucket = Math.floor((normalized + 180) / GRID_INDEX_BUCKET_DEGREES);
  return Math.max(0, Math.min(GRID_LNG_BUCKET_COUNT - 1, bucket));
};

const toGridLatBucket = (lat: number): number => {
  const clamped = Math.max(-90, Math.min(90, lat));
  const bucket = Math.floor((clamped + 90) / GRID_INDEX_BUCKET_DEGREES);
  return Math.max(0, Math.min(GRID_LAT_BUCKET_COUNT - 1, bucket));
};

const wrapLngBucket = (bucket: number): number => ((bucket % GRID_LNG_BUCKET_COUNT) + GRID_LNG_BUCKET_COUNT) % GRID_LNG_BUCKET_COUNT;

const getGridBucketKey = (lngBucket: number, latBucket: number): string => `${lngBucket}:${latBucket}`;

const buildGridSpatialIndex = (cells: GridCellMeta[]): Map<string, GridCellMeta[]> => {
  const index = new Map<string, GridCellMeta[]>();

  for (const cell of cells) {
    const lngBucket = toGridLngBucket(cell.centerLng);
    const latBucket = toGridLatBucket(cell.centerLat);
    const key = getGridBucketKey(lngBucket, latBucket);
    const bucketCells = index.get(key);
    if (bucketCells) {
      bucketCells.push(cell);
    } else {
      index.set(key, [cell]);
    }
  }

  return index;
};

// H6 — Incremental spatial index update: reuses an existing index,
// removing cells that are no longer present and inserting new ones. Avoids
// the full O(n) rebuild previously done on every pan/zoom.
const updateGridSpatialIndex = (
  previous: Map<string, GridCellMeta[]>,
  removedIds: Set<string>,
  added: GridCellMeta[]
): Map<string, GridCellMeta[]> => {
  if (removedIds.size === 0 && added.length === 0) {
    return previous;
  }

  const next = new Map<string, GridCellMeta[]>();
  if (removedIds.size > 0) {
    for (const [key, bucket] of previous) {
      const filtered = bucket.filter((cell) => !removedIds.has(cell.id));
      if (filtered.length > 0) next.set(key, filtered);
    }
  } else {
    // Shallow-clone buckets so callers can safely push without mutating the previous index.
    for (const [key, bucket] of previous) next.set(key, bucket.slice());
  }

  for (const cell of added) {
    const lngBucket = toGridLngBucket(cell.centerLng);
    const latBucket = toGridLatBucket(cell.centerLat);
    const key = getGridBucketKey(lngBucket, latBucket);
    const bucketCells = next.get(key);
    if (bucketCells) {
      bucketCells.push(cell);
    } else {
      next.set(key, [cell]);
    }
  }

  return next;
};

const queryNearbyGridCells = (
  index: Map<string, GridCellMeta[]>,
  allCells: GridCellMeta[],
  lng: number,
  lat: number,
  radiusKm: number
): GridCellMeta[] => {
  if (allCells.length === 0) {
    return [];
  }

  if (radiusKm > 350 || allCells.length < 1500) {
    return allCells;
  }

  const latRadiusDeg = radiusKm / 111.32;
  const lngRadiusDeg = radiusKm / (111.32 * Math.max(0.2, Math.cos(toRadians(lat))));
  const latBucketRadius = Math.ceil(latRadiusDeg / GRID_INDEX_BUCKET_DEGREES);
  const lngBucketRadius = Math.ceil(lngRadiusDeg / GRID_INDEX_BUCKET_DEGREES);

  if (latBucketRadius > 400 || lngBucketRadius > 400) {
    return allCells;
  }

  const centerLngBucket = toGridLngBucket(lng);
  const centerLatBucket = toGridLatBucket(lat);
  const nearbyCells: GridCellMeta[] = [];

  for (let latOffset = -latBucketRadius; latOffset <= latBucketRadius; latOffset += 1) {
    const latBucket = centerLatBucket + latOffset;
    if (latBucket < 0 || latBucket >= GRID_LAT_BUCKET_COUNT) {
      continue;
    }

    for (let lngOffset = -lngBucketRadius; lngOffset <= lngBucketRadius; lngOffset += 1) {
      const lngBucket = wrapLngBucket(centerLngBucket + lngOffset);
      const key = getGridBucketKey(lngBucket, latBucket);
      const bucketCells = index.get(key);
      if (bucketCells) {
        nearbyCells.push(...bucketCells);
      }
    }
  }

  return nearbyCells.length > 0 ? nearbyCells : allCells;
};

const getGridPointerHitRadiusKm = (zoom: number, stepDegrees: number): number => {
  const step = Math.max(0.00008, stepDegrees);
  const stepKm = step * 111.32;

  if (zoom < 3) {
    return Math.max(stepKm * 1.55, 320);
  }
  if (zoom < 6) {
    return Math.max(stepKm * 1.35, 120);
  }
  if (zoom < 9) {
    return Math.max(stepKm * 1.2, 18);
  }
  if (zoom < 12) {
    return Math.max(stepKm * 1.15, 4.2);
  }
  return Math.max(stepKm * 1.1, 2);
};

const findNearestGridCell = (
  lng: number,
  lat: number,
  zoom: number,
  stepDegrees: number,
  allCells: GridCellMeta[],
  index: Map<string, GridCellMeta[]>
): GridCellMeta | null => {
  if (allCells.length === 0) {
    return null;
  }

  const hitRadiusKm = getGridPointerHitRadiusKm(zoom, stepDegrees);
  const candidates = queryNearbyGridCells(index, allCells, lng, lat, hitRadiusKm * 1.4);

  let nearest: GridCellMeta | null = null;
  let nearestDistanceKm = Number.POSITIVE_INFINITY;

  for (const cell of candidates) {
    const distanceKm = planarDistanceKm(lng, lat, cell.centerLng, cell.centerLat);
    if (distanceKm < nearestDistanceKm) {
      nearestDistanceKm = distanceKm;
      nearest = cell;
    }
  }

  if (!nearest || nearestDistanceKm > hitRadiusKm) {
    return null;
  }

  return nearest;
};

const extractGridCellsFromCollection = (collection: GeoJSON.FeatureCollection<GeoJSON.Polygon>): GridCellMeta[] =>
  collection.features
    .map((feature) => {
      const properties = feature.properties as Record<string, unknown> | null | undefined;
      const gridId = String(properties?.gridId ?? "");

      if (!gridId) {
        return null;
      }

      return {
        id: gridId,
        centerLng: Number(properties?.centerLng ?? 0),
        centerLat: Number(properties?.centerLat ?? 0),
        baseHeightMeters: Number(properties?.baseHeightMeters ?? 0),
        avgPricePerSqft: Number(properties?.avgPricePerSqft ?? 0),
        contributorCount: Number(properties?.contributorCount ?? 0),
        stepDegrees: Number(properties?.stepDegrees ?? 0),
        approxCellAreaSqft: Number(properties?.approxCellAreaSqft ?? 0),
        nearestDistanceKm: Number(properties?.nearestDistanceKm ?? 0),
        nearestPointLabel: String(properties?.nearestPointLabel ?? ""),
        nearestPointSource:
          properties?.nearestPointSource === "listing_observation" || properties?.nearestPointSource === "market_benchmark"
            ? properties.nearestPointSource
            : "market_benchmark",
        rateConfidence:
          properties?.rateConfidence === "local" ||
          properties?.rateConfidence === "regional" ||
          properties?.rateConfidence === "inferred"
            ? properties.rateConfidence
            : "inferred"
      };
    })
    .filter((cell): cell is GridCellMeta => Boolean(cell));

const computeWeightedRate = (
  lng: number,
  lat: number,
  markets: MarketPoint[],
  blendRadiusKm: number
): {
  avgPricePerSqft: number;
  contributorCount: number;
  nearestDistanceKm: number;
  nearestPointLabel: string;
  nearestPointSource: "listing_observation" | "market_benchmark";
  rateConfidence: RateConfidenceBand;
} => {
  if (markets.length === 0) {
    return {
      avgPricePerSqft: 0,
      contributorCount: 0,
      nearestDistanceKm: Number.POSITIVE_INFINITY,
      nearestPointLabel: "",
      nearestPointSource: "market_benchmark",
      rateConfidence: "inferred"
    };
  }

  const candidates = markets
    .map((market) => {
      const distanceKm = haversineKm(lng, lat, market.lng, market.lat);
      const localWeight = Math.exp(-(distanceKm * distanceKm) / (2 * blendRadiusKm * blendRadiusKm));
      return {
        market,
        distanceKm,
        localWeight
      };
    })
    .filter((candidate) => Number.isFinite(candidate.distanceKm))
    .sort((left, right) => left.distanceKm - right.distanceKm);

  const nearest = candidates[0];
  if (!nearest) {
    return {
      avgPricePerSqft: 0,
      contributorCount: 0,
      nearestDistanceKm: Number.POSITIVE_INFINITY,
      nearestPointLabel: "",
      nearestPointSource: "market_benchmark",
      rateConfidence: "inferred"
    };
  }

  let localWeightedValueSum = 0;
  let localWeightSum = 0;
  let localContributorCount = 0;
  for (const candidate of candidates) {
    if (candidate.localWeight < 0.0015) {
      continue;
    }
    const confidenceWeight = Math.max(0.15, candidate.market.confidenceWeight);
    const finalWeight = candidate.localWeight * confidenceWeight;
    localWeightedValueSum += candidate.market.pricePerSqftUsd * finalWeight;
    localWeightSum += finalWeight;
    if (candidate.localWeight > 0.1) {
      localContributorCount += 1;
    }
  }

  if (localWeightSum > 0.0001) {
    const nearestDistanceKm = nearest.distanceKm;
    const rateConfidence =
      nearestDistanceKm <= blendRadiusKm * 0.65
        ? "local"
        : nearestDistanceKm <= blendRadiusKm * 1.8
          ? "regional"
          : "inferred";
    return {
      avgPricePerSqft: Number((localWeightedValueSum / localWeightSum).toFixed(2)),
      contributorCount: Math.max(localContributorCount, 1),
      nearestDistanceKm: Number(nearestDistanceKm.toFixed(1)),
      nearestPointLabel: nearest.market.label,
      nearestPointSource: nearest.market.source,
      rateConfidence
    };
  }

  const nearestCandidates = candidates.slice(0, Math.max(1, Math.min(INTERPOLATION_NEIGHBOR_COUNT, candidates.length)));
  let idwValueSum = 0;
  let idwWeightSum = 0;
  for (const candidate of nearestCandidates) {
    const confidenceWeight = Math.max(0.15, candidate.market.confidenceWeight);
    const weight =
      confidenceWeight / Math.pow(candidate.distanceKm + INTERPOLATION_DISTANCE_OFFSET_KM, INTERPOLATION_DISTANCE_POWER);
    if (!Number.isFinite(weight) || weight <= 0) {
      continue;
    }
    idwValueSum += candidate.market.pricePerSqftUsd * weight;
    idwWeightSum += weight;
  }

  if (idwWeightSum <= 0) {
    return {
      avgPricePerSqft: Number(nearest.market.pricePerSqftUsd.toFixed(2)),
      contributorCount: 1,
      nearestDistanceKm: Number(nearest.distanceKm.toFixed(1)),
      nearestPointLabel: nearest.market.label,
      nearestPointSource: nearest.market.source,
      rateConfidence: nearest.distanceKm <= 450 && nearest.market.source === "listing_observation" ? "regional" : "inferred"
    };
  }

  const nearestSource = nearest.market.source;
  return {
    avgPricePerSqft: Number((idwValueSum / idwWeightSum).toFixed(2)),
    contributorCount: nearestCandidates.length,
    nearestDistanceKm: Number(nearest.distanceKm.toFixed(1)),
    nearestPointLabel: nearest.market.label,
    nearestPointSource: nearestSource,
    rateConfidence: nearest.distanceKm <= 450 && nearestSource === "listing_observation" ? "regional" : "inferred"
  };
};

const approximateCellAreaSqft = (centerLat: number, stepDegrees: number): number => {
  const latKm = stepDegrees * 111.32;
  const lngKm = stepDegrees * 111.32 * Math.max(0.2, Math.cos(toRadians(centerLat)));
  const areaSqKm = latKm * lngKm;
  return areaSqKm * 1_000_000 * SQM_TO_SQFT;
};

const createAdaptiveGridFeatureCollection = (
  bounds: maplibregl.LngLatBounds,
  zoom: number,
  polygons: LandPolygon[],
  landIndex: LandSpatialIndex,
  marketRows: MarketMapItem[],
  mapPricePoints: MapPricePoint[],
  viewportHint?: GridViewportHint,
  onViewportStats?: (min: number, max: number) => void
): GeoJSON.FeatureCollection<GeoJSON.Polygon> => {
  let south = Math.max(MIN_RENDER_LAT, bounds.getSouth());
  let north = Math.min(MAX_RENDER_LAT, bounds.getNorth());
  if (viewportHint) {
    const hintedSouth = Math.max(MIN_RENDER_LAT, viewportHint.centerLat - viewportHint.latSpan / 2);
    const hintedNorth = Math.min(MAX_RENDER_LAT, viewportHint.centerLat + viewportHint.latSpan / 2);
    south = Math.max(south, hintedSouth);
    north = Math.min(north, hintedNorth);
  }

  if (south >= north) {
    return emptyPolygonCollection;
  }

  const ranges = viewportHint ? getLongitudeRangesFromCenter(viewportHint.centerLng, viewportHint.lngSpan) : getLongitudeRanges(bounds);
  const marketBenchmarks = marketRows
    .filter((market) => market.benchmarkPricePerSqm > 0 && market.benchmarkBasis !== "floor_area" && market.benchmarkBasis !== "unavailable" && FX_TO_USD[market.benchmarkCurrency] !== undefined)
    .map<MarketPoint>((market) => ({
      id: market.id,
      label: `${market.name} benchmark`,
      source: "market_benchmark",
      lng: market.center.lng,
      lat: market.center.lat,
      pricePerSqftUsd: toUsd(market.benchmarkPricePerSqm, market.benchmarkCurrency) / SQM_TO_SQFT,
      confidenceWeight: 0.55
    }));
  const observationPoints = mapPricePoints
    .filter((point) => Number.isFinite(point.pricePerSqftUsd) && point.pricePerSqftUsd > 0)
    .map<MarketPoint>((point) => ({
      id: point.id,
      label: point.label,
      source: point.source,
      lng: point.lng,
      lat: point.lat,
      pricePerSqftUsd: point.pricePerSqftUsd,
      confidenceWeight: Math.max(0.2, point.confidenceWeight)
    }));
  const markets = observationPoints.length > 0 ? [...observationPoints, ...marketBenchmarks] : marketBenchmarks;
  const marketPrices = markets.map((market) => market.pricePerSqftUsd);
  const marketMinPrice = marketPrices.length > 0 ? Math.min(...marketPrices) : 0;
  const marketMaxPrice = marketPrices.length > 0 ? Math.max(...marketPrices) : marketMinPrice;
  let stepDegrees = getGridStepDegrees(zoom);
  const latSpan = north - south;
  let lngSpan = 0;
  for (const [west, east] of ranges) {
    lngSpan += Math.max(0, east - west);
  }

  let estimatedCellCount = Math.ceil(latSpan / stepDegrees) * Math.ceil(lngSpan / stepDegrees);
  while (estimatedCellCount > GRID_MAX_FEATURES && stepDegrees < 30) {
    stepDegrees *= 2;
    estimatedCellCount = Math.ceil(latSpan / stepDegrees) * Math.ceil(lngSpan / stepDegrees);
  }

  const blendRadiusKm = getBlendRadiusKm(zoom);
  const features: GeoJSON.Feature<GeoJSON.Polygon>[] = [];

  const latStart = Math.floor(south / stepDegrees) * stepDegrees;
  const latEndLimit = Math.ceil(north / stepDegrees) * stepDegrees;

  for (let currentLatStart = latStart; currentLatStart < latEndLimit; currentLatStart += stepDegrees) {
    const currentLatEnd = Math.min(currentLatStart + stepDegrees, north);
    if (currentLatEnd <= south) {
      continue;
    }

    const centerLat = currentLatStart + stepDegrees / 2;
    if (centerLat < MIN_RENDER_LAT || centerLat > MAX_RENDER_LAT) {
      continue;
    }

    for (const [west, east] of ranges) {
      const lngStart = Math.floor(west / stepDegrees) * stepDegrees;
      const lngEndLimit = Math.ceil(east / stepDegrees) * stepDegrees;

      for (let currentLngStart = lngStart; currentLngStart < lngEndLimit; currentLngStart += stepDegrees) {
        const currentLngEnd = Math.min(currentLngStart + stepDegrees, east);
        if (currentLngEnd <= west) {
          continue;
        }

        const centerLng = normalizeLongitude(currentLngStart + stepDegrees / 2);
        if (!isLandCell(currentLngStart, currentLngEnd, currentLatStart, currentLatEnd, polygons, landIndex)) {
          continue;
        }

        // Quantise coordinates to 1e-7 deg integer keys (~1.1 cm at equator).
        // Avoids float-string precision collisions of `toFixed(5)` while
        // remaining well below the minimum grid step at max zoom.
        const gridId =
          `${Math.round(currentLngStart * 1e7)}:` +
          `${Math.round(currentLatStart * 1e7)}:` +
          `${Math.round(stepDegrees * 1e7)}`;
        const featureId = features.length + 1;
        const stats = computeWeightedRate(centerLng, centerLat, markets, blendRadiusKm);
        const cellAreaSqft = approximateCellAreaSqft(centerLat, stepDegrees);
        const baseHeightMeters = computeBaseHeightMeters(stats.avgPricePerSqft, stats.contributorCount);

        features.push({
          type: "Feature",
          id: featureId,
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [currentLngStart, currentLatStart],
                [currentLngEnd, currentLatStart],
                [currentLngEnd, currentLatEnd],
                [currentLngStart, currentLatEnd],
                [currentLngStart, currentLatStart]
              ]
            ]
          },
          properties: {
            gridId,
            centerLng: Number(centerLng.toFixed(6)),
            centerLat: Number(centerLat.toFixed(6)),
            avgPricePerSqft: stats.avgPricePerSqft,
            contributorCount: stats.contributorCount,
            baseHeightMeters,
            stepDegrees: Number(stepDegrees.toFixed(6)),
            approxCellAreaSqft: Number(cellAreaSqft.toFixed(0)),
            nearestDistanceKm: stats.nearestDistanceKm,
            nearestPointLabel: stats.nearestPointLabel,
            nearestPointSource: stats.nearestPointSource,
            rateConfidence: stats.rateConfidence
          }
        });
      }
    }
  }

  if (features.length > 0) {
    const priceValues = features
      .map((feature) => Number((feature.properties as Record<string, unknown> | null | undefined)?.avgPricePerSqft ?? 0))
      .sort((left, right) => left - right);

    const lowerBound = computeQuantile(priceValues, 0.1);
    const upperBound = computeQuantile(priceValues, 0.9);
    const fallbackMin = priceValues[0] ?? 0;
    const fallbackMax = priceValues[priceValues.length - 1] ?? fallbackMin;
    const domainMin = Number.isFinite(lowerBound) ? lowerBound : fallbackMin;
    const domainMax = Number.isFinite(upperBound) ? upperBound : fallbackMax;
    let effectiveMin = domainMin;
    let effectiveMax = domainMax;
    if (effectiveMax - effectiveMin < 8) {
      effectiveMin = Math.min(fallbackMin, marketMinPrice);
      effectiveMax = Math.max(fallbackMax, marketMaxPrice);
    }

    const domainRange = effectiveMax - effectiveMin;

    for (const feature of features) {
      const properties = feature.properties as Record<string, unknown>;
      const avgPricePerSqft = Number(properties.avgPricePerSqft ?? 0);
      const contributorCount = Number(properties.contributorCount ?? 0);

      const clampedPrice =
        domainRange > 0.0001 ? Math.max(effectiveMin, Math.min(effectiveMax, avgPricePerSqft)) : avgPricePerSqft;
      const normalizedPrice = domainRange > 0.0001 ? (clampedPrice - effectiveMin) / domainRange : 0.5;

      properties.colorScore = Number(Math.max(0, Math.min(1, normalizedPrice)).toFixed(4));
      properties.baseHeightMeters = Number((26 + normalizedPrice * 170 + Math.min(1, contributorCount / 4) * 24).toFixed(2));
    }

    if (onViewportStats) {
      onViewportStats(Number(effectiveMin.toFixed(2)), Number(effectiveMax.toFixed(2)));
    }
  }

  return {
    type: "FeatureCollection",
    features
  };
};

const createGraticule = (): GeoJSON.FeatureCollection<GeoJSON.LineString> => {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];

  for (let lng = -180; lng <= 180; lng += 30) {
    const coordinates: [number, number][] = [];
    for (let lat = -80; lat <= 80; lat += 2) {
      coordinates.push([lng, lat]);
    }
    features.push({
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates
      },
      properties: {}
    });
  }

  for (let lat = -60; lat <= 60; lat += 20) {
    const coordinates: [number, number][] = [];
    for (let lng = -180; lng <= 180; lng += 2) {
      coordinates.push([lng, lat]);
    }
    features.push({
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates
      },
      properties: {}
    });
  }

  return {
    type: "FeatureCollection",
    features
  };
};

const setBasemapMode = (map: maplibregl.Map, satelliteEnabled: boolean) => {
  if (map.getLayer(SATELLITE_LAYER_ID)) {
    map.setLayoutProperty(SATELLITE_LAYER_ID, "visibility", satelliteEnabled ? "visible" : "none");
  }

  for (const layerId of SATELLITE_REFERENCE_LAYER_IDS) {
    if (!map.getLayer(layerId)) {
      continue;
    }
    map.setLayoutProperty(layerId, "visibility", satelliteEnabled ? "visible" : "none");
  }

  for (const layerId of DARK_BASE_LAYER_IDS) {
    if (!map.getLayer(layerId)) {
      continue;
    }
    map.setLayoutProperty(layerId, "visibility", satelliteEnabled ? "none" : "visible");
  }
};

export const GlobeCanvas = ({
  markets,
  pricePoints,
  selectedMarketId,
  metric,
  onSelectMarket,
  onViewportStats
}: GlobeCanvasProps) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const onViewportStatsRef = useRef(onViewportStats);
  const onSelectMarketRef = useRef(onSelectMarket);
  const lastViewportStatsRef = useRef<{ min: number; max: number } | null>(null);
  const metricRef = useRef(metric);
  const beaconPulseFrameRef = useRef<number | null>(null);
  const latestFeatureCollectionRef = useRef<GeoJSON.FeatureCollection<GeoJSON.Point>>({
    type: "FeatureCollection",
    features: []
  });
  const latestMarketsRef = useRef<MarketMapItem[]>([]);
  const latestPricePointsRef = useRef<MapPricePoint[]>([]);
  const landPolygonsRef = useRef<LandPolygon[]>([]);
  const landSpatialIndexRef = useRef<LandSpatialIndex>({ buckets: new Map() });
  const majorCitiesRef = useRef<MajorCity[]>([]);
  const latestGridCellsRef = useRef<GridCellMeta[]>([]);
  const gridCellByIdRef = useRef<Map<string, GridCellMeta>>(new Map());
  const gridSpatialIndexRef = useRef<Map<string, GridCellMeta[]>>(new Map());
  const gridStepDegreesRef = useRef<number>(0);
  const hoverGridIdRef = useRef<string | null>(null);
  const hoverAffectedCellIdsRef = useRef<Set<string>>(new Set());
  const gridFrameRef = useRef<number | null>(null);
  const gridTimeoutRef = useRef<ReturnType<typeof globalThis.setTimeout> | null>(null);
  const lastGridUpdateAtRef = useRef<number>(0);
  const lastGridRenderSnapshotRef = useRef<GridRenderSnapshot | null>(null);
  const marketVersionRef = useRef<number>(0);
  const viewportVersionRef = useRef<number>(0);
  const selectedMarketCurrencyRef = useRef<string>("USD");
  const hoverLiftTargetRef = useRef<HoverLiftTarget | null>(null);
  const lastHoverLiftSignatureRef = useRef<string>("none");
  const pendingHoverPointerRef = useRef<HoverPointerState | null>(null);
  const hoverFrameRef = useRef<number | null>(null);
  const lastPopupHtmlRef = useRef<string>("");
  // C6 — guards concurrent `updateGridSource` invocations so overlapping
  // moveend/zoomend/market-change triggers do not interleave.
  const gridUpdateInFlightRef = useRef<boolean>(false);
  const pendingGridRebuildRef = useRef<boolean>(false);
  const [satelliteMode, setSatelliteMode] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  const marketFeatureCollection = useMemo<GeoJSON.FeatureCollection<GeoJSON.Point>>(
    () => ({
      type: "FeatureCollection",
      features: markets.map((market) => ({
        type: "Feature",
        id: market.id,
        geometry: {
          type: "Point",
          coordinates: [market.center.lng, market.center.lat]
        },
        properties: {
          id: market.id,
          name: market.name,
          selected: market.id === selectedMarketId,
          benchmarkPricePerSqm: market.benchmarkPricePerSqm,
          activityScore: market.activityScore,
          coverageTier: market.coverageTier
        }
      }))
    }),
    [markets, selectedMarketId]
  );

  useEffect(() => {
    latestFeatureCollectionRef.current = marketFeatureCollection;
  }, [marketFeatureCollection]);

  useEffect(() => {
    onViewportStatsRef.current = onViewportStats;
  }, [onViewportStats]);

  useEffect(() => {
    onSelectMarketRef.current = onSelectMarket;
  }, [onSelectMarket]);

  useEffect(() => {
    metricRef.current = metric;
  }, [metric]);

  const emitViewportStatsIfChanged = useCallback((min: number, max: number) => {
    const last = lastViewportStatsRef.current;
    if (last && last.min === min && last.max === max) {
      return;
    }
    lastViewportStatsRef.current = { min, max };
    onViewportStatsRef.current?.(min, max);
  }, []);

  useEffect(() => {
    latestMarketsRef.current = markets;
    latestPricePointsRef.current = pricePoints;
    marketVersionRef.current += 1;
    lastGridRenderSnapshotRef.current = null;
  }, [markets, pricePoints]);

  useEffect(() => {
    const selectedMarket = markets.find((market) => market.id === selectedMarketId);
    selectedMarketCurrencyRef.current = selectedMarket?.benchmarkCurrency ?? "USD";
  }, [markets, selectedMarketId]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    let map: maplibregl.Map;
    let handleCanvasLeave: (() => void) | null = null;

    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style,
        center: [10, 25],
        zoom: 1.2,
        pitch: 36,
        minZoom: GRID_MIN_ZOOM,
        maxZoom: SATELLITE_MAX_NATIVE_ZOOM,
        renderWorldCopies: false,
        attributionControl: false
      });
    } catch (error) {
      setMapError(error instanceof Error ? error.message : "Map initialization failed");
      return;
    }

    mapRef.current = map;
    map.once("load", () => {
      try {
        // Force spherical rendering when supported so the map does not fall back to a flat plane.
        (map as maplibregl.Map & { setProjection?: (projection: { type: "globe" | "mercator" }) => void }).setProjection?.({
          type: "globe"
        });
      } catch {
        // Keep running with style projection if runtime projection switching is unavailable.
      }
    });
    popupRef.current = new maplibregl.Popup({
      closeButton: false,
      closeOnClick: false,
      offset: [0, -86]
    });

    const setHoverGridId = (gridId: string | null) => {
      if (hoverGridIdRef.current === gridId) {
        return;
      }

      hoverGridIdRef.current = gridId;
      if (!map.getLayer("land-grid-hover")) {
        return;
      }

      map.setFilter("land-grid-hover", gridId ? ["==", ["get", "gridId"], gridId] : ["==", ["get", "gridId"], ""]);
    };

    const clearHoverLiftState = () => {
      clearGridHoverFeatureState(map, hoverAffectedCellIdsRef.current);
      lastHoverLiftSignatureRef.current = "none";
    };

    const applyHoverLiftState = () => {
      if (!map.isStyleLoaded() || !map.getSource("land-grid")) {
        return;
      }

      const target = hoverLiftTargetRef.current;
      if (!target?.centerGridId) {
        clearHoverLiftState();
        return;
      }

      const centerCell = gridCellByIdRef.current.get(target.centerGridId);
      if (!centerCell) {
        clearHoverLiftState();
        return;
      }

      const stepKm = Math.max(0.08, centerCell.stepDegrees * 111.32);
      const pointerRadiusKm = getHoverPointerRadiusKm(target.zoom, stepKm) * HOVER_SPREAD_MULTIPLIER;
      const influenceRadiusKm = getHoverInfluenceRadiusKm(target.zoom, pointerRadiusKm, stepKm) * HOVER_SPREAD_MULTIPLIER;
      const nearbyCandidates = queryNearbyGridCells(
        gridSpatialIndexRef.current,
        latestGridCellsRef.current,
        target.lng,
        target.lat,
        influenceRadiusKm
      );
      const nearbyCells = nearbyCandidates
        .map((cell) => ({
          cell,
          pointerDistanceKm: planarDistanceKm(target.lng, target.lat, cell.centerLng, cell.centerLat)
        }))
        .filter((entry) => entry.pointerDistanceKm <= influenceRadiusKm * 1.08)
        .sort((left, right) => left.pointerDistanceKm - right.pointerDistanceKm)
        .slice(0, MAX_HOVER_INFLUENCE_CELLS);
      if (nearbyCells.length === 0) {
        clearHoverLiftState();
        return;
      }

      const nextAffected = new Map<string, number>();
      for (const entry of nearbyCells) {
        const cell = entry.cell;
        const hoverLevel =
          target.centerGridId === cell.id
            ? 1
            : (() => {
                const cellStepLevel = getHoverLevel(getGridStepDistance(centerCell, cell));
                if (cellStepLevel <= 0) {
                  return 0;
                }
                const pointerRatio = entry.pointerDistanceKm / Math.max(0.001, pointerRadiusKm);
                const pointerLevel =
                  pointerRatio <= 0.38
                    ? 1
                    : pointerRatio <= 0.72
                      ? 0.75
                      : pointerRatio <= 1.06
                        ? 0.5
                        : pointerRatio <= 1.42
                          ? 0.25
                          : 0;
                return Math.min(cellStepLevel, pointerLevel);
              })();
        if (hoverLevel > 0) {
          nextAffected.set(cell.id, hoverLevel);
        }
      }

      for (const cellId of hoverAffectedCellIdsRef.current) {
        if (!nextAffected.has(cellId)) {
          map.removeFeatureState({ source: "land-grid", id: cellId }, "hoverLift");
        }
      }

      for (const [cellId, lift] of nextAffected) {
        map.setFeatureState({ source: "land-grid", id: cellId }, { hoverLift: lift });
      }

      hoverAffectedCellIdsRef.current = new Set(nextAffected.keys());
    };

    const getHoverLiftSignature = (target: HoverLiftTarget | null): string => {
      if (!target?.centerGridId) {
        return "none";
      }
      if (Number.isFinite(target.pointerX) && Number.isFinite(target.pointerY)) {
        const snappedX = Math.round((target.pointerX ?? 0) * 0.85);
        const snappedY = Math.round((target.pointerY ?? 0) * 0.85);
        return `${target.centerGridId}:${target.zoom.toFixed(2)}:${snappedX}:${snappedY}`;
      }
      const snappedLng = Math.round(target.lng * 700) / 700;
      const snappedLat = Math.round(target.lat * 700) / 700;
      return `${target.centerGridId}:${target.zoom.toFixed(2)}:${snappedLng.toFixed(4)}:${snappedLat.toFixed(4)}`;
    };

    const scheduleHoverLiftUpdate = (target: HoverLiftTarget | null) => {
      const signature = getHoverLiftSignature(target);
      if (signature === lastHoverLiftSignatureRef.current) {
        hoverLiftTargetRef.current = target;
        return;
      }
      hoverLiftTargetRef.current = target;
      applyHoverLiftState();
      lastHoverLiftSignatureRef.current = signature;
    };

    const shouldSkipGridRegeneration = (zoom: number, centerLng: number, centerLat: number, stepDegrees: number): boolean => {
      const snapshot = lastGridRenderSnapshotRef.current;
      if (!snapshot) {
        return false;
      }
      if (snapshot.marketVersion !== marketVersionRef.current || snapshot.viewportVersion !== viewportVersionRef.current) {
        return false;
      }
      if (Math.abs(snapshot.zoom - zoom) > 0.08) {
        return false;
      }

      const movementThreshold = Math.max(stepDegrees * 0.45, 0.02);
      const lngDelta = shortestLongitudeDelta(snapshot.centerLng, centerLng);
      const latDelta = Math.abs(snapshot.centerLat - centerLat);
      return lngDelta < movementThreshold && latDelta < movementThreshold && Math.abs(snapshot.stepDegrees - stepDegrees) < 0.000001;
    };

    const updateGridSource = () => {
      if (!map.isStyleLoaded() || landPolygonsRef.current.length === 0) {
        return;
      }

      // C6 — guard against re-entrant invocations. If an update is already
      // in-flight, mark a pending rebuild and bail. The finally block will
      // reschedule once the current run completes.
      if (gridUpdateInFlightRef.current) {
        pendingGridRebuildRef.current = true;
        return;
      }
      gridUpdateInFlightRef.current = true;

      try {
        const gridSource = map.getSource("land-grid") as GeoJSONSource | undefined;
        if (!gridSource) {
          return;
        }

        const zoom = map.getZoom();
        if (zoom < 2) {
          gridSource.setData({ type: "FeatureCollection", features: [] });
          latestGridCellsRef.current = [];
          gridCellByIdRef.current.clear();
          gridSpatialIndexRef.current.clear();
          clearHoverLiftState();
          return;
        }

        const center = map.getCenter();
        const stepDegrees = getGridStepDegrees(zoom);
        if (shouldSkipGridRegeneration(zoom, center.lng, center.lat, stepDegrees)) {
          return;
        }
        const viewportHint = buildGridViewportHint(map, zoom);
        const collection = createAdaptiveGridFeatureCollection(
          map.getBounds(),
          zoom,
          landPolygonsRef.current,
          landSpatialIndexRef.current,
          latestMarketsRef.current,
          latestPricePointsRef.current,
          viewportHint,
          emitViewportStatsIfChanged
        );

        clearHoverLiftState();
        lastHoverLiftSignatureRef.current = "";
        const gridCells = extractGridCellsFromCollection(collection);
        latestGridCellsRef.current = gridCells;

        // H6 — compute diff vs previous cell map and update spatial index
        // incrementally instead of rebuilding from scratch.
        const previousCellById = gridCellByIdRef.current;
        const nextCellById = new Map<string, GridCellMeta>();
        for (const cell of gridCells) nextCellById.set(cell.id, cell);

        const addedCells: GridCellMeta[] = [];
        const removedIds = new Set<string>();
        for (const cell of gridCells) {
          if (!previousCellById.has(cell.id)) addedCells.push(cell);
        }
        for (const [id] of previousCellById) {
          if (!nextCellById.has(id)) removedIds.add(id);
        }

        // C2 — viewport-based pruning. After the diff, drop any cached cells
        // outside a 25% viewport buffer. Bounds-based eviction keeps the ref
        // map bounded without needing an explicit size cap.
        const bounds = map.getBounds();
        const west = bounds.getWest();
        const east = bounds.getEast();
        const south = bounds.getSouth();
        const north = bounds.getNorth();
        const bufferLng = (east - west) * 0.25;
        const bufferLat = (north - south) * 0.25;
        const inViewport = (lng: number, lat: number): boolean =>
          lng >= west - bufferLng &&
          lng <= east + bufferLng &&
          lat >= south - bufferLat &&
          lat <= north + bufferLat;
        for (const [id, cell] of nextCellById) {
          if (!inViewport(cell.centerLng, cell.centerLat)) {
            nextCellById.delete(id);
            removedIds.add(id);
          }
        }

        gridCellByIdRef.current = nextCellById;
        gridSpatialIndexRef.current = updateGridSpatialIndex(
          gridSpatialIndexRef.current,
          removedIds,
          addedCells
        );
        gridStepDegreesRef.current = gridCells[0]?.stepDegrees ?? 0;

        gridSource.setData(collection);

        if (hoverLiftTargetRef.current) {
          scheduleHoverLiftUpdate({
            ...hoverLiftTargetRef.current,
            zoom
          });
        }

        lastGridRenderSnapshotRef.current = {
          centerLng: center.lng,
          centerLat: center.lat,
          zoom,
          stepDegrees,
          marketVersion: marketVersionRef.current,
          viewportVersion: viewportVersionRef.current
        };
      } finally {
        gridUpdateInFlightRef.current = false;
        if (pendingGridRebuildRef.current) {
          pendingGridRebuildRef.current = false;
          // Reschedule via the debounce path to coalesce any further events
          // that may have fired while the previous run was in progress.
          scheduleGridUpdate();
        }
      }
    };

    const queueGridFrame = () => {
      if (gridFrameRef.current !== null) {
        return;
      }

      gridFrameRef.current = globalThis.requestAnimationFrame(() => {
        gridFrameRef.current = null;
        lastGridUpdateAtRef.current = globalThis.performance.now();
        updateGridSource();
      });
    };

    const scheduleGridUpdate = () => {
      const now = globalThis.performance.now();
      const elapsed = now - lastGridUpdateAtRef.current;

      if (elapsed >= GRID_UPDATE_MIN_INTERVAL_MS) {
        if (gridTimeoutRef.current !== null) {
          globalThis.clearTimeout(gridTimeoutRef.current);
          gridTimeoutRef.current = null;
        }
        queueGridFrame();
        return;
      }

      if (gridTimeoutRef.current !== null) {
        return;
      }

      const delay = Math.max(0, GRID_UPDATE_MIN_INTERVAL_MS - elapsed);
      gridTimeoutRef.current = globalThis.setTimeout(() => {
        gridTimeoutRef.current = null;
        queueGridFrame();
      }, delay);
    };

    const flushGridUpdate = () => {
      if (gridTimeoutRef.current !== null) {
        globalThis.clearTimeout(gridTimeoutRef.current);
        gridTimeoutRef.current = null;
      }
      if (gridFrameRef.current !== null) {
        globalThis.cancelAnimationFrame(gridFrameRef.current);
        gridFrameRef.current = null;
      }
      lastGridUpdateAtRef.current = globalThis.performance.now();
      updateGridSource();
    };

    const INIT_RETRY_DELAYS_MS = [500, 1000, 2000] as const;
    const sleep = (ms: number) => new Promise((resolve) => globalThis.setTimeout(resolve, ms));

    const loadInitialDataOnce = async () => {
      // Rely on standard HTTP cache semantics (ETag / Cache-Control) rather
      // than `force-cache`, so refreshed geojson assets are picked up without
      // a hard reload.
      const [landResponse, cityResponse] = await Promise.all([
        fetch(LANDMASS_GEOJSON_URL, { cache: "default" }),
        fetch(MAJOR_CITIES_GEOJSON_URL, { cache: "default" })
      ]);

      if (!landResponse.ok) {
        throw new Error(`Unable to load land geometry (${landResponse.status})`);
      }
      if (!cityResponse.ok) {
        throw new Error(`Unable to load city labels (${cityResponse.status})`);
      }

      const landPayload = (await landResponse.json()) as GeoJSON.FeatureCollection<GeoJSON.Geometry>;
      const cityPayload = (await cityResponse.json()) as GeoJSON.FeatureCollection<GeoJSON.Geometry>;

      landPolygonsRef.current = extractLandPolygons(landPayload);
      landSpatialIndexRef.current = buildLandSpatialIndex(landPolygonsRef.current);
      majorCitiesRef.current = extractMajorCities(cityPayload);
      const oceanMaskSource = map.getSource("ocean-mask") as GeoJSONSource | undefined;
      if (oceanMaskSource) {
        oceanMaskSource.setData(createOceanMaskFeatureCollection(landPolygonsRef.current));
      }
      flushGridUpdate();
    };

    const initializeData = async () => {
      // Retry with exponential backoff. Clears the error state on success so
      // a failed-then-recovered load does not leave a stale banner behind.
      for (let attempt = 0; attempt < INIT_RETRY_DELAYS_MS.length; attempt += 1) {
        try {
          await loadInitialDataOnce();
          setMapError(null);
          return;
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error("[globe-canvas] init failure attempt=" + (attempt + 1), error instanceof Error ? error.message : error);
          if (attempt === INIT_RETRY_DELAYS_MS.length - 1) {
            const message = error instanceof Error ? error.message : "Failed to initialize grid data";
            setMapError(message);
            return;
          }
          await sleep(INIT_RETRY_DELAYS_MS[attempt] ?? 1000);
        }
      }
    };

    map.on("load", () => {
      map.addSource("landmass", {
        type: "geojson",
        data: LANDMASS_GEOJSON_URL
      });

      map.addSource("satellite-imagery", {
        type: "raster",
        tiles: SATELLITE_TILE_URLS,
        tileSize: 256,
        maxzoom: SATELLITE_MAX_NATIVE_ZOOM,
        attribution: SATELLITE_ATTRIBUTION
      });

      map.addSource("satellite-reference-labels", {
        type: "raster",
        tiles: SATELLITE_LABELS_TILE_URLS,
        tileSize: 256,
        maxzoom: SATELLITE_MAX_NATIVE_ZOOM,
        attribution: SATELLITE_REFERENCE_ATTRIBUTION
      });

      map.addSource("satellite-reference-roads", {
        type: "raster",
        tiles: SATELLITE_ROADS_TILE_URLS,
        tileSize: 256,
        maxzoom: SATELLITE_MAX_NATIVE_ZOOM
      });

      map.addLayer({
        id: SATELLITE_LAYER_ID,
        type: "raster",
        source: "satellite-imagery",
        layout: {
          visibility: "none"
        },
        paint: {
          "raster-opacity": 1,
          "raster-saturation": 0.12,
          "raster-contrast": 0.08,
          "raster-resampling": "linear"
        }
      });

      map.addLayer({
        id: SATELLITE_ROADS_LAYER_ID,
        type: "raster",
        source: "satellite-reference-roads",
        layout: {
          visibility: "none"
        },
        paint: {
          "raster-opacity": 0.9,
          "raster-contrast": 0.15,
          "raster-resampling": "linear"
        }
      });

      map.addLayer({
        id: SATELLITE_LABELS_LAYER_ID,
        type: "raster",
        source: "satellite-reference-labels",
        layout: {
          visibility: "none"
        },
        paint: {
          "raster-opacity": 1,
          "raster-resampling": "linear"
        }
      });

      map.addLayer({
        id: "landmass-fill",
        type: "fill",
        source: "landmass",
        paint: {
          "fill-color": "#1f2937",
          "fill-opacity": 0.9
        }
      });

      map.addLayer({
        id: "landmass-outline",
        type: "line",
        source: "landmass",
        paint: {
          "line-color": "#94a3b8",
          "line-width": 0.8,
          "line-opacity": 0.62
        }
      });

      map.addSource("graticule", {
        type: "geojson",
        data: createGraticule()
      });

      map.addLayer({
        id: "graticule-lines",
        type: "line",
        source: "graticule",
        paint: {
          "line-color": "#334155",
          "line-width": 0.55,
          "line-opacity": 0.32
        }
      });

      map.addSource("place-labels", {
        type: "geojson",
        data: PLACE_LABELS_GEOJSON_URL
      });

      map.addSource("land-grid", {
        type: "geojson",
        data: emptyPolygonCollection,
        promoteId: "gridId"
      });

      map.addSource("ocean-mask", {
        type: "geojson",
        data: emptyOceanMaskCollection
      });

      map.addLayer({
        id: "ocean-mask-fill",
        type: "fill",
        source: "ocean-mask",
        paint: {
          "fill-color": "#031327",
          "fill-opacity": 1
        }
      });

      map.addLayer({
        id: "land-grid-fill",
        type: "fill-extrusion",
        source: "land-grid",
        minzoom: 4,
        paint: {
          "fill-extrusion-color": METRIC_GRID_COLOR_EXPRESSIONS.ask,
          "fill-extrusion-height": GRID_HOVER_HEIGHT_EXPRESSION,
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": ["interpolate", ["linear"], ["zoom"], 4, 0, 5.5, 0.68, 16, 0.78]
        }
      });

      map.addLayer({
        id: "land-grid-hover",
        type: "fill-extrusion",
        source: "land-grid",
        filter: EMPTY_GRID_FILTER,
        paint: {
          "fill-extrusion-color": "#38bdf8",
          "fill-extrusion-height": ["get", "baseHeightMeters"],
          "fill-extrusion-base": 0,
          "fill-extrusion-opacity": 0.95
        }
      });

      map.addLayer({
        id: "place-labels-major",
        type: "symbol",
        source: "place-labels",
        minzoom: 1.2,
        filter: ["<=", ["coalesce", ["get", "min_zoom"], 7], 3.7],
        layout: {
          "text-field": ["coalesce", ["get", "nameascii"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 1, 10, 4, 12.5, 7, 15],
          "text-variable-anchor": ["top", "bottom", "left", "right"],
          "text-radial-offset": 0.62,
          "text-allow-overlap": false,
          "text-ignore-placement": false,
          "symbol-sort-key": ["*", -1, ["coalesce", ["get", "pop_max"], 0]],
          "text-pitch-alignment": "viewport",
          "text-rotation-alignment": "viewport"
        },
        paint: {
          "text-color": "#e2e8f0",
          "text-halo-color": "#020617",
          "text-halo-width": 1.2
        }
      });

      map.addLayer({
        id: "place-labels-regional",
        type: "symbol",
        source: "place-labels",
        minzoom: 3.7,
        filter: [
          "all",
          [">", ["coalesce", ["get", "min_zoom"], 7], 3.7],
          ["<=", ["coalesce", ["get", "min_zoom"], 7], 5.6]
        ],
        layout: {
          "text-field": ["coalesce", ["get", "nameascii"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 3.7, 9, 7, 11.5, 11, 13.5],
          "text-variable-anchor": ["top", "bottom", "left", "right"],
          "text-radial-offset": 0.58,
          "text-allow-overlap": false,
          "text-ignore-placement": false,
          "symbol-sort-key": ["*", -1, ["coalesce", ["get", "pop_max"], 0]],
          "text-pitch-alignment": "viewport",
          "text-rotation-alignment": "viewport"
        },
        paint: {
          "text-color": "#cbd5e1",
          "text-halo-color": "#020617",
          "text-halo-width": 1.1
        }
      });

      map.addLayer({
        id: "place-labels-local",
        type: "symbol",
        source: "place-labels",
        minzoom: 5.6,
        filter: [">", ["coalesce", ["get", "min_zoom"], 7], 5.6],
        layout: {
          "text-field": ["coalesce", ["get", "nameascii"], ["get", "name"]],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 5.6, 8, 9, 10.5, 13, 12],
          "text-variable-anchor": ["top", "bottom", "left", "right"],
          "text-radial-offset": 0.52,
          "text-allow-overlap": true,
          "text-ignore-placement": false,
          "symbol-sort-key": ["*", -1, ["coalesce", ["get", "pop_max"], 0]],
          "text-pitch-alignment": "viewport",
          "text-rotation-alignment": "viewport"
        },
        paint: {
          "text-color": "#bfdbfe",
          "text-halo-color": "#020617",
          "text-halo-width": 1
        }
      });

      map.addSource("markets", {
        type: "geojson",
        data: latestFeatureCollectionRef.current
      });

      map.addLayer({
        id: "market-heatmap",
        type: "heatmap",
        source: "markets",
        maxzoom: 8,
        paint: {
          "heatmap-weight": METRIC_HEATMAP_WEIGHT_EXPRESSIONS.ask,
          "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 1, 60, 5, 100, 8, 30],
          "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 1, 0.4, 8, 1.2],
          "heatmap-color": METRIC_HEATMAP_COLOR_EXPRESSIONS.ask,
          "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 5, 0.85, 7.5, 0]
        }
      });

      map.addLayer({
        id: "market-beacon-pulse",
        type: "circle",
        source: "markets",
        maxzoom: 10,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 14, 6, 22, 9, 0],
          "circle-color": [
            "case",
            ["==", ["get", "coverageTier"], "tier_c_parcel_depth"],
            "#8B5CF6",
            ["==", ["get", "coverageTier"], "tier_b_market_depth"],
            "#3B82F6",
            "#64748B"
          ],
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 1, 0.22, 6, 0.14, 9, 0]
        }
      });

      map.addLayer({
        id: "market-beacon-core",
        type: "circle",
        source: "markets",
        maxzoom: 10,
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["zoom"],
            1,
            ["interpolate", ["linear"], ["get", "activityScore"], 0, 3, 100, 8],
            8,
            0
          ],
          "circle-color": [
            "case",
            ["==", ["get", "coverageTier"], "tier_c_parcel_depth"],
            "#8B5CF6",
            ["==", ["get", "coverageTier"], "tier_b_market_depth"],
            "#3B82F6",
            "#64748B"
          ],
          "circle-stroke-color": "#f8fafc",
          "circle-stroke-width": 1,
          "circle-opacity": ["interpolate", ["linear"], ["zoom"], 6, 0.9, 9, 0]
        }
      });

      map.addLayer({
        id: "market-hit-area",
        type: "circle",
        source: "markets",
        minzoom: 1,
        paint: {
          "circle-color": "#ffffff",
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 10, 12, 16],
          "circle-opacity": 0,
          "circle-stroke-opacity": 0
        }
      });

      map.addLayer({
        id: "market-labels",
        type: "symbol",
        source: "markets",
        minzoom: 2.2,
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["case", ["get", "selected"], 13, 11],
          "text-allow-overlap": false,
          "text-ignore-placement": false,
          "text-variable-anchor": ["top", "bottom", "left", "right"],
          "text-radial-offset": 0.75
        },
        paint: {
          "text-color": ["case", ["get", "selected"], "#f8fafc", "#cbd5e1"],
          "text-halo-color": "#020617",
          "text-halo-width": 1.2
        }
      });

      const selectMarket = (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature) {
          return;
        }

        const marketId = String(feature.properties?.id ?? "");
        if (marketId) {
          onSelectMarketRef.current(marketId);
        }
      };

      map.on("click", "market-hit-area", selectMarket);
      map.on("click", "market-labels", selectMarket);

      const processHoverFrame = () => {
        hoverFrameRef.current = null;
        const popup = popupRef.current;
        const pointer = pendingHoverPointerRef.current;
        if (!popup || !pointer) {
          return;
        }

        const zoom = map.getZoom();
        const activeCell = findNearestGridCell(
          pointer.lng,
          pointer.lat,
          zoom,
          gridStepDegreesRef.current,
          latestGridCellsRef.current,
          gridSpatialIndexRef.current
        );

        const hasGridCell = Boolean(activeCell);
        const activeGridId = activeCell?.id ?? null;

        setHoverGridId(activeGridId);
        scheduleHoverLiftUpdate(
          hasGridCell
            ? {
                lng: pointer.lng,
                lat: pointer.lat,
                zoom,
                pointerX: pointer.x,
                pointerY: pointer.y,
                ...(activeGridId ? { centerGridId: activeGridId } : {})
              }
            : null
        );
        map.getCanvas().style.cursor = hasGridCell ? "crosshair" : "";

        const nearestCity = findNearestMajorCity(pointer.lng, pointer.lat, majorCitiesRef.current);
        const nearestCityLabel = nearestCity
          ? `${nearestCity.name}${nearestCity.country ? `, ${nearestCity.country}` : ""} (${nearestCity.distanceKm.toFixed(0)} km)`
          : "Unknown";

        // H5 — build popup content as DOM nodes with textContent so all data
        // fields are automatically escaped. `setDOMContent` replaces the
        // previous string-concatenated HTML path and removes the XSS vector.
        // We still use `popupSignature` to skip identical renders.
        let popupSignature = "";
        let popupContent: HTMLElement;
        const rootStyle = "font: 12px 'Space Grotesk', sans-serif; color: #e2e8f0;";

        if (!hasGridCell) {
          popupSignature = `nocell:${nearestCityLabel}`;
          const root = document.createElement("div");
          root.setAttribute("style", rootStyle);

          const heading = document.createElement("strong");
          heading.setAttribute("style", "display:block; margin-bottom:4px;");
          heading.textContent = `Nearest city: ${nearestCityLabel}`;
          root.appendChild(heading);

          const note = document.createElement("span");
          note.setAttribute("style", "color:#94a3b8;");
          note.textContent = "No land grid cell under cursor at this location.";
          root.appendChild(note);

          popupContent = root;
        } else {
          const avgPriceUsdPerSqft = Number(activeCell?.avgPricePerSqft ?? 0);
          const contributorCount = Number(activeCell?.contributorCount ?? 0);
          const stepDegrees = Number(activeCell?.stepDegrees ?? 0);
          const areaSqft = Number(activeCell?.approxCellAreaSqft ?? 0);
          const nearestPointLabel = String(activeCell?.nearestPointLabel ?? "");
          const nearestPointSource = activeCell?.nearestPointSource ?? "market_benchmark";
          const nearestMarketDistanceKm = Number(activeCell?.nearestDistanceKm ?? 0);
          const rateConfidence = activeCell?.rateConfidence ?? "inferred";
          const selectedCurrency = selectedMarketCurrencyRef.current;
          const avgPriceLocalPerSqft = fromUsd(avgPriceUsdPerSqft, selectedCurrency);
          const sourceLabel =
            nearestPointSource === "listing_observation"
              ? "Nearest observed parcel"
              : "Nearest market benchmark";
          const basisLabel =
            rateConfidence === "local"
              ? "Local observations"
              : rateConfidence === "regional"
                ? "Regional interpolation"
                : "Long-range interpolation";

          popupSignature =
            `cell:${activeCell?.id ?? ""}:${avgPriceUsdPerSqft.toFixed(2)}:${selectedCurrency}:` +
            `${contributorCount}:${nearestCityLabel}:${rateConfidence}`;

          const root = document.createElement("div");
          root.setAttribute("style", rootStyle);

          const addLine = (text: string, color: string, asBlock = false) => {
            const span = document.createElement("span");
            span.setAttribute("style", `color:${color};`);
            span.textContent = text;
            root.appendChild(span);
            if (asBlock) root.appendChild(document.createElement("br"));
          };

          const heading = document.createElement("strong");
          heading.setAttribute("style", "display:block; margin-bottom:4px;");
          heading.textContent = `Nearest city: ${nearestCityLabel}`;
          root.appendChild(heading);

          addLine(
            `Blended land rate: ${formatPopupCurrency(avgPriceLocalPerSqft, selectedCurrency)}/sqft`,
            "#cbd5e1",
            true
          );
          addLine(
            `USD-equivalent: ${formatPopupCurrency(avgPriceUsdPerSqft, "USD")}/sqft`,
            "#94a3b8",
            true
          );
          addLine(`Basis: ${basisLabel}`, "#94a3b8", true);
          addLine(
            `${sourceLabel}: ${nearestPointLabel || "Unknown"} (${nearestMarketDistanceKm.toFixed(0)} km)`,
            "#94a3b8",
            true
          );
          addLine(`Contributors: ${contributorCount}`, "#cbd5e1", true);
          addLine(`Grid step: ${stepDegrees.toFixed(5)} deg`, "#94a3b8", true);
          addLine(
            `Approx cell area: ${sqftNumberFormatter.format(areaSqft)} sqft`,
            "#94a3b8"
          );

          popupContent = root;
        }

        popup.setLngLat([pointer.lng, pointer.lat]);
        if (popupSignature !== lastPopupHtmlRef.current) {
          popup.setDOMContent(popupContent);
          lastPopupHtmlRef.current = popupSignature;
        }
        if (!popup.isOpen()) {
          popup.addTo(map);
        }
      };

      const enqueueHoverPointer = (event: MapMouseEvent | MapTouchEvent) => {
        if (!event.lngLat) {
          return;
        }
        pendingHoverPointerRef.current = {
          x: Number(event.point.x),
          y: Number(event.point.y),
          lng: event.lngLat.lng,
          lat: event.lngLat.lat
        };
        if (hoverFrameRef.current !== null) {
          return;
        }
        hoverFrameRef.current = globalThis.requestAnimationFrame(processHoverFrame);
      };

      const handleMapHover = (event: MapMouseEvent) => {
        enqueueHoverPointer(event);
      };

      const handleMapTap = (event: MapMouseEvent | MapTouchEvent) => {
        enqueueHoverPointer(event);
      };

      map.on("mousemove", handleMapHover);
      map.on("touchmove", handleMapTap);
      map.on("touchstart", handleMapTap);
      map.on("click", handleMapTap);

      map.on("mouseenter", "market-hit-area", () => {
        map.getCanvas().style.cursor = "pointer";
      });

      map.on("mouseenter", "market-labels", () => {
        map.getCanvas().style.cursor = "pointer";
      });

      map.on("mouseleave", "market-hit-area", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("mouseleave", "market-labels", () => {
        map.getCanvas().style.cursor = "";
      });

      map.on("moveend", flushGridUpdate);
      map.on("zoomend", flushGridUpdate);

      handleCanvasLeave = () => {
        popupRef.current?.remove();
        lastPopupHtmlRef.current = "";
        pendingHoverPointerRef.current = null;
        if (hoverFrameRef.current !== null) {
          globalThis.cancelAnimationFrame(hoverFrameRef.current);
          hoverFrameRef.current = null;
        }
        setHoverGridId(null);
        scheduleHoverLiftUpdate(null);
        map.getCanvas().style.cursor = "";
      };
      map.getCanvas().addEventListener("mouseleave", handleCanvasLeave);

      applyMetricPaint(map, metricRef.current);

      const reducedMotionQuery = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
      let lastBeaconTick = 0;
      let beaconPulseActive = false;

      const stopBeaconPulse = () => {
        beaconPulseActive = false;
        if (beaconPulseFrameRef.current !== null) {
          globalThis.cancelAnimationFrame(beaconPulseFrameRef.current);
          beaconPulseFrameRef.current = null;
        }
      };

      const animateBeaconPulse = (timestamp: number) => {
        if (!beaconPulseActive || !mapRef.current || reducedMotionQuery.matches) {
          beaconPulseFrameRef.current = null;
          return;
        }
        if (timestamp - lastBeaconTick >= 66) {
          lastBeaconTick = timestamp;
          const phase = (timestamp / 3000) * Math.PI * 2;
          const pulse = 1 + Math.sin(phase) * 0.35;
          const zoom = map.getZoom();
          const baseRadius = zoom <= 1 ? 14 : zoom <= 6 ? 14 + (zoom - 1) * 1.6 : 22;
          if (map.getLayer("market-beacon-pulse")) {
            map.setPaintProperty("market-beacon-pulse", "circle-radius", baseRadius * pulse);
          }
        }
        beaconPulseFrameRef.current = globalThis.requestAnimationFrame(animateBeaconPulse);
      };

      const startBeaconPulse = () => {
        if (beaconPulseActive || reducedMotionQuery.matches) {
          return;
        }
        beaconPulseActive = true;
        beaconPulseFrameRef.current = globalThis.requestAnimationFrame(animateBeaconPulse);
      };

      map.on("movestart", stopBeaconPulse);
      map.on("idle", startBeaconPulse);
      if (!reducedMotionQuery.matches) {
        startBeaconPulse();
      }

      void initializeData();
    });

    map.on("error", (event) => {
      const message = event.error instanceof Error ? event.error.message : "Map rendering error";
      setMapError(message);
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");

    const handleResize = () => {
      map.resize();
      viewportVersionRef.current += 1;
      lastGridRenderSnapshotRef.current = null;
      scheduleGridUpdate();
    };
    globalThis.addEventListener("resize", handleResize);

    return () => {
      globalThis.removeEventListener("resize", handleResize);
      if (handleCanvasLeave) {
        map.getCanvas().removeEventListener("mouseleave", handleCanvasLeave);
      }
      if (gridFrameRef.current !== null) {
        globalThis.cancelAnimationFrame(gridFrameRef.current);
        gridFrameRef.current = null;
      }
      if (gridTimeoutRef.current !== null) {
        globalThis.clearTimeout(gridTimeoutRef.current);
        gridTimeoutRef.current = null;
      }
      if (hoverFrameRef.current !== null) {
        globalThis.cancelAnimationFrame(hoverFrameRef.current);
        hoverFrameRef.current = null;
      }
      if (beaconPulseFrameRef.current !== null) {
        globalThis.cancelAnimationFrame(beaconPulseFrameRef.current);
        beaconPulseFrameRef.current = null;
      }
      pendingHoverPointerRef.current = null;
      lastPopupHtmlRef.current = "";
      lastGridRenderSnapshotRef.current = null;
      hoverLiftTargetRef.current = null;
      latestGridCellsRef.current = [];
      gridCellByIdRef.current.clear();
      gridSpatialIndexRef.current.clear();
      gridStepDegreesRef.current = 0;
      landSpatialIndexRef.current = { buckets: new Map() };
      clearHoverLiftState();
      popupRef.current?.remove();
      popupRef.current = null;
      map.remove();
      mapRef.current = null;
    };
    // Map mounts once; callback props are read via refs so parent re-renders
    // (e.g. viewport legend stats) do not tear down WebGL context.
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const applyMode = () => {
      setBasemapMode(map, satelliteMode);
    };

    if (!map.isStyleLoaded()) {
      map.once("load", applyMode);
      return;
    }

    applyMode();
  }, [satelliteMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const applyMetric = () => applyMetricPaint(map, metric);
    if (!map.isStyleLoaded()) {
      map.once("load", applyMetric);
      return;
    }

    applyMetric();
  }, [metric]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) {
      return;
    }

    const applyUpdates = () => {
      const marketSource = map.getSource("markets") as GeoJSONSource | undefined;
      marketSource?.setData(marketFeatureCollection);

      // Suppress duplicate world-city labels where a market label already
      // renders the same place. Previously "Dubai" appeared twice at low zoom
      // because both place-labels-major and market-labels collision-avoided
      // each other via variable anchors. Now we filter the major-city layer
      // to exclude any name that matches a market.
      const marketNameSet = new Set<string>();
      for (const market of markets) {
        marketNameSet.add(market.name);
      }
      const marketNameList = Array.from(marketNameSet);
      const placeLabelExclusion: ExpressionSpecification = [
        "!",
        [
          "in",
          ["coalesce", ["get", "nameascii"], ["get", "name"], ""],
          ["literal", marketNameList]
        ]
      ];
      const placeLabelFilters: Array<[string, FilterSpecification]> = [
        [
          "place-labels-major",
          [
            "all",
            ["<=", ["coalesce", ["get", "min_zoom"], 7], 3.7],
            placeLabelExclusion
          ] as unknown as FilterSpecification
        ],
        [
          "place-labels-regional",
          [
            "all",
            [">", ["coalesce", ["get", "min_zoom"], 7], 3.7],
            ["<=", ["coalesce", ["get", "min_zoom"], 7], 5.6],
            placeLabelExclusion
          ] as unknown as FilterSpecification
        ],
        [
          "place-labels-local",
          [
            "all",
            [">", ["coalesce", ["get", "min_zoom"], 7], 5.6],
            placeLabelExclusion
          ] as unknown as FilterSpecification
        ]
      ];
      for (const [layerId, filter] of placeLabelFilters) {
        if (map.getLayer(layerId)) {
          map.setFilter(layerId, filter);
        }
      }

      const gridSource = map.getSource("land-grid") as GeoJSONSource | undefined;
      if (gridSource && landPolygonsRef.current.length > 0) {
        const zoom = map.getZoom();
        if (zoom < 2) {
          gridSource.setData({ type: "FeatureCollection", features: [] });
          latestGridCellsRef.current = [];
          gridCellByIdRef.current.clear();
          gridSpatialIndexRef.current.clear();
          hoverLiftTargetRef.current = null;
          clearGridHoverFeatureState(map, hoverAffectedCellIdsRef.current);
          return;
        }

        const viewportHint = buildGridViewportHint(map, zoom);
        const collection = createAdaptiveGridFeatureCollection(
          map.getBounds(),
          zoom,
          landPolygonsRef.current,
          landSpatialIndexRef.current,
          markets,
          pricePoints,
          viewportHint,
          emitViewportStatsIfChanged
        );
        const gridCells = extractGridCellsFromCollection(collection);
        latestGridCellsRef.current = gridCells;

        // Incremental index update + viewport pruning, same as the
        // updateGridSource path.
        const previousCellById = gridCellByIdRef.current;
        const nextCellById = new Map<string, GridCellMeta>();
        for (const cell of gridCells) nextCellById.set(cell.id, cell);

        const addedCells: GridCellMeta[] = [];
        const removedIds = new Set<string>();
        for (const cell of gridCells) {
          if (!previousCellById.has(cell.id)) addedCells.push(cell);
        }
        for (const [id] of previousCellById) {
          if (!nextCellById.has(id)) removedIds.add(id);
        }

        const bounds = map.getBounds();
        const west = bounds.getWest();
        const east = bounds.getEast();
        const south = bounds.getSouth();
        const north = bounds.getNorth();
        const bufferLng = (east - west) * 0.25;
        const bufferLat = (north - south) * 0.25;
        const inViewport = (lng: number, lat: number): boolean =>
          lng >= west - bufferLng &&
          lng <= east + bufferLng &&
          lat >= south - bufferLat &&
          lat <= north + bufferLat;
        for (const [id, cell] of nextCellById) {
          if (!inViewport(cell.centerLng, cell.centerLat)) {
            nextCellById.delete(id);
            removedIds.add(id);
          }
        }

        gridCellByIdRef.current = nextCellById;
        gridSpatialIndexRef.current = updateGridSpatialIndex(
          gridSpatialIndexRef.current,
          removedIds,
          addedCells
        );
        gridStepDegreesRef.current = gridCells[0]?.stepDegrees ?? 0;

        hoverLiftTargetRef.current = null;
        clearGridHoverFeatureState(map, hoverAffectedCellIdsRef.current);
        lastHoverLiftSignatureRef.current = "none";
        gridSource.setData(collection);
        const center = map.getCenter();
        lastGridRenderSnapshotRef.current = {
          centerLng: center.lng,
          centerLat: center.lat,
          zoom,
          stepDegrees: getGridStepDegrees(zoom),
          marketVersion: marketVersionRef.current,
          viewportVersion: viewportVersionRef.current
        };
      }
    };

    if (!map.isStyleLoaded()) {
      map.once("load", applyUpdates);
      return;
    }

    applyUpdates();
  }, [marketFeatureCollection, markets, pricePoints]);

  useEffect(() => {
    if (!selectedMarketId) {
      return;
    }

    const selected = markets.find((item) => item.id === selectedMarketId);
    if (!selected || !mapRef.current) {
      return;
    }

    mapRef.current.flyTo({
      center: [selected.center.lng, selected.center.lat],
      zoom: Math.max(mapRef.current.getZoom(), 3),
      pitch: Math.max(mapRef.current.getPitch(), 44),
      speed: 0.6
    });
  }, [markets, selectedMarketId]);

  return (
    <div style={{ height: "100%", width: "100%", position: "relative" }}>
      <div ref={containerRef} style={{ height: "100%", width: "100%" }} />
      <button
        type="button"
        onClick={() => setSatelliteMode((current) => !current)}
        style={{
          position: "absolute",
          bottom: 16,
          left: 16,
          zIndex: 4,
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: 8,
          padding: "6px 10px",
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: "0.02em",
          color: "rgba(248,250,252,0.85)",
          background: "rgba(10, 10, 15, 0.82)",
          backdropFilter: "blur(12px)",
          cursor: "pointer",
          boxShadow: "0 2px 8px rgba(0,0,0,0.3)",
          display: "flex",
          alignItems: "center",
          gap: 6,
          transition: "all 150ms ease"
        }}
        aria-label={satelliteMode ? "Switch to map mode" : "Switch to satellite mode"}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" aria-hidden="true">
          {satelliteMode ? (
            <>{/* Map icon */}<rect x="1" y="1" width="12" height="12" rx="2" /><path d="M1 5l4 3 3-2 5 4" /><circle cx="10" cy="3.5" r="1.2" fill="currentColor" /></>
          ) : (
            <>{/* Satellite icon */}<circle cx="7" cy="7" r="5.5" /><path d="M7 1.5v11" /><path d="M1.5 7h11" /><path d="M2 4c1.5.5 3.5.8 5 .8s3.5-.3 5-.8" /><path d="M2 10c1.5-.5 3.5-.8 5-.8s3.5.3 5 .8" /></>
          )}
        </svg>
        {satelliteMode ? "Map" : "Satellite"}
      </button>
      {mapError ? (
        <div
          style={{
            position: "absolute",
            inset: "auto 12px 12px 12px",
            border: "1px solid #7f1d1d",
            borderRadius: 8,
            padding: "8px 10px",
            background: "rgba(30, 8, 8, 0.88)",
            color: "#fca5a5",
            fontSize: 12
          }}
        >
          Map rendering degraded: {mapError}
        </div>
      ) : null}
    </div>
  );
};
