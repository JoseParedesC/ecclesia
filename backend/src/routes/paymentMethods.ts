import { Router } from "express";
import { z } from "zod";
import { MASTER_WRITE_ROLES, requireRole } from "../auth.js";
import { pool } from "../db.js";
import { HttpError } from "../errors.js";

const bodySchema = z.object({
  code: z.string().trim().min(1).max(30),
  name: z.string().trim().min(1).max(120),
  active: z.boolean().optional(),
});

const select = `SELECT id::text AS id, code, name, active,
    created_at AS "createdAt", COALESCE(created_by::text, '') AS "createdBy",
    updated_at AS "updatedAt", COALESCE(updated_by::text, '') AS "updatedBy"
  FROM payment_methods`;

/** Maestro "Forma de pago". Mismo contrato REST que los demás maestros (createRestAdapter). */
export const paymentMethodsRouter = Router();
const r = paymentMethodsRouter;
const write = requireRole(...MASTER_WRITE_ROLES);

const getOne = async (id: number) => {
  const { rows } = await pool.query(`${select} WHERE id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, "Registro no encontrado.");
  return rows[0];
};

async function references(id: number) {
  const { rows } = await pool.query(
    `SELECT (SELECT count(*)::int FROM incomes WHERE payment_method_id = $1) AS incomes,
            (SELECT count(*)::int FROM expenses WHERE payment_method_id = $1) AS expenses`,
    [id],
  );
  return [
    { description: "ingresos registrados", count: rows[0].incomes as number },
    { description: "egresos registrados", count: rows[0].expenses as number },
  ].filter((x) => x.count > 0);
}

r.get("/", async (req, res) => {
  const search = String(req.query.search ?? "").trim();
  const status = req.query.status === "active" || req.query.status === "inactive" ? req.query.status : "all";
  const { rows } = await pool.query(
    `${select}
     WHERE ($1::text = '' OR name ILIKE '%' || $1 || '%' OR code ILIKE '%' || $1 || '%')
       AND ($2::text = 'all' OR active = ($2::text = 'active'))
     ORDER BY name`,
    [search, status],
  );
  res.json(rows);
});

r.get("/:id", async (req, res) => {
  res.json(await getOne(Number(req.params.id)));
});

r.post("/", write, async (req, res) => {
  const b = bodySchema.parse(req.body);
  const { rows } = await pool.query(
    "INSERT INTO payment_methods (code, name, active, created_by, updated_by) VALUES ($1,$2,$3,$4,$4) RETURNING id",
    [b.code, b.name, b.active ?? true, req.user!.id],
  );
  res.status(201).json(await getOne(rows[0].id));
});

r.patch("/:id", write, async (req, res) => {
  const id = Number(req.params.id);
  const current = await getOne(id);
  const b = bodySchema.partial().parse(req.body);
  if (b.code !== undefined && b.code !== current.code && (await references(id)).length)
    throw new HttpError(409, "No se puede cambiar el código de un registro que ya tiene movimientos.");
  await pool.query("UPDATE payment_methods SET code=$2, name=$3, updated_by=$4, updated_at=now() WHERE id=$1", [
    id, b.code ?? current.code, b.name ?? current.name, req.user!.id,
  ]);
  res.json(await getOne(id));
});

r.patch("/:id/active", write, async (req, res) => {
  const id = Number(req.params.id);
  const { active } = z.object({ active: z.boolean() }).parse(req.body);
  await getOne(id);
  await pool.query("UPDATE payment_methods SET active=$2, updated_by=$3, updated_at=now() WHERE id=$1", [id, active, req.user!.id]);
  res.json(await getOne(id));
});

r.get("/:id/references", async (req, res) => {
  res.json(await references(Number(req.params.id)));
});

r.delete("/:id", write, async (req, res) => {
  const id = Number(req.params.id);
  await getOne(id);
  const referencedBy = await references(id);
  if (referencedBy.length) throw new HttpError(409, "El registro está en uso y no se puede eliminar.", { referencedBy });
  await pool.query("DELETE FROM payment_methods WHERE id=$1", [id]);
  res.status(204).end();
});
