"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

interface AuthHeaderButtonProps {
  userEmail: string | null;
}

export function AuthHeaderButton({ userEmail }: AuthHeaderButtonProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  if (!userEmail) {
    return (
      <Link
        href="/login"
        className="rounded-xl border border-blue-400/40 bg-blue-600/20 px-3.5 py-2 text-xs font-bold text-blue-200 transition hover:bg-blue-600/30 hover:text-white"
      >
        Entrar (Família)
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <span className="hidden rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 sm:inline-block">
        {userEmail}
      </span>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
      >
        {signingOut ? "Saindo..." : "Sair"}
      </button>
    </div>
  );
}