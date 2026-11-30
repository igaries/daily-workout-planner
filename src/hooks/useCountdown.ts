import { useCallback, useEffect, useRef, useState } from "react";
import { playSound } from "../lib/audio";
import { speak, stopSpeech, unlockSpeech } from "../lib/speech";
import type { SoundId } from "../lib/types";
import { useWakeLock } from "./useWakeLock";

export type CountdownKind = "rest" | "hold";

type Phase =
  | { type: "idle" }
  | {
      type: "running";
      kind: CountdownKind;
      label: string;
      endsAt: number;
      totalSec: number;
      announcedReady: boolean;
      announced: Set<number>;
      onDone?: () => void;
    };

export function useCountdown(sound: SoundId) {
  const [phase, setPhase] = useState<Phase>({ type: "idle" });
  const [remainingMs, setRemainingMs] = useState(0);
  const onDoneRef = useRef<(() => void) | undefined>(undefined);
  useWakeLock(phase.type === "running");

  const stop = useCallback(() => {
    stopSpeech();
    setPhase({ type: "idle" });
    setRemainingMs(0);
    onDoneRef.current = undefined;
  }, []);

  const start = useCallback(
    async (
      kind: CountdownKind,
      totalSec: number,
      label: string,
      onDone?: () => void,
    ) => {
      await unlockSpeech();
      onDoneRef.current = onDone;
      const endsAt = Date.now() + totalSec * 1000;
      setPhase({
        type: "running",
        kind,
        label,
        endsAt,
        totalSec,
        announcedReady: false,
        announced: new Set(),
        onDone,
      });
      setRemainingMs(totalSec * 1000);
    },
    [],
  );

  const addSeconds = useCallback((sec: number) => {
    setPhase((p) => {
      if (p.type !== "running") return p;
      return { ...p, endsAt: p.endsAt + sec * 1000 };
    });
  }, []);

  useEffect(() => {
    if (phase.type !== "running") return;
    const id = window.setInterval(() => {
      setPhase((p) => {
        if (p.type !== "running") return p;
        const left = Math.max(0, p.endsAt - Date.now());
        setRemainingMs(left);
        const secsLeft = Math.ceil(left / 1000);

        if (secsLeft === 12 && !p.announcedReady) {
          speak("Get ready");
          return { ...p, announcedReady: true };
        }
        if (secsLeft >= 1 && secsLeft <= 10 && !p.announced.has(secsLeft)) {
          speak(String(secsLeft));
          const next = new Set(p.announced);
          next.add(secsLeft);
          return { ...p, announced: next };
        }
        if (left <= 0) {
          void playSound(sound);
          const cb = onDoneRef.current;
          onDoneRef.current = undefined;
          queueMicrotask(() => cb?.());
          return { type: "idle" };
        }
        return p;
      });
    }, 200);
    return () => clearInterval(id);
  }, [phase.type, sound]);

  return {
    active: phase.type === "running",
    kind: phase.type === "running" ? phase.kind : null,
    label: phase.type === "running" ? phase.label : "",
    remainingMs,
    start,
    stop,
    addSeconds,
  };
}

/** Multi-phase hold: Go → Hold → (Switch 5s → Go second → Hold). */
export async function runHoldPhases(
  countdown: ReturnType<typeof useCountdown>,
  opts: {
    seconds: number;
    eachSide: boolean;
    exerciseName: string;
    onComplete: () => void;
  },
): Promise<void> {
  const { seconds, eachSide, exerciseName, onComplete } = opts;

  const runOne = (label: string, sec: number) =>
    new Promise<void>((resolve) => {
      void countdown.start("hold", sec, label, () => resolve());
    });

  if (!eachSide) {
    speak("Go!");
    await runOne(exerciseName, seconds);
    onComplete();
    return;
  }

  speak("Go! First side.");
  await runOne(`${exerciseName} · side 1`, seconds);
  speak("Switch sides.");
  await runOne("Switch sides", 5);
  speak("Go! Second side.");
  await runOne(`${exerciseName} · side 2`, seconds);
  onComplete();
}
