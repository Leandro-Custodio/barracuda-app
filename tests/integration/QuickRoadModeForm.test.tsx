import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QuickRoadModeForm } from "../../app/components/forms/QuickRoadModeForm";
import type { Municipality } from "../../app/types/database";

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
const existingTrip = { id: "trip-42", title: "Férias no litoral", start_date: "2026-12-10" };

describe("QuickRoadModeForm integration", () => {
  beforeEach(() => {
    mocks.createClient.mockReset().mockReturnValue({});
    mocks.createTrip.mockReset().mockResolvedValue({ id: "trip-created" });
    mocks.addTripVisit.mockReset().mockResolvedValue({ id: "visit-created" });
    mocks.uploadVisitPhoto.mockReset();
    mocks.getMunicipalityCentroid.mockReset().mockResolvedValue({ latitude: -27.1, longitude: -48.6 });
    mocks.getCurrentCoordinates.mockReset();
    mocks.findMunicipalityAtCoordinates.mockReset();
    mocks.routerPush.mockReset();
    mocks.routerRefresh.mockReset();
  });

  it("saves a road stop into the trip explicitly selected by the user", async () => {
    const user = userEvent.setup();
    render(
      <QuickRoadModeForm
        initialCities={[city]}
        existingTrips={[existingTrip]}
        isAuthenticated
      />
    );

    await user.click(screen.getByRole("button", { name: "Itapema - SC" }));
    await user.type(screen.getByPlaceholderText("Nome do local (ex.: Orla, Camping, Posto...)"), " Camping da Praia ");
    await user.click(screen.getByRole("checkbox", { name: "Água" }));
    await user.selectOptions(screen.getByRole("combobox", { name: /Em qual viagem/ }), existingTrip.id);
    await user.click(screen.getByRole("button", { name: "Registrar Agora" }));

    await waitFor(() => expect(mocks.addTripVisit).toHaveBeenCalledOnce());
    expect(mocks.createTrip).not.toHaveBeenCalled();
    expect(mocks.addTripVisit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        trip_id: existingTrip.id,
        municipality_ibge_code: city.ibge_code,
        stop_points: [
          expect.objectContaining({
            name: "Camping da Praia",
            latitude: -27.1,
            longitude: -48.6,
            has_water: true,
          }),
        ],
      })
    );
    expect(mocks.routerPush).toHaveBeenCalledWith("/viagens");
    expect(mocks.routerRefresh).toHaveBeenCalledOnce();
    expect(localStorage.getItem("barracuda-road-draft-v1")).toBeNull();
  });

  it("creates a new expedition when the user has no prior trips", async () => {
    const user = userEvent.setup();
    render(<QuickRoadModeForm initialCities={[city]} existingTrips={[]} isAuthenticated />);

    await user.click(screen.getByRole("button", { name: "Itapema - SC" }));
    await user.type(screen.getByPlaceholderText("Nome da nova expedição (opcional)"), "Volta pelo litoral");
    await user.click(screen.getByRole("button", { name: "Registrar Agora" }));

    await waitFor(() => expect(mocks.addTripVisit).toHaveBeenCalledOnce());
    expect(mocks.createTrip).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ title: "Volta pelo litoral" })
    );
    expect(mocks.addTripVisit).toHaveBeenCalledWith(
      {},
      expect.objectContaining({ trip_id: "trip-created", municipality_ibge_code: city.ibge_code })
    );
  });

  it("restores a saved road draft and lets the user discard it", async () => {
    const user = userEvent.setup();
    localStorage.setItem(
      "barracuda-road-draft-v1",
      JSON.stringify({
        query: "",
        city,
        stopName: "Camping salvo",
        category: "camping",
        quickNote: "Chegamos bem",
        tripChoice: existingTrip.id,
        amenities: { has_water: true },
      })
    );
    render(
      <QuickRoadModeForm
        initialCities={[city]}
        existingTrips={[existingTrip]}
        isAuthenticated
      />
    );

    expect(await screen.findByText(/Rascunho recuperado neste dispositivo/)).not.toBeNull();
    expect(screen.getByDisplayValue("Camping salvo")).not.toBeNull();
    expect(screen.getByRole("combobox", { name: /Em qual viagem/ })).toHaveProperty("value", existingTrip.id);

    await user.click(screen.getByRole("button", { name: "Descartar rascunho" }));
    expect(localStorage.getItem("barracuda-road-draft-v1")).toBeNull();
    expect(screen.queryByText(/Rascunho recuperado neste dispositivo/)).toBeNull();
  });

  it("keeps write controls hidden from visitors", () => {
    render(<QuickRoadModeForm initialCities={[city]} existingTrips={[]} isAuthenticated={false} />);

    expect(screen.getByRole("link", { name: "Fazer login" }).getAttribute("href")).toBe(
      "/login?next=/na-estrada"
    );
    expect(screen.queryByRole("button", { name: "Registrar Agora" })).toBeNull();
  });
});
