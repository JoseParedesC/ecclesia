import { Router } from "express";
import { z } from "zod";
import { pool } from "../db.js";
import { KINDS } from "../kinds.js";

export const reportsRouter = Router(); // todos los roles autenticados

const r2 = (n: number) => Math.round(n * 100) / 100;
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");
const rangeOk = (q: { from?: string; to?: string }) => !q.from || !q.to || q.from <= q.to;
const rangeMsg = { message: "La fecha inicial no puede ser posterior a la final." };

interface Row { amount: number; category: string; categoryName: string }
function summarize<T extends Row>(rows: T[]) {
  const map = new Map<string, { code: string; name: string; count: number; total: number }>();
  for (const r of rows) {
    const e = map.get(r.category) ?? { code: r.category, name: r.categoryName, count: 0, total: 0 };
    e.count += 1;
    e.total = r2(e.total + r.amount);
    map.set(r.category, e);
  }
  return { count: rows.length, total: r2(rows.reduce((a, r) => a + r.amount, 0)), byCategory: [...map.values()] };
}

// Ingresos o egresos con filtros: rango de fechas, categoría y tipo
const movementsQ = z
  .object({
    kind: z.enum(["income", "expense"]),
    from: opt(isoDate), to: opt(isoDate),
    categoryId: opt(z.coerce.number().int().positive()),
    typeId: opt(z.coerce.number().int().positive()),
  })
  .refine(rangeOk, rangeMsg);

reportsRouter.get("/movements", async (req, res) => {
  const q = movementsQ.parse(req.query);
  const k = KINDS[q.kind];
  const intention = "m.event_date";
  const { rows } = await pool.query(
    `SELECT m.id, m.date, t.name AS type, c.code AS category, c.name AS "categoryName",
            t.account_code AS account, m.description, ${intention} AS "eventDate", m.amount,
            (c.has_default_amount AND NOT c.default_amount_editable) AS "fixedAmount",
            c.uses_date AS "usesDate",
            m.responsible_name AS responsible, m.id_type AS "idType", m.id_number AS "idNumber"
       FROM ${k.mov} m JOIN ${k.type} t ON t.id = m.${k.fk} JOIN ${k.cat} c ON c.id = t.category_id
      WHERE ($1::date IS NULL OR m.date >= $1) AND ($2::date IS NULL OR m.date <= $2)
        AND ($3::int IS NULL OR t.category_id = $3) AND ($4::int IS NULL OR m.${k.fk} = $4)
      ORDER BY m.date, m.id`,
    [q.from ?? null, q.to ?? null, q.categoryId ?? null, q.typeId ?? null],
  );
  res.json({ rows, totals: summarize(rows) });
});

// Estipendios por rango de fechas: por fecha de realización de la intención (por defecto) o de registro.
// Cada fila trae todo lo que necesita el comprobante impreso del estipendio.
const intentionsQ = z
  .object({ from: opt(isoDate), to: opt(isoDate), by: z.enum(["intention", "registered"]).default("intention") })
  .refine(rangeOk, rangeMsg);

reportsRouter.get("/stipends", async (req, res) => {
  const q = intentionsQ.parse(req.query);
  const field = q.by === "intention" ? "m.event_date" : "m.date"; // lista blanca, no viene del cliente
  const { rows } = await pool.query(
    `SELECT m.id, m.date, m.event_date AS "eventDate", t.name AS type, t.name AS "typeName", c.code AS category,
            c.name AS "categoryName", m.description, m.amount,
            (c.has_default_amount AND NOT c.default_amount_editable) AS "fixedAmount", TRUE AS "usesDate",
            m.responsible_name AS responsible, m.address, m.id_type AS "idType", m.id_number AS "idNumber",
            m.contact_phone AS phone, m.email, m.receipt_no AS "receiptNo", m.created_at AS "createdAt", COALESCE(u.name, u.email) AS "registeredBy"
       FROM incomes m JOIN income_types t ON t.id = m.income_type_id JOIN income_categories c ON c.id = t.category_id
       LEFT JOIN users u ON u.id = m.created_by
      WHERE c.code = 'ESTIPENDIO' AND ($1::date IS NULL OR ${field} >= $1) AND ($2::date IS NULL OR ${field} <= $2)
      ORDER BY m.event_date, m.id`,
    [q.from ?? null, q.to ?? null],
  );
  res.json({ rows, totals: summarize(rows) });
});
