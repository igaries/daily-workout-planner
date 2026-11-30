import { Pause, Play, RotateCcw } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/Button";

type Props = {
  intervalSec: number;
  onInterval: (sec: number) => void;
  running: boolean;
  remainingMs: number;
  elapsedMs: number;
  round: number;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
};

function fmt(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function fmtElapsed(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const PRESETS = [
  { label: "30 s", sec: 30 },
  { label: "1 min", sec: 60 },
  { label: "1.5 min", sec: 90 },
] as const;

export function TimerView({
  intervalSec,
  onInterval,
  running,
  remainingMs,
  elapsedMs,
  round,
  onStart,
  onPause,
  onReset,
}: Props) {
  const isPreset = PRESETS.some((p) => p.sec === intervalSec);
  const custom = !isPreset;
  const progress =
    intervalSec > 0 ? 1 - remainingMs / (intervalSec * 1000) : 0;
  const r = 54;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.min(1, Math.max(0, progress)));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">
          Interval timer
        </h1>
      </div>

      <div className="relative mx-auto h-56 w-56">
        <svg
          className="-rotate-90"
          viewBox="0 0 120 120"
          role="img"
          aria-label={`Round ${round}, ${fmt(remainingMs)} remaining, ${fmtElapsed(elapsedMs)} elapsed`}
        >
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--color-muted)"
            strokeWidth="8"
          />
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--color-primary)"
            strokeWidth="8"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="font-display text-4xl font-bold tabular-nums">
            {fmt(remainingMs)}
          </p>
          <p className="text-sm text-muted-foreground">
            Round {round} · {fmtElapsed(elapsedMs)}
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <Button className="h-12 flex-1" onClick={running ? onPause : onStart}>
          {running ? (
            <>
              <Pause className="h-4 w-4" /> Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4" /> Start
            </>
          )}
        </Button>
        <Button variant="secondary" className="h-12" onClick={onReset}>
          <RotateCcw className="h-4 w-4" />
          Reset
        </Button>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium">Interval</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.sec}
              type="button"
              aria-pressed={intervalSec === p.sec}
              onClick={() => onInterval(p.sec)}
              className={cn(
                "min-h-11 flex-1 rounded-[var(--radius)] border text-sm font-semibold",
                intervalSec === p.sec
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card",
              )}
            >
              {p.label}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={custom}
            onClick={() => {
              if (!custom) onInterval(Math.max(5, intervalSec));
            }}
            className={cn(
              "min-h-11 flex-1 rounded-[var(--radius)] border text-sm font-semibold",
              custom
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card",
            )}
          >
            Custom
          </button>
        </div>
        {custom ? (
          <div className="mt-3 space-y-3 rounded-[var(--radius)] border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm">Minutes</span>
              <div className="flex items-center rounded-[var(--radius)] border">
                <button
                  type="button"
                  className="min-h-11 min-w-11"
                  aria-label="Decrease minutes"
                  onClick={() =>
                    onInterval(Math.max(5, intervalSec - 60))
                  }
                >
                  −
                </button>
                <span className="px-2 tabular-nums">
                  {Math.floor(intervalSec / 60)}
                </span>
                <button
                  type="button"
                  className="min-h-11 min-w-11"
                  aria-label="Increase minutes"
                  onClick={() =>
                    onInterval(Math.min(3600, intervalSec + 60))
                  }
                >
                  +
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm">Seconds</span>
              <div className="flex items-center rounded-[var(--radius)] border">
                <button
                  type="button"
                  className="min-h-11 min-w-11"
                  aria-label="Decrease seconds"
                  onClick={() =>
                    onInterval(Math.max(5, intervalSec - 5))
                  }
                >
                  −
                </button>
                <span className="px-2 tabular-nums">{intervalSec % 60}</span>
                <button
                  type="button"
                  className="min-h-11 min-w-11"
                  aria-label="Increase seconds"
                  onClick={() =>
                    onInterval(Math.min(3600, intervalSec + 5))
                  }
                >
                  +
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function CompactTimerBar({
  remainingMs,
  onPause,
}: {
  remainingMs: number;
  onPause: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPause}
      className="mx-auto flex w-full max-w-lg items-center justify-between px-4 py-2 text-sm font-semibold"
    >
      <span>Timer · {fmt(remainingMs)}</span>
      <span className="text-muted-foreground">Pause</span>
    </button>
  );
}
