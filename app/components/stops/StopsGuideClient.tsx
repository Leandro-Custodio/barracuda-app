"use client";

import { useMemo, useState } from "react";
import { getGoogleMapsUrl, getWazeUrl } from "../../lib/navigationLinks";
import type { StopPoint, StopPointCategory } from "../../types/database";

export interface StopGuideRow extends StopPoint {
  municipality_name?: string;
  municipality_uf?: string;
  instagram_url?: string | null;
}

interface StopsGuideClientProps {
  stops: StopGuideRow[];
}

const CATEGORY_LABELS: Record<StopPointCategory, string> = {
  camping: "Camping",
  pernoite: "Pernoite",
  apoio_agua_luz: "Água / Luz",
  mirante_praia: "Praia / Mirante",
  gastronomia: "Gastronomia",
  oficina: "Oficina",
};

export function StopsGuideClient({ stops }: StopsGuideClientProps) {
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [minRating, setMinRating] = useState<number>(0);
  const [search, setSearch] = useState("");
  const [municipality, setMunicipality] = useState("all");
  const [amenity, setAmenity] = useState("all");
  const municipalities = useMemo(() => [...new Set(stops.map((stop) =>
    stop.municipality_name && stop.municipality_uf
      ? `${stop.municipality_name} - ${stop.municipality_uf}`
      : stop.municipality_name || stop.municipality_uf || ""
  ).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR")), [stops]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stops.filter((stop) => {
      if (categoryFilter !== "all" && stop.category !== categoryFilter) {
        return false;
      }
      if (minRating > 0 && (stop.rating ?? 0) < minRating) {
        return false;
      }
      const city = stop.municipality_name && stop.municipality_uf
        ? `${stop.municipality_name} - ${stop.municipality_uf}`
        : stop.municipality_name || stop.municipality_uf || "";
      if (municipality !== "all" && city !== municipality) return false;
      if (amenity === "water" && !stop.has_water) return false;
      if (amenity === "electricity" && !stop.has_electricity) return false;
      if (amenity === "rv" && !stop.rv_friendly) return false;
      if (amenity === "restrooms" && !stop.has_restrooms) return false;
      if (amenity === "dump" && !stop.has_dump_station) return false;
      if (q) {
        const hay = `${stop.name} ${stop.notes ?? ""} ${
          stop.municipality_name ?? ""
        } ${stop.municipality_uf ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stops, categoryFilter, minRating, search, municipality, amenity]);

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            placeholder="Buscar camping, posto, cidade ou dica..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 sm:max-w-sm"
          />

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="min-rating" className="font-bold text-slate-700">
              Nota mínima:
            </label>
            <select
              id="min-rating"
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
            >
              <option value={0}>Todas</option>
              <option value={5}>5 estrelas</option>
              <option value={4}>4+ estrelas</option>
              <option value={3}>3+ estrelas</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700">Município
            <select aria-label="Filtrar por município" value={municipality} onChange={(event) => setMunicipality(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
              <option value="all">Todos os municípios</option>{municipalities.map((city) => <option key={city}>{city}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700">Estrutura
            <select aria-label="Filtrar por estrutura" value={amenity} onChange={(event) => setAmenity(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
              <option value="all">Qualquer estrutura</option>
              <option value="water">Água</option><option value="electricity">Energia</option>
              <option value="rv">Adequado para motorhome</option><option value="restrooms">Banheiros</option><option value="dump">Descarte de sanitário</option>
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`rounded-full px-3 py-1 text-xs font-bold transition ${
              categoryFilter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Todas ({stops.length})
          </button>
          {(Object.keys(CATEGORY_LABELS) as StopPointCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                categoryFilter === cat
                  ? "bg-orange-600 text-white"
                  : "border border-orange-200 bg-orange-50 text-orange-900 hover:bg-orange-100"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Cards de Pontos de Parada */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          Nenhum ponto de parada encontrado com esses filtros.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((stop) => {
            const hasCoords =
              stop.latitude !== null &&
              stop.latitude !== undefined &&
              stop.longitude !== null &&
              stop.longitude !== undefined;

            return (
              <div
                key={stop.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-orange-100 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-900">
                      {CATEGORY_LABELS[stop.category]}
                    </span>
                    {stop.rating ? (
                      <span className="text-xs font-bold text-amber-500">
                        {"★".repeat(stop.rating)}
                        <span className="text-slate-300">
                          {"★".repeat(Math.max(0, 5 - stop.rating))}
                        </span>
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-2.5 text-base font-black text-slate-900">
                    {stop.name}
                  </h3>
                  {(stop.municipality_name || stop.municipality_uf) && (
                    <p className="text-xs font-semibold text-blue-800">
                      {stop.municipality_name}
                      {stop.municipality_uf ? ` - ${stop.municipality_uf}` : ""}
                    </p>
                  )}

                  {stop.notes && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      {stop.notes}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap gap-1">
                    {stop.has_water && <span className="rounded-md bg-cyan-100 px-2 py-1 text-[10px] font-bold text-cyan-900">Água</span>}
                    {stop.has_electricity && <span className="rounded-md bg-yellow-100 px-2 py-1 text-[10px] font-bold text-yellow-900">Energia</span>}
                    {stop.rv_friendly && <span className="rounded-md bg-green-100 px-2 py-1 text-[10px] font-bold text-green-900">Adequado para motorhome</span>}
                    {stop.has_restrooms && <span className="rounded-md bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-800">Banheiros</span>}
                    {stop.has_dump_station && <span className="rounded-md bg-purple-100 px-2 py-1 text-[10px] font-bold text-purple-900">Descarte sanitário</span>}
                  </div>

                  {stop.instagram_url && (
                    <a
                      href={stop.instagram_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-block text-xs font-medium text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
                    >
                      Ver post no Instagram
                    </a>
                  )}
                </div>

                {hasCoords && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                    <a
                      href={getGoogleMapsUrl(
                        stop.latitude!,
                        stop.longitude!,
                        stop.name
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                    >
                      Abrir no Google Maps
                    </a>
                    <a
                      href={getWazeUrl(stop.latitude!, stop.longitude!)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                    >
                      Abrir no Waze
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
