export type StopPointCategory =
  | "camping"
  | "pernoite"
  | "apoio_agua_luz"
  | "mirante_praia"
  | "gastronomia"
  | "oficina";

export type MapColorMode = "frequency" | "year";

export interface Municipality {
  ibge_code: string;
  name: string;
  uf: string;
  region: string;
  latitude: number;
  longitude: number;
  is_home_base: boolean;
}

export interface Trip {
  id: string;
  title: string;
  summary: string | null;
  start_date: string;
  end_date: string | null;
  origin_ibge_code: string | null;
  cover_photo_url: string | null;
  instagram_url?: string | null;
  odometer_km: number | null;
  created_at: string;
  updated_at: string;
}

export interface TripVisit {
  id: string;
  trip_id: string;
  municipality_ibge_code: string;
  visit_order: number;
  visited_at: string;
  nights_stayed: number;
  diary_title: string | null;
  diary_notes: string | null;
  custom_color: string | null;
  created_at: string;
}

export interface StopPoint {
  id: string;
  trip_visit_id: string;
  municipality_ibge_code: string;
  category: StopPointCategory;
  name: string;
  notes: string | null;
  rating: number | null;
  latitude: number | null;
  longitude: number | null;
  has_water: boolean;
  has_electricity: boolean;
  rv_friendly: boolean;
  has_restrooms: boolean;
  has_dump_station: boolean;
  instagram_url?: string | null;
  created_at: string;
}

export interface Photo {
  id: string;
  trip_visit_id: string;
  stop_point_id: string | null;
  storage_path: string;
  caption: string | null;
  taken_at: string | null;
  sort_order: number;
  created_at: string;
}

/**
 * Retorno direto da view `public.municipality_map_stats`
 * Agrega múltiplas passagens (cidades repetidas) por município.
 */
export interface MunicipalityMapStat extends Municipality {
  visit_count: number;
  total_nights: number;
  first_visited_at: string | null;
  last_visited_at: string | null;
  last_visited_year: number | null;
  custom_color: string | null;
}

/**
 * Pino de parada enriquecido com dados do município e da viagem
 */
export interface MapStopPointPin extends StopPoint {
  municipality_name: string;
  municipality_uf: string;
  trip_id: string;
  trip_title: string;
  visited_at: string;
}

/**
 * Resumo geral do painel do Barracuda no topo do mapa
 */
export interface BarracudaMapSummary {
  visitedMunicipalitiesCount: number;
  visitedStatesCount: number;
  totalVisitsCount: number;
  totalTripsCount: number;
  totalNightsCount: number;
  totalStopPointsCount: number;
  homeBase: MunicipalityMapStat | null;
}

export interface MapPayload {
  statsByIbge: Record<string, MunicipalityMapStat>;
  visitedList: MunicipalityMapStat[];
  stopPoints: MapStopPointPin[];
  summary: BarracudaMapSummary;
}

/**
 * Detalhes completos ao clicar em um município no mapa (ex.: Bombinhas, Pomerode, SFS)
 */
export interface MunicipalityVisitDetail extends TripVisit {
  trip_title: string;
  trip_start_date: string;
  trip_end_date: string | null;
  stop_points: StopPoint[];
  photos: Photo[];
}

export interface MunicipalityDetailsPayload {
  stats: MunicipalityMapStat;
  visits: MunicipalityVisitDetail[];
  stopPoints: StopPoint[];
  photos: Photo[];
}
