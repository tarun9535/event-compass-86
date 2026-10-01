import { Plus, X, FolderPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { FieldPicker } from "./FieldPicker";
import {
  NO_VALUE_OPS, OPERATORS, labelFor, newCondition, newGroup,
  type Condition, type Group, type OperatorId,
} from "@/lib/events";

type Props = {
  group: Group;
  fields: string[];
  onChange: (g: Group) => void;
  onRemove?: () => void;
  depth?: number;
  onSubmit: () => void;
};

export function ConditionBuilder({ group, fields, onChange, onRemove, depth = 0, onSubmit }: Props) {
  const setChild = (i: number, n: Group | Condition | null) => {
    const children = [...group.children];
    if (n) children[i] = n; else children.splice(i, 1);
    onChange({ ...group, children });
  };

  return (
    <div className={cn("relative rounded-lg border border-border p-4", depth === 0 ? "bg-card" : "bg-muted/50")}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-md border border-border bg-background p-1">
          {(["AND", "OR"] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => onChange({ ...group, logic: l })}
              className={cn(
                "rounded px-6 py-1.5 text-sm font-semibold transition-colors",
                group.logic === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {l === "AND" ? "And" : "Or"}
            </button>
          ))}
        </div>
        <Button variant="ghost" size="sm" onClick={() => onChange({ ...group, children: [...group.children, newCondition(fields[0])] })}>
          <Plus /> Condition
        </Button>
        <Button variant="ghost" size="sm" onClick={() => onChange({ ...group, children: [...group.children, newGroup(fields[0])] })}>
          <FolderPlus /> Group
        </Button>
        {onRemove && (
          <Button variant="ghost" size="sm" className="ml-auto text-destructive hover:text-destructive" onClick={onRemove}>
            <X /> Remove group
          </Button>
        )}
      </div>

      <div className="mt-3 space-y-2 border-l-2 border-border pl-4">
        {group.children.length === 0 && (
          <p className="py-2 text-sm text-muted-foreground">No conditions. Add a condition or group.</p>
        )}
        {group.children.map((c, i) =>
          c.kind === "group" ? (
            <ConditionBuilder
              key={c.id}
              group={c}
              fields={fields}
              depth={depth + 1}
              onChange={(g) => setChild(i, g)}
              onRemove={() => setChild(i, null)}
              onSubmit={onSubmit}
            />
          ) : (
            <div key={c.id} className="grid grid-cols-1 gap-2 rounded-md bg-muted/60 p-2 md:grid-cols-[1fr_1fr_1.3fr_auto_auto]">
              <FieldPicker value={c.field} fields={fields} onChange={(v) => setChild(i, { ...c, field: v })} />
              <Select value={c.op} onValueChange={(v) => setChild(i, { ...c, op: v as OperatorId })}>
                <SelectTrigger className="bg-background"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {OPERATORS.map((o) => <SelectItem key={o.id} value={o.id}><span className="inline-block w-5 text-center font-mono text-primary">{o.icon}</span> {o.label.toLowerCase()}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input
                className="bg-background"
                placeholder={NO_VALUE_OPS.includes(c.op) ? "No value needed" : c.op.includes("IN") && !c.op.includes("CONTAIN") ? "value1, value2" : "Value"}
                disabled={NO_VALUE_OPS.includes(c.op)}
                value={c.value}
                onChange={(e) => setChild(i, { ...c, value: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && onSubmit()}
              />
              <Button
                variant={c.caseSensitive ? "outline" : "secondary"}
                size="sm"
                className="font-mono"
                title={c.caseSensitive ? "Match case (click to ignore case)" : "Ignore case (click to match case)"}
                aria-pressed={!c.caseSensitive}
                onClick={() => setChild(i, { ...c, caseSensitive: !c.caseSensitive })}
              >{c.caseSensitive ? "Aa" : "aA"}<span className="text-[10px] font-sans">{c.caseSensitive ? "Match case" : "Ignore case"}</span></Button>
              <Button variant="outline" size="icon" aria-label="Remove condition" onClick={() => setChild(i, null)}>
                <X />
              </Button>
            </div>
          ),
        )}
      </div>
    </div>
  );
}
