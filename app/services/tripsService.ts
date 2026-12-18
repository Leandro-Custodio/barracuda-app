import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Municipality,
  StopPoint,
  StopPointCategory,
  Trip,
  TripVisit,
} from "../types/database";

export interface CreateTripInput {
  title: string;
  summary?: string | null;
  start_date: string;
  end_date?: string | null;
  origin_ibge_code?: string | null;
  odometer_km?: number | null;
  instagram_url?: string | null;
}

export interface CreateStopPointInput {
  category: StopPointCategory;
  name: string;
  notes?: string | null;
  rating?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  has_water?: boolean;
  has_electricity?: boolean;
  rv_friendly?: boolean;
  has_restrooms?: boolean;
  has_dump_station?: boolean;
  instagram_url?: string | null;
}

export interface CreateTripVisitInput {
  trip_id: string;
  municipality_ibge_code: string;
  visited_at: string;
  nights_stayed?: number;
  diary_title?: string | null;
  diary_notes?: string | null;
  custom_color?: string | null;
  visit_order?: number;
  stop_points?: CreateStopPointInput[];
}

export interface TripWithVisits extends Trip {
  visits: Array<
    TripVisit & {
      municipality: Pick<Municipality, "ibge_code" | "name" | "uf"> | null;
      stop_points: StopPoint[];
    }
  >;
}

/**
 * Busca municípios para autocomplete nos formulários (ex.: Bombinhas, Pomerode, SFS)
 */
export async function searchMunicipalities(
  supabase: SupabaseClient,
  query: string,
  limit = 15
): Promise<Municipality[]> {
  const clean = query.trim();

  let req = supabase
    .from("municipalities")
    .select("*")
    .order("is_home_base", { ascending: false })
    .order("name", { ascending: true })
    .limit(limit);

  if (clean.length > 0) {
    req = req.ilike("name", `%${clean}%`);
  }

  const { data, error } = await req;
  if (error) {
    throw new Error(`Erro ao buscar municípios: ${error.message}`);
  }

  return (data ?? []) as Municipality[];
}

/**
 * Lista todas as viagens com suas passagens por cidade e pontos de parada
 */
export async function listTripsWithVisits(
  supabase: SupabaseClient
): Promise<TripWithVisits[]> {
  const { data, error } = await supabase
    .from("trips")
    .select(`
      *,
      trip_visits (
        *,
        municipalities (ibge_code, name, uf),
        stop_points (*)
      )
    `)
    .order("start_date", { ascending: false });

  if (error) {
    throw new Error(`Erro ao listar viagens: ${error.message}`);
  }

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const rawVisits = Array.isArray(row.trip_visits)
      ? (row.trip_visits as Array<Record<string, unknown>>)
      : [];

    const visits = rawVisits
      .map((v) => ({
        ...(v as unknown as TripVisit),
        municipality:
          (v.municipalities as Pick<
            Municipality,
            "ibge_code" | "name" | "uf"
          > | null) ?? null,
        stop_points: Array.isArray(v.stop_points)
          ? (v.stop_points as StopPoint[])
          : [],
      }))
      .sort((a, b) => a.visit_order - b.visit_order);

    return {
      ...(row as unknown as Trip),
      visits,
    };
  });
}

/**
 * Cria uma nova viagem (padrão de origem em SFS se não informado)
 */
export async function createTrip(
  supabase: SupabaseClient,
  input: CreateTripInput
): Promise<Trip> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Você precisa estar logado para criar uma viagem.");
  }
  const { data, error } = await supabase
    .from("trips")
    .insert({
      title: input.title.trim(),
      summary: input.summary?.trim() || null,
      start_date: input.start_date,
      end_date: input.end_date || null,
      origin_ibge_code: input.origin_ibge_code ?? "4216206",
      odometer_km: input.odometer_km ?? null,
      instagram_url: input.instagram_url ?? null,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Erro ao criar viagem: ${error.message}`);
  }

  return data as Trip;
}

/**
 * Registra uma passagem em um município dentro de uma viagem (permite cidades repetidas)
 * e opcionalmente já salva os pontos de parada do motorhome.
 */
export async function addTripVisit(
  supabase: SupabaseClient,
  input: CreateTripVisitInput
): Promise<TripVisit> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Você precisa estar logado para criar uma viagem.");
  }
  let nextOrder = input.visit_order;

  if (!nextOrder) {
    const { data: lastVisit } = await supabase
      .from("trip_visits")
      .select("visit_order")
      .eq("trip_id", input.trip_id)
      .order("visit_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    nextOrder = (lastVisit?.visit_order ?? 0) + 1;
  }

  const { data: visitData, error: visitError } = await supabase
    .from("trip_visits")
    .insert({
      trip_id: input.trip_id,
      municipality_ibge_code: input.municipality_ibge_code,
      visit_order: nextOrder,
      visited_at: input.visited_at,
      nights_stayed: input.nights_stayed ?? 0,
      diary_title: input.diary_title?.trim() || null,
      diary_notes: input.diary_notes?.trim() || null,
      custom_color: input.custom_color || null,
    })
    .select("*")
    .single();

  if (visitError) {
    throw new Error(`Erro ao registrar passagem na cidade: ${visitError.message}`);
  }

  const createdVisit = visitData as TripVisit;

  if (input.stop_points && input.stop_points.length > 0) {
    const stopsToInsert = input.stop_points.map((stop) => ({
      trip_visit_id: createdVisit.id,
      municipality_ibge_code: input.municipality_ibge_code,
      category: stop.category,
      name: stop.name.trim(),
      notes: stop.notes?.trim() || null,
      rating: stop.rating ?? null,
      latitude: stop.latitude ?? null,
      longitude: stop.longitude ?? null,
      has_water: stop.has_water ?? false,
      has_electricity: stop.has_electricity ?? false,
      rv_friendly: stop.rv_friendly ?? false,
      has_restrooms: stop.has_restrooms ?? false,
      has_dump_station: stop.has_dump_station ?? false,
      instagram_url: stop.instagram_url ?? null,
    }));

    const { error: stopsError } = await supabase
      .from("stop_points")
      .insert(stopsToInsert);

    if (stopsError) {
      throw new Error(`Erro ao salvar pontos de parada: ${stopsError.message}`);
    }
  }

  return createdVisit;
}

/**
 * Adiciona um ponto de parada avulso em uma passagem já existente
 */
export async function addStopPointToVisit(
  supabase: SupabaseClient,
  tripVisitId: string,
  municipalityIbgeCode: string,
  stop: CreateStopPointInput
): Promise<StopPoint> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Você precisa estar logado para criar uma viagem.");
  }
  const { data, error } = await supabase
    .from("stop_points")
    .insert({
      trip_visit_id: tripVisitId,
      municipality_ibge_code: municipalityIbgeCode,
      category: stop.category,
      name: stop.name.trim(),
      notes: stop.notes?.trim() || null,
      rating: stop.rating ?? null,
      latitude: stop.latitude ?? null,
      longitude: stop.longitude ?? null,
      has_water: stop.has_water ?? false,
      has_electricity: stop.has_electricity ?? false,
      rv_friendly: stop.rv_friendly ?? false,
      has_restrooms: stop.has_restrooms ?? false,
      has_dump_station: stop.has_dump_station ?? false,
      instagram_url: stop.instagram_url ?? null,
    })
    .select("*")
    .single();

  if (error) {
    throw new Error(`Erro ao adicionar ponto de parada: ${error.message}`);
  }

  return data as StopPoint;
}
