import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ArrowLeft, ChevronDown, ChevronUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import { Button } from "@/components/ui/button";
import type { EventRecord } from "@/lib/events";
import type { Range } from "./DateRangePicker";

type TimelinePoint = {
  start: number;
  end: number;
  label: string;
  count: number;
};

type EventTimelineProps = {
  events: EventRecord[];
  range: Range | null;
  canGoBack: boolean;
  onSelectRange: (range: Range) => void;
  onBack: () => void;
};

const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

function timelineStep(span: number) {
  if (span <= hour) return 5 * minute;
  if (span <= 4 * hour) return 15 * minute;
  if (span <= 12 * hour) return 30 * minute;
  if (span <= 48 * hour) return hour;
  if (span <= 180 * day) return day;
  return 7 * day;
}

function buildPoints(events: EventRecord[], range: Range | null): TimelinePoint[] {
  if (!events.length) return [];

  const minEvent = Math.min(...events.map((event) => event.timestamp));
  const maxEvent = Math.max(...events.map((event) => event.timestamp));
  const from = range?.from ?? minEvent;
  const to = range?.to ?? Math.max(maxEvent, from + minute);
  const span = Math.max(to - from, minute);
  const step = timelineStep(span);
  const useCalendarDays = step >= day;
  const start = new Date(from);

  if (useCalendarDays) {
    start.setHours(0, 0, 0, 0);
  } else {
    start.setTime(Math.floor(from / step) * step);
  }

  const points: TimelinePoint[] = [];
  let cursor = start.getTime();
  while (cursor <= to && points.length < 500) {
    const next = new Date(cursor);
    if (useCalendarDays) {
      next.setDate(next.getDate() + (step / day));
    } else {
      next.setTime(cursor + step);
    }
    const end = Math.min(next.getTime(), to);
    const label = useCalendarDays
      ? format(new Date(cursor), "dd MMM")
      : format(new Date(cursor), span > 24 * hour ? "dd MMM HH:mm" : "HH:mm");
    points.push({ start: cursor, end, label, count: 0 });
    cursor = next.getTime();
  }

  events.forEach((event) => {
    const index = points.findIndex((point, pointIndex) =>
      event.timestamp >= point.start &&
      (event.timestamp < point.end || (pointIndex === points.length - 1 && event.timestamp <= point.end)),
    );
    const point = points[index];
    if (point) point.count += 1;
  });

  return points;
}

function TimelineTooltip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const value = payload[0]?.value;

  return (
    <div className="rounded-md border border-border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <p className="font-medium">{label}</p>
      <p className="mt-0.5 tabular-nums text-muted-foreground">{Number(value ?? 0).toLocaleString()} logs</p>
    </div>
  );
}

export function EventTimeline({ events, range, canGoBack, onSelectRange, onBack }: EventTimelineProps) {
  const points = useMemo(() => buildPoints(events, range), [events, range]);
  const span = range ? range.to - range.from : 0;
  const canDrill = span > 48 * hour && points.some((point) => point.count > 0);
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="border-t border-border pt-4" aria-label="Event volume over time">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Event volume over time</h3>
          <p className="text-xs text-muted-foreground">
            {events.length.toLocaleString()} {events.length === 1 ? "event" : "events"} across the selected period
          </p>
        </div>
        <div className="flex items-center gap-1">
          {canGoBack && (
            <Button type="button" variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft /> Back
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            aria-controls="event-volume-graph"
            onClick={() => setExpanded((isExpanded) => !isExpanded)}
          >
            {expanded ? <ChevronUp /> : <ChevronDown />}
            {expanded ? "Collapse graph" : "Show graph"}
          </Button>
        </div>
      </div>

      <div id="event-volume-graph" hidden={!expanded}>
        {points.length === 0 ? (
          <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">
            No event activity in this time range.
          </div>
        ) : (
          <div className="h-64 min-w-0 w-full" role="img" aria-label="Bar chart of event counts over time">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 8, right: 12, bottom: 8, left: 8 }}>
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="4 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  interval="preserveStartEnd"
                  minTickGap={20}
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--color-border)" }}
                  label={{ value: "Date", position: "insideBottom", offset: -3, fill: "var(--color-muted-foreground)", fontSize: 12 }}
                  height={42}
                />
                <YAxis
                  allowDecimals={false}
                  width={52}
                  tickFormatter={(value: number) => value >= 1_000 ? `${(value / 1_000).toFixed(1)}K` : String(value)}
                  tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  label={{ value: "Number of logs", angle: -90, position: "insideLeft", fill: "var(--color-muted-foreground)", fontSize: 12 }}
                />
                <Tooltip content={<TimelineTooltip />} cursor={{ fill: "var(--color-muted)", opacity: 0.45 }} />
                <Bar
                  dataKey="count"
                  name="Logs"
                  fill="var(--color-chart-1)"
                  radius={[2, 2, 0, 0]}
                  maxBarSize={38}
                  cursor={canDrill ? "pointer" : "default"}
                  onClick={(_entry, index) => {
                    const point = points[index];
                    if (canDrill && point && point.count > 0) {
                      onSelectRange({ from: point.start, to: point.end });
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </section>
  );
}