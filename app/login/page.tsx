import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "../components/auth/LoginForm";

interface LoginPageProps {
  searchParams: Promise<{ next?: string }>;
}

async function LoginFormSection({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const safeNext =
    params.next && params.next.startsWith("/") ? params.next : "/";

  return <LoginForm redirectTo={safeNext} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-white p-6 shadow-2xl sm:p-8">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-blue-700">
            Motorhome Barracuda • Área da Família
          </p>
          <h1 className="mt-1 text-2xl font-black text-slate-900">
            Entrar no Diário de Bordo
          </h1>
          <p className="mt-1.5 text-xs text-slate-600">
            Acesso para registrar novas cidades, paradas do motorhome e fotos
            das viagens.
          </p>
        </div>

        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
              <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
              <div className="h-11 w-full animate-pulse rounded-xl bg-slate-200" />
            </div>
          }
        >
          <LoginFormSection searchParams={searchParams} />
        </Suspense>

        <div className="mt-6 border-t border-slate-100 pt-4 text-center">
          <Link
            href="/"
            className="text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            ← Voltar para o mapa público
          </Link>
        </div>
      </div>
    </main>
  );
}