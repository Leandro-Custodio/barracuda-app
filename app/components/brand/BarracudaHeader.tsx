"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthHeaderButton } from "./AuthHeaderButton";

interface BarracudaHeaderProps {
  userEmail: string | null;
}

export function BarracudaHeader({ userEmail }: BarracudaHeaderProps) {
  const pathname = usePathname();
  const [logoError, setLogoError] = useState(false);

  const isMapActive = pathname === "/";
  const isTripsActive = pathname?.startsWith("/viagens");
  const isRegisterActive = pathname?.startsWith("/registrar");
  const isAchievementsActive = pathname?.startsWith("/conquistas");
  const isStopsActive = pathname?.startsWith("/paradas");
  const isRoadModeActive = pathname?.startsWith("/na-estrada");

  return (
    <header className="border-b-2 border-amber-500/70 bg-slate-950 text-white shadow-lg">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        {/* Identidade da Marca Barracuda */}
        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400 bg-gradient-to-br from-blue-600 via-blue-800 to-slate-950 shadow-md">
            {!logoError ? (
              <Image
                src="/images/logo.png"
                alt="Emblema Motorhome Barracuda"
                width={56}
                height={56}
                onError={() => setLogoError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 flex-shrink-0 drop-shadow-lg">
                <svg viewBox="0 0 140 140" className="w-full h-full overflow-visible" aria-label="Emblema Motorhome Barracuda">
                  <defs>
                    <linearGradient id="sunsetGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="#38bdf8" />
                      <stop offset="45%" stopColor="#f59e0b" />
                      <stop offset="85%" stopColor="#ea580c" />
                      <stop offset="100%" stopColor="#7c2d12" />
                    </linearGradient>
                    <linearGradient id="fishBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#3b82f6" />
                      <stop offset="55%" stopColor="#1e3a5f" />
                      <stop offset="100%" stopColor="#0f172a" />
                    </linearGradient>
                    <path id="topArc" d="M 18,70 A 52,52 0 1,1 122,70" />
                    <path id="bottomArc" d="M 16,74 A 54,54 0 0,0 124,74" />
                  </defs>

                  {/* <!-- Círculo externo branco tipo adesivo --> */}
                  <circle cx="70" cy="70" r="67" fill="#ffffff" stroke="#1e3a5f" strokeWidth="3" />
                  {/* <!-- Fundo Pôr do Sol --> */}
                  <circle cx="70" cy="70" r="47" fill="url(#sunsetGrad)" stroke="#0f172a" strokeWidth="2.5" />
                  {/* <!-- Brilho do sol no horizonte --> */}
                  <circle cx="52" cy="73" r="11" fill="#fef08a" opacity="0.85" />
                  <line x1="25" y1="82" x2="115" y2="82" stroke="#7c2d12" strokeWidth="1.5" opacity="0.6" />

                  {/* <!-- Rasgo preto da lataria atrás do peixe --> */}
                  <path d="M 30,45 L 22,52 L 31,59 L 21,67 L 31,75 L 23,84 L 35,91 L 52,85 L 48,46 Z" fill="#0f172a" />

                  {/* <!-- Corpo da Barracuda rasgando para a direita --> */}
                  <path d="M 33,56 C 52,47 82,42 123,46 C 110,55 95,58 84,60 C 99,64 114,65 129,63 C 122,75 102,83 78,81 C 62,80 46,77 35,72 Z" fill="url(#fishBlue)" stroke="#0f172a" strokeWidth="2.2" strokeLinejoin="round" />
                  {/* <!-- Barbatana dorsal --> */}
                  <path d="M 43,53 L 40,36 L 55,49 Z" fill="#1e3a5f" stroke="#0f172a" strokeWidth="1.8" />
                  {/* <!-- Riscas da barracuda --> */}
                  <path d="M 52,54 L 55,66 M 60,52 L 63,65 M 68,51 L 70,63" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" />

                  {/* <!-- Boca aberta e dentes --> */}
                  <path d="M 83,60 L 122,47 L 104,59 L 127,63 L 84,67 Z" fill="#450a0a" />
                  <path d="M 90,57 L 93,61 L 96,55 L 99,60 L 103,53 L 106,58 L 111,51 L 114,56" fill="none" stroke="#ffffff" strokeWidth="1.5" />
                  <path d="M 92,66 L 95,62 L 99,66 L 103,62 L 107,66 L 112,62 L 117,65 L 121,60" fill="none" stroke="#ffffff" strokeWidth="1.5" />

                  {/* <!-- Braço musculoso estilizado da arte traseira --> */}
                  <path d="M 54,68 C 46,74 47,87 60,90 C 68,91 75,88 78,84 C 72,82 65,83 61,80 C 59,77 62,73 66,71 Z" fill="#2563eb" stroke="#0f172a" strokeWidth="2" />

                  {/* <!-- Olho vermelho feroz --> */}
                  <ellipse cx="83" cy="51" rx="4.5" ry="3.2" fill="#dc2626" stroke="#0f172a" strokeWidth="1.2" />
                  <line x1="83" y1="48.5" x2="83" y2="53.5" stroke="#0f172a" strokeWidth="1.3" />

                  {/* <!-- Boné Camuflado --> */}
                  <path d="M 75,45 C 76,38 89,37 92,43 L 103,45 C 97,47 85,47 75,45 Z" fill="#4d5d3c" stroke="#0f172a" strokeWidth="1.6" />
                  <circle cx="81" cy="42" r="2" fill="#1a2e05" />
                  <circle cx="87" cy="41" r="1.8" fill="#84a98c" />

                  {/* <!-- Textos Curvos --> */}
                  <text fontFamily="Chakra Petch, sans-serif" fontWeight="700" fontSize="11.5" fill="#0f172a" letterSpacing="1.4">
                    <textPath href="#topArc" startOffset="50%" textAnchor="middle">MOTORHOME</textPath>
                  </text>
                  <text fontFamily="Chakra Petch, sans-serif" fontWeight="700" fontSize="14.5" fill="#1e3a5f" letterSpacing="1.2">
                    <textPath href="#bottomArc" startOffset="50%" textAnchor="middle">BARRACUDA</textPath>
                  </text>
                </svg>
              </div>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-black tracking-tight text-white sm:text-2xl">
                MOTORHOME BARRACUDA
              </h1>
              <span className="rounded-md border border-blue-400/40 bg-blue-500/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-blue-300">
                Agrale • Diário de Bordo
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              Base Oficial:{" "}
              <strong className="font-semibold text-amber-300">
                São Francisco do Sul - SC
              </strong>{" "}
              • Expedições Pai &amp; Mãe
            </p>
          </div>
        </div>

        {/* Navegação Principal + Conta da Família */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <Link
            href="/"
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${isMapActive
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
          >
            Mapa de Conquistas
          </Link>

          <Link
            href="/conquistas"
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${isTripsActive
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
          >
            Conquistas &amp; Medalhas
          </Link>

          <Link
            href="/paradas"
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${isStopsActive
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
          >
            Paradas
          </Link>

          <Link
            href="/na-estrada"
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${isRoadModeActive
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
          >
            Na Estrada
          </Link>

          <Link
            href="/viagens"
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${isAchievementsActive
              ? "bg-blue-600 text-white shadow-sm"
              : "border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
              }`}
          >
            Diário de Viagens
          </Link>

          <Link
            href="/registrar"
            className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${isRegisterActive
              ? "bg-orange-600 text-white"
              : "bg-orange-500 text-slate-950 shadow-sm hover:bg-orange-400"
              }`}
          >
            + Novo Registro
          </Link>

          <div className="ml-0.5 border-l border-slate-800 pl-2">
            <AuthHeaderButton userEmail={userEmail} />
          </div>
        </div>
      </div>
    </header>
  );
}