import { useEffect, useState } from "react";
import type { DateRange } from "react-day-picker";
import { CalendarClock } from "lucide-react";
import { format } from "date-fns";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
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
const toTime = (t: number) => format(new Date(t), "HH:mm:ss");
const combine = (d: Date, time: string) => {
  const [h = 0, m = 0, sec = 0] = time.split(":").map(Number);
  const x = new Date(d); x.setHours(h, m, sec || 0, 0); return x.getTime();
};

export function DateRangePicker({ value, onChange }: { value: Range; onChange: (r: Range) => void }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<DateRange | undefined>();
  const [fromT, setFromT] = useState("00:00:00");
  const [toT, setToT] = useState("23:59:59");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (open) {
      setDays({ from: new Date(value.from), to: new Date(value.to) });
      setFromT(toTime(value.from)); setToT(toTime(value.to)); setErr("");
    }
  }, [open, value]);

  const apply = () => {
    if (!days?.from) return setErr("Pick a start date on the calendar.");
    const f = combine(days.from, fromT);
    const t = combine(days.to ?? days.from, toT);
    if (isNaN(f) || isNaN(t)) return setErr("Please enter valid times.");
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
      <PopoverContent align="start" sideOffset={6} collisionPadding={12} className="w-auto max-w-[96vw] p-0">
        <div className="flex flex-col sm:flex-row">
          <div className="border-b border-border p-2 sm:w-40 sm:border-b-0 sm:border-r">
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
          <div className="flex flex-col">
            <Calendar
              mode="range"
              selected={days}
              onSelect={setDays}
              defaultMonth={new Date(value.from)}
              disabled={{ after: new Date() }}
              className="p-3 pointer-events-auto [&_[data-range-middle=true]]:bg-transparent [&_[data-range-middle=true]]:text-foreground"
              classNames={{
                range_start: "bg-primary/20 rounded-l-md",
                range_middle: "bg-primary/20 rounded-none",
                range_end: "bg-primary/20 rounded-r-md",
              }}
            />
            <div className="grid grid-cols-2 gap-3 border-t border-border p-3">
              <div className="space-y-1">
                <Label htmlFor="dr-from" className="text-xs">From {days?.from ? format(days.from, "dd MMM") : ""}</Label>
                <Input id="dr-from" type="time" step={1} value={fromT} onChange={(e) => setFromT(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dr-to" className="text-xs">To {days?.to || days?.from ? format((days.to ?? days.from)!, "dd MMM") : ""}</Label>
                <Input id="dr-to" type="time" step={1} value={toT} onChange={(e) => setToT(e.target.value)} />
              </div>
              {err && <p className="col-span-2 text-sm text-destructive">{err}</p>}
              <div className="col-span-2 flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
                <Button size="sm" onClick={apply}>Apply</Button>
              </div>
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
