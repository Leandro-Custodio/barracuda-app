import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  TripDiaryFilterBar,
  TripDiaryFilterItem,
} from "../../app/components/trips/TripDiaryFilters";

const trips = [
  {
    id: "trip-sc",
    title: "Litoral de Santa Catarina",
    start_date: "2024-12-20",
    visits: [{ visited_at: "2024-12-22", uf: "SC" }],
  },
  {
    id: "trip-rs",
    title: "Serra Gaúcha",
    start_date: "2025-01-10",
    visits: [{ visited_at: "2025-01-12", uf: "RS" }],
  },
];

function renderDiary() {
  return render(
    <TripDiaryFilterBar trips={trips}>
      {trips.map((trip) => (
        <TripDiaryFilterItem key={trip.id} meta={trip}>
          <article aria-label={trip.title}>{trip.title}</article>
        </TripDiaryFilterItem>
      ))}
    </TripDiaryFilterBar>
  );
}

describe("TripDiaryFilters integration", () => {
  it("filters diary entries by state and year together", async () => {
    const user = userEvent.setup();
    renderDiary();

    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por estado" }), "RS");
    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por ano" }), "2025");

    expect(screen.getByRole("article", { name: "Serra Gaúcha" })).not.toBeNull();
    expect(screen.queryByRole("article", { name: "Litoral de Santa Catarina" })).toBeNull();
    expect(screen.queryByText("Nenhuma viagem encontrada com esses filtros.")).toBeNull();
  });

  it("filters by selected trip and announces an empty result", async () => {
    const user = userEvent.setup();
    renderDiary();

    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por viagem" }), "trip-sc");
    expect(screen.getByRole("article", { name: "Litoral de Santa Catarina" })).not.toBeNull();
    expect(screen.queryByRole("article", { name: "Serra Gaúcha" })).toBeNull();

    await user.selectOptions(screen.getByRole("combobox", { name: "Filtrar por estado" }), "RS");
    expect(screen.queryByRole("article", { name: "Litoral de Santa Catarina" })).toBeNull();
    expect(await screen.findByText("Nenhuma viagem encontrada com esses filtros.")).not.toBeNull();
  });
});
