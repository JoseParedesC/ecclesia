import { useEffect, useId, type ReactNode } from "react";
import { X } from "lucide-react";
import { Button } from "./Button";
import { useDialogFocus } from "./useDialogFocus";

interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: "md" | "lg" }

/** Diálogo modal: se cierra con Esc, con clic fuera o con el botón de cierre. El contenido hace scroll si es largo. */
export function Modal({ open, title, onClose, children, footer, size = "md" }: Props) {
  const titleId = useId();
  const ref = useDialogFocus<HTMLDivElement>(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-2 sm:p-4 print:hidden">
      <div className="absolute inset-0 animate-fade-in bg-ink/50" onClick={onClose} />
      <div
        ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`relative flex max-h-[92vh] w-full animate-scale-in flex-col rounded-xl border border-line bg-surface shadow-card ${size === "lg" ? "max-w-2xl" : "max-w-lg"}`}
      >
        <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
          <h2 id={titleId} className="text-lg">{title}</h2>
          <Button size="sm" variant="ghost" aria-label="Cerrar" onClick={onClose}><X className="h-4 w-4" /></Button>
        </header>
        <div className="overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
        <footer className="flex flex-wrap justify-end gap-2 border-t border-line px-4 py-3 sm:px-5">
          {footer}
          <Button variant="secondary" onClick={onClose}>Cerrar</Button>
        </footer>
      </div>
    </div>
  );
}
