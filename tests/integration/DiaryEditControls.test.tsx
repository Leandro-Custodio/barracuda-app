import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SetTripCoverButton,
  StopEditControl,
  TripEditControl,
  VisitEditControl,
} from "../../app/components/trips/DiaryEditControls";
import type { StopPoint, Trip, TripVisit } from "../../app/types/database";
import { createSupabaseMock } from "../helpers/supabaseMock";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  routerRefresh: vi.fn(),
  deleteTripWithMedia: vi.fn(),
  deleteVisitWithMedia: vi.fn(),
  deleteStopWithMedia: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mocks.routerRefresh }) }));
vi.mock("../../app/lib/supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("../../app/services/diaryService", () => ({
  deleteTripWithMedia: mocks.deleteTripWithMedia,
  deleteVisitWithMedia: mocks.deleteVisitWithMedia,
  deleteStopWithMedia: mocks.deleteStopWithMedia,
}));

const trip: Trip = {
  id: "trip-1",
  title: "Costa Catarinense",
  summary: "Viagem em família",
  start_date: "2026-12-18",
  end_date: null,
  origin_ibge_code: "4216206",
  cover_photo_url: null,
  odometer_km: 1200,
  instagram_url: null,
  created_at: "2026-12-18T10:00:00.000Z",
  updated_at: "2026-12-18T10:00:00.000Z",
};

const visit: TripVisit = {
  id: "visit-1",
  trip_id: trip.id,
  municipality_ibge_code: "4203501",
  visit_order: 1,
  visited_at: "2026-12-18",
  nights_stayed: 1,
  diary_title: "Chegada na praia",
  diary_notes: "Tudo certo",
  custom_color: null,
  created_at: "2026-12-18T10:00:00.000Z",
};

const stop: StopPoint = {
  id: "stop-1",
  trip_visit_id: visit.id,
  municipality_ibge_code: visit.municipality_ibge_code,
  category: "pernoite",
  name: "Posto do Trevo",
  notes: null,
  rating: 4,
  latitude: -27.09,
  longitude: -48.61,
  has_water: false,
  has_electricity: true,
  rv_friendly: true,
  has_restrooms: true,
  has_dump_station: false,
  instagram_url: null,
  created_at: "2026-12-18T10:00:00.000Z",
};

describe("diary editing controls integration", () => {
  beforeEach(() => {
    mocks.createClient.mockReset();
    mocks.routerRefresh.mockReset();
    mocks.deleteTripWithMedia.mockReset().mockResolvedValue(true);
    mocks.deleteVisitWithMedia.mockReset().mockResolvedValue(true);
    mocks.deleteStopWithMedia.mockReset().mockResolvedValue(true);
  });

  it("updates trip fields and refreshes the diary", async () => {
    const user = userEvent.setup();
    const db = createSupabaseMock({ tables: { trips: { awaited: { data: null, error: null } } } });
    mocks.createClient.mockReturnValue(db.client);
    render(<TripEditControl trip={trip} photos={[]} isAuthenticated />);

    await user.click(screen.getByRole("button", { name: "Editar viagem" }));
    await user.clear(screen.getByRole("textbox", { name: "Nome da viagem" }));
    await user.type(screen.getByRole("textbox", { name: "Nome da viagem" }), "Litoral e Serra");
    await user.clear(screen.getByRole("spinbutton", { name: "Quilometragem" }));
    await user.type(screen.getByRole("spinbutton", { name: "Quilometragem" }), "1450");
    await user.click(screen.getByRole("button", { name: "Salvar viagem" }));

    await waitFor(() => expect(mocks.routerRefresh).toHaveBeenCalledOnce());
    expect(db.calls.find((call) => call.table === "trips" && call.operation === "update")?.args[0]).toMatchObject({
      title: "Litoral e Serra",
      odometer_km: 1450,
      summary: "Viagem em família",
      end_date: null,
    });
    expect(db.calls.find((call) => call.table === "trips" && call.operation === "eq")?.args).toEqual([
      "id",
      trip.id,
    ]);
  });

  it("updates a visit's date, overnight count, and diary text", async () => {
    const user = userEvent.setup();
    const db = createSupabaseMock({ tables: { trip_visits: { awaited: { data: null, error: null } } } });
    mocks.createClient.mockReturnValue(db.client);
    render(
      <VisitEditControl
        visit={visit}
        photos={[]}
        municipalityName="Itapema"
        municipalityUf="SC"
        isAuthenticated
      />
    );

    await user.click(screen.getByRole("button", { name: "Editar passagem" }));
    await user.clear(screen.getByRole("spinbutton", { name: "Noites dormidas" }));
    await user.type(screen.getByRole("spinbutton", { name: "Noites dormidas" }), "2");
    await user.clear(screen.getByRole("textbox", { name: "Título do relato" }));
    await user.type(screen.getByRole("textbox", { name: "Título do relato" }), "Noite tranquila");
    await user.click(screen.getByRole("button", { name: "Salvar passagem" }));

    await waitFor(() => expect(mocks.routerRefresh).toHaveBeenCalledOnce());
    expect(db.calls.find((call) => call.table === "trip_visits" && call.operation === "update")?.args[0]).toMatchObject({
      visited_at: visit.visited_at,
      nights_stayed: 2,
      municipality_ibge_code: visit.municipality_ibge_code,
      diary_title: "Noite tranquila",
      diary_notes: "Tudo certo",
    });
  });

  it("updates a stop's name, coordinates, and amenity checklist", async () => {
    const user = userEvent.setup();
    const db = createSupabaseMock({ tables: { stop_points: { awaited: { data: null, error: null } } } });
    mocks.createClient.mockReturnValue(db.client);
    render(<StopEditControl stop={stop} photos={[]} isAuthenticated />);

    await user.click(screen.getByRole("button", { name: "Editar parada" }));
    await user.clear(screen.getByRole("textbox", { name: "Nome da parada" }));
    await user.type(screen.getByRole("textbox", { name: "Nome da parada" }), "Camping do Lago");
    await user.clear(screen.getByRole("spinbutton", { name: "Latitude" }));
    await user.type(screen.getByRole("spinbutton", { name: "Latitude" }), "-27.5");
    await user.click(screen.getByRole("checkbox", { name: "Água" }));
    await user.click(screen.getByRole("button", { name: "Salvar parada" }));

    await waitFor(() => expect(mocks.routerRefresh).toHaveBeenCalledOnce());
    expect(db.calls.find((call) => call.table === "stop_points" && call.operation === "update")?.args[0]).toMatchObject({
      name: "Camping do Lago",
      latitude: -27.5,
      longitude: stop.longitude,
      has_water: true,
      has_electricity: true,
      rv_friendly: true,
    });
  });

  it("sets a photo as the trip cover", async () => {
    const user = userEvent.setup();
    const db = createSupabaseMock({ tables: { trips: { awaited: { data: null, error: null } } } });
    mocks.createClient.mockReturnValue(db.client);
    render(<SetTripCoverButton tripId={trip.id} photoUrl="barracuda/trips/trip-1/photo.jpg" isAuthenticated />);

    await user.click(screen.getByRole("button", { name: "Definir como capa da viagem" }));

    await waitFor(() => expect(mocks.routerRefresh).toHaveBeenCalledOnce());
    expect(db.calls.find((call) => call.table === "trips" && call.operation === "update")?.args[0]).toEqual({
      cover_photo_url: "barracuda/trips/trip-1/photo.jpg",
    });
  });

  it("hides all diary edit controls from visitors", () => {
    const { container } = render(<TripEditControl trip={trip} photos={[]} isAuthenticated={false} />);
    expect(container.firstChild).toBeNull();
  });
});
