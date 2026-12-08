import { Router } from "express";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool, tx } from "../db.js";
import { HttpError } from "../errors.js";
import { KINDS, type Kind } from "../kinds.js";
import { todayISO } from "../services/dates.js";
import { nextReceiptNo } from "../services/receipts.js";
import { requireOpenPeriodForDate } from "../services/periods.js";
import { refineIdNumber, responsibleShape } from "../services/responsible.js";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");

const bodySchema = z
  .object({
    typeId: z.number().int().positive(),
    paymentMethodId: z.number({ required_error: "La forma de pago es obligatoria", invalid_type_error: "La forma de pago es obligatoria" }).int().positive(),
    date: isoDate.optional(), // en ingresos se ignora: la fecha de registro es la fecha actual y no se edita
    amount: z.number().positive().multipleOf(0.01),
    description: z.string().trim().max(1000).nullish(),
    eventDate: isoDate.nullish(),
    ...responsibleShape,
  })
  .superRefine(refineIdNumber);

export function movementsRouter(kind: Kind) {
  const k = KINDS[kind];
  const r = Router();
  const intentionSel = "m.event_date";

  const select = `SELECT m.id, m.${k.fk} AS "typeId", t.name AS "typeName", c.code AS "categoryCode",
      c.name AS "categoryName", c.has_default_amount AS "hasDefaultAmount", c.default_amount_editable AS "defaultAmountEditable", c.uses_date AS "usesDate", c.date_required AS "dateRequired", t.default_amount AS "defaultAmount", (c.has_default_amount AND NOT c.default_amount_editable) AS "fixedAmount", t.account_code AS "accountCode", m.date, m.amount, m.description,
      m.payment_method_id AS "paymentMethodId", pm.name AS "paymentMethodName",
      ${intentionSel} AS "eventDate", m.period_id AS "periodId", p.status AS "periodStatus",
      m.responsible_name AS "responsible", m.address, m.id_type AS "idType", m.id_number AS "idNumber",
      m.contact_phone AS "phone", m.email, ${kind === "income" ? "m.receipt_no" : "NULL::int"} AS "receiptNo", m.created_at AS "createdAt", COALESCE(u.name, u.email) AS "registeredBy"
    FROM ${k.mov} m JOIN ${k.type} t ON t.id = m.${k.fk} JOIN ${k.cat} c ON c.id = t.category_id
    JOIN periods p ON p.id = m.period_id LEFT JOIN users u ON u.id = m.created_by
    LEFT JOIN payment_methods pm ON pm.id = m.payment_method_id`;

  /** Valida tipo/categoría y la regla de estipendio. Devuelve valores normalizados. */
  async function normalize(c: PoolClient, b: z.infer<typeof bodySchema>, mustBeActive: boolean, existingAmount?: number) {
    const { rows } = await c.query(
      `SELECT t.active, t.default_amount, cat.code, cat.has_default_amount, cat.default_amount_editable, cat.uses_date, cat.date_required FROM ${k.type} t JOIN ${k.cat} cat ON cat.id = t.category_id WHERE t.id = $1`,
      [b.typeId],
    );
    if (!rows[0]) throw new HttpError(422, "El tipo seleccionado no existe.");
    if (mustBeActive && !rows[0].active) throw new HttpError(422, "El tipo seleccionado está inactivo.");
    const cfg = rows[0];
    const description = b.description?.trim() || null;
    if (k.stipendCode !== null && cfg.code === k.stipendCode && !description)
      throw new HttpError(422, "Un estipendio requiere la descripción (mención/petición).");
    // Fecha según la configuración de la categoría
    if (cfg.uses_date && cfg.date_required && !b.eventDate)
      throw new HttpError(422, "Esta categoría exige la fecha asociada al movimiento.");
    // Valor sugerido no modificable: el monto debe ser el sugerido del tipo
    if (cfg.has_default_amount && !cfg.default_amount_editable && existingAmount !== b.amount) {
      if (cfg.default_amount == null)
        throw new HttpError(422, "Configura el valor fijo de este tipo en Maestros antes de registrar movimientos.");
      if (Number(cfg.default_amount) !== b.amount)
        throw new HttpError(422, `El valor de este tipo no se puede cambiar (${cfg.default_amount}).`);
    }
    return { description, eventDate: cfg.uses_date ? b.eventDate ?? null : null };
  }

  /** La forma de pago debe existir; solo se exige activa si es nueva o cambió (no bloquea editar históricos). */
  async function checkPaymentMethod(c: PoolClient, id: number, currentId?: number | null) {
    const { rows } = await c.query("SELECT active FROM payment_methods WHERE id = $1", [id]);
    if (!rows[0]) throw new HttpError(422, "La forma de pago seleccionada no existe.");
    if (!rows[0].active && id !== currentId) throw new HttpError(422, "La forma de pago seleccionada está inactiva.");
  }

  async function existing(c: PoolClient, id: number) {
    const { rows } = await c.query(
      `SELECT m.id, m.${k.fk} AS "typeId", m.payment_method_id AS "paymentMethodId", m.date, m.amount, p.status, p.year, p.month FROM ${k.mov} m JOIN periods p ON p.id = m.period_id WHERE m.id = $1 FOR UPDATE OF m`,
      [id],
    );
    if (!rows[0]) throw new HttpError(404, "Movimiento no encontrado.");
    if (rows[0].status !== "OPEN")
      throw new HttpError(409, `El período ${rows[0].year}-${String(rows[0].month).padStart(2, "0")} está cerrado.`);
    return rows[0] as { id: number; typeId: number; paymentMethodId: number | null; date: string; amount: number | string };
  }

  /**
   * Fecha del movimiento. Ingreso: la fecha actual al crear, y se conserva al editar (no es editable).
   * Egreso: la envía el cliente.
   */
  function movementDate(b: z.infer<typeof bodySchema>, current?: string) {
    const date = kind === "income" ? current ?? todayISO() : b.date;
    if (!date) throw new HttpError(422, "La fecha es obligatoria.");
    return date;
  }

  /** Columnas de la tabla de movimientos a partir del cuerpo validado (los nombres salen del código, no del cliente). */
  function columns(b: z.infer<typeof bodySchema>, periodId: number, date: string, n: Awaited<ReturnType<typeof normalize>>) {
    const data: Record<string, unknown> = {
      [k.fk]: b.typeId,
      period_id: periodId,
      payment_method_id: b.paymentMethodId,
      date,
      amount: b.amount,
      description: n.description,
      responsible_name: b.responsible,
      address: b.address,
      id_type: b.idType,
      id_number: b.idNumber,
      contact_phone: b.phone,
      email: b.email ?? null,
    };
    data.event_date = n.eventDate;
    return data;
  }

  // Listado con búsqueda (responsable, identificación, tipo, descripción) y filtros por período y tipo
  r.get("/", async (req, res) => {
    const periodId = req.query.periodId ? Number(req.query.periodId) : null;
    const typeId = req.query.typeId ? Number(req.query.typeId) : null;
    const search = String(req.query.search ?? "").trim();
    const { rows } = await pool.query(
      `${select}
        WHERE ($1::int IS NULL OR m.period_id = $1)
          AND ($2::int IS NULL OR m.${k.fk} = $2)
          AND ($3::text = '' OR m.responsible_name ILIKE '%' || $3 || '%' OR m.id_number ILIKE '%' || $3 || '%'
               OR t.name ILIKE '%' || $3 || '%' OR m.description ILIKE '%' || $3 || '%')
        ORDER BY m.date DESC, m.id DESC`,
      [periodId, typeId, search],
    );
    res.json(rows);
  });

  // Detalle de un registro (lo usa la pantalla de edición)
  r.get("/:id", async (req, res) => {
    const { rows } = await pool.query(`${select} WHERE m.id = $1`, [Number(req.params.id)]);
    if (!rows[0]) throw new HttpError(404, "Movimiento no encontrado.");
    res.json(rows[0]);
  });

  r.post("/", async (req, res) => {
    const b = bodySchema.parse(req.body);
    const id = await tx(async (c) => {
      const date = movementDate(b);
      const periodId = await requireOpenPeriodForDate(c, date);
      const n = await normalize(c, b, true);
      await checkPaymentMethod(c, b.paymentMethodId);
      const data: Record<string, unknown> = { ...columns(b, periodId, date, n), created_by: req.user!.id };
      if (kind === "income") data.receipt_no = await nextReceiptNo(c);
      const cols = Object.keys(data);
      const { rows } = await c.query(
        `INSERT INTO ${k.mov} (${cols.join(",")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id`,
        Object.values(data),
      );
      return rows[0].id as number;
    });
    res.status(201).json((await pool.query(`${select} WHERE m.id = $1`, [id])).rows[0]);
  });

  r.patch("/:id", async (req, res) => {
    const id = Number(req.params.id);
    const b = bodySchema.parse(req.body);
    await tx(async (c) => {
      const cur = await existing(c, id);
      const date = movementDate(b, cur.date);
      const periodId = await requireOpenPeriodForDate(c, date);
      const n = await normalize(c, b, b.typeId !== cur.typeId, b.typeId === cur.typeId ? Number(cur.amount) : undefined);
      await checkPaymentMethod(c, b.paymentMethodId, cur.paymentMethodId);
      const data = columns(b, periodId, date, n);
      const cols = Object.keys(data);
      await c.query(
        `UPDATE ${k.mov} SET ${cols.map((col, i) => `${col}=$${i + 2}`).join(",")}, updated_at=now() WHERE id=$1`,
        [id, ...Object.values(data)],
      );
    });
    res.json((await pool.query(`${select} WHERE m.id = $1`, [id])).rows[0]);
  });

  r.delete("/:id", async (req, res) => {
    const id = Number(req.params.id);
    await tx(async (c) => {
      await existing(c, id);
      await c.query(`DELETE FROM ${k.mov} WHERE id=$1`, [id]);
    });
    res.status(204).end();
  });

  return r;
}
