"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "../../lib/supabase/client";
import { addTripVisit, createTrip } from "../../services/tripsService";
import type {
  MunicipalityDetailsPayload,
  StopPointCategory,
  Trip,
} from "../../types/database";

interface CityDrawerProps {
  isOpen: boolean;
  isLoading: boolean;
  details: MunicipalityDetailsPayload | null;
  availableTrips: Pick<Trip, "id" | "title" | "start_date">[];
  isAuthenticated: boolean;
  onClose: () => void;
  onRecordSaved: (ibgeCode: string) => Promise<void>;
}

const CATEGORY_LABELS: Record<StopPointCategory, string> = {
  camping: "Camping",
  pernoite: "Pernoite",
  apoio_agua_luz: "Apoio (Água/Luz)",
  mirante_praia: "Praia / Mirante",
  gastronomia: "Gastronomia",
  oficina: "Oficina / Manutenção",
};

export function CityDrawer({
  isOpen,
  isLoading,
  details,
  availableTrips,
  isAuthenticated,
  onClose,
  onRecordSaved,
}: CityDrawerProps) {
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tripMode, setTripMode] = useState<"existing" | "new">(
    availableTrips.length > 0 ? "existing" : "new"
  );
  const [selectedTripId, setSelectedTripId] = useState(
    availableTrips[0]?.id ?? ""
  );
  const [newTripTitle, setNewTripTitle] = useState("");
  const [visitedAt, setVisitedAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [nightsStayed, setNightsStayed] = useState(1);
  const [diaryTitle, setDiaryTitle] = useState("");
  const [diaryNotes, setDiaryNotes] = useState("");
  const [stopName, setStopName] = useState("");
  const [stopCategory, setStopCategory] =
    useState<StopPointCategory>("camping");

  if (!isOpen) return null;

  async function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!details || !isAuthenticated) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const supabase = createClient();
      let tripId = selectedTripId;

      if (tripMode === "new" || !tripId) {
        const titleToUse =
          newTripTitle.trim() ||
          `Viagem para ${details.stats.name} (${visitedAt.slice(0, 4)})`;

        const created = await createTrip(supabase, {
          title: titleToUse,
          start_date: visitedAt,
        });
        tripId = created.id;
      }

      await addTripVisit(supabase, {
        trip_id: tripId,
        municipality_ibge_code: details.stats.ibge_code,
        visited_at: visitedAt,
        nights_stayed: Number(nightsStayed) || 0,
        diary_title: diaryTitle || null,
        diary_notes: diaryNotes || null,
        stop_points: stopName.trim()
          ? [
              {
                category: stopCategory,
                name: stopName.trim(),
                latitude: details.stats.latitude,
                longitude: details.stats.longitude,
              },
            ]
          : [],
      });

      setDiaryTitle("");
      setDiaryNotes("");
      setStopName("");
      setNewTripTitle("");
      setShowQuickForm(false);

      await onRecordSaved(details.stats.ibge_code);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Erro ao salvar registro."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside className="flex h-full w-full flex-col rounded-2xl border border-slate-200 bg-white shadow-lg">
      <div className="flex items-start justify-between rounded-t-2xl border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
        <div>
          {isLoading || !details ? (
            <h2 className="text-lg font-bold">Carregando cidade...</h2>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">
                  {details.stats.name} - {details.stats.uf}
                </h2>
                {details.stats.is_home_base && (
                  <span className="rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                    Base Barracuda
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-300">
                {details.stats.visit_count === 0
                  ? "Ainda não visitada pelo Barracuda"
                  : `${details.stats.visit_count} ${
                      details.stats.visit_count === 1 ? "passagem" : "passagens"
                    } • ${details.stats.total_nights} noites registradas`}
              </p>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-2.5 py-1 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          ✕
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {isLoading || !details ? (
          <div className="animate-pulse space-y-3">
            <div className="h-10 rounded-xl bg-slate-100" />
            <div className="h-24 rounded-xl bg-slate-100" />
            <div className="h-24 rounded-xl bg-slate-100" />
          </div>
        ) : (
          <>
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowQuickForm((prev) => !prev)}
                  className="w-full rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800"
                >
                  {showQuickForm
                    ? "Cancelar registro"
                    : `+ Registrar ida para ${details.stats.name}`}
                </button>

                {showQuickForm && (
                  <form
                    onSubmit={handleQuickSubmit}
                    className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-sm"
                  >
                    <p className="font-semibold text-slate-900">
                      Nova passagem do Barracuda
                    </p>

                    {availableTrips.length > 0 && (
                      <div className="flex gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setTripMode("existing")}
                          className={`rounded-lg px-2.5 py-1 font-medium ${
                            tripMode === "existing"
                              ? "bg-slate-900 text-white"
                              : "border border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          Viagem existente
                        </button>
                        <button
                          type="button"
                          onClick={() => setTripMode("new")}
                          className={`rounded-lg px-2.5 py-1 font-medium ${
                            tripMode === "new"
                              ? "bg-slate-900 text-white"
                              : "border border-slate-300 bg-white text-slate-700"
                          }`}
                        >
                          Nova viagem
                        </button>
                      </div>
                    )}

                    {tripMode === "existing" && availableTrips.length > 0 ? (
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Viagem
                        </label>
                        <select
                          value={selectedTripId}
                          onChange={(e) => setSelectedTripId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {availableTrips.map((trip) => (
                            <option key={trip.id} value={trip.id}>
                              {trip.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Nome da nova viagem
                        </label>
                        <input
                          type="text"
                          placeholder={`Ex.: Escapada ${details.stats.name}`}
                          value={newTripTitle}
                          onChange={(e) => setNewTripTitle(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Data
                        </label>
                        <input
                          type="date"
                          required
                          value={visitedAt}
                          onChange={(e) => setVisitedAt(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700">
                          Noites dormidas
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={nightsStayed}
                          onChange={(e) =>
                            setNightsStayed(Number(e.target.value))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Título do diário (opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ex.: Pôr do sol na praia"
                        value={diaryTitle}
                        onChange={(e) => setDiaryTitle(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Relato da passagem
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Como foi a estrada, o clima, o lugar..."
                        value={diaryNotes}
                        onChange={(e) => setDiaryNotes(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="border-t border-blue-200 pt-2">
                      <p className="text-xs font-semibold text-slate-800">
                        Ponto de parada do motorhome (opcional)
                      </p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        <select
                          value={stopCategory}
                          onChange={(e) =>
                            setStopCategory(e.target.value as StopPointCategory)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                        >
                          {Object.entries(CATEGORY_LABELS).map(
                            ([val, label]) => (
                              <option key={val} value={val}>
                                {label}
                              </option>
                            )
                          )}
                        </select>
                        <input
                          type="text"
                          placeholder="Nome do camping/local"
                          value={stopName}
                          onChange={(e) => setStopName(e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                        />
                      </div>
                    </div>

                    {errorMsg && (
                      <p className="text-xs font-medium text-red-600">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      {submitting ? "Salvando..." : "Salvar e colorir no mapa"}
                    </button>
                  </form>
                )}
              </>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">
                  Modo visualização ativo
                </p>
                <p className="mt-1 text-slate-600">
                  Entre com a conta da família para registrar novas viagens,
                  paradas e colorir cidades.
                </p>
                <Link
                  href="/login?next=/"
                  className="mt-2.5 inline-block rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                >
                  Entrar para editar
                </Link>
              </div>
            )}

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Passagens do Barracuda ({details.visits.length})
              </h3>
              {details.visits.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-slate-200 p-4 text-xs text-slate-500">
                  Nenhuma viagem registrada aqui ainda.
                </p>
              ) : (
                <div className="mt-2 space-y-2.5">
                  {details.visits.map((visit) => (
                    <div
                      key={visit.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span className="font-semibold text-blue-800">
                          {visit.trip_title}
                        </span>
                        <span>{visit.visited_at}</span>
                      </div>
                      {visit.diary_title && (
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {visit.diary_title}
                        </p>
                      )}
                      {visit.diary_notes && (
                        <p className="mt-1 text-xs leading-relaxed text-slate-700">
                          {visit.diary_notes}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {visit.nights_stayed}{" "}
                          {visit.nights_stayed === 1 ? "noite" : "noites"}
                        </span>
                        {visit.stop_points.map((sp) => (
                          <span
                            key={sp.id}
                            className="rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-medium text-orange-800"
                          >
                            {CATEGORY_LABELS[sp.category]}: {sp.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {details.stopPoints.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Pontos de Parada Salvos ({details.stopPoints.length})
                </h3>
                <ul className="mt-2 space-y-2">
                  {details.stopPoints.map((sp) => (
                    <li
                      key={sp.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <span className="font-semibold text-slate-900">
                        {sp.name}
                      </span>{" "}
                      <span className="text-slate-500">
                        ({CATEGORY_LABELS[sp.category]})
                      </span>
                      {sp.notes && (
                        <p className="mt-1 text-slate-600">{sp.notes}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}