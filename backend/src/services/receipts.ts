import type { PoolClient } from "pg";
import { HttpError } from "../errors.js";

const LOCK = 7001; // bloqueo de aviso: serializa la asignación/renumeración de consecutivos

/** Siguiente consecutivo: el mayor entre el inicial configurado y (último + 1). Llamar dentro de una transacción. */
export async function nextReceiptNo(c: PoolClient): Promise<number> {
  await c.query("SELECT pg_advisory_xact_lock($1)", [LOCK]);
  const { rows } = await c.query(
    `SELECT GREATEST((SELECT start_no FROM receipt_settings WHERE id = 1), COALESCE(MAX(receipt_no), 0) + 1) AS n FROM incomes`,
  );
  return Number(rows[0].n);
}

export interface Preview {
  totalIncomes: number;
  affected: number;          // ingresos con fecha >= fromDate que cambiarían de número
  affectedClosed: number;    // de ellos, cuántos están en períodos cerrados
  maxBefore: number | null;  // último consecutivo anterior a fromDate (el inicial debe superarlo)
  firstOld: number | null; lastOld: number | null;
  firstNew: number | null; lastNew: number | null;
}

/** Calcula qué pasaría al renumerar desde `fromDate` empezando en `start`. No modifica nada. */
export async function previewRenumber(c: PoolClient, start: number, fromDate: string | null): Promise<Preview> {
  const total = Number((await c.query("SELECT COUNT(*) AS n FROM incomes")).rows[0].n);
  if (total === 0 || !fromDate)
    return { totalIncomes: total, affected: 0, affectedClosed: 0, maxBefore: null, firstOld: null, lastOld: null, firstNew: null, lastNew: null };
  const { rows } = await c.query(
    `SELECT COUNT(*) FILTER (WHERE i.date >= $1)::int AS affected,
            COUNT(*) FILTER (WHERE i.date >= $1 AND p.status = 'CLOSED')::int AS "affectedClosed",
            MAX(i.receipt_no) FILTER (WHERE i.date < $1) AS "maxBefore",
            (ARRAY_AGG(i.receipt_no ORDER BY i.date, i.id) FILTER (WHERE i.date >= $1))[1] AS "firstOld",
            (ARRAY_AGG(i.receipt_no ORDER BY i.date DESC, i.id DESC) FILTER (WHERE i.date >= $1))[1] AS "lastOld"
       FROM incomes i JOIN periods p ON p.id = i.period_id`,
    [fromDate],
  );
  const r = rows[0];
  const affected = Number(r.affected);
  return {
    totalIncomes: total, affected, affectedClosed: Number(r.affectedClosed),
    maxBefore: r.maxBefore === null ? null : Number(r.maxBefore),
    firstOld: affected ? Number(r.firstOld) : null, lastOld: affected ? Number(r.lastOld) : null,
    firstNew: affected ? start : null, lastNew: affected ? start + affected - 1 : null,
  };
}

/**
 * Guarda el consecutivo inicial y, si hay ingresos desde `fromDate`, los renumera en orden (fecha, id)
 * empezando en `start`. Los anteriores a esa fecha conservan su número, por eso `start` debe superar el último de ellos.
 */
export async function applyStart(c: PoolClient, start: number, fromDate: string | null, confirm: boolean, userId: number) {
  await c.query("SELECT pg_advisory_xact_lock($1)", [LOCK]);
  const pv = await previewRenumber(c, start, fromDate);
  if (pv.totalIncomes > 0 && !fromDate)
    throw new HttpError(422, "Indica desde qué fecha se actualizan los consecutivos de los ingresos existentes.");
  if (pv.affected > 0) {
    if (pv.maxBefore !== null && start <= pv.maxBefore)
      throw new HttpError(422, `El consecutivo inicial debe ser mayor a ${pv.maxBefore}, que es el último número anterior a ${fromDate}.`);
    if (!confirm)
      throw new HttpError(409, `Se renumerarían ${pv.affected} ingresos desde ${fromDate}. Confirma la operación para continuar.`, { needsConfirmation: true, preview: pv });
    await c.query("UPDATE incomes SET receipt_no = -id WHERE date >= $1", [fromDate]); // libera el índice único
    await c.query(
      `UPDATE incomes i SET receipt_no = $2 - 1 + r.rn
         FROM (SELECT id, ROW_NUMBER() OVER (ORDER BY date, id) AS rn FROM incomes WHERE date >= $1) r
        WHERE i.id = r.id`,
      [fromDate, start],
    );
  }
  await c.query("UPDATE receipt_settings SET start_no = $1, updated_by = $2, updated_at = now() WHERE id = 1", [start, userId]);
  return pv;
}
