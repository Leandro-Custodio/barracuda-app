import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BarracudaMapSummary,
  MapPayload,
  MapStopPointPin,
  MunicipalityDetailsPayload,
  MunicipalityMapStat,
  MunicipalityVisitDetail,
  Photo,
  StopPoint,
  TripVisit,
} from "../types/database";

interface StopPointRowWithRelations extends StopPoint {
  municipalities: {
    name: string;
    uf: string;
  } | null;
  trip_visits: {
    visited_at: string;
    trips: {
      id: string;
      title: string;
    } | null;
  } | null;
}

interface TripVisitRowWithTrip extends TripVisit {
  trips: {
    id: string;
    title: string;
    start_date: string;
    end_date: string | null;
  } | null;
}

/**
 * Busca estatísticas agregadas de municípios, pinos de parada e resumo geral para o mapa.
 */
export async function getMapPayload(
  supabase: SupabaseClient
): Promise<MapPayload> {
  const [statsRes, stopsRes, tripsCountRes] = await Promise.all([
    supabase
      .from("municipality_map_stats")
      .select("*")
      .order("visit_count", { ascending: false }),

    supabase
      .from("stop_points")
      .select(`
        *,
        municipalities (name, uf),
        trip_visits (
          visited_at,
          trips (id, title)
        )
      `)
      .not("latitude", "is", null)
      .not("longitude", "is", null)
      .order("created_at", { ascending: false }),

    supabase.from("trips").select("id", { count: "exact", head: true }),
  ]);

  if (statsRes.error) {
    throw new Error(`Erro ao carregar estatísticas do mapa: ${statsRes.error.message}`);
  }
  if (stopsRes.error) {
    throw new Error(`Erro ao carregar pontos de parada: ${stopsRes.error.message}`);
  }
  if (tripsCountRes.error) {
    throw new Error(`Erro ao contar viagens: ${tripsCountRes.error.message}`);
  }

  const allStats = (statsRes.data ?? []) as MunicipalityMapStat[];
  const statsByIbge: Record<string, MunicipalityMapStat> = {};
  const visitedList: MunicipalityMapStat[] = [];

  let homeBase: MunicipalityMapStat | null = null;
  let totalVisitsCount = 0;
  let totalNightsCount = 0;
  const visitedUfs = new Set<string>();

  for (const item of allStats) {
    statsByIbge[item.ibge_code] = item;

    if (item.is_home_base) {
      homeBase = item;
    }

    if (item.visit_count > 0) {
      visitedList.push(item);
      visitedUfs.add(item.uf);
      totalVisitsCount += item.visit_count;
      totalNightsCount += item.total_nights;
    }
  }

  const rawStops = (stopsRes.data ?? []) as unknown as StopPointRowWithRelations[];
  const stopPoints: MapStopPointPin[] = rawStops.map((stop) => ({
    id: stop.id,
    trip_visit_id: stop.trip_visit_id,
    municipality_ibge_code: stop.municipality_ibge_code,
    category: stop.category,
    name: stop.name,
    notes: stop.notes,
    rating: stop.rating,
    latitude: stop.latitude,
    longitude: stop.longitude,
    has_water: stop.has_water,
    has_electricity: stop.has_electricity,
    rv_friendly: stop.rv_friendly,
    has_restrooms: stop.has_restrooms,
    has_dump_station: stop.has_dump_station,
    instagram_url: stop.instagram_url,
    created_at: stop.created_at,
    municipality_name: stop.municipalities?.name ?? "",
    municipality_uf: stop.municipalities?.uf ?? "",
    trip_id: stop.trip_visits?.trips?.id ?? "",
    trip_title: stop.trip_visits?.trips?.title ?? "Viagem sem título",
    visited_at: stop.trip_visits?.visited_at ?? "",
  }));

  const summary: BarracudaMapSummary = {
    visitedMunicipalitiesCount: visitedList.length,
    visitedStatesCount: visitedUfs.size,
    totalVisitsCount,
    totalTripsCount: tripsCountRes.count ?? 0,
    totalNightsCount,
    totalStopPointsCount: stopPoints.length,
    homeBase,
  };

  return {
    statsByIbge,
    visitedList,
    stopPoints,
    summary,
  };
}

/**
 * Busca os detalhes completos de um município ao clicar nele no mapa:
 * histórico de visitas (mesmo quando repetidas), paradas e fotos.
 */
export async function getMunicipalityDetails(
  supabase: SupabaseClient,
  ibgeCode: string
): Promise<MunicipalityDetailsPayload | null> {
  const normalizedCode = ibgeCode.trim();

  const { data: statData, error: statError } = await supabase
    .from("municipality_map_stats")
    .select("*")
    .eq("ibge_code", normalizedCode)
    .maybeSingle();

  if (statError) {
    throw new Error(`Erro ao buscar município ${normalizedCode}: ${statError.message}`);
  }

  if (!statData) {
    return null;
  }

  const stats = statData as MunicipalityMapStat;

  const { data: visitsData, error: visitsError } = await supabase
    .from("trip_visits")
    .select(`
      *,
      trips (id, title, start_date, end_date)
    `)
    .eq("municipality_ibge_code", normalizedCode)
    .order("visited_at", { ascending: false })
    .order("created_at", { ascending: false });

  if (visitsError) {
    throw new Error(`Erro ao buscar visitas do município: ${visitsError.message}`);
  }

  const rawVisits = (visitsData ?? []) as unknown as TripVisitRowWithTrip[];
  const visitIds = rawVisits.map((v) => v.id);

  let stops: StopPoint[] = [];
  let photos: Photo[] = [];

  if (visitIds.length > 0) {
    const [stopsRes, photosRes] = await Promise.all([
      supabase
        .from("stop_points")
        .select("*")
        .in("trip_visit_id", visitIds)
        .order("created_at", { ascending: false }),

      supabase
        .from("photos")
        .select("*")
        .in("trip_visit_id", visitIds)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    if (stopsRes.error) {
      throw new Error(`Erro ao buscar paradas do município: ${stopsRes.error.message}`);
    }
    if (photosRes.error) {
      throw new Error(`Erro ao buscar fotos do município: ${photosRes.error.message}`);
    }

    stops = (stopsRes.data ?? []) as StopPoint[];
    photos = (photosRes.data ?? []) as Photo[];
  }

  const stopsByVisitId = new Map<string, StopPoint[]>();
  for (const stop of stops) {
    const list = stopsByVisitId.get(stop.trip_visit_id) ?? [];
    list.push(stop);
    stopsByVisitId.set(stop.trip_visit_id, list);
  }

  const photosByVisitId = new Map<string, Photo[]>();
  for (const photo of photos) {
    const list = photosByVisitId.get(photo.trip_visit_id) ?? [];
    list.push(photo);
    photosByVisitId.set(photo.trip_visit_id, list);
  }

  const visits: MunicipalityVisitDetail[] = rawVisits.map((visit) => ({
    id: visit.id,
    trip_id: visit.trip_id,
    municipality_ibge_code: visit.municipality_ibge_code,
    visit_order: visit.visit_order,
    visited_at: visit.visited_at,
    nights_stayed: visit.nights_stayed,
    diary_title: visit.diary_title,
    diary_notes: visit.diary_notes,
    custom_color: visit.custom_color,
    created_at: visit.created_at,
    trip_title: visit.trips?.title ?? "Viagem sem título",
    trip_start_date: visit.trips?.start_date ?? visit.visited_at,
    trip_end_date: visit.trips?.end_date ?? null,
    stop_points: stopsByVisitId.get(visit.id) ?? [],
    photos: photosByVisitId.get(visit.id) ?? [],
  }));

  return {
    stats,
    visits,
    stopPoints: stops,
    photos,
  };
}
