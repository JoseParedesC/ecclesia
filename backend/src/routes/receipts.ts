import { Router } from "express";
import { z } from "zod";
import { PARISH_WRITE_ROLES, requireRole } from "../auth.js";
import { pool, tx } from "../db.js";
import { applyStart, previewRenumber } from "../services/receipts.js";

/** Consecutivo de los comprobantes de ingreso. Lo configuran sacerdote y administrador. */
export const receiptsRouter = Router();
receiptsRouter.use(requireRole(...PARISH_WRITE_ROLES));

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida (AAAA-MM-DD)");
const body = z.object({
  start: z.number({ invalid_type_error: "El consecutivo inicial es obligatorio" }).int("Debe ser un número entero").min(1, "Debe ser mayor o igual a 1").max(99_999_999, "Es demasiado grande"),
  fromDate: isoDate.nullish(),
  confirm: z.boolean().optional(),
});

// Estado actual: inicial configurado, último número usado, siguiente y cuántos ingresos hay
receiptsRouter.get("/settings", async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT (SELECT start_no FROM receipt_settings WHERE id = 1) AS start,
            COUNT(*)::int AS "incomeCount", MAX(receipt_no) AS "lastNo", MIN(date) AS "firstDate", MAX(date) AS "lastDate",
            GREATEST((SELECT start_no FROM receipt_settings WHERE id = 1), COALESCE(MAX(receipt_no), 0) + 1) AS "nextNo"
       FROM incomes`,
  );
  res.json(rows[0]);
});

// Simulación (no modifica nada): qué ingresos cambiarían de número
receiptsRouter.post("/preview", async (req, res) => {
  const b = body.parse(req.body);
  const c = await pool.connect();
  try { res.json(await previewRenumber(c, b.start, b.fromDate ?? null)); } finally { c.release(); }
});

// Guarda el consecutivo inicial; si hay ingresos desde la fecha indicada exige confirm = true y los renumera
receiptsRouter.put("/settings", async (req, res) => {
  const b = body.parse(req.body);
  const preview = await tx((c) => applyStart(c, b.start, b.fromDate ?? null, b.confirm === true, req.user!.id));
  res.json({ ok: true, renumbered: preview.affected });
});
