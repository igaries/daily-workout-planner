import type {
  ActiveWorkout,
  AppDocument,
  Session,
  SessionExercise,
  SoundId,
  Unit,
  WorkoutItem,
  WodResult,
} from "./types";
import { DEFAULT_DOC, REST_OPTIONS, SOUND_OPTIONS } from "./types";
import { clamp } from "./utils";

export const STORAGE_KEY = "daily-workout-planner-v2";

const SOUND_IDS = new Set(SOUND_OPTIONS.map((s) => s.id));
const REST_SET = new Set<number>(REST_OPTIONS);

export type StorageStatus = "ok" | "unavailable" | "corrupt";

function isUnit(v: unknown): v is Unit {
  return v === "lb" || v === "kg";
}

function isSound(v: unknown): v is SoundId {
  return typeof v === "string" && SOUND_IDS.has(v as SoundId);
}

function numOrNull(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function isWorkoutItem(v: unknown): v is WorkoutItem {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  if (typeof o.name !== "string") return false;
  if (typeof o.sets !== "number" || o.sets < 1 || o.sets > 8) return false;
  if (typeof o.weighted !== "boolean") return false;
  if (!Array.isArray(o.done) || o.done.length !== o.sets) return false;
  if (!Array.isArray(o.weights) || o.weights.length !== o.sets) return false;
  if (!(o.link === null || typeof o.link === "string")) return false;
  return true;
}

function isActive(v: unknown): v is ActiveWorkout {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  if (
    typeof o.id !== "string" ||
    typeof o.date !== "string" ||
    typeof o.bodyPart !== "string" ||
    !Array.isArray(o.items) ||
    !o.items.every(isWorkoutItem)
  ) {
    return false;
  }
  return true;
}

function isSessionExercise(v: unknown): v is SessionExercise {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.name === "string" &&
    typeof e.sets === "number" &&
    typeof e.setsDone === "number"
  );
}

function isWodResult(v: unknown): v is WodResult {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return typeof o.score === "string";
}

function isSession(v: unknown): v is Session {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  if (typeof o.id !== "string") return false;
  if (typeof o.date !== "string") return false;
  if (typeof o.bodyPart !== "string") return false;
  if (!Array.isArray(o.exercises) || !o.exercises.every(isSessionExercise)) {
    return false;
  }
  return true;
}

function stringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string");
}

function dismissedMap(v: unknown): Record<string, string> {
  if (!v || typeof v !== "object") return {};
  const out: Record<string, string> = {};
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    if (typeof val === "string") out[k] = val;
  }
  return out;
}

function normalizeSettings(
  raw: Record<string, unknown>,
  active: ActiveWorkout | null,
  sessions: Session[],
): AppDocument {
  const restSecRaw =
    typeof raw.restSec === "number" ? Math.round(raw.restSec) : 60;
  const restSec = REST_SET.has(restSecRaw)
    ? restSecRaw
    : clamp(restSecRaw, 10, 600);

  return {
    version: 2,
    active,
    sessions,
    unit: isUnit(raw.unit) ? raw.unit : "lb",
    timerSec:
      typeof raw.timerSec === "number"
        ? clamp(Math.round(raw.timerSec), 5, 3600)
        : 60,
    sound: isSound(raw.sound) ? raw.sound : "alarm",
    rest: typeof raw.rest === "boolean" ? raw.rest : true,
    restSec,
    theme: typeof raw.theme === "string" ? raw.theme : "mint",
    excluded: stringArray(raw.excluded),
    weeklyGoal:
      typeof raw.weeklyGoal === "number"
        ? clamp(Math.round(raw.weeklyGoal), 1, 7)
        : 4,
    coachOff: stringArray(raw.coachOff),
    coachDismissed: dismissedMap(raw.coachDismissed),
    deloadUntil:
      typeof raw.deloadUntil === "string" || raw.deloadUntil === null
        ? (raw.deloadUntil as string | null)
        : null,
    bodyweight: stringArray(raw.bodyweight),
    gym: stringArray(raw.gym),
    gymOnly: typeof raw.gymOnly === "boolean" ? raw.gymOnly : true,
  };
}

/** Migrate v1 (setsDone count) → v2 (per-set arrays). */
function migrateV1(raw: Record<string, unknown>): AppDocument | null {
  const sessions = Array.isArray(raw.sessions)
    ? raw.sessions.filter(isSession)
    : [];
  let active: ActiveWorkout | null = null;
  if (raw.active && typeof raw.active === "object") {
    const a = raw.active as Record<string, unknown>;
    if (
      typeof a.id === "string" &&
      typeof a.date === "string" &&
      typeof a.bodyPart === "string" &&
      Array.isArray(a.items)
    ) {
      const items: WorkoutItem[] = [];
      for (const item of a.items) {
        if (!item || typeof item !== "object") continue;
        const it = item as Record<string, unknown>;
        if (typeof it.name !== "string") continue;
        const sets =
          typeof it.sets === "number" ? clamp(it.sets, 1, 8) : 3;
        const setsDone =
          typeof it.setsDone === "number"
            ? clamp(it.setsDone, 0, sets)
            : 0;
        const weighted = typeof it.weighted === "boolean" ? it.weighted : true;
        const done = Array.from({ length: sets }, (_, i) => i < setsDone);
        let weights: (number | null)[] = Array(sets).fill(null);
        if (Array.isArray(it.weights)) {
          const rawWeights = it.weights as unknown[];
          weights = Array.from({ length: sets }, (_, i) =>
            numOrNull(rawWeights[i]),
          );
        }
        items.push({
          name: it.name,
          link: typeof it.link === "string" ? it.link : null,
          sets,
          done,
          weights,
          weighted,
        });
      }
      active = {
        id: a.id,
        date: a.date,
        bodyPart: a.bodyPart,
        items,
        startedAt:
          typeof a.startedAt === "number" ? a.startedAt : Date.now(),
      };
    }
  }

  return normalizeSettings(raw, active, sessions);
}

export function validateDocument(raw: unknown): AppDocument | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;

  if (o.version === 1) {
    return migrateV1(o);
  }

  if (o.version !== 2) return null;
  if (!(o.active === null || isActive(o.active))) return null;
  if (!Array.isArray(o.sessions) || !o.sessions.every(isSession)) return null;

  // Soft-normalize active items (reps/minutes optional)
  let active = o.active as ActiveWorkout | null;
  if (active) {
    active = {
      ...active,
      startedAt: active.startedAt ?? Date.now(),
      items: active.items.map((it) => ({
        ...it,
        reps: it.reps?.length === it.sets ? it.reps : undefined,
        minutes: it.minutes?.length === it.sets ? it.minutes : undefined,
      })),
    };
  }

  const sessions = (o.sessions as Session[]).map((s) => ({
    ...s,
    bodyPart: s.bodyPart === "Rest" ? "Recovery" : s.bodyPart,
    wod: s.wod && isWodResult(s.wod) ? s.wod : s.wod,
  }));

  return normalizeSettings(o, active, sessions);
}

export function readDocument(): {
  doc: AppDocument;
  status: StorageStatus;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      return { doc: structuredClone(DEFAULT_DOC), status: "ok" };
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return { doc: structuredClone(DEFAULT_DOC), status: "corrupt" };
    }
    const doc = validateDocument(parsed);
    if (!doc) {
      return { doc: structuredClone(DEFAULT_DOC), status: "corrupt" };
    }
    return { doc, status: "ok" };
  } catch {
    return { doc: structuredClone(DEFAULT_DOC), status: "unavailable" };
  }
}

/**
 * Re-read storage, apply mutator to fresh copy, write back.
 * Leaves corrupt documents untouched.
 */
export function updateDocument(
  mutator: (doc: AppDocument) => AppDocument,
): { doc: AppDocument; status: StorageStatus } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    let base: AppDocument;
    if (raw === null) {
      base = structuredClone(DEFAULT_DOC);
    } else {
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return { doc: structuredClone(DEFAULT_DOC), status: "corrupt" };
      }
      const validated = validateDocument(parsed);
      if (!validated) {
        return { doc: structuredClone(DEFAULT_DOC), status: "corrupt" };
      }
      base = validated;
    }
    const next = mutator(structuredClone(base));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return { doc: next, status: "ok" };
  } catch {
    return { doc: structuredClone(DEFAULT_DOC), status: "unavailable" };
  }
}

export function writeDocument(doc: AppDocument): StorageStatus {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    return "ok";
  } catch {
    return "unavailable";
  }
}

/** Settings payload for SharePoint (everything except sessions/version). */
export function settingsPayload(doc: AppDocument): Record<string, unknown> {
  const { sessions: _s, version: _v, ...rest } = doc;
  return rest;
}
