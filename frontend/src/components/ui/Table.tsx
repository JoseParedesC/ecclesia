import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export const TableWrap = ({ className, ...rest }: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("overflow-x-auto rounded-xl border border-line bg-surface shadow-soft", className)} {...rest} />
);
export const Table = ({ className, ...rest }: HTMLAttributes<HTMLTableElement>) => <table className={cn("w-full text-left text-sm", className)} {...rest} />;
export const Th = ({ className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th className={cn("sticky top-0 z-10 whitespace-nowrap border-b border-line bg-mist px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted", className)} {...rest} />
);
export const Tr = ({ className, ...rest }: HTMLAttributes<HTMLTableRowElement>) => (
  <tr className={cn("group animate-fade-in print:break-inside-avoid border-b border-line last:border-0 transition-colors duration-fast hover:bg-primary-soft/40", className)} {...rest} />
);
/** Encabezado de la columna de acciones: queda fijo a la derecha al hacer scroll horizontal. */
export const ThActions = ({ className, ...rest }: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th className={cn("sticky right-0 top-0 z-20 whitespace-nowrap border-b border-line bg-mist px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-muted shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)] print:static print:shadow-none", className)} {...rest} />
);
/** Celda de acciones: fija a la derecha, con fondo propio para que no se transparente el contenido que pasa por debajo. */
export const TdActions = ({ className, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn("sticky right-0 z-[1] whitespace-nowrap bg-surface px-4 py-3 align-top shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.18)] transition-colors duration-fast group-hover:bg-primary-soft print:static print:shadow-none", className)} {...rest} />
);
export const Td = ({ className, ...rest }: TdHTMLAttributes<HTMLTableCellElement>) => <td className={cn("px-4 py-3 align-top", className)} {...rest} />;
