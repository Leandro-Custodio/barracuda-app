import { describe, expect, it } from "vitest";
import {
  addTripVisit,
  createTrip,
  searchMunicipalities,
} from "../../app/services/tripsService";
import type { Trip, TripVisit } from "../../app/types/database";
import { createSupabaseMock } from "../helpers/supabaseMock";

const trip: Trip = {
  id: "trip-1",
  title: "Costa Catarinense",
  summary: null,
  start_date: "2026-12-18",
  end_date: null,
  origin_ibge_code: "4216206",
  cover_photo_url: null,
  odometer_km: null,
  created_at: "2026-12-18T10:00:00.000Z",
  updated_at: "2026-12-18T10:00:00.000Z",
};

const visit: TripVisit = {
  id: "visit-1",
  trip_id: trip.id,
  municipality_ibge_code: "4203501",
  visit_order: 4,
  visited_at: "2026-12-18",
  nights_stayed: 1,
  diary_title: "Camping da praia",
  diary_notes: null,
  custom_color: null,
  created_at: "2026-12-18T10:00:00.000Z",
};

describe("trip services integration with Supabase", () => {
  it("refuses to create a trip when there is no signed-in user", async () => {
    const { client, from } = createSupabaseMock({ user: null });

    await expect(createTrip(client, { title: "Viagem", start_date: "2026-12-18" })).rejects.toThrow(
      "Você precisa estar logado para criar uma viagem."
    );
    expect(from).not.toHaveBeenCalled();
  });

  it("trims trip fields and applies the default home base", async () => {
    const { client, calls } = createSupabaseMock({
      tables: { trips: { single: { data: trip, error: null } } },
    });

    await createTrip(client, {
      title: "  Costa Catarinense  ",
      summary: "  Paradas na praia  ",
      start_date: "2026-12-18",
      end_date: "",
    });

    const insert = calls.find((call) => call.table === "trips" && call.operation === "insert");
    expect(insert?.args[0]).toEqual({
      title: "Costa Catarinense",
      summary: "Paradas na praia",
      start_date: "2026-12-18",
      end_date: null,
      origin_ibge_code: "4216206",
      odometer_km: null,
      instagram_url: null,
    });
  });

  it("assigns the next visit order and saves stop amenities and exact coordinates", async () => {
    const { client, calls } = createSupabaseMock({
      tables: {
        trip_visits: {
          maybeSingle: { data: { visit_order: 3 }, error: null },
          single: { data: visit, error: null },
        },
        stop_points: { awaited: { data: null, error: null } },
      },
    });

    await addTripVisit(client, {
      trip_id: trip.id,
      municipality_ibge_code: "4203501",
      visited_at: "2026-12-18",
      diary_title: "  Camping da praia  ",
      stop_points: [
        {
          category: "camping",
          name: "  Camping Barracuda  ",
          notes: "  Tem sombra  ",
          latitude: -27.09,
          longitude: -48.61,
          has_water: true,
          has_electricity: true,
          rv_friendly: true,
          has_restrooms: true,
          has_dump_station: false,
        },
      ],
    });

    const visitInsert = calls.find((call) => call.table === "trip_visits" && call.operation === "insert");
    const stopInsert = calls.find((call) => call.table === "stop_points" && call.operation === "insert");
    expect(visitInsert?.args[0]).toMatchObject({ trip_id: trip.id, visit_order: 4, diary_title: "Camping da praia" });
    expect(stopInsert?.args[0]).toEqual([
      {
        trip_visit_id: visit.id,
        municipality_ibge_code: "4203501",
        category: "camping",
        name: "Camping Barracuda",
        notes: "Tem sombra",
        rating: null,
        latitude: -27.09,
        longitude: -48.61,
        has_water: true,
        has_electricity: true,
        rv_friendly: true,
        has_restrooms: true,
        has_dump_station: false,
        instagram_url: null,
      },
    ]);
  });

  it("trims municipality search input and uses the requested result limit", async () => {
    const { client, calls } = createSupabaseMock({
      tables: { municipalities: { awaited: { data: [], error: null } } },
    });

    await searchMunicipalities(client, "  Pomerode  ", 7);

    expect(calls.find((call) => call.operation === "ilike")?.args).toEqual(["name", "%Pomerode%"]);
    expect(calls.find((call) => call.operation === "limit")?.args).toEqual([7]);
  });
});
