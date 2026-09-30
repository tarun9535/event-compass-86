import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Copy, Download, GitBranch,
  Loader2, Moon, Search, Sun, XCircle, ShieldHalf,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Toaster } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  COLLECTORS, activeConds, activeFields, highlightTerms, uid, type Condition, evalNode, getEvents, isActive, labelFor, newGroup, toQuery,
  type Collector, type EventRecord, type Group,
} from "@/lib/events";
import { ConditionBuilder } from "@/components/search/ConditionBuilder";
import { DateRangePicker, fmt, presetRange, type Range } from "@/components/search/DateRangePicker";
import { ColumnSettings, Direction, ResultsTable, type ColPrefs } from "@/components/search/ResultsTable";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Event Search — SOCleus" },
      { name: "description", content: "Condition-based full text event search across SOC collectors." },
      { property: "og:title", content: "Event Search — SOCleus" },
      { property: "og:description", content: "Condition-based full text event search across SOC collectors." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SearchPage,
});

const PAGE_SIZE = 10;
const BASE_COLS = ["timestamp", "source_ip", "raw_event"];
const prefsKey = (c: string) => `socleus.columns.${c}`;

function tzLabel() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (tz === "Asia/Kolkata" || tz === "Asia/Calcutta") return "IST";
  const p = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(new Date());
  return p.find((x) => x.type === "timeZoneName")?.value ?? tz;
}

function loadPrefs(c: string, fields: string[]): ColPrefs {
  const def: ColPrefs = { order: [...BASE_COLS, ...fields.filter((f) => !BASE_COLS.includes(f))], hidden: [] };
  try {
    const raw = localStorage.getItem(prefsKey(c));
    if (!raw) return def;
    const p = JSON.parse(raw) as ColPrefs;
    const order = p.order.filter((f) => def.order.includes(f));
    def.order.forEach((f) => !order.includes(f) && order.push(f));
    return { order, hidden: p.hidden.filter((h) => order.includes(h)) };
  } catch { return def; }
}

function SearchPage() {
  const [mounted, setMounted] = useState(false);
  const [dark, setDark] = useState(false);
  const [collector, setCollector] = useState<Collector>("RAH-FG-NG-FW-COLLECTOR");
  const [range, setRange] = useState<Range>({ from: 0, to: 0 });
  const [query, setQuery] = useState<Group>(newGroup("action"));
  const [showBuilder, setShowBuilder] = useState(true);
  const [applied, setApplied] = useState<Group | null>(null);
  const [results, setResults] = useState<EventRecord[]>([]);
  const [baseTotal, setBaseTotal] = useState(0);
  const [resultRange, setResultRange] = useState<Range | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<EventRecord | null>(null);
  const [prefs, setPrefs] = useState<ColPrefs>({ order: BASE_COLS, hidden: [] });
  const [tz, setTz] = useState("Local");

  const fields = useMemo(() => {
    if (!mounted) return BASE_COLS;
    const e = getEvents(collector, Date.now())[0]!;
    return Object.keys(e).filter((k) => !["id", "collector", "timestamp"].includes(k));
  }, [collector, mounted]);

  const loadLatest = useCallback((c: Collector) => {
    setLoading(true);
    setTimeout(() => {
      const all = getEvents(c, Date.now());
      setResults(all.slice(0, PAGE_SIZE));
      setBaseTotal(PAGE_SIZE);
      setApplied(null);
      setResultRange(null);
      setPage(1);
      setLoading(false);
    }, 500);
  }, []);

  useEffect(() => {
    setMounted(true);
    setTz(tzLabel());
    setRange(presetRange("24h"));
    const d = localStorage.getItem("socleus.theme") === "dark";
    setDark(d);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    if (mounted) localStorage.setItem("socleus.theme", dark ? "dark" : "light");
  }, [dark, mounted]);

  useEffect(() => {
    if (!mounted) return;
    const f = Object.keys(getEvents(collector, Date.now())[0]!).filter((k) => !["id", "collector"].includes(k));
    setPrefs(loadPrefs(collector, f));
    setQuery(newGroup(f.includes("action") ? "action" : f.find((x) => !BASE_COLS.includes(x))));
    loadLatest(collector);
  }, [collector, mounted, loadLatest]);

  const updatePrefs = (p: ColPrefs) => {
    setPrefs(p);
    localStorage.setItem(prefsKey(collector), JSON.stringify(p));
  };

  const forced = useMemo(() => (applied ? activeFields(applied) : new Set<string>()), [applied]);
  const columns = useMemo(() => prefs.order.filter((f) => forced.has(f) || !prefs.hidden.includes(f)), [prefs, forced]);

  const runSearch = (q: Group = query) => {
    let r = range;
    if (range.preset) { r = presetRange(range.preset); setRange(r); }
    setLoading(true);
    setTimeout(() => {
      try {
        const inRange = getEvents(collector, Date.now()).filter((e) => e.timestamp >= r.from && e.timestamp <= r.to);
        const hasCond = isActive(q);
        const res = hasCond ? inRange.filter((e) => evalNode(e, q)) : inRange;
        setBaseTotal(inRange.length);
        setResults(res);
        setApplied(hasCond ? structuredClone(q) : null);
        setResultRange(r);
        setPage(1);
      } catch {
        toast.error("Search failed");
      } finally {
        setLoading(false);
      }
    }, 600);
  };

  const addFilter = (field: string, value: string, exclude: boolean) => {
    const cond: Condition = { kind: "cond", id: uid(), field, op: exclude ? "NOT_EQUALS" : "EQUALS", value };
    const kids = query.children.filter(isActive);
    const next: Group = query.logic === "AND"
      ? { ...query, children: [...kids, cond] }
      : { kind: "group", id: uid(), logic: "AND", children: [...(kids.length ? [{ ...query, children: kids }] : []), cond] };
    setQuery(next);
    setShowBuilder(true);
    toast.success(`${exclude ? "Excluded" : "Filtered"}: ${field} ${exclude ? "!=" : "="} ${value}`);
    runSearch(next);
  };

  const clearAll = () => {
    setQuery(newGroup(fields.includes("action") ? "action" : fields.find((x) => !BASE_COLS.includes(x))));
    setRange(presetRange("24h"));
    loadLatest(collector);
    toast.success("Search cleared");
  };

  const reorder = (from: string, to: string) => {
    const order = [...prefs.order];
    const i = order.indexOf(from);
    order.splice(i, 1);
    order.splice(order.indexOf(to), 0, from);
    updatePrefs({ ...prefs, order });
  };

  const totalPages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const pageRows = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => esc(c === "timestamp" ? `Timestamp (${tz})` : labelFor(c))).join(",")];
    results.forEach((r) => lines.push(columns.map((c) => esc(c === "timestamp" ? fmt(r.timestamp) : r[c])).join(",")));
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: `${collector}-events.csv` });
    a.click();
    URL.revokeObjectURL(url);
  };

  const queryText = toQuery(query);

  return (
    <TooltipProvider>
      <div className="min-h-screen bg-background text-foreground">
        <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
          <div className="flex items-center gap-3">
            <ShieldHalf className="h-6 w-6 text-primary" />
            <nav className="flex items-center gap-2 text-sm">
              <span className="font-semibold">Search</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">Full Text</span>
            </nav>
          </div>
          <Button variant="outline" size="icon" onClick={() => setDark((d) => !d)} aria-label="Toggle theme">
            {dark ? <Sun /> : <Moon />}
          </Button>
        </header>

        <main className="space-y-5 p-4 md:p-6">
          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="grid gap-4 lg:grid-cols-2">
              <FieldRow label="Collector">
                <Select value={collector} onValueChange={(v) => setCollector(v as Collector)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {COLLECTORS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FieldRow>
              <FieldRow label="Date And Time">
                {mounted && <DateRangePicker value={range} onChange={setRange} />}
              </FieldRow>
            </div>

            <div className="mt-4 flex flex-col gap-3 md:flex-row md:items-center">
              <label className="w-32 shrink-0 text-sm font-medium">Search Query <span className="text-destructive">*</span></label>
              <Input
                readOnly
                value={queryText}
                placeholder="Build conditions below — the query is generated automatically"
                className="font-mono text-[13px]"
                onKeyDown={(e) => e.key === "Enter" && runSearch()}
              />
              <div className="flex gap-2">
                <IconBtn tip={showBuilder ? "Hide condition builder" : "Show condition builder"} onClick={() => setShowBuilder((s) => !s)} className="bg-destructive/10 text-destructive hover:bg-destructive/20">
                  <GitBranch />
                </IconBtn>
                <IconBtn tip="Clear search" onClick={clearAll} className="bg-accent text-accent-foreground hover:bg-accent/70">
                  <XCircle />
                </IconBtn>
                <IconBtn tip="Search" onClick={() => runSearch()} className="bg-primary text-primary-foreground hover:bg-primary/90" disabled={loading}>
                  {loading ? <Loader2 className="animate-spin" /> : <Search />}
                </IconBtn>
              </div>
            </div>

            {showBuilder && (
              <div className="mt-4">
                <ConditionBuilder group={query} fields={fields} onChange={setQuery} onSubmit={() => runSearch()} />
              </div>
            )}
          </section>

          <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                {applied ? (
                  <p className="text-sm font-semibold text-primary">
                    Found <span className="mx-1 tabular-nums">{results.length}</span> records out of
                    <span className="mx-1 tabular-nums">{baseTotal}</span>
                  </p>
                ) : (
                  <p className="text-sm font-semibold text-primary">
                    Total records fetched: <span className="tabular-nums">{results.length}</span>
                    {!resultRange && <span className="ml-2 font-normal text-muted-foreground">(latest events)</span>}
                  </p>
                )}
                <p className="mt-0.5 font-mono text-[13px] text-muted-foreground">
                  {resultRange ? `${fmt(resultRange.from)} to ${fmt(resultRange.to)}` : `Latest ${PAGE_SIZE} events from ${collector}`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <ColumnSettings
                  prefs={prefs}
                  forced={forced}
                  onChange={updatePrefs}
                  onReset={() => { localStorage.removeItem(prefsKey(collector)); setPrefs(loadPrefs(collector, [...fields])); }}
                />
                <Button variant="outline" size="sm" onClick={exportCsv} disabled={!results.length}><Download /> Export</Button>
                {loading && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary" role="status">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                    </span>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
                  </span>
                )}
              </div>
            </div>

            {mounted && (
              <ResultsTable
                rows={pageRows}
                columns={columns}
                tzLabel={tz}
                highlight={forced}
                onRowClick={setSelected}
                onReorder={reorder}
                loading={loading}
                onAddFilter={addFilter}
              />
            )}

            <Pagination page={page} total={totalPages} count={results.length} onChange={setPage} />
          </section>
        </main>

        <footer className="px-6 pb-4 text-right text-xs text-muted-foreground">
          Powered by <span className="font-semibold text-foreground">CyberEvolve</span>
        </footer>

        <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
          <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
            {selected && <EventDetail rec={selected} tz={tz} conds={activeConds(applied)} />}
          </SheetContent>
        </Sheet>
        <Toaster />
      </div>
    </TooltipProvider>
  );
}

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 md:flex-row md:items-center">
      <label className="w-32 shrink-0 text-sm font-medium">{label} <span className="text-destructive">*</span></label>
      <div className="flex-1">{children}</div>
    </div>
  );
}

function IconBtn({ tip, className, ...p }: React.ComponentProps<"button"> & { tip: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button aria-label={tip} className={cn("inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors disabled:opacity-60 [&_svg]:h-4 [&_svg]:w-4", className)} {...p} />
      </TooltipTrigger>
      <TooltipContent>{tip}</TooltipContent>
    </Tooltip>
  );
}

function Pagination({ page, total, count, onChange }: { page: number; total: number; count: number; onChange: (p: number) => void }) {
  const nums: (number | "…")[] = [];
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }
  const from = count ? (page - 1) * PAGE_SIZE + 1 : 0;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <span className="text-muted-foreground">
        Showing {from}–{Math.min(page * PAGE_SIZE, count)} of {count} · Page {page} of {total}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" disabled={page === 1} onClick={() => onChange(1)} aria-label="First page"><ChevronsLeft /></Button>
        <Button variant="ghost" size="icon" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft /></Button>
        {nums.map((n, i) =>
          n === "…" ? <span key={`e${i}`} className="px-2 text-muted-foreground">…</span> : (
            <Button key={n} variant={n === page ? "default" : "ghost"} size="icon" onClick={() => onChange(n)}>{n}</Button>
          ),
        )}
        <Button variant="ghost" size="icon" disabled={page === total} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight /></Button>
        <Button variant="ghost" size="icon" disabled={page === total} onClick={() => onChange(total)} aria-label="Last page"><ChevronsRight /></Button>
      </div>
    </div>
  );
}

function Mark({ text, terms }: { text: string; terms: string[] }) {
  if (!terms.length) return <>{text}</>;
  const esc = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
  const re = new RegExp(`(${esc.join("|")})`, "gi");
  const parts = text.split(re);
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-warning/40 px-0.5 text-foreground">{p}</mark> : p))}</>;
}

function EventDetail({ rec, tz, conds }: { rec: EventRecord; tz: string; conds: Condition[] }) {
  const entries = Object.entries(rec).filter(([k]) => k !== "id" && k !== "raw_event");
  const filtered = new Set(conds.map((c) => c.field));
  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };
  return (
    <>
      <SheetHeader>
        <SheetTitle>Event details</SheetTitle>
        <SheetDescription className="font-mono text-xs">{fmt(rec.timestamp)} ({tz}) · {rec.source_ip}</SheetDescription>
      </SheetHeader>
      <div className="mt-5 space-y-5">
        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Raw event</h3>
            <Button variant="outline" size="sm" onClick={() => copy(JSON.stringify(rec, null, 2), "Event")}><Copy /> Copy JSON</Button>
          </div>
          <pre className="whitespace-pre-wrap break-all rounded-md bg-muted p-3 font-mono text-xs"><Mark text={rec.raw_event} terms={highlightTerms(conds)} /></pre>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Parsed fields</h3>
          <dl className="divide-y divide-border rounded-md border border-border">
            {entries.map(([k, v]) => {
              const shown = k === "timestamp" ? `${fmt(v as number)} (${tz}) · ${new Date(v as number).toISOString()}` : String(v ?? "");
              const hit = filtered.has(k);
              return (
                <div key={k} className={cn("group grid grid-cols-[40%_60%] gap-2 px-3 py-2 text-sm", hit && "border-l-2 border-l-primary bg-primary/5")}>
                  <dt className={cn("font-mono text-xs", hit ? "font-semibold text-primary" : "text-muted-foreground")}>{k}</dt>
                  <dd className="flex items-start justify-between gap-2 break-all font-mono text-xs">
                    <span>
                      {k === "direction" && shown ? <Direction v={shown} /> : shown === "" ? <span className="text-muted-foreground italic">(blank)</span> : <Mark text={shown} terms={highlightTerms(conds, k)} />}
                    </span>
                    {shown !== "" && (
                      <button
                        aria-label={`Copy ${k}`}
                        title="Copy value"
                        onClick={() => copy(k === "timestamp" ? fmt(v as number) : shown, k)}
                        className="shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-foreground group-hover:opacity-100"
                      ><Copy className="h-3.5 w-3.5" /></button>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      </div>
    </>
  );
}
