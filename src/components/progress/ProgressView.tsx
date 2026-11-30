import {
  differenceInCalendarDays,
  eachDayOfInterval,
  endOfMonth,
  format,
  getISODay,
  parseISO,
  startOfMonth,
  subDays,
} from "date-fns";
import { Trash2, Download, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { Session } from "../../lib/types";
import {
  formatDateKey,
  formatDisplayDate,
  formatLongDate,
  last12WeeksDays,
  todayKey,
} from "../../lib/dates";
import { epley1RM } from "../../lib/weights";
import {
  generateCoachNotes,
  noteDismissKey,
  type CoachAction,
} from "../../lib/coach";
import type { AppDocument } from "../../lib/types";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { BottomSheet } from "../ui/BottomSheet";
import { displayBodyPart } from "../../data/catalog";

type Period = "week" | "month" | "year";

type Props = {
  doc: AppDocument;
  onDelete: (session: Session) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onWeeklyGoal: (n: number) => void;
  onCoachAction: (action: CoachAction, noteKey?: string) => void;
};

function computeStreak(dates: Set<string>): number {
  if (dates.size === 0) return 0;
  const today = todayKey();
  let cursor = today;
  if (!dates.has(today)) {
    const y = parseISO(today);
    y.setDate(y.getDate() - 1);
    cursor = formatDateKey(y);
    if (!dates.has(cursor)) return 0;
  }
  let streak = 0;
  while (dates.has(cursor)) {
    streak++;
    const d = parseISO(cursor);
    d.setDate(d.getDate() - 1);
    cursor = formatDateKey(d);
  }
  return streak;
}

function bestStreak(dates: Set<string>): number {
  if (!dates.size) return 0;
  const sorted = [...dates].sort();
  let best = 1;
  let cur = 1;
  for (let i = 1; i < sorted.length; i++) {
    const gap = differenceInCalendarDays(
      parseISO(sorted[i]!),
      parseISO(sorted[i - 1]!),
    );
    if (gap === 1) {
      cur++;
      best = Math.max(best, cur);
    } else cur = 1;
  }
  return best;
}

function sessionVolume(s: Session): number {
  let v = 0;
  for (const ex of s.exercises) {
    for (let i = 0; i < ex.setsDone; i++) {
      const w = ex.weights?.[i];
      const r = ex.reps?.[i];
      if (typeof w === "number") v += typeof r === "number" ? w * r : w;
    }
  }
  return v;
}

function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h <= 0) return `${m}m`;
  return `${h}h${String(m).padStart(2, "0")}m`;
}

function periodDays(period: Period): number {
  if (period === "week") return 7;
  if (period === "month") return 30;
  return 365;
}

function balanceGroup(part: string): string | null {
  if (part === "Calves") return "Legs";
  if (part === "Forearm Flexors" || part === "Forearm Extensor")
    return "Forearms";
  if (
    [
      "Chest",
      "Back",
      "Shoulders",
      "Biceps",
      "Triceps",
      "Legs",
      "Glutes",
      "Abs",
    ].includes(part)
  ) {
    return part;
  }
  return null;
}

export function ProgressView({
  doc,
  onDelete,
  onExport,
  onImport,
  onWeeklyGoal,
  onCoachAction,
}: Props) {
  const { sessions, unit, weeklyGoal } = doc;
  const fileRef = useRef<HTMLInputElement>(null);
  const [period, setPeriod] = useState<Period>("week");
  const [detail, setDetail] = useState<Session | null>(null);
  const days = periodDays(period);

  const workoutDates = useMemo(
    () => new Set(sessions.map((s) => s.date)),
    [sessions],
  );
  const streak = computeStreak(workoutDates);
  const best = bestStreak(workoutDates);

  const inPeriod = useMemo(() => {
    const now = parseISO(todayKey());
    return sessions.filter((s) => {
      const d = differenceInCalendarDays(now, parseISO(s.date));
      return d >= 0 && d < days;
    });
  }, [sessions, days]);

  const prevPeriod = useMemo(() => {
    const now = parseISO(todayKey());
    return sessions.filter((s) => {
      const d = differenceInCalendarDays(now, parseISO(s.date));
      return d >= days && d < days * 2;
    });
  }, [sessions, days]);

  const workouts = inPeriod.length;
  const prevWorkouts = prevPeriod.length;
  const time = inPeriod.reduce((a, s) => a + (s.durationMin ?? 0), 0);
  const prevTime = prevPeriod.reduce((a, s) => a + (s.durationMin ?? 0), 0);
  const volume = inPeriod.reduce((a, s) => a + sessionVolume(s), 0);
  const prevVolume = prevPeriod.reduce((a, s) => a + sessionVolume(s), 0);

  const isoDay = getISODay(parseISO(todayKey()));
  const weekStart = formatDateKey(subDays(parseISO(todayKey()), isoDay - 1));
  const weekCount = sessions.filter((s) => s.date >= weekStart).length;

  const coach = useMemo(() => generateCoachNotes(doc), [doc]);

  const calendarDays = last12WeeksDays();
  const setsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sessions) {
      const sets = s.exercises.reduce((a, e) => a + e.setsDone, 0);
      map.set(s.date, (map.get(s.date) ?? 0) + sets);
    }
    return map;
  }, [sessions]);

  const balance = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const s of inPeriod) {
      const parts = s.bodyPart.split(" & ").map((p) => p.trim());
      for (const p of parts) {
        const g = balanceGroup(p);
        if (!g) continue;
        const sets = s.exercises.reduce((a, e) => a + e.setsDone, 0);
        map.set(g, (map.get(g) ?? 0) + sets);
        total += sets;
      }
    }
    return { map, total };
  }, [inPeriod]);

  const records = useMemo(() => {
    const names = new Set<string>();
    for (const s of sessions) {
      if (s.bodyPart === "Recovery" || s.bodyPart === "Rest") continue;
      for (const e of s.exercises) names.add(e.name);
    }
    return [...names]
      .map((name) => {
        let bestW: number | null = null;
        let bestReps: number | null = null;
        let bestMin: number | null = null;
        let setsOnly = 0;
        let sessionId: string | null = null;
        for (const s of sessions) {
          const ex = s.exercises.find((e) => e.name === name);
          if (!ex) continue;
          if (ex.minutes) {
            for (const m of ex.minutes) {
              if (typeof m === "number" && (bestMin == null || m > bestMin)) {
                bestMin = m;
                sessionId = s.id;
              }
            }
          }
          if (ex.weights) {
            for (let i = 0; i < ex.weights.length; i++) {
              const w = ex.weights[i];
              if (typeof w === "number" && (bestW == null || w > bestW)) {
                bestW = w;
                bestReps =
                  typeof ex.reps?.[i] === "number" ? (ex.reps[i] as number) : null;
                sessionId = s.id;
              }
            }
          } else if (ex.setsDone > setsOnly) {
            setsOnly = ex.setsDone;
            bestReps =
              ex.reps?.find((r): r is number => typeof r === "number") ?? null;
            sessionId = s.id;
          }
        }
        return { name, bestW, bestReps, bestMin, setsOnly, sessionId };
      })
      .filter((r) => r.bestW != null || r.bestMin != null || r.setsOnly > 0)
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 20);
  }, [sessions]);

  const tagClass = (tag: string) =>
    tag === "Good"
      ? "bg-green-700 text-white"
      : tag === "Watch"
        ? "bg-amber-400 text-black"
        : "bg-red-700 text-white";

  const monthStart = useMemo(
    () => startOfMonth(parseISO(todayKey())),
    [],
  );
  const monthDays = useMemo(
    () =>
      eachDayOfInterval({
        start: monthStart,
        end: endOfMonth(monthStart),
      }),
    [monthStart],
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Progress
        </h1>
        <p
          className="mt-1 text-sm text-muted-foreground"
          id="period-label"
        >
          Period for the summary, muscle balance and workout types
        </p>
        <div
          className="mt-2 flex gap-2"
          role="group"
          aria-labelledby="period-label"
        >
          {(["week", "month", "year"] as Period[]).map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className={cn(
                "min-h-11 flex-1 rounded-[var(--radius)] border text-sm font-semibold capitalize",
                period === p
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card",
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {[
          {
            label: "Workouts",
            value: String(workouts),
            delta: workouts - prevWorkouts,
          },
          {
            label: "Day streak",
            value: String(streak),
            second: `best ${best}`,
          },
          {
            label: "Time",
            value: formatDuration(time),
            delta: time - prevTime,
            deltaSuffix: "m",
          },
          {
            label: "Volume",
            value: volume.toLocaleString(),
            delta: Math.round(volume - prevVolume),
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-[var(--radius)] border border-border bg-card p-3"
          >
            <p className="text-xs text-muted-foreground">{card.label}</p>
            <p className="font-display text-2xl font-bold">{card.value}</p>
            <p className="text-xs text-muted-foreground">
              {"second" in card && card.second
                ? card.second
                : card.delta != null
                  ? `${card.delta >= 0 ? "+" : ""}${card.delta}${card.deltaSuffix ?? ""}`
                  : ""}
            </p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Streak counts consecutive days with any finished workout, Recovery
        included; today counts once a workout is finished.
      </p>

      <div className="rounded-[var(--radius)] border border-border bg-card p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="font-medium">
              {weekCount} of {weeklyGoal} workouts this week · {isoDay} days
            </p>
            <p className="text-xs text-muted-foreground">
              Counts workouts, not days
            </p>
          </div>
          <div className="flex items-center rounded-[var(--radius)] border">
            <button
              type="button"
              className="min-h-11 min-w-11"
              aria-label="Lower weekly goal"
              onClick={() => onWeeklyGoal(Math.max(1, weeklyGoal - 1))}
            >
              −
            </button>
            <span className="px-2 tabular-nums">{weeklyGoal}</span>
            <button
              type="button"
              className="min-h-11 min-w-11"
              aria-label="Raise weekly goal"
              onClick={() => onWeeklyGoal(Math.min(7, weeklyGoal + 1))}
            >
              +
            </button>
          </div>
        </div>
        <div
          className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={Math.min(100, Math.round((weekCount / weeklyGoal) * 100))}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Weekly goal"
        >
          <div
            className="h-full bg-primary"
            style={{
              width: `${Math.min(100, (weekCount / weeklyGoal) * 100)}%`,
            }}
          />
        </div>
      </div>

      <section className="rounded-[var(--radius)] border border-border bg-card p-4">
        <h2 className="font-display text-lg font-bold">Coach notes</h2>
        <p className="text-xs text-muted-foreground">{coach.header}</p>
        {coach.emptyMessage ? (
          <p className="mt-3 text-sm">{coach.emptyMessage}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {coach.notes.map((n) => (
              <li
                key={noteDismissKey(n)}
                className="rounded-[var(--radius)] border border-border p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={cn(
                      "rounded px-2 py-0.5 text-xs font-bold",
                      tagClass(n.tag),
                    )}
                  >
                    {n.tag}
                  </span>
                  <button
                    type="button"
                    className="min-h-11 min-w-11 text-lg"
                    aria-label="Dismiss"
                    onClick={() =>
                      onCoachAction(
                        { type: "dismiss" },
                        noteDismissKey(n),
                      )
                    }
                  >
                    ✕
                  </button>
                </div>
                <p className="mt-2 text-sm">{n.text}</p>
                {n.actionLabel && n.action ? (
                  <Button
                    className="mt-2"
                    variant="secondary"
                    onClick={() =>
                      onCoachAction(n.action!, noteDismissKey(n))
                    }
                  >
                    {n.actionLabel}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          General fitness guidance, not medical advice.
        </p>
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">
          Consistency heatmap
        </h2>
        <div
          className="grid grid-flow-col grid-rows-7 gap-1"
          role="img"
          aria-label="12-week workout heatmap"
        >
          {calendarDays.map((d) => {
            const key = formatDateKey(d);
            const sets = setsByDay.get(key) ?? 0;
            const isTod = key === todayKey();
            const upcoming = key > todayKey();
            const intensity = Math.min(1, sets / 12);
            return (
              <div
                key={key}
                title={`${key}: ${sets} sets`}
                className={cn(
                  "h-3 w-3 rounded-sm",
                  upcoming && "border border-dashed border-border bg-transparent",
                  isTod && "ring-2 ring-primary ring-offset-1",
                )}
                style={
                  upcoming
                    ? undefined
                    : {
                        backgroundColor: sets
                          ? `color-mix(in oklch, var(--color-primary) ${20 + intensity * 70}%, transparent)`
                          : "var(--color-muted)",
                      }
                }
              />
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">
          Training calendar
        </h2>
        <p className="mb-2 text-sm text-muted-foreground">
          {format(monthStart, "MMMM yyyy")}
        </p>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <div key={i} className="text-muted-foreground">
              {d}
            </div>
          ))}
          {Array.from({ length: getISODay(monthStart) - 1 }).map((_, i) => (
            <div key={`pad-${i}`} />
          ))}
          {monthDays.map((d) => {
            const key = formatDateKey(d);
            const has = workoutDates.has(key);
            return (
              <button
                key={key}
                type="button"
                disabled={!has}
                className={cn(
                  "min-h-11 rounded-[var(--radius)] text-sm",
                  has && "bg-primary/20 font-semibold",
                )}
                onClick={() => {
                  const s = sessions.find((x) => x.date === key);
                  if (s) setDetail(s);
                }}
              >
                {format(d, "d")}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">
          Muscle group balance
        </h2>
        <ul className="space-y-2">
          {[...balance.map.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([g, c]) => {
              const share = balance.total ? c / balance.total : 0;
              const even = 1 / Math.max(1, balance.map.size);
              const low =
                balance.map.size >= 3 && share < even / 2;
              return (
                <li key={g}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className={low ? "text-amber-700" : ""}>{g}</span>
                    <span>{Math.round(share * 100)}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${share * 100}%` }}
                    />
                  </div>
                </li>
              );
            })}
        </ul>
      </section>

      <section>
        <h2 className="mb-2 font-display text-lg font-bold">
          Personal records
        </h2>
        <ul className="space-y-3">
          {records.map((r) => {
            let value = "";
            if (r.bestMin != null) value = `${r.bestMin} min`;
            else if (r.bestW != null) {
              value =
                r.bestReps != null
                  ? `${r.bestW} ${unit} × ${r.bestReps} reps`
                  : `${r.bestW} ${unit}`;
            } else if (r.bestReps != null) {
              value = `Bodyweight × ${r.bestReps} reps`;
            } else {
              value = `Bodyweight × ${r.setsOnly} sets`;
            }
            const est =
              r.bestW != null && r.bestReps != null
                ? Math.round(epley1RM(r.bestW, r.bestReps))
                : null;
            return (
              <li key={r.name}>
                <button
                  type="button"
                  className="w-full rounded-[var(--radius)] border border-border bg-card p-3 text-left"
                  onClick={() => {
                    const s = sessions.find((x) => x.id === r.sessionId);
                    if (s) setDetail(s);
                  }}
                >
                  <p className="font-semibold">{r.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {value}
                    {est != null ? ` · est. 1RM ${est} ${unit}` : ""}
                  </p>
                </button>
              </li>
            );
          })}
          {!records.length ? (
            <p className="text-sm text-muted-foreground">No records yet.</p>
          ) : null}
        </ul>
      </section>

      <section>
        <div className="mb-3 flex gap-2">
          <Button className="flex-1" variant="secondary" onClick={onExport}>
            <Download className="h-4 w-4" />
            Export
          </Button>
          <Button
            className="flex-1"
            variant="secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload className="h-4 w-4" />
            Import
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = "";
            }}
          />
        </div>
        <h2 className="mb-2 font-display text-lg font-bold">History</h2>
        <ul className="space-y-3">
          {sessions.map((s) => {
            const sets = s.exercises.reduce((a, e) => a + e.setsDone, 0);
            const vol = sessionVolume(s);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  className="flex w-full items-start gap-3 rounded-[var(--radius)] border border-border bg-card p-3 text-left"
                  onClick={() => setDetail(s)}
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {displayBodyPart(s.bodyPart)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatLongDate(s.date)}
                      {s.durationMin != null
                        ? ` · ${formatDuration(s.durationMin)}`
                        : ""}
                      {s.wod
                        ? ` · ${s.wod.score}`
                        : ` · ${sets} sets${vol ? ` · ${vol.toLocaleString()} ${unit}` : ""}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="min-h-11 min-w-11 text-muted-foreground hover:text-destructive"
                    aria-label="Delete workout"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(s);
                    }}
                  >
                    <Trash2 className="mx-auto h-4 w-4" />
                  </button>
                </button>
              </li>
            );
          })}
          {!sessions.length ? (
            <p className="text-sm text-muted-foreground">
              Finish a workout to see it here.
            </p>
          ) : null}
        </ul>
      </section>

      <BottomSheet
        open={!!detail}
        title={detail ? displayBodyPart(detail.bodyPart) : ""}
        onClose={() => setDetail(null)}
      >
        {detail ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {formatDisplayDate(detail.date)}
              {detail.durationMin != null
                ? ` · ${formatDuration(detail.durationMin)}`
                : ""}
            </p>
            {detail.wod ? (
              <p className="font-medium">{detail.wod.score}</p>
            ) : (
              <ul className="space-y-3">
                {detail.exercises.map((ex, i) => (
                  <li key={`${ex.name}-${i}`} className="text-sm">
                    <p className="font-semibold">
                      {ex.name} · {ex.setsDone}/{ex.sets} sets
                    </p>
                    {ex.weights?.map((w, si) =>
                      si < ex.setsDone ? (
                        <p key={si} className="text-muted-foreground">
                          Set {si + 1}: {w ?? "—"} {w != null ? unit : ""}
                          {ex.reps?.[si] != null
                            ? ` × ${ex.reps[si]}`
                            : ""}
                          {ex.minutes?.[si] != null
                            ? ` · ${ex.minutes[si]} min`
                            : ""}
                        </p>
                      ) : null,
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Button
              variant="danger"
              className="w-full"
              onClick={() => {
                onDelete(detail);
                setDetail(null);
              }}
            >
              Delete
            </Button>
          </div>
        ) : null}
      </BottomSheet>
    </div>
  );
}
