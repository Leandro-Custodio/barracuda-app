import { Suspense } from "react";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../app/lib/supabase/server";
import { getMapPayload } from "../app/services/mapService";
import { MapWorkspace } from "../app/components/map/MapWorkspace";
import { BarracudaHeader } from "../app/components/brand/BarracudaHeader";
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
      <BarracudaHeader userEmail={userEmail} />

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