import { useMemo, useState } from "react";
import { differenceInCalendarDays, parseISO } from "date-fns";
import {
  exercisesFor,
  filterableExercises,
  isLightBodyPart,
} from "../../data/catalog";
import { canDoExercise, countDoable } from "../../data/equipment";
import { STRETCH_FOCUSES } from "../../data/recovery";
import {
  filterWods,
  randomWod,
  type Wod,
  type WodFilter,
} from "../../data/wods";
import {
  clampSizeToOptions,
  sizeOptionsFor,
  type RoutineSize,
} from "../../lib/routine";
import { relativeTrainedLabel, todayKey } from "../../lib/dates";
import { cn } from "../../lib/utils";
import type { StretchFocus } from "../../lib/types";
import { BodyMap } from "../body-map/BodyMap";
import { Button } from "../ui/Button";
import { FRONT_AREAS, BACK_AREAS } from "../../data/body-map";

type Props = {
  selected: string[];
  onSelect: (parts: string[]) => void;
  lastByPart: Map<string, string>;
  routineSize: RoutineSize;
  onRoutineSize: (n: RoutineSize) => void;
  gym: string[];
  gymOnly: boolean;
  excluded: string[];
  focus: StretchFocus;
  onFocus: (f: StretchFocus) => void;
  wod: Wod | null;
  onWod: (w: Wod) => void;
  onOpenGym: () => void;
};

function daysLabel(date: string | undefined): string {
  if (!date) return "not trained yet";
  const n = differenceInCalendarDays(parseISO(todayKey()), parseISO(date));
  if (n === 0) return "today";
  if (n === 1) return "yesterday";
  return `${n} days ago`;
}

export function BodyPartPicker({
  selected,
  onSelect,
  lastByPart,
  routineSize,
  onRoutineSize,
  gym,
  gymOnly,
  excluded,
  focus,
  onFocus,
  wod,
  onWod,
  onOpenGym,
}: Props) {
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [wodFilter, setWodFilter] = useState<WodFilter>("All");
  const sizes = sizeOptionsFor(
    selected.length === 0 ? ["Chest"] : selected,
  );
  const size = clampSizeToOptions(routineSize, sizes.options);

  const mapMuscles = useMemo(() => {
    const ids = new Set<string>();
    for (const a of FRONT_AREAS) ids.add(a.id);
    for (const a of BACK_AREAS) ids.add(a.id);
    return [...ids];
  }, []);

  const filterOn = gymOnly && gym.length > 0;
  const allFilterable = filterableExercises();
  const doable = countDoable(
    allFilterable.map((e) => e.name),
    filterOn ? gym : [],
  );

  function partStats(part: string) {
    const pool = exercisesFor(part);
    const excl = pool.filter((e) =>
      excluded.some((x) => x.toLowerCase() === e.name.toLowerCase()),
    ).length;
    const needEquip = filterOn
      ? pool.filter((e) => !canDoExercise(e.name, gym)).length
      : 0;
    return { total: pool.length, excl, needEquip };
  }

  const showSize =
    selected.length > 0 &&
    !selected.includes("WOD") &&
    !(selected.length === 1 && selected[0] === "Cardio");

  const label =
    selected.length === 0
      ? null
      : selected.includes("WOD")
        ? "WOD"
        : selected.join(" & ");

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          What are you training today?
        </h1>
      </div>

      <BodyMap
        selected={selected.filter((p) => mapMuscles.includes(p))}
        lastByPart={lastByPart}
        onToggle={(part) => {
          // handled by parent via onSelect with toggle logic
          const next = selected.includes(part)
            ? selected.filter((p) => p !== part)
            : selected.includes("Recovery") || selected.includes("WOD")
              ? [part]
              : selected.length >= 2
                ? [selected[0]!, part]
                : [...selected.filter((p) => p !== "Recovery" && p !== "WOD"), part];
          onSelect(next);
        }}
      />

      {showSize ? (
        <div>
          <p className="mb-2 text-sm font-medium" id="routine-size-label">
            Exercises in routine
          </p>
          <div
            className="flex gap-2"
            role="group"
            aria-labelledby="routine-size-label"
          >
            {sizes.options.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={size === n}
                onClick={() => onRoutineSize(n)}
                className={cn(
                  "min-h-11 flex-1 rounded-[var(--radius)] border text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                  size === n
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:bg-muted/60",
                )}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {selected.length > 0 && !selected.includes("WOD") ? (
        <div className="space-y-2 text-sm">
          {selected.map((part) => {
            const stats = partStats(part);
            const last = relativeTrainedLabel(lastByPart.get(part) ?? null);
            return (
              <p key={part} className="text-muted-foreground">
                <span className="font-medium text-foreground">{part}</span>
                {" · "}
                {stats.total} exercises
                {stats.needEquip
                  ? ` (${stats.needEquip} need equipment you don't have`
                  : ""}
                {stats.excl
                  ? `${stats.needEquip ? ", " : " ("}${stats.excl} excluded)`
                  : stats.needEquip
                    ? ")"
                    : ""}
                {last ? ` · ${last}` : ""}
              </p>
            );
          })}
          {selected.length === 1 &&
          !isLightBodyPart(selected[0]!) &&
          selected[0] !== "Recovery" ? (
            <p className="text-muted-foreground">You can select one more.</p>
          ) : null}
        </div>
      ) : null}

      <div>
        <button
          type="button"
          className="flex w-full items-center justify-between rounded-[var(--radius)] border border-border bg-card px-3 py-3 text-left text-sm min-h-11"
          aria-expanded={recoveryOpen}
          onClick={() => setRecoveryOpen((o) => !o)}
        >
          <span className="font-medium">Muscle recovery · days since trained</span>
          <span className="text-muted-foreground">
            {recoveryOpen ? "Hide" : "Show"}
          </span>
        </button>
        {recoveryOpen ? (
          <ul className="mt-2 space-y-1" aria-label="Muscle recovery list">
            {mapMuscles.map((m) => {
              const pressed = selected.includes(m);
              const tintDate = lastByPart.get(m);
              return (
                <li key={m}>
                  <button
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => {
                      const next = selected.includes(m)
                        ? selected.filter((p) => p !== m)
                        : selected.includes("Recovery") ||
                            selected.includes("WOD")
                          ? [m]
                          : selected.length >= 2
                            ? [selected[0]!, m]
                            : [
                                ...selected.filter(
                                  (p) => p !== "Recovery" && p !== "WOD",
                                ),
                                m,
                              ];
                      onSelect(next);
                    }}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-3 rounded-[var(--radius)] border px-3 text-left text-sm",
                      pressed
                        ? "border-primary bg-primary/15"
                        : "border-transparent hover:bg-muted/50",
                    )}
                  >
                    <span
                      className="h-3 w-3 shrink-0 rounded-sm"
                      style={{
                        background: pressed
                          ? "#1D4ED8"
                          : tintDate
                            ? differenceInCalendarDays(
                                parseISO(todayKey()),
                                parseISO(tintDate),
                              ) <= 1
                              ? "#E3181B"
                              : differenceInCalendarDays(
                                    parseISO(todayKey()),
                                    parseISO(tintDate),
                                  ) <= 3
                                ? "#F59E0B"
                                : "#16A34A"
                            : "#d4d4d8",
                        opacity: pressed ? 0.6 : 0.7,
                      }}
                    />
                    <span className="font-medium">{m}</span>
                    <span className="ml-auto text-muted-foreground">
                      {daysLabel(tintDate)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>

      <Button
        variant="secondary"
        className="h-12 w-full justify-start text-left"
        onClick={onOpenGym}
      >
        <span className="font-semibold">My gym</span>
        <span className="ml-2 text-muted-foreground font-normal">
          {gym.length === 0
            ? "Add photos and equipment to get exercises you can do"
            : filterOn
              ? `${gym.length} items · only exercises you can do (${doable.doable} of ${doable.total})`
              : `${gym.length} items · filter off`}
        </span>
      </Button>

      <div>
        <p className="mb-2 text-sm font-medium">Other options</p>
        <div className="flex flex-wrap gap-2">
          {(["Cardio", "Recovery", "WOD"] as const).map((opt) => {
            const pressed = selected.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                aria-pressed={pressed}
                onClick={() => {
                  if (pressed) onSelect(selected.filter((p) => p !== opt));
                  else onSelect([opt]);
                }}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-sm font-semibold",
                  pressed
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      {selected.includes("WOD") ? (
        <div className="space-y-3 rounded-[var(--radius)] border border-border bg-card p-4">
          {wod ? (
            <div>
              <p className="font-display text-lg font-bold">{wod.name}</p>
              <p className="text-sm text-muted-foreground">
                {wod.group} · {wod.format} · {wod.minutes} min
              </p>
              <p className="mt-1 text-sm">{wod.scheme}</p>
              <ul className="mt-2 list-disc pl-5 text-sm">
                {wod.moves.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">{wod.scale}</p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Picking a WOD…</p>
          )}
          <div className="flex flex-wrap gap-2">
            {(["All", "Girls", "Heroes", "Bodyweight"] as WodFilter[]).map(
              (f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={wodFilter === f}
                  onClick={() => {
                    setWodFilter(f);
                    onWod(randomWod(f, wod?.name));
                  }}
                  className={cn(
                    "min-h-10 rounded-full border px-3 text-xs font-semibold",
                    wodFilter === f
                      ? "border-primary bg-primary/15"
                      : "border-border",
                  )}
                >
                  {f}
                </button>
              ),
            )}
          </div>
          <Button
            variant="secondary"
            onClick={() => onWod(randomWod(wodFilter, wod?.name))}
          >
            Another WOD
          </Button>
          <p className="text-xs text-muted-foreground">
            {filterWods(wodFilter).length} workouts in this filter
          </p>
        </div>
      ) : null}

      {selected.includes("Recovery") ? (
        <div>
          <p className="mb-2 text-sm font-medium">Stretching focus</p>
          <div className="grid grid-cols-2 gap-2">
            {STRETCH_FOCUSES.map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={focus === f}
                onClick={() => onFocus(f)}
                className={cn(
                  "min-h-11 rounded-[var(--radius)] border px-3 text-sm font-semibold",
                  focus === f
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card",
                )}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <p className="sr-only">
        {label
          ? `Selected ${label}. Start from the bottom bar.`
          : "Select a body part to begin."}
      </p>
    </div>
  );
}

export function StartWorkoutBar({
  selected,
  onStart,
  disabled,
}: {
  selected: string[];
  onStart: () => void;
  disabled?: boolean;
}) {
  const label =
    selected.length === 0
      ? null
      : selected.includes("WOD")
        ? "WOD"
        : selected.join(" & ");
  return (
    <Button
      className="h-12 w-full text-base"
      disabled={!label || disabled}
      onClick={onStart}
    >
      {label ? `Start ${label} workout` : "Select a body part"}
    </Button>
  );
}
