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
let geoJsonPromise: Promise<GeoJsonCollectionLike | null> | null = null;

async function loadGeoJson(
  geoJsonUrl = "/geo/brMunicipalitiesSimplified.json"
): Promise<GeoJsonCollectionLike | null> {
  if (!geoJsonPromise) {
    geoJsonPromise = fetch(geoJsonUrl)
      .then(async (res) => (res.ok ? ((await res.json()) as GeoJsonCollectionLike) : null))
      .catch(() => null);
  }
  return geoJsonPromise;
}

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

  const data = await loadGeoJson(geoJsonUrl);
  if (!data) {
    return centroidCache;
  }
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

function pointInRing(longitude: number, latitude: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects =
      yi > latitude !== yj > latitude &&
      longitude < ((xj - xi) * (latitude - yi)) / (yj - yi || Number.EPSILON) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInPolygonCoordinates(
  longitude: number,
  latitude: number,
  polygon: number[][][]
): boolean {
  const [outerRing, ...holes] = polygon;
  return Boolean(
    outerRing &&
      pointInRing(longitude, latitude, outerRing) &&
      !holes.some((hole) => pointInRing(longitude, latitude, hole))
  );
}

export async function findMunicipalityAtCoordinates(
  latitude: number,
  longitude: number
): Promise<string | null> {
  const collection = await loadGeoJson();
  if (!collection) return null;

  for (const feature of collection.features ?? []) {
    const code = String(feature.properties?.ibge_code ?? feature.properties?.CD_MUN ?? "").trim();
    const geometry = feature.geometry;
    if (!code || !geometry?.coordinates) continue;

    const polygons =
      geometry.type === "Polygon"
        ? [geometry.coordinates as number[][][]]
        : geometry.type === "MultiPolygon"
          ? (geometry.coordinates as number[][][][])
          : [];

    if (polygons.some((polygon) => pointInPolygonCoordinates(longitude, latitude, polygon))) {
      return code;
    }
  }
  return null;
}

export function getCurrentCoordinates(): Promise<LngLatPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Este dispositivo não disponibiliza localização pelo navegador."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "A permissão de localização foi negada. Você ainda pode escolher a cidade manualmente."
            : error.code === error.TIMEOUT
              ? "A localização demorou para responder. Tente novamente ou escolha a cidade manualmente."
              : "Não foi possível obter sua localização. Escolha a cidade manualmente.";
        reject(new Error(message));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
    );
  });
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
