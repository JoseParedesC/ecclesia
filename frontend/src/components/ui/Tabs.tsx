import { cn } from "../../lib/cn";

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: string }[] }) {
  return (
    <div role="tablist" onKeyDown={(e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      const i = (items.findIndex((x) => x.value === value) + step + items.length) % items.length;
      onChange(items[i].value);
      (e.currentTarget.children[i] as HTMLElement).focus();
    }} className="inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-mist p-1">
      {items.map((it) => (
        <button
          key={it.value} role="tab" type="button" aria-selected={value === it.value} tabIndex={value === it.value ? 0 : -1} onClick={() => onChange(it.value)}
          className={cn(
            "shrink-0 whitespace-nowrap rounded px-3 py-1.5 text-sm font-medium sm:px-4 transition-all duration-base ease-standard",
            value === it.value ? "bg-surface text-primary_ shadow-soft ring-1 ring-line" : "text-muted hover:text-ink",
          )}
        >{it.label}</button>
      ))}
    </div>
  );
}
