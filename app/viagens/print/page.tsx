import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../../lib/supabase/server";
import { PrintDiaryButton } from "../../components/trips/PrintDiaryButton";
import Image from "next/image";
import { getBarracudaPhotoUrl } from "../../services/storageService";
import type { Municipality, Photo, StopPoint, Trip, TripVisit } from "../../types/database";

interface PrintableVisit extends TripVisit {
  municipalities: Pick<Municipality, "name" | "uf"> | null;
  stop_points: StopPoint[];
  photos: Array<Photo & { publicUrl: string }>;
}

interface PrintableTrip extends Trip {
  visits: PrintableVisit[];
  publicCoverUrl: string | null;
}

async function PrintableDiaryContent() {
  await connection();
  const supabase = await createServerSupabaseClient();

  const { data } = await supabase
    .from("trips")
    .select(
      `
      *,
      trip_visits (
        *,
        municipalities (name, uf),
        stop_points (*),
        photos (*)
      )
    `
    )
    .order("start_date", { ascending: false });

  const trips: PrintableTrip[] = ((data ?? []) as Array<Record<string, unknown>>).map(
    (row) => {
      const visits = (Array.isArray(row.trip_visits) ? row.trip_visits as Array<Record<string, unknown>> : [])
        .map((v) => ({
          ...(v as unknown as PrintableVisit),
          photos: (Array.isArray(v.photos) ? v.photos as Photo[] : [])
            .sort((a, b) => a.sort_order - b.sort_order)
            .map((photo) => ({ ...photo, publicUrl: getBarracudaPhotoUrl(supabase, photo.storage_path) })),
        }))
        .sort((a, b) => a.visit_order - b.visit_order);
      return {
        ...(row as unknown as Trip),
        visits,
        publicCoverUrl: row.cover_photo_url
          ? getBarracudaPhotoUrl(supabase, String(row.cover_photo_url))
          : null,
      };
    }
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6 bg-white p-6 text-slate-900 print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-300 pb-4 print:hidden">
        <Link
          href="/viagens"
          className="rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
        >
          ← Voltar ao Diário
        </Link>
        <PrintDiaryButton label="Imprimir álbum / Salvar em PDF" />
      </div>

      <header className="border-b-2 border-slate-900 pb-4">
        <p className="text-xs font-bold uppercase tracking-widest text-blue-800">
          Motorhome Barracuda • Base São Francisco do Sul - SC
        </p>
        <h1 className="mt-1 text-2xl font-black">
          Livro de Lembranças &amp; Diário de Bordo da Família
        </h1>
        <p className="mt-1 text-xs text-slate-600">
          Expedições registradas no diário ({trips.length}{" "}
          {trips.length === 1 ? "viagem" : "viagens"})
        </p>
      </header>

      <div className="space-y-6">
        {trips.map((trip) => (
          <section
            key={trip.id}
            className="break-inside-avoid rounded-xl border border-slate-300 p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-2">
              <h2 className="text-lg font-black">{trip.title}</h2>
              <span className="text-xs font-semibold text-slate-600">
                {trip.start_date}
                {trip.end_date ? ` até ${trip.end_date}` : ""}
              </span>
            </div>

            {trip.publicCoverUrl && <div className="my-3 overflow-hidden rounded-lg print:break-inside-avoid">
              <Image src={trip.publicCoverUrl} alt={`Capa da viagem ${trip.title}`} width={1200} height={600} className="max-h-72 w-full object-cover" />
            </div>}

            {trip.summary && (
              <p className="mt-2 text-xs text-slate-700">{trip.summary}</p>
            )}

            <ul className="mt-3 space-y-2.5">
              {trip.visits.map((visit, index) => (
                <li
                  key={visit.id}
                  className="border-l-2 border-blue-700 pl-3 text-xs"
                >
                  <p className="font-extrabold text-slate-900">
                    {index + 1}. {visit.municipalities?.name ?? visit.municipality_ibge_code}
                    {visit.municipalities?.uf ? ` - ${visit.municipalities.uf}` : ""} (
                    {visit.visited_at}, {visit.nights_stayed}{" "}
                    {visit.nights_stayed === 1 ? "noite" : "noites"})
                  </p>
                  {visit.diary_notes && (
                    <p className="mt-0.5 text-slate-700">{visit.diary_notes}</p>
                  )}
                  {visit.stop_points.length > 0 && (
                    <p className="mt-1 text-[11px] text-slate-600">
                      Paradas:{" "}
                      {visit.stop_points.map((s) => s.name).join(" • ")}
                    </p>
                  )}
                  {visit.photos.length > 0 && <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {visit.photos.map((photo) => <figure key={photo.id} className="overflow-hidden rounded-lg border border-slate-200 print:break-inside-avoid">
                      <Image src={photo.publicUrl} alt={photo.caption ?? `Foto em ${visit.municipalities?.name ?? "viagem"}`} width={640} height={480} className="h-40 w-full object-cover print:h-48" />
                      {photo.caption && <figcaption className="px-2 py-1 text-[10px] text-slate-600">{photo.caption}</figcaption>}
                    </figure>)}
                  </div>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function PrintDiaryPage() {
  return (
    <main className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
      <Suspense fallback={<div className="p-8 text-xs">Preparando impressão...</div>}>
        <PrintableDiaryContent />
      </Suspense>
    </main>
  );
}
