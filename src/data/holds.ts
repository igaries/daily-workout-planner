import { RECOVERY_STRETCHES } from "./recovery";

export interface HoldConfig {
  seconds: number;
  eachSide: boolean;
}

const STRENGTH_HOLDS: Record<string, HoldConfig> = {
  Plank: { seconds: 30, eachSide: false },
  "Kneeling Plank": { seconds: 30, eachSide: false },
  "Side Plank": { seconds: 30, eachSide: true },
  "Kneeling Side Plank": { seconds: 30, eachSide: true },
  "Front Hold": { seconds: 30, eachSide: false },
  "Bar Hang": { seconds: 30, eachSide: false },
  "One-Handed Bar Hang": { seconds: 20, eachSide: true },
  "Plate Pinch": { seconds: 30, eachSide: false },
};

const STRETCH_HOLDS = new Map(
  RECOVERY_STRETCHES.filter((s) => s.holdSeconds > 0).map((s) => [
    s.name.toLowerCase(),
    { seconds: s.holdSeconds, eachSide: s.eachSide } satisfies HoldConfig,
  ]),
);

export function getHoldConfig(name: string): HoldConfig | null {
  const strength = STRENGTH_HOLDS[name];
  if (strength) return strength;
  return STRETCH_HOLDS.get(name.toLowerCase()) ?? null;
}

export function isHoldExercise(name: string): boolean {
  return getHoldConfig(name) != null;
}
