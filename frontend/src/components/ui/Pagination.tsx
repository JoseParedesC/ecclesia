import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./Button";

export const PAGE_SIZES = [10, 25, 50, 100] as const;

interface Props { page: number; pageSize: number; total: number; onPage: (p: number) => void; onPageSize: (s: number) => void }

/** Paginación en cliente: «Mostrando 1–10 de 87», selector de tamaño y anterior/siguiente con números. */
export function Pagination({ page, pageSize, total, onPage, onPageSize }: Props) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  // Ventana de números: primera, última y vecinas de la actual
  const nums = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span>Mostrando <b className="text-ink">{from}–{to}</b> de <b className="text-ink">{total}</b></span>
        <label className="flex items-center gap-1.5">
          Filas
          <select
            value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}
            className="h-8 rounded-md border border-line bg-surface px-2 text-sm text-ink"
          >
            {PAGE_SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <div className="flex w-full items-center justify-between gap-1 sm:w-auto sm:justify-end">
        <Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior"><ChevronLeft className="h-4 w-4" /></Button>
        <span className="px-2 text-xs sm:hidden">Página <b className="text-ink">{page}</b> de {pages}</span>
        {nums.map((n, i) => (
          <span key={n} className="hidden items-center gap-1 sm:flex">
            {i > 0 && n - nums[i - 1] > 1 && <span aria-hidden="true">…</span>}
            <Button size="sm" variant={n === page ? "primary" : "ghost"} aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}>{n}</Button>
          </span>
        ))}
        <Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Página siguiente"><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </nav>
  );
}
