import { Eye, Pencil, Printer, ReceiptText, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, EmptyState, Modal, Table, TableWrap, Td, TdActions, Th, ThActions, Tr } from "../../components/ui";
import { money } from "../../format";
import type { Movement } from "../../types";

interface Props { rows: Movement[]; isIncome: boolean; onEdit: (m: Movement) => void; onDelete: (m: Movement) => void; onPrint?: (m: Movement) => void }

const Detail = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div><dt className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</dt><dd className="mt-0.5 break-words text-sm">{children || "—"}</dd></div>
);

export function MovementsTable({ rows, isIncome, onEdit, onDelete, onPrint }: Props) {
  const [detail, setDetail] = useState<Movement | null>(null);
  const Actions = ({ m }: { m: Movement }) => (
    <div className="flex justify-end gap-1">
      <Button size="sm" variant="ghost" aria-label={`Ver detalle de ${m.typeName}`} title="Ver detalle completo" onClick={() => setDetail(m)}><Eye className="h-3.5 w-3.5" /></Button>
      {onPrint && (
        <Button size="sm" variant="ghost" aria-label={`Imprimir comprobante de ${m.typeName}`} title="Imprimir comprobante (media hoja carta)" onClick={() => onPrint(m)}><Printer className="h-3.5 w-3.5" /></Button>
      )}
      {m.periodStatus === "OPEN" && (
        <>
          <Button size="sm" variant="ghost" aria-label={`Editar ${m.typeName}`} onClick={() => onEdit(m)}><Pencil className="h-3.5 w-3.5" /></Button>
          <Button size="sm" variant="ghost" aria-label={`Eliminar ${m.typeName}`} onClick={() => onDelete(m)} className="text-danger hover:bg-danger-soft"><Trash2 className="h-3.5 w-3.5" /></Button>
        </>
      )}
    </div>
  );
  if (!rows.length)
    return <TableWrap><EmptyState icon={ReceiptText} title="Sin registros">No hay movimientos para el período y la búsqueda elegidos.</EmptyState></TableWrap>;
  return (
    <>
    {/* Móvil: una tarjeta por registro */}
    <ul className="space-y-3 md:hidden">
      {rows.map((m) => (
        <li key={m.id} className="rounded-xl border border-line bg-surface p-4 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">{m.typeName}</p>
              <Badge tone={m.categoryCode === "ESTIPENDIO" ? "primary" : "neutral"}>{m.categoryName}</Badge>
            </div>
            <p className="shrink-0 text-right font-semibold tabular-nums">{money(m.amount)}{m.fixedAmount && <span className="ml-1 text-xs font-normal text-muted">(fijo)</span>}</p>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
            <Detail label="Fecha">{m.date}</Detail>
            <Detail label="Forma de pago">{m.paymentMethodName}</Detail>
            {m.usesDate && <Detail label="Fecha asociada">{m.eventDate}</Detail>}
            <Detail label="Responsable">{m.responsible}</Detail>
            <Detail label="Identificación">{m.idType ? `${m.idType} ${m.idNumber ?? ""}` : null}</Detail>
          </dl>
          {m.description && <p className="mt-2 line-clamp-2 break-words text-sm text-muted">{m.description}</p>}
          <div className="mt-3 border-t border-line pt-2"><Actions m={m} /></div>
        </li>
      ))}
    </ul>
    <TableWrap className="hidden md:block">
      <Table>
        <thead>
          <tr>
            <Th>Fecha</Th><Th>Tipo</Th>{rows.some((m) => m.usesDate) && <Th>Fecha asociada</Th>}<Th>Forma de pago</Th><Th>Responsable</Th><Th>Contacto</Th><Th>Descripción</Th><Th className="text-right">Monto</Th><ThActions><span className="sr-only">Acciones</span></ThActions>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <Tr key={m.id}>
              <Td className="whitespace-nowrap tabular-nums">{m.date}</Td>
              <Td>
                <p className="font-medium">{m.typeName}</p>
                <Badge tone={m.categoryCode === "ESTIPENDIO" ? "primary" : "neutral"}>{m.categoryName}</Badge>
              </Td>
              {rows.some((x) => x.usesDate) && <Td className="whitespace-nowrap tabular-nums">{m.usesDate ? m.eventDate ?? "—" : "—"}</Td>}
              <Td>{m.paymentMethodName ?? "—"}</Td>
              <Td>
                <p className="font-medium">{m.responsible ?? "—"}</p>
                {m.idType && <p className="whitespace-nowrap text-xs text-muted">{m.idType} {m.idNumber}</p>}
              </Td>
              <Td className="text-muted">
                <p className="whitespace-nowrap">{m.phone ?? "—"}</p>
                {m.email && <p className="text-xs">{m.email}</p>}
                {m.address && <p className="max-w-[12rem] text-xs">{m.address}</p>}
              </Td>
              <Td className="max-w-[16rem] text-muted">
                {m.description ? <p className="line-clamp-2 break-words" title="Ver descripción completa">{m.description}</p> : "—"}
                {m.description && m.description.length > 70 && (
                  <button type="button" onClick={() => setDetail(m)} className="mt-0.5 text-xs font-semibold text-primary_ hover:underline">Ver completo</button>
                )}
              </Td>
              <Td className="whitespace-nowrap text-right font-medium tabular-nums">{money(m.amount)} {m.fixedAmount && <span className="ml-1 text-xs text-muted">(fijo)</span>}</Td>
              <TdActions><Actions m={m} /></TdActions>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableWrap>
    <Modal
      open={detail !== null} onClose={() => setDetail(null)} size="lg"
      title={detail ? `${detail.typeName} · ${money(detail.amount)}` : ""}
      footer={detail && onPrint ? <Button variant="secondary" onClick={() => onPrint(detail)}><Printer className="h-4 w-4" />Imprimir</Button> : undefined}
    >
      {detail && (
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Detail label="Fecha">{detail.date}</Detail>
            <Detail label="Forma de pago">{detail.paymentMethodName}</Detail>
            {detail.usesDate && <Detail label="Fecha asociada">{detail.eventDate}</Detail>}
            <Detail label="Categoría">{detail.categoryName}</Detail>
            <Detail label="Monto">{money(detail.amount)}{detail.fixedAmount ? " (fijo)" : ""}</Detail>
            <Detail label="Responsable">{detail.responsible}</Detail>
            <Detail label="Identificación">{detail.idType ? `${detail.idType} ${detail.idNumber ?? ""}` : null}</Detail>
            <Detail label="Teléfono">{detail.phone}</Detail>
            <Detail label="Correo">{detail.email}</Detail>
            <div className="col-span-2"><Detail label="Dirección">{detail.address}</Detail></div>
          </dl>
          <div className="rounded-lg border border-line bg-mist/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Descripción</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">{detail.description || "—"}</p>
          </div>
        </div>
      )}
    </Modal>
    </>
  );
}
