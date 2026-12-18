import { describe, expect, it } from "vitest";
import { getMapPayload } from "../../app/services/mapService";
import type { MunicipalityMapStat, StopPoint } from "../../app/types/database";
import { createSupabaseMock } from "../helpers/supabaseMock";

const base = {
  region: "Sul",
  latitude: -27,
  longitude: -48,
  last_visited_at: null,
  first_visited_at: null,
  last_visited_year: null,
  custom_color: null,
};

const stats: MunicipalityMapStat[] = [
  {
    ...base,
    ibge_code: "4216206",
    name: "São Francisco do Sul",
    uf: "SC",
    is_home_base: true,
    visit_count: 0,
    total_nights: 0,
  },
  {
    ...base,
    ibge_code: "4202008",
    name: "Balneário Camboriú",
    uf: "SC",
    is_home_base: false,
    visit_count: 2,
    total_nights: 3,
  },
  {
    ...base,
    ibge_code: "4305108",
    name: "Caxias do Sul",
    uf: "RS",
    is_home_base: false,
    visit_count: 1,
    total_nights: 2,
  },
];

const stop: StopPoint = {
  id: "stop-1",
  trip_visit_id: "visit-1",
  municipality_ibge_code: "4202008",
  category: "camping",
  name: "Camping Central",
  notes: null,
  rating: 5,
  latitude: -27.0,
  longitude: -48.6,
  has_water: true,
  has_electricity: true,
  rv_friendly: true,
  has_restrooms: true,
  has_dump_station: false,
  instagram_url: null,
  created_at: "2026-12-18T10:00:00.000Z",
};

describe("map payload integration", () => {
  it("aggregates municipality, state, trip, night, and stop totals for the map", async () => {
    const { client } = createSupabaseMock({
      tables: {
        municipality_map_stats: { awaited: { data: stats, error: null } },
        stop_points: {
          awaited: {
            data: [
              {
                ...stop,
                municipalities: { name: "Balneário Camboriú", uf: "SC" },
                trip_visits: {
                  visited_at: "2026-12-17",
                  trips: { id: "trip-1", title: "Litoral" },
                },
              },
            ],
            error: null,
          },
        },
        trips: { awaited: { data: null, error: null, count: 4 } },
      },
    });

    const payload = await getMapPayload(client);

    expect(payload.summary).toEqual({
      visitedMunicipalitiesCount: 2,
      visitedStatesCount: 2,
      totalVisitsCount: 3,
      totalTripsCount: 4,
      totalNightsCount: 5,
      totalStopPointsCount: 1,
      homeBase: stats[0],
    });
    expect(payload.visitedList.map((municipality) => municipality.ibge_code)).toEqual([
      "4202008",
      "4305108",
    ]);
    expect(payload.stopPoints[0]).toMatchObject({
      municipality_name: "Balneário Camboriú",
      municipality_uf: "SC",
      trip_id: "trip-1",
      trip_title: "Litoral",
      has_water: true,
      rv_friendly: true,
    });
  });
});
