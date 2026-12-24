import { HandCoins } from "lucide-react";
import { useState } from "react";
import { api, send } from "../../api";
import { Alert, Button, Modal, MoneyInput, Spinner, useToast } from "../../components/ui";
import type { TypeRow } from "../../types";

const toRaw = (n: number | null) => (n == null ? "" : String(Number(n)));

/** Define en un solo paso los valores sugeridos y fijos de los tipos cuya categoría los usa. */
export function SuggestedAmounts({ kind, onSaved }: { kind: "income" | "expense"; onSaved: () => void }) {
  const path = `/${kind}-types`;
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<TypeRow[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const changed = (rows ?? []).filter((t) => drafts[t.id] !== toRaw(t.defaultAmount));

  async function show() {
    setOpen(true); setRows(null); setError("");
    try {
      const list = (await api<TypeRow[]>(path)).filter((t) => t.hasDefaultAmount);
      setDrafts(Object.fromEntries(list.map((t) => [t.id, toRaw(t.defaultAmount)])));
      setRows(list);
    } catch (e) { setError((e as Error).message); setRows([]); }
  }

  async function save() {
    if (changed.some((t) => drafts[t.id] !== "" && !(Number(drafts[t.id]) > 0)))
      return setError("Cada valor debe ser mayor que cero. Deja el campo vacío para quitarlo.");
    setSaving(true); setError("");
    const failed: string[] = [];
    let saved = 0;
    for (const t of changed) {
      try {
        const u = await send<TypeRow>(`${path}/${t.id}/default-amount`, "PATCH", { defaultAmount: drafts[t.id] === "" ? null : Number(drafts[t.id]) });
        setRows((r) => r?.map((x) => (x.id === t.id ? u : x)) ?? r);
        setDrafts((d) => ({ ...d, [t.id]: toRaw(u.defaultAmount) }));
        saved++;
      } catch (e) { failed.push(`${t.name}: ${(e as Error).message}`); }
    }
    setSaving(false);
    if (saved) onSaved();
    if (failed.length) return setError(`No se guardó: ${failed.join(" · ")}`);
    toast.success("Valores guardados");
    setOpen(false);
  }

  return (
    <>
      <Button onClick={show}><HandCoins className="h-4 w-4" aria-hidden="true" />Definir valores</Button>
      <Modal
        open={open} title="Valores sugeridos y fijos" onClose={() => !saving && setOpen(false)}
        footer={<Button variant="primary" loading={saving} disabled={!changed.length} onClick={save}>Guardar cambios</Button>}
      >
        <p className="mb-4 text-sm text-muted">Deja un campo vacío para no definir valor. Si cierras sin guardar, los cambios se descartan.</p>
        {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
        {rows === null ? (
          <div role="status" aria-label="Cargando" className="flex justify-center py-8"><Spinner className="h-5 w-5" /></div>
        ) : !rows.length ? (
          !error && <p className="text-sm">Ningún tipo usa valor sugerido. Actívalo en Configuración → Categorías.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {rows.map((t) => (
              <MoneyInput
                key={t.id} label={`${t.name}${t.active ? "" : " (inactivo)"}`} value={drafts[t.id] ?? ""} disabled={saving}
                hint={t.defaultAmountEditable ? "Sugerido: se puede cambiar al registrar." : "Fijo: no se puede cambiar al registrar."}
                onValueChange={(raw) => setDrafts((d) => ({ ...d, [t.id]: raw }))}
              />
            ))}
          </div>
        )}
      </Modal>
    </>
  );
}
