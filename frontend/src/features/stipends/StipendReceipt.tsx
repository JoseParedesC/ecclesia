import type { ReactNode } from "react";
import { CalendarDays, Contact, MapPin, Phone, User } from "lucide-react";
import { money } from "../../format";
import type { Parish, StipendReceiptData } from "../../types";

/** Número del comprobante: el consecutivo configurado (receiptNo); si el registro no lo trae, el id. */
export const receiptNumber = (r: { id: number; receiptNo?: number | null }) => `EST-${String(r.receiptNo ?? r.id).padStart(6, "0")}`;
export const formatReceiptNo = (n: number) => `EST-${String(n).padStart(6, "0")}`;
const registeredAt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—";

/* Paleta propia del comprobante (siempre clara, también al imprimir). */
const NAVY = "#0f2447";
const BLUE_BG = "#e3eaf5";
const BLUE_LINE = "#8fa3c0";
const BLUE_BOX = "#6b86a8";
const BEIGE = "#efebe2";

const Item = ({ icon, label, children, className = "" }: { icon: ReactNode; label: string; children: ReactNode; className?: string }) => (
  <p className={`flex min-w-0 items-center gap-1.5 text-[12px] leading-snug ${className}`} style={{ color: NAVY }}>
    <span className="shrink-0 opacity-70">{icon}</span>
    <span className="min-w-0 break-words">{label}: {children || "—"}</span>
  </p>
);

const Label = ({ children }: { children: ReactNode }) => (
  <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: NAVY }}>{children}</p>
);

/**
 * Comprobante de estipendio: encabezado de la parroquia, responsable, datos de la intención y valor recibido.
 * Al imprimir ocupa como máximo media hoja carta (dos comprobantes por hoja).
 * Es el mismo formato en el listado de ingresos y en el reporte de estipendios.
 */
export function StipendReceipt({ r, parish }: { r: StipendReceiptData; parish: Parish | null }) {
  const contact = [parish?.phone, parish?.email].filter(Boolean).join(" | ");
  const place = parish ? `${parish.address} · ${parish.city}, ${parish.department}` : "";
  const idText = r.idType ? `${r.idType} ${r.idNumber ?? ""}`.trim() : null;
  const icon = "h-3.5 w-3.5";

  return (
    <section
      className="stipend-receipt break-inside-avoid rounded-2xl border bg-white p-4 text-ink print:max-h-[4.9in] print:overflow-hidden print:rounded-xl print:p-[0.18in]"
      style={{ borderColor: "#c9ccd2", WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
      aria-label={`Comprobante ${receiptNumber(r)}`}
    >
      {/* Encabezado */}
      <header className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full" style={{ background: "#bcd3ea" }}>
            {parish?.logo && <img src={parish.logo} alt="" className="h-12 w-12 object-contain" />}
          </div>
          <div className="min-w-0 leading-snug" style={{ color: NAVY }}>
            <p className="text-[17px] font-extrabold uppercase leading-tight">{parish?.name ?? "Ecclesia · Finanzas parroquiales"}</p>
            <p className="text-[12px] uppercase">Comprobante de estipendio</p>
            {(place || contact) && (
              <p className="text-[10px] leading-tight">{[place, contact].filter(Boolean).join(" | ")}</p>
            )}
          </div>
        </div>
        <div className="shrink-0 rounded-xl border px-4 py-2.5" style={{ background: "#b8cde6", borderColor: BLUE_LINE }}>
          <p className="text-[20px] font-extrabold tabular-nums tracking-tight" style={{ color: NAVY }}>{receiptNumber(r)}</p>
        </div>
      </header>

      {/* Responsable / cliente */}
      <div className="relative mt-3 rounded-xl border px-3 pb-2.5 pt-7" style={{ background: BLUE_BG, borderColor: BLUE_LINE }}>
        <span
          className="absolute -left-px -top-px flex items-center gap-1.5 rounded-br-xl rounded-tl-xl px-3 py-1 text-[11px] font-bold uppercase"
          style={{ background: "#cfdcee", color: NAVY }}
        >
          <User className={icon} /> Responsable / Cliente
        </span>
        <div className="grid grid-cols-3 gap-x-4 gap-y-1.5">
          <p className="min-w-0 break-words text-[14px] leading-snug" style={{ color: NAVY }}>
            Nombre: <b className="font-extrabold uppercase">{r.responsible ?? "—"}</b>
          </p>
          <Item icon={<Contact className={icon} />} label="Identificación">{idText}</Item>
          <Item icon={<Phone className={icon} />} label="Teléfono">{r.phone}</Item>
          <Item icon={<MapPin className={icon} />} label="Dirección">{r.address}</Item>
          <Item icon={<CalendarDays className={icon} />} label="Fecha de registro" className="col-span-2">{r.date}</Item>
        </div>
      </div>

      {/* Estipendio */}
      <div className="mt-3 rounded-xl border px-3 pt-2.5" style={{ borderColor: "#c9ccd2" }}>
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <Label>Tipo de estipendio</Label>
            <p className="text-[14px] leading-snug" style={{ color: NAVY }}>{r.typeName}</p>
          </div>
          <div className="shrink-0">
            <Label>Se realizará el</Label>
            <p className="text-[14px] leading-snug tabular-nums" style={{ color: NAVY }}>{r.eventDate ?? "—"}</p>
          </div>
        </div>
        <div className="-mx-1.5 mt-2 mb-1.5 rounded-lg px-2 py-1.5" style={{ background: BEIGE }}>
          <Label>Mención o petición</Label>
          <p className="line-clamp-3 break-words text-[14px] font-extrabold uppercase leading-snug" style={{ color: NAVY }}>{r.description || "—"}</p>
        </div>
      </div>

      {/* Pie */}
      <footer className="mt-3 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[11px]" style={{ color: NAVY }}>Registrado por {r.registeredBy ?? "—"} | {registeredAt(r.createdAt)}</p>
          <div className="mt-6 w-56 border-t pt-0.5" style={{ borderColor: NAVY }}>
            <p className="text-[11px] uppercase" style={{ color: NAVY }}>Recibido por</p>
          </div>
        </div>
        <div className="shrink-0 rounded-xl px-6 py-2.5 text-right text-white" style={{ background: BLUE_BOX }}>
          <p className="text-[11px] font-semibold uppercase tracking-wide opacity-90">Valor recibido</p>
          <p className="text-[24px] font-extrabold leading-tight tabular-nums">{money(r.amount)}</p>
        </div>
      </footer>
    </section>
  );
}

/** Varios comprobantes en la hoja: dos por hoja carta al imprimir. */
export function StipendSheet({ rows, parish }: { rows: StipendReceiptData[]; parish: Parish | null }) {
  return <div className="grid gap-5 print:gap-[0.12in]">{rows.map((r) => <StipendReceipt key={r.id} r={r} parish={parish} />)}</div>;
}
