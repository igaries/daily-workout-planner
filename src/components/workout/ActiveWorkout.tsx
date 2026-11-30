import { ExternalLink, Ban, RefreshCw, Shuffle, Trash2 } from "lucide-react";
import { useState } from "react";
import { getHoldConfig } from "../../data/holds";
import type { ActiveWorkout, Session, Unit } from "../../lib/types";
import { lastSessionHint } from "../../lib/weights";
import { formatDisplayDate } from "../../lib/dates";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";
import { unlockSpeech, speak } from "../../lib/speech";

type CountdownApi = {
  active: boolean;
  kind: "rest" | "hold" | null;
  label: string;
  remainingMs: number;
  start: (
    kind: "rest" | "hold",
    totalSec: number,
    label: string,
    onDone?: () => void,
  ) => Promise<void>;
  stop: () => void;
  addSeconds: (sec: number) => void;
};

type Props = {
  active: ActiveWorkout;
  sessions: Session[];
  unit: Unit;
  restEnabled: boolean;
  restSec: number;
  countdown: CountdownApi;
  onUnit: (u: Unit) => void;
  onToggleSet: (item: number, set: number) => void;
  onWeight: (item: number, set: number, w: number | null) => void;
  onReps: (item: number, set: number, r: number | null) => void;
  onMinutes: (item: number, set: number, m: number | null) => void;
  onMarkExercise: (item: number) => void;
  onChangeSets: (item: number, delta: number) => void;
  onSwap: (item: number) => void;
  onExclude: (item: number) => void;
  onShuffle: () => void;
  onDiscard: () => void;
  onHoldDoneToast: (name: string) => void;
};

function parseNum(raw: string): number | null {
  if (raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function ActiveWorkoutView({
  active,
  sessions,
  unit,
  restEnabled,
  restSec,
  countdown,
  onUnit,
  onToggleSet,
  onWeight,
  onReps,
  onMinutes,
  onMarkExercise,
  onChangeSets,
  onSwap,
  onExclude,
  onShuffle,
  onDiscard,
  onHoldDoneToast,
}: Props) {
  const [holdBusy, setHoldBusy] = useState(false);
  const totalSets = active.items.reduce((a, it) => a + it.sets, 0);
  const doneSets = active.items.reduce(
    (a, it) => a + it.done.filter(Boolean).length,
    0,
  );
  const exercisesDone = active.items.filter((it) =>
    it.done.every(Boolean),
  ).length;
  const pct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;
  const hasWeighted = active.items.some((it) => it.weighted);

  async function startHold(
    itemIndex: number,
    setIndex: number,
    name: string,
  ) {
    const cfg = getHoldConfig(name);
    if (!cfg || holdBusy) return;
    setHoldBusy(true);
    countdown.stop();
    await unlockSpeech();

    const runPhase = (label: string, sec: number) =>
      new Promise<void>((resolve) => {
        void countdown.start("hold", sec, label, () => resolve());
      });

    try {
      if (!cfg.eachSide) {
        speak("Go!");
        await runPhase(name, cfg.seconds);
      } else {
        speak("Go! First side.");
        await runPhase(`${name} · side 1`, cfg.seconds);
        speak("Switch sides.");
        await runPhase("Switch sides", 5);
        speak("Go! Second side.");
        await runPhase(`${name} · side 2`, cfg.seconds);
      }
      onToggleSet(itemIndex, setIndex);
      onHoldDoneToast(name);
    } finally {
      setHoldBusy(false);
    }
  }

  function handleToggle(itemIndex: number, setIndex: number) {
    const it = active.items[itemIndex]!;
    const markingDone = !it.done[setIndex];
    onToggleSet(itemIndex, setIndex);

    if (
      markingDone &&
      restEnabled &&
      active.bodyPart !== "Recovery" &&
      !getHoldConfig(it.name)
    ) {
      const remainingAfter =
        totalSets -
        (doneSets + 1) -
        active.items
          .flatMap((x, xi) =>
            x.done.map((d, si) =>
              xi === itemIndex && si === setIndex ? false : d,
            ),
          )
          .filter(Boolean).length;
      // simpler: any not-done sets remain after this toggle
      const stillLeft = active.items.some((x, xi) =>
        x.done.some((d, si) => {
          if (xi === itemIndex && si === setIndex) return false;
          return !d;
        }),
      );
      if (stillLeft && remainingAfter >= 0) {
        void countdown.start("rest", restSec, "Rest");
      }
    }
  }

  return (
    <div className="space-y-4 pb-4">
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">
              {active.bodyPart}
            </h1>
            <p className="text-sm text-muted-foreground">
              {formatDisplayDate(active.date)} · {exercisesDone} of{" "}
              {active.items.length} exercises done
            </p>
          </div>
          {hasWeighted ? (
            <div
              className="flex rounded-[var(--radius)] border border-border"
              role="group"
              aria-label="Weight unit"
            >
              {(["lb", "kg"] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={unit === u}
                  onClick={() => onUnit(u)}
                  className={cn(
                    "min-h-11 min-w-11 px-3 text-sm font-semibold",
                    unit === u ? "bg-primary text-primary-foreground" : "",
                  )}
                >
                  {u}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Sets completed"
        >
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-muted-foreground">{pct}% of sets</p>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onShuffle}>
            <Shuffle className="mr-2 h-4 w-4" />
            Shuffle all
          </Button>
          <Button variant="secondary" className="flex-1" onClick={onDiscard}>
            <Trash2 className="mr-2 h-4 w-4" />
            Discard
          </Button>
        </div>
      </div>

      {countdown.active ? (
        <div className="sticky top-16 z-30 flex items-center gap-3 rounded-[var(--radius)] border border-primary/40 bg-card/95 px-4 py-3 shadow backdrop-blur">
          <div className="flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {countdown.kind === "hold" ? "Hold" : "Rest"} · {countdown.label}
            </p>
            <p className="font-display text-2xl font-bold tabular-nums">
              {Math.ceil(countdown.remainingMs / 1000)}s
            </p>
          </div>
          {countdown.kind === "rest" ? (
            <Button
              variant="secondary"
              onClick={() => countdown.addSeconds(15)}
            >
              +15 s
            </Button>
          ) : null}
          <Button variant="secondary" onClick={countdown.stop}>
            {countdown.kind === "hold" ? "Stop" : "Skip"}
          </Button>
        </div>
      ) : null}

      <div className="space-y-4">
        {active.items.map((it, itemIndex) => {
          const hint = lastSessionHint(it.name, sessions);
          const hold = getHoldConfig(it.name);
          return (
            <article
              key={`${it.name}-${itemIndex}`}
              className="rounded-[var(--radius)] border border-border bg-card p-4"
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div>
                  {it.link ? (
                    <a
                      href={it.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-primary underline-offset-2 hover:underline"
                    >
                      {it.name}
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  ) : (
                    <h2 className="font-semibold">{it.name}</h2>
                  )}
                  {hint ? (
                    <p className="text-xs text-muted-foreground">
                      Last time:{" "}
                      {hint.weight != null
                        ? `${hint.weight} ${unit}`
                        : "bodyweight"}
                      {hint.reps != null ? ` × ${hint.reps}` : ""} ·{" "}
                      {formatDisplayDate(hint.date)}
                    </p>
                  ) : null}
                  {it.part && active.bodyPart.includes("&") ? (
                    <p className="text-[0.65rem] uppercase tracking-wide text-muted-foreground">
                      {it.part}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="space-y-2">
                {Array.from({ length: it.sets }, (_, setIndex) => {
                  const done = it.done[setIndex];
                  return (
                    <div
                      key={setIndex}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span className="w-8 text-xs font-medium text-muted-foreground">
                        {setIndex + 1}
                      </span>
                      {hold ? (
                        <Button
                          variant="secondary"
                          className="min-h-11 flex-1"
                          disabled={done || holdBusy}
                          onClick={() =>
                            void startHold(itemIndex, setIndex, it.name)
                          }
                        >
                          Start hold · {hold.seconds}s
                          {hold.eachSide ? " each side" : ""}
                        </Button>
                      ) : it.timed ? (
                        <label className="flex min-h-11 flex-1 items-center gap-2">
                          <span className="sr-only">Minutes</span>
                          <input
                            inputMode="decimal"
                            className="min-h-11 w-full rounded-[var(--radius)] border border-border bg-background px-3 text-base"
                            placeholder="Minutes"
                            value={it.minutes?.[setIndex] ?? ""}
                            onChange={(e) =>
                              onMinutes(
                                itemIndex,
                                setIndex,
                                parseNum(e.target.value),
                              )
                            }
                          />
                        </label>
                      ) : (
                        <>
                          {it.weighted ? (
                            <label className="flex min-h-11 flex-1 items-center">
                              <span className="sr-only">Weight</span>
                              <input
                                inputMode="decimal"
                                className="min-h-11 w-full rounded-[var(--radius)] border border-border bg-background px-3 text-base"
                                placeholder={unit}
                                value={it.weights[setIndex] ?? ""}
                                onChange={(e) =>
                                  onWeight(
                                    itemIndex,
                                    setIndex,
                                    parseNum(e.target.value),
                                  )
                                }
                              />
                            </label>
                          ) : null}
                          <label className="flex min-h-11 w-20 items-center">
                            <span className="sr-only">Reps</span>
                            <input
                              inputMode="numeric"
                              className="min-h-11 w-full rounded-[var(--radius)] border border-border bg-background px-2 text-base"
                              placeholder="Reps"
                              value={it.reps?.[setIndex] ?? ""}
                              onChange={(e) =>
                                onReps(
                                  itemIndex,
                                  setIndex,
                                  parseNum(e.target.value),
                                )
                              }
                            />
                          </label>
                        </>
                      )}
                      <button
                        type="button"
                        aria-pressed={done}
                        aria-label={
                          done
                            ? `Deselect set ${setIndex + 1}`
                            : `Select set ${setIndex + 1} as done`
                        }
                        onClick={() => handleToggle(itemIndex, setIndex)}
                        className={cn(
                          "min-h-11 min-w-14 rounded-[var(--radius)] border text-sm font-bold",
                          done
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background",
                        )}
                      >
                        {done ? "✓" : ""}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={() => onMarkExercise(itemIndex)}
                >
                  Mark exercise done
                </Button>
                <div className="flex items-center rounded-[var(--radius)] border border-border">
                  <button
                    type="button"
                    className="min-h-11 min-w-11 text-lg"
                    aria-label="Fewer sets"
                    onClick={() => onChangeSets(itemIndex, -1)}
                  >
                    −
                  </button>
                  <span className="px-2 text-sm tabular-nums">{it.sets}</span>
                  <button
                    type="button"
                    className="min-h-11 min-w-11 text-lg"
                    aria-label="More sets"
                    onClick={() => onChangeSets(itemIndex, 1)}
                  >
                    +
                  </button>
                </div>
                <Button variant="secondary" onClick={() => onSwap(itemIndex)}>
                  <RefreshCw className="mr-1 h-4 w-4" />
                  Swap
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => onExclude(itemIndex)}
                >
                  <Ban className="mr-1 h-4 w-4" />
                  Exclude
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function FinishWorkoutBar({ onFinish }: { onFinish: () => void }) {
  return (
    <Button className="h-12 w-full text-base" onClick={onFinish}>
      Finish workout
    </Button>
  );
}
