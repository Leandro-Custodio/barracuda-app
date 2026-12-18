import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FullLogForm } from "../../app/components/forms/FullLogForm";
import type { Municipality } from "../../app/types/database";
import { createSupabaseMock } from "../helpers/supabaseMock";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  createTrip: vi.fn(),
  addTripVisit: vi.fn(),
  uploadVisitPhoto: vi.fn(),
  getMunicipalityCentroid: vi.fn(),
  getCurrentCoordinates: vi.fn(),
  findMunicipalityAtCoordinates: vi.fn(),
  routerPush: vi.fn(),
  routerRefresh: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.routerPush, refresh: mocks.routerRefresh }),
}));
vi.mock("../../app/lib/supabase/client", () => ({ createClient: mocks.createClient }));
vi.mock("../../app/services/tripsService", () => ({
  createTrip: mocks.createTrip,
  addTripVisit: mocks.addTripVisit,
}));
vi.mock("../../app/services/storageService", () => ({ uploadVisitPhoto: mocks.uploadVisitPhoto }));
vi.mock("../../app/lib/geoCentroids", () => ({
  getMunicipalityCentroid: mocks.getMunicipalityCentroid,
  getCurrentCoordinates: mocks.getCurrentCoordinates,
  findMunicipalityAtCoordinates: mocks.findMunicipalityAtCoordinates,
}));

const city: Municipality = {
  ibge_code: "4203501",
  name: "Itapema",
  uf: "SC",
  region: "Sul",
  latitude: -27.09,
  longitude: -48.61,
  is_home_base: false,
};

describe("FullLogForm integration", () => {
  beforeEach(() => {
    mocks.createClient.mockReset();
    mocks.createTrip.mockReset().mockResolvedValue({ id: "trip-new" });
    mocks.addTripVisit.mockReset().mockResolvedValue({ id: "visit-new" });
    mocks.uploadVisitPhoto.mockReset();
    mocks.getMunicipalityCentroid.mockReset().mockResolvedValue({ latitude: -27, longitude: -48 });
    mocks.getCurrentCoordinates.mockReset().mockResolvedValue({ latitude: -27.333, longitude: -48.777 });
    mocks.findMunicipalityAtCoordinates.mockReset().mockResolvedValue(city.ibge_code);
    mocks.routerPush.mockReset();
    mocks.routerRefresh.mockReset();
  });

  it("creates a trip, confirms the city, saves the exact GPS stop coordinates and clears its draft", async () => {
    const user = userEvent.setup();
    const supabase = createSupabaseMock({
      tables: { municipalities: { maybeSingle: { data: city, error: null } } },
    });
    mocks.createClient.mockReturnValue(supabase.client);
    render(<FullLogForm municipalities={[city]} existingTrips={[]} isAuthenticated />);

    await user.type(
      screen.getByPlaceholderText("Ex.: Roteiro Litoral SC & Serra Gaúcha"),
      "Rota da Família"
    );
    await user.click(screen.getByRole("button", { name: "Itapema - SC" }));
    await user.click(screen.getByRole("button", { name: "Usar GPS neste ponto" }));
    await user.type(screen.getByPlaceholderText("Ex.: Camping Canto Grande"), "Camping do Lago");
    await user.click(screen.getByRole("checkbox", { name: "Água" }));
    await user.type(
      screen.getAllByPlaceholderText("https://www.instagram.com/p/...")[0],
      "https://www.instagram.com/p/rota-familia"
    );
    await user.click(screen.getByRole("button", { name: "Salvar Viagem, Fotos e Colorir Mapa" }));

    await waitFor(() => expect(mocks.addTripVisit).toHaveBeenCalledOnce());
    expect(mocks.createTrip).toHaveBeenCalledWith(
      supabase.client,
      expect.objectContaining({
        title: "Rota da Família",
        start_date: expect.any(String),
        instagram_url: "https://www.instagram.com/p/rota-familia",
      })
    );
    expect(mocks.addTripVisit).toHaveBeenCalledWith(
      supabase.client,
      expect.objectContaining({
        trip_id: "trip-new",
        municipality_ibge_code: city.ibge_code,
        stop_points: [
          expect.objectContaining({
            name: "Camping do Lago",
            latitude: -27.333,
            longitude: -48.777,
            has_water: true,
          }),
        ],
      })
    );
    expect(mocks.routerPush).toHaveBeenCalledWith("/viagens");
    expect(mocks.routerRefresh).toHaveBeenCalledOnce();
    expect(localStorage.getItem("barracuda-full-log-draft-v1")).toBeNull();
  });
});
