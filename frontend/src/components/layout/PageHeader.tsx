import { useEffect, type ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  useEffect(() => { document.title = `${title} · Ecclesia`; }, [title]);
  return (
    <div className="mb-5 flex flex-col gap-4 border-b border-line pb-4 sm:mb-7 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:pb-5">
      <div className="min-w-0">
        <h1 className="text-2xl leading-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 max-w-xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="w-full sm:w-auto">{actions}</div>}
    </div>
  );
}
