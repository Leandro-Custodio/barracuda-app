import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../lib/supabase/server";
import { BarracudaHeader } from "../components/brand/BarracudaHeader";
import { getBarracudaPhotoUrl } from "../services/storageService";
import type {
  Municipality,
  Photo,
  StopPoint,
  StopPointCategory,
  Trip,
  TripVisit,
} from "../types/database";

const CATEGORY_LABELS: Record<StopPointCategory, string> = {
  camping: "Camping",
  pernoite: "Pernoite",
  apoio_agua_luz: "Apoio (Água/Luz)",
  mirante_praia: "Praia / Mirante",
  gastronomia: "Gastronomia",
  oficina: "Oficina / Manutenção",
};

interface FullTripVisit extends TripVisit {
  municipalities: Pick<Municipality, "ibge_code" | "name" | "uf"> | null;
  stop_points: StopPoint[];
  photos: Array<Photo & { publicUrl: string }>;
}

interface FullTrip extends Trip {
  visits: FullTripVisit[];
}

async function TripsDiaryContent() {
  await connection();
  const supabase = await createServerSupabaseClient();

  const [authRes, tripsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("trips")
      .select(`
        *,
        trip_visits (
          *,
          municipalities (ibge_code, name, uf),
          stop_points (*),
          photos (*)
        )
      `)
      .order("start_date", { ascending: false }),
  ]);

  const user = authRes.data.user ?? null;
  const userEmail = user?.email ?? null;

  const trips: FullTrip[] = ((tripsRes.data ?? []) as Array<Record<string, unknown>>).map(
    (row) => {
      const rawVisits = Array.isArray(row.trip_visits)
        ? (row.trip_visits as Array<Record<string, unknown>>)
        : [];

      const visits: FullTripVisit[] = rawVisits
        .map((v) => {
          const rawPhotos = Array.isArray(v.photos) ? (v.photos as Photo[]) : [];
          return {
            ...(v as unknown as TripVisit),
            municipalities:
              (v.municipalities as Pick<
                Municipality,
                "ibge_code" | "name" | "uf"
              > | null) ?? null,
            stop_points: Array.isArray(v.stop_points)
              ? (v.stop_points as StopPoint[])
              : [],
            photos: rawPhotos
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((p) => ({
                ...p,
                publicUrl: getBarracudaPhotoUrl(supabase, p.storage_path),
              })),
          };
        })
        .sort((a, b) => a.visit_order - b.visit_order);

      return {
        ...(row as unknown as Trip),
        visits,
      };
    }
  );

  return (
    <>
      <BarracudaHeader userEmail={userEmail} />

      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-black text-slate-900">
              Diário de Viagens do Barracuda
            </h2>
            <p className="text-xs text-slate-600">
              Roteiros completos, relatos da estrada, pontos de parada e álbum
              de fotos.
            </p>
          </div>

          <Link
            href="/viagens/print"
            className="rounded-lg bg-slate-100 px-3 py-2 text-[11px] font-bold text-slate-700 ring-1 ring-inset ring-slate-300 hover:bg-slate-200"
          >
            Exportar / Salvar em PDF
          </Link>

          <Link
            href="/registrar"
            className="rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-sm hover:bg-orange-400"
          >
            + Nova Viagem / Passagem
          </Link>
        </div>

        {trips.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-bold text-slate-800">
              Nenhuma viagem registrada no diário ainda.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Comece registrando uma saída de São Francisco do Sul para colorir
              o mapa!
            </p>
            <Link
              href="/registrar"
              className="mt-4 inline-block rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
            >
              Registrar primeira viagem
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {trips.map((trip) => {
              const totalNights = trip.visits.reduce(
                (acc, v) => acc + (v.nights_stayed || 0),
                0
              );

              return (
                <article
                  key={trip.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                >
                  {/* Cabeçalho da Viagem */}
                  <div className="border-b border-slate-800 bg-slate-900 px-5 py-4 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                          {trip.start_date}
                          {trip.end_date ? ` até ${trip.end_date}` : ""}
                        </span>
                        <h3 className="text-lg font-black text-white sm:text-xl">
                          {trip.title}
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-semibold text-blue-300">
                          {trip.visits.length}{" "}
                          {trip.visits.length === 1 ? "parada" : "paradas"}
                        </span>
                        <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-semibold text-amber-300">
                          {totalNights}{" "}
                          {totalNights === 1 ? "noite" : "noites"}
                        </span>
                        {trip.odometer_km && (
                          <span className="rounded-lg bg-slate-800 px-2.5 py-1 font-semibold text-slate-200">
                            {trip.odometer_km} km
                          </span>
                        )}
                      </div>
                    </div>

                    {trip.summary && (
                      <p className="mt-2 text-xs leading-relaxed text-slate-300">
                        {trip.summary}
                      </p>
                    )}

                    {/* Roteiro em Sequência */}
                    {trip.visits.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="rounded-md bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
                          SFS (Base)
                        </span>
                        {trip.visits.map((v) => (
                          <span key={v.id} className="flex items-center gap-1.5">
                            <span className="text-slate-500">→</span>
                            <span className="rounded-md bg-blue-600/30 px-2 py-0.5 font-semibold text-blue-100">
                              {v.municipalities?.name ?? v.municipality_ibge_code}
                              {v.municipalities?.uf
                                ? `-${v.municipalities.uf}`
                                : ""}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Linha do Tempo de Passagens da Viagem */}
                  <div className="divide-y divide-slate-100 p-5">
                    {trip.visits.map((visit, idx) => (
                      <div
                        key={visit.id}
                        className={idx === 0 ? "pb-5" : "py-5 last:pb-0"}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-700 text-xs font-black text-white">
                              {idx + 1}
                            </span>
                            <h4 className="text-base font-extrabold text-slate-900">
                              {visit.municipalities?.name ??
                                visit.municipality_ibge_code}
                              {visit.municipalities?.uf
                                ? ` - ${visit.municipalities.uf}`
                                : ""}
                            </h4>
                            {visit.diary_title && (
                              <span className="text-xs font-semibold text-blue-800">
                                • {visit.diary_title}
                              </span>
                            )}
                          </div>

                          <span className="text-xs font-medium text-slate-500">
                            {visit.visited_at} • {visit.nights_stayed}{" "}
                            {visit.nights_stayed === 1 ? "noite" : "noites"}
                          </span>
                        </div>

                        {visit.diary_notes && (
                          <p className="mt-2 pl-8 text-sm leading-relaxed text-slate-700">
                            {visit.diary_notes}
                          </p>
                        )}

                        {/* Pontos de Parada do Motorhome */}
                        {visit.stop_points.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2 pl-8">
                            {visit.stop_points.map((sp) => (
                              <div
                                key={sp.id}
                                className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs"
                              >
                                <span className="font-bold text-orange-900">
                                  {CATEGORY_LABELS[sp.category]}:
                                </span>{" "}
                                <span className="font-semibold text-slate-900">
                                  {sp.name}
                                </span>
                                {sp.rating && (
                                  <span className="ml-1.5 font-bold text-amber-600">
                                    {"★".repeat(sp.rating)}
                                  </span>
                                )}
                                {sp.notes && (
                                  <p className="mt-0.5 text-[11px] text-slate-600">
                                    {sp.notes}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Galeria de Fotos da Passagem */}
                        {visit.photos.length > 0 && (
                          <div className="mt-3 grid grid-cols-2 gap-3 pl-8 sm:grid-cols-3 md:grid-cols-4">
                            {visit.photos.map((photo) => (
                              <figure
                                key={photo.id}
                                className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                              >
                                <Image
                                  src={photo.publicUrl}
                                  alt={
                                    photo.caption ??
                                    `Foto em ${
                                      visit.municipalities?.name ?? "viagem"
                                    }`
                                  }
                                  width={640}
                                  height={480}
                                  className="h-32 w-full object-cover"
                                />
                                {photo.caption && (
                                  <figcaption className="px-2.5 py-1.5 text-[11px] text-slate-600">
                                    {photo.caption}
                                  </figcaption>
                                )}
                              </figure>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

export default function TripsDiaryPage() {
  return (
    <main className="min-h-screen bg-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl space-y-4 px-4 py-10">
            <div className="h-16 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        }
      >
        <TripsDiaryContent />
      </Suspense>
    </main>
  );
}