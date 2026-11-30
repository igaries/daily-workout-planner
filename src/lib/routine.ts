import {
  exercisesFor,
  findExercise,
  isLightBodyPart,
  isSoloBodyPart,
} from "../data/catalog";
import { stretchesForFocus } from "../data/recovery";
import { canDoExercise } from "../data/equipment";
import { getHoldConfig } from "../data/holds";
import type {
  ActiveWorkout,
  AppDocument,
  CatalogExercise,
  Session,
  StretchFocus,
  WorkoutItem,
} from "./types";
import { todayKey } from "./dates";
import { shuffle, uid } from "./utils";
import { startingReps, startingWeight } from "./weights";

export type RoutineSize = 4 | 5 | 6 | 7 | 8;

export function splitSizes(total: number): [number, number] {
  const first = Math.ceil(total / 2);
  return [first, total - first];
}

export function sizeOptionsFor(
  parts: string[],
): { options: RoutineSize[]; defaultSize: RoutineSize } {
  if (parts.length === 1 && parts[0] === "Recovery") {
    return { options: [4, 6, 8], defaultSize: 6 };
  }
  if (parts.length === 2) {
    return { options: [6, 7, 8], defaultSize: 6 };
  }
  return { options: [4, 5, 6], defaultSize: 5 };
}

export function clampSizeToOptions(
  size: number,
  options: RoutineSize[],
): RoutineSize {
  if (options.includes(size as RoutineSize)) return size as RoutineSize;
  const sorted = [...options].sort((a, b) => a - b);
  for (const o of sorted) {
    if (o >= size) return o;
  }
  return sorted[sorted.length - 1]!;
}

function toItem(
  ex: CatalogExercise,
  sets: number,
  sessions: Session[],
  part?: string,
  userBodyweight: string[] = [],
): WorkoutItem {
  const isBw =
    !ex.weighted ||
    userBodyweight.some(
      (n) => n.toLowerCase() === ex.name.toLowerCase(),
    );
  const weighted = ex.weighted && !isBw;
  const timed = Boolean(ex.timed);
  const item: WorkoutItem = {
    name: ex.name,
    link: ex.link,
    sets,
    done: Array.from({ length: sets }, () => false),
    weights: Array.from({ length: sets }, () =>
      weighted ? startingWeight(ex.name, sessions) : null,
    ),
    weighted,
    part,
  };
  if (timed) {
    item.timed = true;
    item.minutes = Array.from({ length: sets }, () => null);
  } else if (!getHoldConfig(ex.name) && !ex.bodyParts.includes("Recovery")) {
    const reps = startingReps(ex.name, sessions);
    item.reps = Array.from({ length: sets }, () => reps);
  }
  return item;
}

function lastSessionContaining(
  sessions: Session[],
  bodyPart: string,
): Session | undefined {
  return sessions.find((s) => {
    if (s.bodyPart === bodyPart) return true;
    if (s.bodyPart.includes(" & ")) {
      return s.bodyPart.split(" & ").map((p) => p.trim()).includes(bodyPart);
    }
    return false;
  });
}

export type PoolFilter = {
  excluded: string[];
  gym: string[];
  gymOnly: boolean;
  avoid?: Set<string>;
  alreadyChosen?: Set<string>;
  focus?: StretchFocus;
};

export function buildPool(
  bodyPart: string,
  filter: PoolFilter,
): CatalogExercise[] {
  let pool: CatalogExercise[];
  if (bodyPart === "Recovery") {
    const focus = filter.focus ?? "Full body";
    pool = stretchesForFocus(focus).map((s) => ({
      name: s.name,
      bodyParts: ["Recovery"],
      link: null,
      weighted: false,
      hold:
        s.holdSeconds > 0
          ? { seconds: s.holdSeconds, eachSide: s.eachSide }
          : undefined,
    }));
  } else {
    pool = exercisesFor(bodyPart);
  }

  const excluded = new Set(
    filter.excluded.map((n) => n.toLowerCase().trim()),
  );
  const applyGym =
    filter.gymOnly &&
    filter.gym.length > 0 &&
    bodyPart !== "Recovery" &&
    bodyPart !== "WOD";

  return pool.filter((ex) => {
    if (excluded.has(ex.name.toLowerCase().trim())) return false;
    if (filter.alreadyChosen?.has(ex.name)) return false;
    if (applyGym && !canDoExercise(ex.name, filter.gym)) return false;
    return true;
  });
}

export function emptyPoolMessage(
  bodyPart: string,
  filter: PoolFilter,
): string {
  const applyGym = filter.gymOnly && filter.gym.length > 0;
  if (applyGym) {
    return `No exercises for ${bodyPart} fit your gym equipment and exclusions. Open My gym or Settings to change them.`;
  }
  return `Every exercise for ${bodyPart} is excluded. Open Settings to change exclusions.`;
}

function pickFromPool(
  pool: CatalogExercise[],
  n: number,
  sessions: Session[],
  bodyPart: string,
  avoid: Set<string> = new Set(),
): CatalogExercise[] {
  const last = lastSessionContaining(sessions, bodyPart);
  const recentNames = new Set(last?.exercises.map((e) => e.name) ?? []);

  const nonRecent = shuffle(
    pool.filter((e) => !recentNames.has(e.name) && !avoid.has(e.name)),
  );
  const recent = shuffle(
    pool.filter((e) => recentNames.has(e.name) && !avoid.has(e.name)),
  );
  const avoided = shuffle(pool.filter((e) => avoid.has(e.name)));
  return [...nonRecent, ...recent, ...avoided].slice(
    0,
    Math.min(n, pool.length),
  );
}

export type GenerateResult =
  | { ok: true; workout: ActiveWorkout }
  | { ok: false; message: string };

export function generateRoutine(
  parts: string[],
  size: RoutineSize,
  doc: AppDocument,
  opts?: { focus?: StretchFocus; wodName?: string },
): GenerateResult {
  const label = parts.join(" & ");

  if (parts.includes("WOD") && opts?.wodName) {
    return {
      ok: true,
      workout: {
        id: uid(),
        date: todayKey(),
        bodyPart: "WOD",
        items: [],
        startedAt: Date.now(),
        wod: { name: opts.wodName },
      },
    };
  }

  const filterBase: PoolFilter = {
    excluded: doc.excluded,
    gym: doc.gym,
    gymOnly: doc.gymOnly,
    focus: opts?.focus,
  };

  const strengthParts = parts.filter((p) => !isLightBodyPart(p) && p !== "WOD");
  const items: WorkoutItem[] = [];
  const chosen = new Set<string>();

  if (parts.length === 1 && parts[0] === "Cardio") {
    const pool = buildPool("Cardio", filterBase);
    if (pool.length === 0) {
      return { ok: false, message: emptyPoolMessage("Cardio", filterBase) };
    }
    const picked = pickFromPool(pool, 1, doc.sessions, "Cardio");
    for (const ex of picked) {
      items.push(toItem(ex, 1, doc.sessions, "Cardio", doc.bodyweight));
    }
  } else if (parts.length === 1 && parts[0] === "Recovery") {
    const pool = buildPool("Recovery", filterBase);
    if (pool.length === 0) {
      return { ok: false, message: emptyPoolMessage("Recovery", filterBase) };
    }
    const picked = pickFromPool(pool, size, doc.sessions, "Recovery");
    for (const ex of picked) {
      items.push(toItem(ex, 1, doc.sessions, "Recovery", doc.bodyweight));
    }
  } else if (strengthParts.length === 2) {
    const [n1, n2] = splitSizes(size);
    const counts = [
      { part: strengthParts[0]!, n: n1 },
      { part: strengthParts[1]!, n: n2 },
    ];
    for (const { part, n } of counts) {
      const pool = buildPool(part, {
        ...filterBase,
        alreadyChosen: chosen,
      });
      if (pool.length === 0) {
        return { ok: false, message: emptyPoolMessage(part, filterBase) };
      }
      const picked = pickFromPool(pool, n, doc.sessions, part);
      for (const ex of picked) {
        chosen.add(ex.name);
        items.push(toItem(ex, 3, doc.sessions, part, doc.bodyweight));
      }
    }
  } else if (strengthParts.length === 1) {
    const part = strengthParts[0]!;
    const pool = buildPool(part, filterBase);
    if (pool.length === 0) {
      return { ok: false, message: emptyPoolMessage(part, filterBase) };
    }
    const picked = pickFromPool(pool, size, doc.sessions, part);
    for (const ex of picked) {
      items.push(toItem(ex, 3, doc.sessions, part, doc.bodyweight));
    }
  } else {
    return { ok: false, message: "Select a body part to start." };
  }

  if (items.length === 0) {
    return {
      ok: false,
      message: emptyPoolMessage(parts[0] ?? "this body part", filterBase),
    };
  }

  return {
    ok: true,
    workout: {
      id: uid(),
      date: todayKey(),
      bodyPart: label,
      items,
      startedAt: Date.now(),
      focus: parts[0] === "Recovery" ? (opts?.focus ?? "Full body") : undefined,
    },
  };
}

export type ShuffleResult = {
  items: WorkoutItem[];
  repeated: number;
  allNew: boolean;
};

export function shuffleAllExercises(
  active: ActiveWorkout,
  doc: AppDocument,
): ShuffleResult | null {
  if (active.wod) return null;
  const parts = active.bodyPart.includes(" & ")
    ? active.bodyPart.split(" & ").map((p) => p.trim())
    : [active.bodyPart];

  const counts = new Map<string, number>();
  for (const it of active.items) {
    const part = it.part ?? parts[0]!;
    counts.set(part, (counts.get(part) ?? 0) + 1);
  }

  const avoid = new Set(active.items.map((i) => i.name));
  const chosen = new Set<string>();
  const items: WorkoutItem[] = [];

  for (const [part, n] of counts) {
    const pool = buildPool(part, {
      excluded: doc.excluded,
      gym: doc.gym,
      gymOnly: doc.gymOnly,
      alreadyChosen: chosen,
      focus: active.focus,
      avoid,
    });
    const picked = pickFromPool(pool, n, doc.sessions, part, avoid);
    for (const ex of picked) {
      chosen.add(ex.name);
      const sets =
        isLightBodyPart(part) || part === "Recovery" ? 1 : 3;
      // Preserve set counts by position when possible
      const prev = active.items.find((i) => (i.part ?? parts[0]) === part);
      items.push(
        toItem(
          ex,
          prev?.sets ?? sets,
          doc.sessions,
          part,
          doc.bodyweight,
        ),
      );
    }
  }

  // Restore original set counts per index where lengths match
  if (items.length === active.items.length) {
    for (let i = 0; i < items.length; i++) {
      const sets = active.items[i]!.sets;
      if (items[i]!.sets !== sets) {
        const ex = findExercise(items[i]!.name) ?? {
          name: items[i]!.name,
          bodyParts: [items[i]!.part ?? ""],
          link: items[i]!.link,
          weighted: items[i]!.weighted,
          timed: items[i]!.timed,
        };
        items[i] = toItem(
          ex,
          sets,
          doc.sessions,
          items[i]!.part,
          doc.bodyweight,
        );
      }
    }
  }

  const repeated = items.filter((it) => avoid.has(it.name)).length;
  return { items, repeated, allNew: repeated === 0 };
}

export function swapExercise(
  active: ActiveWorkout,
  index: number,
  doc: AppDocument,
): { item: WorkoutItem; part: string } | null {
  const current = active.items[index];
  if (!current) return null;
  const part =
    current.part ??
    (active.bodyPart.includes(" & ")
      ? active.bodyPart.split(" & ")[0]!.trim()
      : active.bodyPart);
  const inRoutine = new Set(active.items.map((i) => i.name));
  const candidates = buildPool(part, {
    excluded: doc.excluded,
    gym: doc.gym,
    gymOnly: doc.gymOnly,
    alreadyChosen: inRoutine,
    focus: active.focus,
  }).filter((e) => !inRoutine.has(e.name));
  if (candidates.length === 0) return null;
  const pick = candidates[Math.floor(Math.random() * candidates.length)]!;
  return {
    item: toItem(pick, current.sets, doc.sessions, part, doc.bodyweight),
    part,
  };
}

export function catalogOrFallback(
  name: string,
  weighted: boolean,
  link: string | null,
): CatalogExercise {
  return (
    findExercise(name) ?? {
      name,
      bodyParts: [],
      link,
      weighted,
    }
  );
}

export function isSelectableCombo(
  current: string[],
  next: string,
): string[] {
  // Toggle off
  if (current.includes(next)) {
    return current.filter((p) => p !== next);
  }
  // Solo parts clear others
  if (isSoloBodyPart(next)) {
    return [next];
  }
  // Selecting strength/cardio clears solo
  const withoutSolo = current.filter((p) => !isSoloBodyPart(p));
  if (withoutSolo.length >= 2) {
    // replace second
    return [withoutSolo[0]!, next];
  }
  return [...withoutSolo, next];
}
