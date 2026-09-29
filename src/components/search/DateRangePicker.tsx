import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { format } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type Range = { from: number; to: number; preset?: string };

export const PRESETS = [
  { id: "10m", label: "Last 10 min", ms: 10 * 60e3 },
  { id: "30m", label: "Last 30 min", ms: 30 * 60e3 },
  { id: "1h", label: "Last 1 hour", ms: 60 * 60e3 },
  { id: "2h", label: "Last 2 hours", ms: 2 * 60 * 60e3 },
  { id: "12h", label: "Last 12 hours", ms: 12 * 60 * 60e3 },
  { id: "24h", label: "Last 24 hours", ms: 24 * 60 * 60e3 },
];

export const presetRange = (id: string): Range => {
  const p = PRESETS.find((x) => x.id === id)!;
  const to = Date.now();
  return { from: to - p.ms, to, preset: id };
};

export const fmt = (t: number) => format(new Date(t), "yyyy-MM-dd HH:mm:ss");
const toLocalInput = (t: number) => format(new Date(t), "yyyy-MM-dd'T'HH:mm:ss");

export function DateRangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(toLocalInput(value.from));
  const [to, setTo] = useState(toLocalInput(value.to));
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open) { setFrom(toLocalInput(value.from)); setTo(toLocalInput(value.to)); setErr(""); }
  }, [open, value]);

  const apply = () => {
    const f = new Date(from).getTime();
    const t = new Date(to).getTime();
    if (isNaN(f) || isNaN(t)) return setErr("Please enter valid dates.");
    if (f >= t) return setErr("Start must be before end.");
    if (t > Date.now() + 60e3) return setErr("End cannot be in the future.");
    onChange({ from: f, to: t });
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-left text-sm hover:border-ring"
        >
          <span className="truncate font-mono text-[13px]">
            {value.preset && <span className="mr-2 hidden rounded bg-accent xl:inline px-1.5 py-0.5 font-sans text-xs text-accent-foreground">{PRESETS.find((p) => p.id === value.preset)?.label}</span>}
            {fmt(value.from)} to {fmt(value.to)}
          </span>
          <CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,560px)] p-0">
        <div className="grid sm:grid-cols-[170px_1fr]">
          <div className="border-b border-border p-2 sm:border-b-0 sm:border-r">
            <p className="px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Quick select</p>
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => { onChange(presetRange(p.id)); setOpen(false); }}
                className={cn(
                  "block w-full rounded px-2 py-1.5 text-left text-sm hover:bg-accent",
                  value.preset === p.id && "bg-accent font-semibold",
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="space-y-3 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Custom range</p>
            <div className="space-y-1.5">
              <Label htmlFor="dr-from">From</Label>
              <Input id="dr-from" type="datetime-local" step={1} value={from} onChange={(e) => setFrom(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dr-to">To</Label>
              <Input id="dr-to" type="datetime-local" step={1} value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button size="sm" onClick={apply}>Apply</Button>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
