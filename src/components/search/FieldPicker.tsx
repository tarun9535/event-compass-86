import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { labelFor } from "@/lib/events";

export function FieldPicker({ value, fields, onChange }: { value: string; fields: string[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          role="combobox"
          aria-expanded={open}
          className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 text-left text-sm hover:border-ring"
        >
          <span className="truncate">{value ? labelFor(value) : "Select attribute"}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[--radix-popover-trigger-width] min-w-56 p-0">
        <Command>
          <CommandInput placeholder="Search attribute…" />
          <CommandList>
            <CommandEmpty>No attribute found.</CommandEmpty>
            <CommandGroup>
              {fields.map((f) => (
                <CommandItem key={f} value={`${labelFor(f)} ${f}`} onSelect={() => { onChange(f); setOpen(false); }}>
                  <Check className={cn("h-4 w-4", value === f ? "opacity-100" : "opacity-0")} />
                  {labelFor(f)}
                  <span className="ml-auto font-mono text-[11px] text-muted-foreground">{f}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
