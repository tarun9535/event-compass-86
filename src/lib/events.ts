export type EventRecord = Record<string, string | number> & {
  id: string;
  timestamp: number;
  source_ip: string;
  raw_event: string;
};

export const COLLECTORS = [
  "EDR",
  "O365-EXCHANGE-CLT",
  "RAH-CSCO-SW-COLLECTOR",
  "RAH-FG-NG-FW-COLLECTOR",
  "RAH-WIN-COLLECTOR",
  "sentinelOne",
] as const;
export type Collector = (typeof COLLECTORS)[number];

export const OPERATORS = [
  { id: "EQUALS", icon: "=", label: "EQUALS", sym: "=" },
  { id: "NOT_EQUALS", icon: "≠", label: "NOT EQUALS", sym: "!=" },
  { id: "CONTAINS", icon: "∋", label: "CONTAINS", sym: "CONTAINS" },
  { id: "NOT_CONTAINS", icon: "∌", label: "NOT CONTAINS", sym: "NOT CONTAINS" },
  { id: "STARTS_WITH", icon: "⇥", label: "STARTS WITH", sym: "STARTS WITH" },
  { id: "ENDS_WITH", icon: "↤", label: "ENDS WITH", sym: "ENDS WITH" },
  { id: "GT", icon: ">", label: "GREATER THAN", sym: ">" },
  { id: "GTE", icon: "≥", label: "GREATER THAN OR EQUAL", sym: ">=" },
  { id: "LT", icon: "<", label: "LESS THAN", sym: "<" },
  { id: "LTE", icon: "≤", label: "LESS THAN OR EQUAL", sym: "<=" },
  { id: "IN", icon: "∈", label: "IN (comma separated)", sym: "IN" },
  { id: "NOT_IN", icon: "∉", label: "NOT IN (comma separated)", sym: "NOT IN" },
  { id: "REGEX", icon: ".*", label: "MATCHES REGEX", sym: "MATCHES" },
  { id: "EXISTS", icon: "∃", label: "EXISTS", sym: "EXISTS" },
  { id: "NOT_EXISTS", icon: "∄", label: "NOT EXISTS", sym: "NOT EXISTS" },
] as const;
export type OperatorId = (typeof OPERATORS)[number]["id"];
export const NO_VALUE_OPS: OperatorId[] = ["EXISTS", "NOT_EXISTS"];

export type Condition = { kind: "cond"; id: string; field: string; op: OperatorId; value: string; caseSensitive?: boolean };
export type Group = { kind: "group"; id: string; logic: "AND" | "OR"; children: Node[] };
export type Node = Condition | Group;

export const uid = () => Math.random().toString(36).slice(2, 10);
export const newCondition = (field = "action"): Condition => ({ kind: "cond", id: uid(), field, op: "EQUALS", value: "" });
export const newGroup = (field?: string): Group => ({ kind: "group", id: uid(), logic: "AND", children: [newCondition(field)] });

export const FIELD_LABELS: Record<string, string> = {
  timestamp: "Timestamp",
  source_ip: "Source/Device IP",
  raw_event: "Raw Event",
};
export const labelFor = (f: string) =>
  FIELD_LABELS[f] ?? f.split("_").map((w) => (w[0] ?? "").toUpperCase() + w.slice(1)).join(" ");

// ---------- deterministic mock data ----------
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const pick = <T,>(r: () => number, arr: readonly T[]) => arr[Math.floor(r() * arr.length)] as T;
const ip = (r: () => number, pre = "10.") =>
  pre + [0, 0, 0].slice(pre.split(".").length - 1).map(() => Math.floor(r() * 254) + 1).join(".");

const COUNTRIES = ["India", "United States", "Germany", "Singapore", "United Kingdom", "Japan", "Netherlands"];
const USERS = ["a.sharma", "r.kumar", "j.doe", "p.mehta", "svc_backup", "administrator", "s.iyer"];
const HOSTS = ["RAH-DC01", "RAH-FS02", "RAH-WS-114", "RAH-WS-208", "RAH-APP03", "RAH-SQL01"];

function makeFields(c: Collector, r: () => number): Record<string, string | number> {
  switch (c) {
    case "RAH-FG-NG-FW-COLLECTOR":
      return {
        devname: "RAH-FG-01",
        direction: pick(r, ["Inbound", "Outbound"]),
        action: pick(r, ["deny", "accept", "close", "dns", "client-rst", "server-rst", "timeout"]),
        application_category: pick(r, ["unscanned", "Web.Client", "Network.Service", "Collaboration", "Video/Audio"]),
        destination_country: pick(r, COUNTRIES),
        destination_ip: ip(r, "142."),
        source_port: Math.floor(r() * 60000) + 1024,
        destination_port: pick(r, [53, 80, 443, 22, 3389, 8080, 445]),
        protocol: pick(r, [6, 17, 1]),
        service: pick(r, ["HTTPS", "HTTP", "DNS", "SSH", "RDP", "SMB"]),
        sent_bytes: Math.floor(r() * 90000),
        received_bytes: Math.floor(r() * 250000),
        policy_id: Math.floor(r() * 40) + 1,
        level: pick(r, ["notice", "warning", "information"]),
      };
    case "RAH-WIN-COLLECTOR":
      return {
        event_id: pick(r, [4624, 4625, 4634, 4672, 4688, 4720, 4740]),
        user: pick(r, USERS),
        host: pick(r, HOSTS),
        logon_type: pick(r, [2, 3, 5, 7, 10]),
        status: pick(r, ["Success", "Failure"]),
        process: pick(r, ["lsass.exe", "svchost.exe", "powershell.exe", "explorer.exe", "cmd.exe"]),
        domain: "RAH",
      };
    case "RAH-CSCO-SW-COLLECTOR":
      return {
        direction: pick(r, ["Inbound", "Outbound"]),
        interface: `Gi1/0/${Math.floor(r() * 48) + 1}`,
        vlan: pick(r, [10, 20, 30, 99, 200]),
        severity: Math.floor(r() * 7),
        facility: pick(r, ["LINK", "LINEPROTO", "SEC_LOGIN", "SYS", "DOT1X"]),
        mnemonic: pick(r, ["UPDOWN", "CONFIG_I", "LOGIN_SUCCESS", "LOGIN_FAILED", "FAIL"]),
        message: pick(r, ["Interface changed state to up", "Interface changed state to down", "Configured from console", "Login Success", "Authentication failed"]),
      };
    case "O365-EXCHANGE-CLT":
      return {
        user: pick(r, USERS) + "@rah.com",
        operation: pick(r, ["Send", "MailboxLogin", "New-InboxRule", "HardDelete", "MoveToDeletedItems", "Set-Mailbox"]),
        workload: "Exchange",
        direction: pick(r, ["Inbound", "Outbound"]),
        client_ip: ip(r, "49."),
        result_status: pick(r, ["Succeeded", "Failed", "PartiallySucceeded"]),
        destination_country: pick(r, COUNTRIES),
      };
    case "EDR":
    case "sentinelOne":
      return {
        host: pick(r, HOSTS),
        direction: pick(r, ["Inbound", "Outbound"]),
        user: pick(r, USERS),
        threat_name: pick(r, ["Trojan.GenericKD", "PUA.Adware", "Ransom.Lockbit", "Mimikatz", "None", "Cobalt.Beacon"]),
        file_path: pick(r, ["C:\\Users\\Public\\a.exe", "C:\\Windows\\Temp\\x.ps1", "C:\\ProgramData\\upd.dll", "D:\\share\\invoice.docm"]),
        action: pick(r, ["quarantined", "killed", "blocked", "detected", "remediated"]),
        severity: pick(r, ["low", "medium", "high", "critical"]),
        confidence: Math.floor(r() * 100),
      };
  }
}

const cache = new Map<string, EventRecord[]>();
export function getEvents(c: Collector, now: number): EventRecord[] {
  const key = c + Math.floor(now / 60000);
  if (cache.has(key)) return cache.get(key)!;
  const r = rng(COLLECTORS.indexOf(c) * 7919 + 17);
  const n = 1000;
  const list: EventRecord[] = [];
  let t = now - 5000;
  for (let i = 0; i < n; i++) {
    t -= Math.floor(r() * 160000) + 5000; // 1000 events spread across ~1 day
    const src = ip(r, "10.");
    const f = makeFields(c, r);
    for (const k of Object.keys(f)) if (r() < 0.07) (f as Record<string, string | number>)[k] = ""; // some blank cells
    const d = new Date(t);
    const pri = pick(r, [12, 13, 14]);
    const raw =
      `<${pri}>date=${d.toISOString().slice(0, 10)} time=${d.toISOString().slice(11, 19)} ` +
      `srcip=${src} ` +
      Object.entries(f).filter(([, v]) => v !== "").map(([k, v]) => `${k}=${typeof v === "string" && /\s/.test(v) ? `"${v}"` : v}`).join(" ");
    list.push({ id: `${c}-${i}`, timestamp: t, source_ip: src, raw_event: raw, collector: c, ...f } as EventRecord);
  }
  cache.set(key, list);
  return list;
}

// ---------- evaluation ----------
function evalCond(rec: EventRecord, c: Condition): boolean {
  const raw = rec[c.field];
  const has = raw !== undefined && raw !== null && raw !== "";
  if (c.op === "EXISTS") return has;
  if (c.op === "NOT_EXISTS") return !has;
  if (c.value.trim() === "") return true; // incomplete conditions are ignored
  const cs = !!c.caseSensitive;
  const s = cs ? String(raw ?? "") : String(raw ?? "").toLowerCase();
  const v = cs ? c.value.trim() : c.value.trim().toLowerCase();
  const num = Number(raw);
  const nv = Number(c.value);
  const numeric = has && !isNaN(num) && !isNaN(nv);
  const list = v.split(",").map((x) => x.trim()).filter(Boolean);
  switch (c.op) {
    case "EQUALS": return numeric ? num === nv : s === v;
    case "NOT_EQUALS": return numeric ? num !== nv : s !== v;
    case "CONTAINS": return s.includes(v);
    case "NOT_CONTAINS": return !s.includes(v);
    case "STARTS_WITH": return s.startsWith(v);
    case "ENDS_WITH": return s.endsWith(v);
    case "GT": return numeric ? num > nv : s > v;
    case "GTE": return numeric ? num >= nv : s >= v;
    case "LT": return numeric ? num < nv : s < v;
    case "LTE": return numeric ? num <= nv : s <= v;
    case "IN": return list.includes(s);
    case "NOT_IN": return !list.includes(s);
    case "REGEX":
      try { return new RegExp(c.value, cs ? "" : "i").test(String(raw ?? "")); } catch { return false; }
  }
}

export function evalNode(rec: EventRecord, n: Node): boolean {
  if (n.kind === "cond") return evalCond(rec, n);
  const kids = n.children.filter(isActive);
  if (!kids.length) return true;
  return n.logic === "AND" ? kids.every((k) => evalNode(rec, k)) : kids.some((k) => evalNode(rec, k));
}

export function isActive(n: Node): boolean {
  if (n.kind === "cond") return !!n.field && (NO_VALUE_OPS.includes(n.op) || n.value.trim() !== "");
  return n.children.some(isActive);
}

export function activeFields(n: Node, out = new Set<string>()): Set<string> {
  if (n.kind === "cond") { if (isActive(n)) out.add(n.field); }
  else n.children.forEach((c) => activeFields(c, out));
  return out;
}

export function toQuery(n: Node, root = true): string {
  if (n.kind === "cond") {
    if (!n.field) return "";
    const sym = OPERATORS.find((o) => o.id === n.op)!.sym;
    if (NO_VALUE_OPS.includes(n.op)) return `${n.field} ${sym}`;
    const val = n.op === "IN" || n.op === "NOT_IN" ? `(${n.value})` : `"${n.value}"`;
    return `${n.field} ${sym} ${val}${n.caseSensitive ? " MATCH_CASE" : ""}`;
  }
  const parts = n.children.map((c) => toQuery(c, false)).filter(Boolean);
  if (!parts.length) return "";
  const j = parts.join(` ${n.logic} `);
  return root || parts.length === 1 ? j : `(${j})`;
}

export function activeConds(n: Node | null, out: Condition[] = []): Condition[] {
  if (!n) return out;
  if (n.kind === "cond") { if (isActive(n)) out.push(n); }
  else n.children.forEach((c) => activeConds(c, out));
  return out;
}

/** Text fragments to highlight for a given field (or any field when undefined). */
export function highlightTerms(conds: Condition[], field?: string): string[] {
  const t: string[] = [];
  conds.forEach((c) => {
    if (field && c.field !== field) return;
    if (NO_VALUE_OPS.includes(c.op) || c.op.startsWith("NOT") || c.op === "REGEX") return;
    if (c.op === "IN") c.value.split(",").map((x) => x.trim()).filter(Boolean).forEach((x) => t.push(x));
    else if (c.value.trim()) t.push(c.value.trim());
  });
  return t;
}
