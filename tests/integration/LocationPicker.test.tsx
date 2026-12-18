import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LocationPicker } from "../../app/components/forms/LocationPicker";
import type { Municipality } from "../../app/types/database";

const mocks = vi.hoisted(() => ({
  getCurrentCoordinates: vi.fn(),
  findMunicipalityAtCoordinates: vi.fn(),
  createClient: vi.fn(),
}));

vi.mock("../../app/lib/geoCentroids", () => ({
  getCurrentCoordinates: mocks.getCurrentCoordinates,
  findMunicipalityAtCoordinates: mocks.findMunicipalityAtCoordinates,
}));

vi.mock("../../app/lib/supabase/client", () => ({ createClient: mocks.createClient }));

const municipality: Municipality = {
  ibge_code: "4203501",
  name: "Itapema",
  uf: "SC",
  region: "Sul",
  latitude: -27.09,
  longitude: -48.61,
  is_home_base: false,
};

describe("LocationPicker integration", () => {
  beforeEach(() => {
    mocks.getCurrentCoordinates.mockReset();
    mocks.findMunicipalityAtCoordinates.mockReset();
    mocks.createClient.mockReset();
  });

  it("resolves GPS coordinates to a municipality and asks the user to confirm it", async () => {
    const user = userEvent.setup();
    const onLocated = vi.fn();
    const coordinates = { latitude: -27.09, longitude: -48.61 };
    mocks.getCurrentCoordinates.mockResolvedValue(coordinates);
    mocks.findMunicipalityAtCoordinates.mockResolvedValue(municipality.ibge_code);

    render(<LocationPicker municipalities={[municipality]} onLocated={onLocated} />);
    await user.click(screen.getByRole("button", { name: "Usar localização atual" }));

    expect(onLocated).toHaveBeenCalledWith({ municipality, coordinates });
    expect((await screen.findByRole("status")).textContent).toContain(
      "Itapema - SC encontrado. Confira antes de salvar."
    );
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("keeps manual city selection available when GPS cannot identify a municipality", async () => {
    const user = userEvent.setup();
    const onLocated = vi.fn();
    mocks.getCurrentCoordinates.mockResolvedValue({ latitude: -27.09, longitude: -48.61 });
    mocks.findMunicipalityAtCoordinates.mockResolvedValue(null);

    render(<LocationPicker municipalities={[municipality]} onLocated={onLocated} />);
    await user.click(screen.getByRole("button", { name: "Usar localização atual" }));

    expect((await screen.findByRole("status")).textContent).toContain(
      "Não encontrei um município nesta posição. Você pode escolher a cidade manualmente."
    );
    expect(onLocated).not.toHaveBeenCalled();
  });

  it("shows the GPS denial guidance and remains usable", async () => {
    const user = userEvent.setup();
    mocks.getCurrentCoordinates.mockRejectedValue(
      new Error("A permissão de localização foi negada. Você ainda pode escolher a cidade manualmente.")
    );

    render(<LocationPicker municipalities={[municipality]} onLocated={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Usar localização atual" }));

    expect((await screen.findByRole("status")).textContent).toContain("escolher a cidade manualmente");
    expect(screen.getByRole("button", { name: "Usar localização atual" }).hasAttribute("disabled")).toBe(false);
  });
});
