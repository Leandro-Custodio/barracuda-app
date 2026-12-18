import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  StopsGuideClient,
  type StopGuideRow,
} from "../../app/components/stops/StopsGuideClient";

const stops: StopGuideRow[] = [
  {
    id: "stop-bombinhas",
    trip_visit_id: "visit-1",
    municipality_ibge_code: "4202453",
    category: "camping",
    name: "Camping Mar Azul",
    notes: "Entrada fácil para motorhome",
    rating: 5,
    latitude: -27.15,
    longitude: -48.49,
    has_water: true,
    has_electricity: true,
    rv_friendly: true,
    has_restrooms: true,
    has_dump_station: false,
    instagram_url: null,
    created_at: "2026-12-18T10:00:00.000Z",
    municipality_name: "Bombinhas",
    municipality_uf: "SC",
  },
  {
    id: "stop-gramado",
    trip_visit_id: "visit-2",
    municipality_ibge_code: "4309100",
    category: "gastronomia",
    name: "Café da Serra",
    notes: "Café da manhã na estrada",
    rating: 3,
    latitude: -29.37,
    longitude: -50.88,
    has_water: false,
    has_electricity: false,
    rv_friendly: false,
    has_restrooms: true,
    has_dump_station: false,
    instagram_url: null,
    created_at: "2026-12-18T10:00:00.000Z",
    municipality_name: "Gramado",
    municipality_uf: "RS",
  },
];

describe("StopsGuideClient integration", () => {
  it("filters by municipality and motorhome amenities and provides navigation links", async () => {
    const user = userEvent.setup();
    render(<StopsGuideClient stops={stops} />);

    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por município" }), "Bombinhas - SC");
    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por estrutura" }), "water");

    expect(screen.getByRole("heading", { name: "Camping Mar Azul" })).not.toBeNull();
    expect(screen.queryByRole("heading", { name: "Café da Serra" })).toBeNull();
    const mapsLink = screen.getByRole("link", { name: "Abrir no Google Maps" });
    const wazeLink = screen.getByRole("link", { name: "Abrir no Waze" });
    expect(new URL(mapsLink.getAttribute("href")!).searchParams.get("query")).toContain("-27.15,-48.49");
    expect(wazeLink.getAttribute("href")).toContain("ll=-27.15,-48.49&navigate=yes");
  });

  it("filters locations by text and minimum rating, and reports when no result matches", async () => {
    const user = userEvent.setup();
    render(<StopsGuideClient stops={stops} />);

    await user.type(screen.getByPlaceholderText("Buscar camping, posto, cidade ou dica..."), "entrada fácil");
    await user.selectOptions(screen.getByLabelText("Nota mínima:"), "4");
    expect(screen.getByRole("heading", { name: "Camping Mar Azul" })).not.toBeNull();
    expect(screen.queryByRole("heading", { name: "Café da Serra" })).toBeNull();

    await user.clear(screen.getByPlaceholderText("Buscar camping, posto, cidade ou dica..."));
    await user.selectOptions(screen.getByLabelText("Nota mínima:"), "5");
    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por estrutura" }), "dump");
    expect(await screen.findByText("Nenhum ponto de parada encontrado com esses filtros.")).not.toBeNull();
  });
});
