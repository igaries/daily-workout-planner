import type { Session, WorkoutItem } from "./types";

/** Heaviest weight logged for this exercise in its most recent session that has any weight. */
export function startingWeight(
  exerciseName: string,
  sessions: Session[],
): number | null {
  for (const session of sessions) {
    const ex = session.exercises.find((e) => e.name === exerciseName);
    if (!ex?.weights) continue;
    const nums = ex.weights.filter((w): w is number => typeof w === "number");
    if (nums.length === 0) continue;
    return Math.max(...nums);
  }
  return null;
}

/** Reps from the same set index in the last session that logged reps. */
export function startingReps(
  exerciseName: string,
  sessions: Session[],
  setIndex = 0,
): number | null {
  for (const session of sessions) {
    const ex = session.exercises.find((e) => e.name === exerciseName);
    if (!ex?.reps) continue;
    const r = ex.reps[setIndex] ?? ex.reps[0];
    if (typeof r === "number") return r;
  }
  return null;
}

export function lastSessionHint(
  exerciseName: string,
  sessions: Session[],
): { weight: number | null; reps: number | null; date: string } | null {
  for (const session of sessions) {
    const ex = session.exercises.find((e) => e.name === exerciseName);
    if (!ex) continue;
    const nums = ex.weights?.filter((w): w is number => typeof w === "number");
    const reps = ex.reps?.filter((r): r is number => typeof r === "number");
    if ((nums && nums.length) || (reps && reps.length) || ex.setsDone > 0) {
      return {
        weight: nums && nums.length ? Math.max(...nums) : null,
        reps: reps && reps.length ? reps[0]! : null,
        date: session.date,
      };
    }
  }
  return null;
}

/** Suggested weight when marking an empty set done. */
export function suggestedWeight(
  item: WorkoutItem,
  setIndex: number,
  sessions: Session[],
): number | null {
  for (let i = setIndex - 1; i >= 0; i--) {
    const w = item.weights[i];
    if (typeof w === "number") return w;
  }
  return startingWeight(item.name, sessions);
}

/** Suggested reps when marking a set done. */
export function suggestedReps(
  item: WorkoutItem,
  setIndex: number,
  sessions: Session[],
): number | null {
  if (!item.reps) return startingReps(item.name, sessions, setIndex);
  for (let i = setIndex - 1; i >= 0; i--) {
    const r = item.reps[i];
    if (typeof r === "number") return r;
  }
  return startingReps(item.name, sessions, setIndex);
}

/** New set inherits weight of the last set that has one. */
export function weightForNewSet(item: WorkoutItem): number | null {
  for (let i = item.weights.length - 1; i >= 0; i--) {
    const w = item.weights[i];
    if (typeof w === "number") return w;
  }
  return null;
}

export function repsForNewSet(item: WorkoutItem): number | null {
  if (!item.reps) return null;
  for (let i = item.reps.length - 1; i >= 0; i--) {
    const r = item.reps[i];
    if (typeof r === "number") return r;
  }
  return null;
}

/**
 * Compact array so completed-set values come first,
 * remaining entries null — aligned with setsDone.
 */
export function compactValues(
  done: boolean[],
  values: (number | null)[] | undefined,
  setsDone: number,
  totalSets: number,
): (number | null)[] | undefined {
  if (!values) return undefined;
  const completed: (number | null)[] = [];
  for (let i = 0; i < done.length; i++) {
    if (done[i]) completed.push(values[i] ?? null);
  }
  const result: (number | null)[] = Array(totalSets).fill(null);
  for (let i = 0; i < setsDone; i++) {
    result[i] = completed[i] ?? null;
  }
  return result;
}

export function compactWeights(
  done: boolean[],
  weights: (number | null)[],
  setsDone: number,
): (number | null)[] {
  return compactValues(done, weights, setsDone, weights.length) ?? weights;
}

/** Personal record: heaviest weight ever for an exercise. */
export function bestWeight(
  exerciseName: string,
  sessions: Session[],
): number | null {
  let best: number | null = null;
  for (const session of sessions) {
    const ex = session.exercises.find((e) => e.name === exerciseName);
    if (!ex?.weights) continue;
    for (const w of ex.weights) {
      if (typeof w === "number" && (best == null || w > best)) best = w;
    }
  }
  return best;
}

/** Epley estimated 1RM. */
export function epley1RM(weight: number, reps: number): number {
  if (reps <= 1) return weight;
  return weight * (1 + reps / 30);
}
