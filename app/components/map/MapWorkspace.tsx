"use client";

import { useMemo, useState } from "react";
import { createClient } from "../../lib/supabase/client";
import { getMapPayload, getMunicipalityDetails } from "../../services/mapService";
import { BarracudaMap } from "../../components/map/BarracudaMap";
import { CityDrawer } from "../../components/map/CityDrawer";
import type {
  MapColorMode,
  MapPayload,
  MunicipalityDetailsPayload,
  MunicipalityMapStat,
  Trip,
} from "../../types/database";

interface MapWorkspaceProps {
  initialPayload: MapPayload;
  initialTrips: Pick<Trip, "id" | "title" | "start_date">[];
  isAuthenticated: boolean;
}

export function MapWorkspace({
  initialPayload,
  initialTrips,
  isAuthenticated,
}: MapWorkspaceProps) {
  const [payload, setPayload] = useState<MapPayload>(initialPayload);
  const [trips, setTrips] = useState(initialTrips);
  const [colorMode, setColorMode] = useState<MapColorMode>("frequency");
  const [showStopPoints, setShowStopPoints] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const [selectedIbgeCode, setSelectedIbgeCode] = useState<string | null>(null);
  const [cityDetails, setCityDetails] =
    useState<MunicipalityDetailsPayload | null>(null);
  const [loadingCity, setLoadingCity] = useState(false);

  const allMunicipalities = useMemo(() => {
    return Object.values(payload.statsByIbge).sort((a, b) =>
      a.name.localeCompare(b.name, "pt-BR")
    );
  }, [payload.statsByIbge]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allMunicipalities
      .filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.uf.toLowerCase().includes(q) ||
          `${m.name} - ${m.uf}`.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [allMunicipalities, searchQuery]);

  const quickChips = useMemo(() => {
    const chips: MunicipalityMapStat[] = [];
    if (payload.summary.homeBase) {
      chips.push(payload.summary.homeBase);
    }
    for (const city of payload.visitedList) {
      if (!chips.some((c) => c.ibge_code === city.ibge_code)) {
        chips.push(city);
      }
    }
    return chips.slice(0, 10);
  }, [payload.summary.homeBase, payload.visitedList]);

  async function handleSelectMunicipality(ibgeCode: string) {
    setSelectedIbgeCode(ibgeCode);
    setSearchQuery("");
    setLoadingCity(true);
    try {
      const supabase = createClient();
      const details = await getMunicipalityDetails(supabase, ibgeCode);
      setCityDetails(details);
    } catch (err) {
      console.error("Erro ao carregar detalhes da cidade:", err);
    } finally {
      setLoadingCity(false);
    }
  }

  async function handleRecordSaved(ibgeCode: string) {
    const supabase = createClient();
    const [freshMap, freshCity, tripsRes] = await Promise.all([
      getMapPayload(supabase),
      getMunicipalityDetails(supabase, ibgeCode),
      supabase
        .from("trips")
        .select("id, title, start_date")
        .order("start_date", { ascending: false }),
    ]);

    setPayload(freshMap);
    setCityDetails(freshCity);
    if (tripsRes.data) {
      setTrips(tripsRes.data as Pick<Trip, "id" | "title" | "start_date">[]);
    }
  }

  return (
    <div className="space-y-4">
      {/* Placar de Conquistas do Barracuda */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-white shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-300">
            Municípios Coloridos
          </p>
          <p className="mt-1 text-2xl font-black text-white">
            {payload.summary.visitedMunicipalitiesCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-white shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
            Estados
          </p>
          <p className="mt-1 text-2xl font-black text-sky-400">
            {payload.summary.visitedStatesCount}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-white shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Passagens / Viagens
          </p>
          <p className="mt-1 text-2xl font-black text-white">
            {payload.summary.totalVisitsCount}{" "}
            <span className="text-xs font-medium text-slate-400">
              ({payload.summary.totalTripsCount}{" "}
              {payload.summary.totalTripsCount === 1 ? "viagem" : "viagens"})
            </span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4 text-white shadow-sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
            Pontos de Parada
          </p>
          <p className="mt-1 text-2xl font-black text-orange-400">
            {payload.summary.totalStopPointsCount}
          </p>
        </div>
      </section>

      {/* Busca Rápida + Chips de Cidades + Controles do Mapa */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Busca Rápida */}
          <div className="relative w-full lg:max-w-sm">
            <input
              type="text"
              placeholder="Buscar cidade no mapa (ex.: Bombinhas, Pomerode)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
            {searchResults.length > 0 && (
              <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                {searchResults.map((city) => (
                  <li key={city.ibge_code}>
                    <button
                      type="button"
                      onClick={() => handleSelectMunicipality(city.ibge_code)}
                      className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-blue-50"
                    >
                      <span className="font-semibold text-slate-900">
                        {city.name} - {city.uf}
                      </span>
                      <span className="text-[11px] font-medium text-blue-700">
                        {city.is_home_base
                          ? "Base"
                          : city.visit_count > 0
                            ? `${city.visit_count}x`
                            : "Abrir"}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Modos de Cor e Paradas */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-slate-600">Colorir por:</span>
              <button
                type="button"
                onClick={() => setColorMode("frequency")}
                className={`rounded-lg px-3 py-1.5 font-bold transition ${
                  colorMode === "frequency"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Frequência
              </button>
              <button
                type="button"
                onClick={() => setColorMode("year")}
                className={`rounded-lg px-3 py-1.5 font-bold transition ${
                  colorMode === "year"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                Último Ano
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100">
              <input
                type="checkbox"
                checked={showStopPoints}
                onChange={(e) => setShowStopPoints(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-orange-600"
              />
              Paradas ({payload.stopPoints.length})
            </label>
          </div>
        </div>

        {/* Chips de Cidades Visitadas e Base SFS */}
        {quickChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Rota Barracuda:
            </span>
            {quickChips.map((city) => {
              const isSelected = selectedIbgeCode === city.ibge_code;
              return (
                <button
                  key={city.ibge_code}
                  type="button"
                  onClick={() => handleSelectMunicipality(city.ibge_code)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? "bg-orange-600 text-white shadow-sm"
                      : city.is_home_base
                        ? "bg-slate-900 text-amber-300 hover:bg-slate-800"
                        : "border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100"
                  }`}
                >
                  <span>
                    {city.name} - {city.uf}
                  </span>
                  {city.is_home_base ? (
                    <span className="rounded-full bg-amber-400/20 px-1.5 py-0.2 text-[10px] font-extrabold text-amber-200">
                      Base
                    </span>
                  ) : city.visit_count > 0 ? (
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-blue-600 text-white"
                      }`}
                    >
                      {city.visit_count}x
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Grid Mapa + Gaveta da Cidade */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div
          className={
            selectedIbgeCode ? "lg:col-span-7 xl:col-span-8" : "lg:col-span-12"
          }
        >
          <BarracudaMap
            statsByIbge={payload.statsByIbge}
            stopPoints={payload.stopPoints}
            showStopPoints={showStopPoints}
            colorMode={colorMode}
            selectedIbgeCode={selectedIbgeCode}
            onSelectMunicipality={handleSelectMunicipality}
            onSelectStopPoint={(stop) =>
              handleSelectMunicipality(stop.municipality_ibge_code)
            }
          />
        </div>

        {selectedIbgeCode && (
          <div className="h-[520px] lg:col-span-5 xl:col-span-4">
            <CityDrawer
              isOpen={Boolean(selectedIbgeCode)}
              isLoading={loadingCity}
              details={cityDetails}
              availableTrips={trips}
              isAuthenticated={isAuthenticated}
              onClose={() => {
                setSelectedIbgeCode(null);
                setCityDetails(null);
              }}
              onRecordSaved={handleRecordSaved}
            />
          </div>
        )}
      </section>
    </div>
  );
}