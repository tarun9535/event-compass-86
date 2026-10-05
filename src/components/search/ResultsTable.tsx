import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowDownLeft, ArrowUpRight, Columns3, GripVertical, RotateCcw, Lock, CirclePlus, CircleMinus } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { labelFor, OPERATORS, type EventRecord, type OperatorId } from "@/lib/events";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { fmt } from "./DateRangePicker";

export type ColPrefs = { order: string[]; hidden: string[] };

export function ColumnSettings({
  prefs, forced, onChange, onReset,
}: { prefs: ColPrefs; forced: Set<string>; onChange: (p: ColPrefs) => void; onReset: () => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= prefs.order.length) return;
    const order = [...prefs.order];
    const [x] = order.splice(from, 1);
    order.splice(to, 0, x!);
    onChange({ ...prefs, order });
  };
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm"><Columns3 /> Columns</Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-sm font-semibold">Customize columns</span>
          <Button variant="ghost" size="sm" onClick={onReset}><RotateCcw /> Reset</Button>
        </div>
        <p className="px-3 pt-2 text-xs text-muted-foreground">Drag or use arrows to reorder. Saved automatically.</p>
        <ul className="max-h-80 overflow-auto p-2">
          {prefs.order.map((f, i) => {
            const isForced = forced.has(f);
            return (
              <li
                key={f}
                draggable
                onDragStart={() => setDrag(i)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}
                className={cn("flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-accent", drag === i && "opacity-50")}
              >
                <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground" />
                <Checkbox
                  checked={isForced || !prefs.hidden.includes(f)}
                  disabled={isForced}
                  onCheckedChange={(v) =>
                    onChange({ ...prefs, hidden: v ? prefs.hidden.filter((h) => h !== f) : [...prefs.hidden, f] })
                  }
                />
                <span className="flex-1 truncate">{labelFor(f)}</span>
                {isForced && <Lock className="h-3 w-3 text-primary" aria-label="Shown because a condition uses it" />}
                <button className="text-muted-foreground hover:text-foreground" onClick={() => move(i, i - 1)} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button className="text-muted-foreground hover:text-foreground" onClick={() => move(i, i + 1)} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></button>
              </li>
            );
          })}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

export function ResultsTable({
  rows, columns, tzLabel, highlight, onRowClick, onReorder, loading, onAddFilter,
}: {
  onAddFilter: (field: string, value: string, op: OperatorId) => void;
  rows: EventRecord[];
  columns: string[];
  tzLabel: string;
  highlight: Set<string>;
  onRowClick: (r: EventRecord) => void;
  onReorder: (from: string, to: string) => void;
  loading: boolean;
}) {
  const [drag, setDrag] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const head = (c: string) => (c === "timestamp" ? `Timestamp (${tzLabel})` : labelFor(c));
  return (
    <div className="relative overflow-auto rounded-md border border-border">
      <table className="w-full min-w-[900px] border-collapse text-sm">
        <thead className="sticky top-0 bg-muted">
          <tr>
            {columns.map((c) => (
              <th
                key={c}
                draggable
                onDragStart={() => setDrag(c)}
                onDragOver={(e) => { e.preventDefault(); setOver(c); }}
                onDragLeave={() => setOver(null)}
                onDrop={() => { if (drag && drag !== c) onReorder(drag, c); setDrag(null); setOver(null); }}
                title="Drag to reorder"
                className={cn(
                  "cursor-grab select-none whitespace-nowrap border-b border-border px-3 py-3 text-left font-semibold",
                  highlight.has(c) && "text-primary",
                  over === c && drag !== c && "bg-accent",
                )}
              >
                {head(c)}
                {highlight.has(c) && <span className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-primary align-middle" />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 10 }).map((_, i) => (
            <tr key={`sk${i}`} className="border-b border-border last:border-0">
              {columns.map((c) => (
                <td key={c} className="px-3 py-3">
                  <Skeleton className={cn("h-3.5", c === "raw_event" ? "w-72" : c === "timestamp" ? "w-36" : "w-20")} style={{ animationDelay: `${i * 60}ms` }} />
                </td>
              ))}
            </tr>
          ))}
          {!loading && rows.length === 0 && (
            <tr><td colSpan={columns.length} className="px-3 py-16 text-center text-muted-foreground">No records match your search.</td></tr>
          )}
          {!loading && rows.map((r) => (
            <tr key={r.id} onClick={() => onRowClick(r)} className="animate-fade-in cursor-pointer border-b border-border last:border-0 hover:bg-accent/60">
              {columns.map((c) => {
                const v = r[c];
                const blank = v === undefined || v === null || v === "";
                const filterable = !blank && c !== "timestamp" && c !== "raw_event";
                return (
                  <td
                    key={c}
                    className={cn(
                      "group/cell relative px-3 py-2.5 text-muted-foreground",
                      c === "raw_event" ? "max-w-[360px] truncate font-mono text-xs" : "whitespace-nowrap",
                      c === "timestamp" && "font-mono text-xs text-foreground",
                      highlight.has(c) && "bg-primary/5 text-foreground",
                    )}
                  >
                    {c === "timestamp" ? fmt(r.timestamp) : c === "direction" && !blank ? <Direction v={String(v)} /> : blank ? "" : v}
                    {filterable && (
                      <span className="ml-1.5 inline-flex align-middle opacity-0 transition-opacity group-hover/cell:opacity-100" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button title="Add filter with operator" aria-label="Add as filter" className="text-primary hover:scale-110">
                              <CirclePlus className="h-3.5 w-3.5" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-64" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
                              {labelFor(c)}: <span className="font-mono text-foreground">{String(v)}</span>
                            </DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {OPERATORS.map((o) => (
                              <DropdownMenuItem key={o.id} onSelect={() => onAddFilter(c, String(v), o.id)}>
                                <span className="inline-block w-5 text-center font-mono text-primary">{o.icon}</span>
                                {o.label.toLowerCase()}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Direction({ v }: { v: string }) {
  const inbound = v.toLowerCase() === "inbound";
  return (
    <span className={cn(
      "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
      inbound ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive",
    )}>
      {inbound ? <ArrowDownLeft className="h-3 w-3" /> : <ArrowUpRight className="h-3 w-3" />}
      {v}
    </span>
  );
}
