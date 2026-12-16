"use client";

export function PrintDiaryButton({
  label = "Imprimir / Salvar PDF",
}: {
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 shadow-sm hover:bg-slate-50"
    >
      {label}
    </button>
  );
}