import { AlertTriangle, Hash } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { api, send } from "../../api";
import { Alert, Button, Card, CardBody, CardHeader, Input, Modal, Spinner, useToast } from "../../components/ui";
import type { ReceiptPreview, ReceiptSettings } from "../../types";
import { formatReceiptNo } from "../stipends/StipendReceipt";

const fmtDate = (iso: string | null) => (iso ? iso.split("-").reverse().join("/") : "—");
const fmtNo = (n: number | null) => (n === null ? "—" : formatReceiptNo(n));

const Item = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="min-w-0">
    <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
    <p className="text-sm font-semibold tabular-nums">{children}</p>
  </div>
);

/**
 * Consecutivo de los comprobantes de ingreso (EST-000001…). Solo sacerdote y administrador (lo controla la página).
 * - Sin ingresos: basta con definir el consecutivo inicial.
 * - Con ingresos: pide la fecha desde la que se actualizan, muestra un resumen y exige confirmar antes de renumerar.
 */
export function ReceiptNumbering() {
  const toast = useToast();
  const [settings, setSettings] = useState<ReceiptSettings | null>(null);
  const [loadError, setLoadError] = useState("");
  const [start, setStart] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [mode, setMode] = useState<"all" | "date">("date"); // all = desde el primer ingreso
  const [errors, setErrors] = useState<{ start?: string; fromDate?: string }>({});
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<{ start: number; fromDate: string; preview: ReceiptPreview } | null>(null);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const s = await api<ReceiptSettings>("/receipts/settings");
      setSettings(s);
      setStart(String(s.start));
    } catch (e) {
      setLoadError((e as Error).message);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const hasIncomes = (settings?.incomeCount ?? 0) > 0;

  async function save(n: number, from: string | null, confirm: boolean) {
    const r = await send<{ ok: true; renumbered: number }>("/receipts/settings", "PUT", { start: n, fromDate: from, confirm });
    toast.success(r.renumbered > 0 ? `Consecutivo actualizado: ${r.renumbered} ingresos renumerados.` : "Consecutivo inicial guardado.");
    setPending(null);
    setFromDate("");
    await load();
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    const n = Number(start);
    const f: typeof errors = {};
    if (!start.trim()) f.start = "El consecutivo inicial es obligatorio";
    else if (!Number.isInteger(n) || n < 1) f.start = "Debe ser un número entero mayor o igual a 1";
    else if (n > 99_999_999) f.start = "Es demasiado grande";
    const from = mode === "all" ? settings?.firstDate ?? "" : fromDate;
    if (hasIncomes && !from) f.fromDate = "Indica desde qué fecha se actualizan los consecutivos";
    setErrors(f);
    if (Object.keys(f).length) return;

    setChecking(true);
    try {
      if (!hasIncomes) return await save(n, null, false);
      // Simulación: no modifica nada; dice cuántos ingresos cambiarían de número
      const preview = await send<ReceiptPreview>("/receipts/preview", "POST", { start: n, fromDate: from });
      if (preview.affected === 0) return await save(n, from, false); // nada que renumerar: solo se guarda el inicial
      if (preview.maxBefore !== null && n <= preview.maxBefore) {
        setErrors({ start: `Debe ser mayor a ${preview.maxBefore}, el último número anterior al ${fmtDate(from)}` });
        return;
      }
      setPending({ start: n, fromDate: from, preview }); // pide confirmación
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setChecking(false);
    }
  }

  async function confirm() {
    if (!pending) return;
    setSaving(true);
    try {
      await save(pending.start, pending.fromDate, true);
    } catch (err) {
      setPending(null);
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const pv = pending?.preview;

  return (
    <Card className="mt-5">
      <CardHeader
        title="Consecutivo de comprobantes"
        description="Número con el que se emiten los comprobantes de ingreso. El siguiente es el mayor entre el consecutivo inicial y el último emitido + 1."
      />
      <CardBody className="space-y-5">
        {!settings && !loadError && <div className="flex justify-center py-6 text-primary_"><Spinner className="h-5 w-5" /></div>}
        {loadError && <Alert tone="error">{loadError} <button className="font-semibold underline" onClick={() => void load()}>Reintentar</button></Alert>}
        {settings && (
          <>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Item label="Inicial configurado">{fmtNo(settings.start)}</Item>
              <Item label="Último emitido">{fmtNo(settings.lastNo)}</Item>
              <Item label="Siguiente comprobante">{fmtNo(settings.nextNo)}</Item>
              <Item label="Ingresos registrados">{settings.incomeCount}</Item>
            </div>

            <form onSubmit={submit} noValidate className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Consecutivo inicial" inputMode="numeric" required autoComplete="off" value={start} error={errors.start}
                  hint={`Se mostrará como ${start && Number(start) >= 1 ? fmtNo(Number(start)) : "EST-000000"}`}
                  onChange={(e) => setStart(e.target.value.replace(/\D/g, "").slice(0, 8))}
                />
                {hasIncomes && (
                  <fieldset className="sm:col-span-2">
                    <legend className="mb-1.5 text-sm font-medium">Actualizar ingresos</legend>
                    <div className="flex flex-col gap-2 sm:flex-row sm:gap-6">
                      {([["all", `Desde el primer ingreso (${fmtDate(settings.firstDate)}): todos`], ["date", "Desde una fecha"]] as const).map(([v, label]) => (
                        <label key={v} className="flex items-center gap-2 text-sm">
                          <input type="radio" name="receipt-mode" className="h-4 w-4 accent-primary" checked={mode === v} onChange={() => { setMode(v); setErrors((x) => ({ ...x, fromDate: undefined })); }} />
                          {label}
                        </label>
                      ))}
                    </div>
                    {mode === "all" && <p className="mt-1.5 text-xs text-muted">Se renumeran todos los ingresos, hasta el {fmtDate(settings.lastDate)}.</p>}
                  </fieldset>
                )}
                {hasIncomes && mode === "date" && (
                  <Input
                    label="Actualizar ingresos desde" type="date" required value={fromDate} error={errors.fromDate}
                    min={settings.firstDate ?? undefined}
                    hint={`Ya hay ingresos (del ${fmtDate(settings.firstDate)} al ${fmtDate(settings.lastDate)}). Desde esta fecha se renumeran; los anteriores conservan su número.`}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                )}
              </div>
              {error && <Alert tone="error">{error}</Alert>}
              <div className="flex justify-end">
                <Button type="submit" variant="primary" loading={checking}><Hash className="h-4 w-4" aria-hidden="true" />{hasIncomes ? "Revisar y actualizar" : "Guardar consecutivo"}</Button>
              </div>
            </form>
          </>
        )}
      </CardBody>

      <Modal
        open={!!pending} title="Confirmar renumeración" onClose={() => !saving && setPending(null)}
        footer={<Button variant="danger" loading={saving} onClick={() => void confirm()}>Sí, renumerar {pv?.affected} ingresos</Button>}
      >
        {pending && pv && (
          <div className="space-y-4 text-sm">
            <p>
              Se renumerarán <strong>{pv.affected}</strong> de {pv.totalIncomes} ingresos, {pv.affected === pv.totalIncomes ? <>es decir, <strong>todos</strong> (desde el primero, {fmtDate(pending.fromDate)}),</> : <>los registrados desde el <strong>{fmtDate(pending.fromDate)}</strong>,</>}
              en orden de fecha.{pv.affected < pv.totalIncomes && " Los anteriores conservan su número."}
            </p>
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-mist/50 p-3">
              <Item label="Rango actual">{fmtNo(pv.firstOld)} → {fmtNo(pv.lastOld)}</Item>
              <Item label="Rango nuevo">{fmtNo(pv.firstNew)} → {fmtNo(pv.lastNew)}</Item>
            </div>
            {pv.affectedClosed > 0 && (
              <Alert tone="warning">
                <span className="flex items-start gap-1.5"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span><strong>{pv.affectedClosed}</strong> de estos ingresos están en períodos cerrados. Cambiará el número de comprobantes ya impresos o entregados.</span></span>
              </Alert>
            )}
            <p className="text-muted">Esta acción cambia los números de los comprobantes y no se puede deshacer automáticamente.</p>
          </div>
        )}
      </Modal>
    </Card>
  );
}
