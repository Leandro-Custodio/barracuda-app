import { Suspense } from "react";
import { connection } from "next/server";
import { createServerSupabaseClient } from "../lib/supabase/server";
import { BarracudaHeader } from "../components/brand/BarracudaHeader";
import { QuickRoadModeForm } from "../components/forms/QuickRoadModeForm";
import type { Municipality, Trip } from "../types/database";
import { redirect } from "next/dist/client/components/navigation";

async function RoadModeContent() {
  await connection();
  const supabase = await createServerSupabaseClient();

  const [authRes, citiesRes, tripsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("municipalities")
      .select("*")
      .order("is_home_base", { ascending: false })
      .order("name", { ascending: true })
      .limit(20),
    supabase
      .from("trips")
      .select("id, title, start_date")
      .order("start_date", { ascending: false }),
  ]);

  if (!authRes.data.user) {
    redirect("/login?next=/na-estrada");
  }

  return (
    <>
      <BarracudaHeader userEmail={authRes.data.user?.email ?? null} />
      <div className="mx-auto max-w-xl space-y-4 px-4 py-6">
        <div>
          <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-extrabold text-orange-900">
            Modo Celular / Cabine
          </span>
          <h2 className="mt-1.5 text-2xl font-black text-slate-900">
            Registro Rápido na Estrada
          </h2>
        </div>

        <QuickRoadModeForm
          initialCities={(citiesRes.data ?? []) as Municipality[]}
          existingTrips={(tripsRes.data ?? []) as Pick<Trip, "id" | "title" | "start_date">[]}
          isAuthenticated={Boolean(authRes.data.user)}
        />
      </div>
    </>
  );
}

export default function RoadModePage() {
  return (
    <main className="min-h-screen bg-slate-100">
      <Suspense
        fallback={
          <div className="mx-auto max-w-xl px-4 py-10">
            <div className="h-80 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        }
      >
        <RoadModeContent />
      </Suspense>
    </main>
  );
}