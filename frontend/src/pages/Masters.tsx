import { MasterCrud, createRestAdapter } from "@joseparedesc/master-crud";
import { useEffect, useMemo, useState } from "react";
import { API_URL, api, getToken } from "../api";
import { useAuth } from "../auth";
import { buildMasterConfig, paymentMethodConfig } from "../masterConfigs";
import { PageHeader } from "../components/layout/PageHeader";
import { Spinner, Tabs } from "../components/ui";
import { SuggestedAmounts } from "../features/masters/SuggestedAmounts";
import type { Category, PaymentMethod, TypeRow } from "../types";

function MasterTab({ kind }: { kind: "income" | "expense" }) {
  const { me } = useAuth();
  const [cats, setCats] = useState<Category[] | null>(null);

  useEffect(() => {
    setCats(null);
    api<Category[]>(`/categories/${kind}`).then(setCats);
  }, [kind]);

  const config = useMemo(() => cats && buildMasterConfig(kind, cats, me!.role), [cats, kind, me]);
  const adapter = useMemo(
    () =>
      config &&
      createRestAdapter<TypeRow>(config, {
        baseUrl: API_URL,
        getHeaders: async () => ({ Authorization: `Bearer ${await getToken()}` }),
      }),
    [config],
  );

  if (!config || !adapter) return <div className="flex justify-center py-16 text-primary_"><Spinner className="h-6 w-6" /></div>;
  return <MasterCrud adapter={adapter} config={config} currentUser={{ uid: String(me!.id) }} />;
}

const paymentMethodAdapter = createRestAdapter<PaymentMethod>(paymentMethodConfig, {
  baseUrl: API_URL,
  getHeaders: async () => ({ Authorization: `Bearer ${await getToken()}` }),
});

function PaymentMethodsTab() {
  const { me } = useAuth();
  const currentUser = useMemo(() => ({ uid: String(me!.id) }), [me]);
  return <MasterCrud adapter={paymentMethodAdapter} config={paymentMethodConfig} currentUser={currentUser} />;
}

export default function Masters() {
  const [kind, setKind] = useState<"income" | "expense" | "payment">("income");
  const [version, setVersion] = useState(0); // recarga la tabla tras guardar valores
  const { me } = useAuth();
  return (
    <>
      <PageHeader title="Maestros" description="Tipos de ingreso y de egreso con su categoría, y formas de pago. La cuenta contable la definen el contador y el administrador." />
      <div className="mb-5">
        <Tabs value={kind} onChange={setKind} items={[{ value: "income", label: "Ingresos" }, { value: "expense", label: "Egresos" }, { value: "payment", label: "Formas de pago" }]} />
      </div>
      <div className="animate-fade-in" key={kind}>
        {kind === "payment" ? (
          <PaymentMethodsTab />
        ) : (
          <>
            {me!.role !== "secretario" && (
              <div className="mb-3 flex justify-end"><SuggestedAmounts key={kind} kind={kind} onSaved={() => setVersion((v) => v + 1)} /></div>
            )}
            <MasterTab key={`${kind}-${version}`} kind={kind} />
          </>
        )}
      </div>
    </>
  );
}
