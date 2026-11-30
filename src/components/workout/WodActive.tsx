import { useEffect, useRef, useState } from "react";
import type { Session, WodResult } from "../../lib/types";
import {
  findWod,
  formatWodScore,
  isBetterWodScore,
  wodValue,
} from "../../data/wods";
import { playSound } from "../../lib/audio";
import { unlockSpeech, speak } from "../../lib/speech";
import { useWakeLock } from "../../hooks/useWakeLock";
import { Button } from "../ui/Button";
import { cn } from "../../lib/utils";

type Props = {
  wodName: string;
  sessions: Session[];
  sound: Parameters<typeof playSound>[0];
  onFinish: (result: WodResult) => void;
  onDiscard: () => void;
};

export function WodActive({
  wodName,
  sessions,
  sound,
  onFinish,
  onDiscard,
}: Props) {
  const wod = findWod(wodName);
  const [phase, setPhase] = useState<"leadin" | "running" | "done">("leadin");
  const [leadLeft, setLeadLeft] = useState(10);
  const [clockMs, setClockMs] = useState(0);
  const startedAt = useRef<number | null>(null);
  const [rx, setRx] = useState(true);
  const [minutes, setMinutes] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [reps, setReps] = useState(0);
  useWakeLock(phase === "running" || phase === "leadin");

  const best = sessions
    .filter((s) => s.wod?.value != null)
    .map((s) => s.wod!)
    .sort((a, b) => {
      if (!wod) return 0;
      return isBetterWodScore(wod.format, a.value!, b.value!) ? -1 : 1;
    })[0];

  useEffect(() => {
    if (phase !== "leadin") return;
    void unlockSpeech();
    const id = window.setInterval(() => {
      setLeadLeft((n) => {
        if (n <= 1) {
          window.clearInterval(id);
          speak("Go!");
          void playSound(sound);
          startedAt.current = Date.now();
          setPhase("running");
          return 0;
        }
        if (n <= 4) speak(String(n - 1));
        return n - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, sound]);

  useEffect(() => {
    if (phase !== "running" || !wod) return;
    const id = window.setInterval(() => {
      const elapsed = Date.now() - (startedAt.current ?? Date.now());
      setClockMs(elapsed);
      if (wod.format === "For time") {
        const cap = wod.minutes * 60_000;
        if (elapsed >= cap) {
          setPhase("done");
          void playSound(sound);
        }
      } else if (wod.format === "AMRAP" || wod.format === "EMOM") {
        const cap = wod.minutes * 60_000;
        if (wod.format === "EMOM") {
          const prevMin = Math.floor((elapsed - 200) / 60_000);
          const curMin = Math.floor(elapsed / 60_000);
          if (curMin > prevMin && curMin > 0 && elapsed < cap) {
            void playSound(sound);
          }
        }
        if (elapsed >= cap) {
          setPhase("done");
          void playSound(sound);
        }
      }
    }, 200);
    return () => clearInterval(id);
  }, [phase, wod, sound]);

  if (!wod) {
    return (
      <div className="space-y-4">
        <p>Unknown WOD: {wodName}</p>
        <Button onClick={onDiscard}>Discard</Button>
      </div>
    );
  }

  const displayMs =
    wod.format === "AMRAP" || wod.format === "EMOM"
      ? Math.max(0, wod.minutes * 60_000 - clockMs)
      : clockMs;
  const mm = Math.floor(displayMs / 60_000);
  const ss = Math.floor((displayMs % 60_000) / 1000);

  function submit() {
    if (!wod) return;
    let value = 0;
    let score = "";
    if (wod.format === "For time") {
      value = minutes * 60 + seconds;
      score = formatWodScore(wod.format, { minutes, seconds, rx });
    } else if (wod.format === "AMRAP") {
      value = wodValue(wod.format, { rounds, reps });
      score = formatWodScore(wod.format, { rounds, reps, rx });
    } else {
      value = rounds;
      score = formatWodScore(wod.format, {
        rounds,
        ofRounds: wod.minutes,
        rx,
      });
    }
    onFinish({ score, value, rx });
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-bold">{wod.name}</h1>
        <p className="text-sm text-muted-foreground">
          {wod.group} · {wod.format} · {wod.minutes} min
        </p>
        <p className="mt-2 text-sm font-medium">{wod.scheme}</p>
        <ul className="mt-2 list-disc pl-5 text-sm">
          {wod.moves.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          Rx: see loads above. Scale: {wod.scale}
        </p>
      </div>

      <div className="rounded-[var(--radius)] border border-border bg-card p-6 text-center">
        {phase === "leadin" ? (
          <p className="font-display text-5xl font-bold tabular-nums">
            {leadLeft}
          </p>
        ) : (
          <p className="font-display text-5xl font-bold tabular-nums">
            {mm}:{String(ss).padStart(2, "0")}
          </p>
        )}
        <p className="mt-1 text-xs uppercase tracking-wide text-muted-foreground">
          {phase === "leadin"
            ? "Get ready"
            : wod.format === "For time"
              ? "Elapsed"
              : "Time left"}
        </p>
      </div>

      {best ? (
        <p className="text-sm text-muted-foreground">
          Best previous: {best.score}
        </p>
      ) : null}

      {(phase === "done" || phase === "running") && (
        <div className="space-y-3 rounded-[var(--radius)] border border-border bg-card p-4">
          <p className="font-medium">Score</p>
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={rx}
              onClick={() => setRx(true)}
              className={cn(
                "min-h-11 flex-1 rounded-[var(--radius)] border text-sm font-semibold",
                rx ? "border-primary bg-primary text-primary-foreground" : "",
              )}
            >
              Rx
            </button>
            <button
              type="button"
              aria-pressed={!rx}
              onClick={() => setRx(false)}
              className={cn(
                "min-h-11 flex-1 rounded-[var(--radius)] border text-sm font-semibold",
                !rx ? "border-primary bg-primary text-primary-foreground" : "",
              )}
            >
              Scaled
            </button>
          </div>
          {wod.format === "For time" ? (
            <div className="flex gap-2">
              <label className="flex-1">
                <span className="text-xs text-muted-foreground">Minutes</span>
                <input
                  inputMode="numeric"
                  className="mt-1 min-h-11 w-full rounded-[var(--radius)] border px-3 text-base"
                  value={minutes}
                  onChange={(e) => setMinutes(Number(e.target.value) || 0)}
                />
              </label>
              <label className="flex-1">
                <span className="text-xs text-muted-foreground">Seconds</span>
                <input
                  inputMode="numeric"
                  className="mt-1 min-h-11 w-full rounded-[var(--radius)] border px-3 text-base"
                  value={seconds}
                  onChange={(e) => setSeconds(Number(e.target.value) || 0)}
                />
              </label>
            </div>
          ) : wod.format === "AMRAP" ? (
            <div className="flex gap-2">
              <label className="flex-1">
                <span className="text-xs text-muted-foreground">Rounds</span>
                <input
                  inputMode="numeric"
                  className="mt-1 min-h-11 w-full rounded-[var(--radius)] border px-3 text-base"
                  value={rounds}
                  onChange={(e) => setRounds(Number(e.target.value) || 0)}
                />
              </label>
              <label className="flex-1">
                <span className="text-xs text-muted-foreground">Reps</span>
                <input
                  inputMode="numeric"
                  className="mt-1 min-h-11 w-full rounded-[var(--radius)] border px-3 text-base"
                  value={reps}
                  onChange={(e) => setReps(Number(e.target.value) || 0)}
                />
              </label>
            </div>
          ) : (
            <label>
              <span className="text-xs text-muted-foreground">
                Rounds completed
              </span>
              <input
                inputMode="numeric"
                className="mt-1 min-h-11 w-full rounded-[var(--radius)] border px-3 text-base"
                value={rounds}
                onChange={(e) => setRounds(Number(e.target.value) || 0)}
              />
            </label>
          )}
          <Button className="w-full" onClick={submit}>
            Save WOD
          </Button>
        </div>
      )}

      <Button variant="secondary" className="w-full" onClick={onDiscard}>
        Discard
      </Button>
    </div>
  );
}
