"use client";

import { createContext, useContext, useMemo, useState, type ReactNode } from "react";

interface TripFilterMeta {
  id: string;
  title: string;
  start_date: string;
  visits: Array<{ visited_at: string; uf: string | null }>;
}
interface FilterValue { year: string; state: string; tripId: string }
const TripFilterContext = createContext<FilterValue>({ year: "all", state: "all", tripId: "all" });

export function TripDiaryFilterBar({ trips, children }: { trips: TripFilterMeta[]; children: ReactNode }) {
  const [year, setYear] = useState("all");
  const [state, setState] = useState("all");
  const [tripId, setTripId] = useState("all");
  const years = useMemo(() => [...new Set(trips.flatMap((trip) => [trip.start_date.slice(0, 4), ...trip.visits.map((visit) => visit.visited_at.slice(0, 4))]))].filter(Boolean).sort().reverse(), [trips]);
  const states = useMemo(() => [...new Set(trips.flatMap((trip) => trip.visits.map((visit) => visit.uf).filter((uf): uf is string => Boolean(uf))))].sort(), [trips]);
  const hasMatches = trips.some((trip) =>
    (tripId === "all" || tripId === trip.id) &&
    (year === "all" || trip.start_date.startsWith(year) || trip.visits.some((visit) => visit.visited_at.startsWith(year))) &&
    (state === "all" || trip.visits.some((visit) => visit.uf === state))
  );
  return <TripFilterContext.Provider value={{ year, state, tripId }}>
    <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <label className="flex items-center gap-2 text-xs font-bold text-slate-700">Ano
        <select aria-label="Filtrar por ano" value={year} onChange={(event) => setYear(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
          <option value="all">Todos</option>{years.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-xs font-bold text-slate-700">Estado
        <select aria-label="Filtrar por estado" value={state} onChange={(event) => setState(event.target.value)} className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
          <option value="all">Todos</option>{states.map((value) => <option key={value}>{value}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-xs font-bold text-slate-700">Viagem
        <select aria-label="Filtrar por viagem" value={tripId} onChange={(event) => setTripId(event.target.value)} className="max-w-64 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs">
          <option value="all">Todas</option>{trips.map((trip) => <option key={trip.id} value={trip.id}>{trip.title}</option>)}
        </select>
      </label>
    </div>
    {children}
    {!hasMatches && <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">Nenhuma viagem encontrada com esses filtros.</p>}
  </TripFilterContext.Provider>;
}

export function TripDiaryFilterItem({ meta, children }: { meta: TripFilterMeta; children: ReactNode }) {
  const filters = useContext(TripFilterContext);
  const matches =
    (filters.tripId === "all" || filters.tripId === meta.id) &&
    (filters.year === "all" || meta.start_date.startsWith(filters.year) || meta.visits.some((visit) => visit.visited_at.startsWith(filters.year))) &&
    (filters.state === "all" || meta.visits.some((visit) => visit.uf === filters.state));
  return matches ? <>{children}</> : null;
}
