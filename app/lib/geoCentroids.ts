export interface LngLatPoint {
  longitude: number;
  latitude: number;
}

interface GeoJsonGeometry {
  type?: string;
  coordinates?: unknown;
}

interface GeoJsonFeatureLike {
  properties?: Record<string, unknown> | null;
  geometry?: GeoJsonGeometry | null;
}

interface GeoJsonCollectionLike {
  features?: GeoJsonFeatureLike[];
}

const centroidCache = new Map<string, LngLatPoint>();
let collectionLoaded = false;

function collectOuterRings(
  geometry: GeoJsonGeometry | null | undefined
): number[][][] {
  if (!geometry || !geometry.coordinates) return [];

  if (geometry.type === "Polygon") {
    const coords = geometry.coordinates as number[][][];
    return coords.length > 0 ? [coords[0]] : [];
  }

  if (geometry.type === "MultiPolygon") {
    const polys = geometry.coordinates as number[][][][];
    const rings: number[][][] = [];
    for (const poly of polys) {
      if (Array.isArray(poly) && poly.length > 0) {
        rings.push(poly[0]);
      }
    }
    return rings;
  }

  return [];
}

function computeRingCentroid(ring: number[][]): LngLatPoint | null {
  if (!Array.isArray(ring) || ring.length === 0) return null;

  let sumLon = 0;
  let sumLat = 0;
  let count = 0;

  for (const pt of ring) {
    if (Array.isArray(pt) && pt.length >= 2) {
      const lon = Number(pt[0]);
      const lat = Number(pt[1]);
      if (Number.isFinite(lon) && Number.isFinite(lat)) {
        sumLon += lon;
        sumLat += lat;
        count += 1;
      }
    }
  }

  if (count === 0) return null;
  return {
    longitude: Number((sumLon / count).toFixed(6)),
    latitude: Number((sumLat / count).toFixed(6)),
  };
}

export async function loadGeoJsonCentroids(
  geoJsonUrl = "/geo/brMunicipalitiesSimplified.json"
): Promise<Map<string, LngLatPoint>> {
  if (collectionLoaded && centroidCache.size > 0) {
    return centroidCache;
  }

  const res = await fetch(geoJsonUrl);
  if (!res.ok) {
    return centroidCache;
  }

  const data = (await res.json()) as GeoJsonCollectionLike;
  for (const feature of data.features ?? []) {
    const props = feature.properties ?? {};
    const code = String(props.ibge_code ?? props.CD_MUN ?? "").trim();
    if (!code) continue;

    const rings = collectOuterRings(feature.geometry);
    if (rings.length === 0) continue;

    // Usa o anel com maior número de pontos (normalmente o polígono principal)
    const largestRing = rings.reduce((best, curr) =>
      curr.length > best.length ? curr : best
    );
    const point = computeRingCentroid(largestRing);
    if (point) {
      centroidCache.set(code, point);
    }
  }

  collectionLoaded = true;
  return centroidCache;
}

export async function getMunicipalityCentroid(
  ibgeCode: string,
  fallbackCoords?: { latitude: number | null; longitude: number | null }
): Promise<LngLatPoint | null> {
  const cleanCode = String(ibgeCode).trim();
  const map = await loadGeoJsonCentroids();
  const fromGeo = map.get(cleanCode);
  if (fromGeo) return fromGeo;

  if (
    fallbackCoords?.latitude !== null &&
    fallbackCoords?.latitude !== undefined &&
    fallbackCoords?.longitude !== null &&
    fallbackCoords?.longitude !== undefined
  ) {
    return {
      latitude: Number(fallbackCoords.latitude),
      longitude: Number(fallbackCoords.longitude),
    };
  }

  return null;
}