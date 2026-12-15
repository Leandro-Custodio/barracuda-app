import { Suspense } from "react";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../app/lib/supabase/server";
import { getMapPayload } from "../app/services/mapService";
import { MapWorkspace } from "../app/components/map/MapWorkspace";
import { AuthHeaderButton } from "../app/components/brand/AuthHeaderButton";
import type { Trip } from "../app/types/database";

async function BarracudaHomeContent() {
  await connection();

  const supabase = await createServerSupabaseClient();

  const [authRes, initialPayload, tripsRes] = await Promise.all([
    supabase.auth.getUser(),
    getMapPayload(supabase),
    supabase
      .from("trips")
      .select("id, title, start_date")
      .order("start_date", { ascending: false }),
  ]);

  const user = authRes.data.user ?? null;
  const isAuthenticated = Boolean(user);
  const userEmail = user?.email ?? null;
  const initialTrips = (tripsRes.data ?? []) as Pick<
    Trip,
    "id" | "title" | "start_date"
  >[];

  return (
    <>
      <header className="border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-blue-400">
              Agrale • Base São Francisco do Sul - SC
            </p>
            <h1 className="text-xl font-black tracking-tight sm:text-2xl">
              MOTORHOME BARRACUDA • Diário de Bordo
            </h1>
          </div>

          <AuthHeaderButton userEmail={userEmail} />
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <MapWorkspace
          initialPayload={initialPayload}
          initialTrips={initialTrips}
          isAuthenticated={isAuthenticated}
        />
      </div>
    </>
  );
}

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
            <div className="h-16 animate-pulse rounded-2xl bg-slate-200" />
            <div className="mt-5 h-[520px] animate-pulse rounded-2xl bg-slate-200" />
          </div>
        }
      >
        <BarracudaHomeContent />
      </Suspense>
    </main>
  );
}