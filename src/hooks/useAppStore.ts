import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  ActiveWorkout,
  AppDocument,
  Session,
  SessionExercise,
  SoundId,
  StretchFocus,
  Unit,
  WorkoutItem,
  WodResult,
} from "../lib/types";
import {
  readDocument,
  updateDocument,
  writeDocument,
  type StorageStatus,
  STORAGE_KEY,
} from "../lib/storage";
import {
  compactValues,
  compactWeights,
  suggestedReps,
  suggestedWeight,
  weightForNewSet,
  repsForNewSet,
  bestWeight,
} from "../lib/weights";
import {
  generateRoutine,
  shuffleAllExercises,
  swapExercise,
  type RoutineSize,
} from "../lib/routine";
import { clamp } from "../lib/utils";
import { applyTheme } from "../lib/theme";

type Listener = () => void;
const listeners = new Set<Listener>();
let cache: { doc: AppDocument; status: StorageStatus } = readDocument();
let pendingDeletes = new Set<string>();

function emit() {
  for (const l of listeners) l();
}

function apply(mutator: (doc: AppDocument) => AppDocument) {
  cache = updateDocument(mutator);
  emit();
  return cache;
}

function subscribe(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function getSnapshot() {
  return cache;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY || e.key === null) {
      const next = readDocument();
      // Merge sessions by id — never drop
      const ids = new Set(cache.doc.sessions.map((s) => s.id));
      const extras = next.doc.sessions.filter((s) => !ids.has(s.id));
      if (extras.length) {
        cache = {
          doc: {
            ...next.doc,
            sessions: [...cache.doc.sessions, ...extras].sort((a, b) =>
              a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
            ),
          },
          status: next.status,
        };
        writeDocument(cache.doc);
      } else {
        cache = next;
      }
      emit();
    }
  });
  applyTheme(cache.doc.theme);
}

function sessionFromActive(active: ActiveWorkout): Session {
  const durationMin =
    active.startedAt != null
      ? Math.min(
          600,
          Math.max(1, Math.round((Date.now() - active.startedAt) / 60_000)),
        )
      : undefined;

  if (active.wod) {
    return {
      id: active.id,
      date: active.date,
      bodyPart: "WOD",
      exercises: [],
      durationMin,
      wod: undefined,
    };
  }

  return {
    id: active.id,
    date: active.date,
    bodyPart: active.bodyPart,
    durationMin,
    exercises: active.items.map((it) => {
      const setsDone = it.done.filter(Boolean).length;
      const base: SessionExercise = {
        name: it.name,
        sets: it.sets,
        setsDone,
      };
      if (it.weighted) {
        base.weights = compactWeights(it.done, it.weights, setsDone);
      }
      if (it.timed && it.minutes) {
        base.minutes = compactValues(it.done, it.minutes, setsDone, it.sets);
      }
      if (it.reps) {
        base.reps = compactValues(it.done, it.reps, setsDone, it.sets);
      }
      return base;
    }),
  };
}

export function useAppStore() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const { doc, status } = snap;

  useEffect(() => {
    applyTheme(doc.theme);
  }, [doc.theme]);

  const patch = useCallback((partial: Partial<AppDocument>) => {
    apply((d) => ({ ...d, ...partial }));
  }, []);

  const setUnit = useCallback((unit: Unit) => patch({ unit }), [patch]);
  const setTimerSec = useCallback(
    (timerSec: number) =>
      patch({ timerSec: clamp(Math.round(timerSec), 5, 3600) }),
    [patch],
  );
  const setSound = useCallback((sound: SoundId) => patch({ sound }), [patch]);
  const setRest = useCallback((rest: boolean) => patch({ rest }), [patch]);
  const setRestSec = useCallback(
    (restSec: number) => patch({ restSec: clamp(restSec, 10, 600) }),
    [patch],
  );
  const setTheme = useCallback((theme: string) => patch({ theme }), [patch]);
  const setWeeklyGoal = useCallback(
    (weeklyGoal: number) =>
      patch({ weeklyGoal: clamp(Math.round(weeklyGoal), 1, 7) }),
    [patch],
  );
  const setGym = useCallback((gym: string[]) => patch({ gym }), [patch]);
  const setGymOnly = useCallback(
    (gymOnly: boolean) => patch({ gymOnly }),
    [patch],
  );

  const toggleExcluded = useCallback((name: string) => {
    apply((d) => {
      const has = d.excluded.includes(name);
      return {
        ...d,
        excluded: has
          ? d.excluded.filter((n) => n !== name)
          : [...d.excluded, name],
      };
    });
  }, []);

  const markBodyweight = useCallback((name: string) => {
    apply((d) => {
      if (d.bodyweight.includes(name)) return d;
      return { ...d, bodyweight: [...d.bodyweight, name] };
    });
  }, []);

  const unmarkBodyweight = useCallback((name: string) => {
    apply((d) => ({
      ...d,
      bodyweight: d.bodyweight.filter((n) => n !== name),
    }));
  }, []);

  const setCoachOff = useCallback((coachOff: string[]) => {
    patch({ coachOff });
  }, [patch]);

  const dismissCoach = useCallback((key: string, until: string) => {
    apply((d) => ({
      ...d,
      coachDismissed: { ...d.coachDismissed, [key]: until },
    }));
  }, []);

  const setDeload = useCallback((on: boolean) => {
    if (!on) {
      patch({ deloadUntil: null });
      return;
    }
    const d = new Date();
    d.setDate(d.getDate() + 7);
    const until = d.toISOString().slice(0, 10);
    patch({ deloadUntil: until });
  }, [patch]);

  const startWorkout = useCallback(
    (
      parts: string[],
      size: RoutineSize,
      opts?: { focus?: StretchFocus; wodName?: string },
    ): { ok: true } | { ok: false; message: string } => {
      const result = generateRoutine(parts, size, cache.doc, opts);
      if (!result.ok) return result;
      apply((d) => ({ ...d, active: result.workout }));
      return { ok: true };
    },
    [],
  );

  const discardWorkout = useCallback(() => {
    apply((d) => ({ ...d, active: null }));
  }, []);

  const finishWorkout = useCallback(
    (wod?: WodResult): "saved" | "empty" => {
      const active = cache.doc.active;
      if (!active) return "empty";
      if (active.wod) {
        if (!wod) return "empty";
        apply((d) => {
          if (!d.active?.wod) return d;
          const session: Session = {
            id: d.active.id,
            date: d.active.date,
            bodyPart: "WOD",
            exercises: [],
            durationMin:
              d.active.startedAt != null
                ? Math.min(
                    600,
                    Math.max(
                      1,
                      Math.round((Date.now() - d.active.startedAt) / 60_000),
                    ),
                  )
                : undefined,
            wod,
          };
          return {
            ...d,
            active: null,
            sessions: [session, ...d.sessions],
          };
        });
        return "saved";
      }
      const anyDone = active.items.some((it) => it.done.some(Boolean));
      if (!anyDone) return "empty";
      apply((d) => {
        if (!d.active) return d;
        const session = sessionFromActive(d.active);
        return {
          ...d,
          active: null,
          sessions: [session, ...d.sessions],
        };
      });
      return "saved";
    },
    [],
  );

  const updateActive = useCallback(
    (mutator: (a: ActiveWorkout) => ActiveWorkout) => {
      apply((d) => {
        if (!d.active) return d;
        return { ...d, active: mutator(d.active) };
      });
    },
    [],
  );

  const toggleSet = useCallback(
    (itemIndex: number, setIndex: number): { pr?: string } => {
      let pr: string | undefined;
      apply((d) => {
        if (!d.active) return d;
        const items = d.active.items.map((it, i) => {
          if (i !== itemIndex) return it;
          const done = [...it.done];
          const weights = [...it.weights];
          const reps = it.reps ? [...it.reps] : undefined;
          const minutes = it.minutes ? [...it.minutes] : undefined;
          const next = !done[setIndex];
          done[setIndex] = next;
          if (next) {
            if (it.weighted && weights[setIndex] == null) {
              weights[setIndex] = suggestedWeight(it, setIndex, d.sessions);
            }
            if (reps && reps[setIndex] == null) {
              reps[setIndex] = suggestedReps(
                { ...it, reps },
                setIndex,
                d.sessions,
              );
            }
            if (it.weighted && typeof weights[setIndex] === "number") {
              const w = weights[setIndex]!;
              const prevBest = bestWeight(it.name, d.sessions);
              const otherBest = Math.max(
                0,
                ...d.active!.items
                  .filter((_, j) => j !== itemIndex)
                  .flatMap((x) =>
                    x.weights.filter(
                      (v, si): v is number =>
                        typeof v === "number" && x.done[si] === true,
                    ),
                  ),
                ...it.weights.filter(
                  (v, si): v is number =>
                    typeof v === "number" && done[si] === true && si !== setIndex,
                ),
              );
              if (
                (prevBest == null || w > prevBest) &&
                w >= otherBest
              ) {
                pr = it.name;
              }
            }
          }
          return { ...it, done, weights, reps, minutes };
        });
        return { ...d, active: { ...d.active, items } };
      });
      return pr ? { pr } : {};
    },
    [],
  );

  const setWeight = useCallback(
    (itemIndex: number, setIndex: number, weight: number | null) => {
      updateActive((a) => {
        const items = a.items.map((it, i) => {
          if (i !== itemIndex) return it;
          const weights = [...it.weights];
          weights[setIndex] = weight;
          return { ...it, weights };
        });
        return { ...a, items };
      });
    },
    [updateActive],
  );

  const setReps = useCallback(
    (itemIndex: number, setIndex: number, value: number | null) => {
      updateActive((a) => {
        const items = a.items.map((it, i) => {
          if (i !== itemIndex) return it;
          const reps = [...(it.reps ?? Array(it.sets).fill(null))];
          reps[setIndex] = value;
          return { ...it, reps };
        });
        return { ...a, items };
      });
    },
    [updateActive],
  );

  const setMinutes = useCallback(
    (itemIndex: number, setIndex: number, value: number | null) => {
      updateActive((a) => {
        const items = a.items.map((it, i) => {
          if (i !== itemIndex) return it;
          const minutes = [...(it.minutes ?? Array(it.sets).fill(null))];
          minutes[setIndex] = value;
          return { ...it, minutes };
        });
        return { ...a, items };
      });
    },
    [updateActive],
  );

  const markExerciseDone = useCallback((itemIndex: number) => {
    apply((d) => {
      if (!d.active) return d;
      const items = d.active.items.map((it, i) => {
        if (i !== itemIndex) return it;
        const done = it.done.map(() => true);
        const weights = [...it.weights];
        const reps = it.reps ? [...it.reps] : undefined;
        if (it.weighted) {
          for (let s = 0; s < weights.length; s++) {
            if (weights[s] == null) {
              weights[s] = suggestedWeight(
                { ...it, done, weights },
                s,
                d.sessions,
              );
            }
          }
        }
        if (reps) {
          for (let s = 0; s < reps.length; s++) {
            if (reps[s] == null) {
              reps[s] = suggestedReps(
                { ...it, done, weights, reps },
                s,
                d.sessions,
              );
            }
          }
        }
        return { ...it, done, weights, reps };
      });
      return { ...d, active: { ...d.active, items } };
    });
  }, []);

  const changeSets = useCallback(
    (itemIndex: number, delta: number) => {
      updateActive((a) => {
        const items = a.items.map((it, i) => {
          if (i !== itemIndex) return it;
          const sets = clamp(it.sets + delta, 1, 8);
          if (sets === it.sets) return it;
          if (sets > it.sets) {
            const add = sets - it.sets;
            const inheritW = it.weighted ? weightForNewSet(it) : null;
            const inheritR = repsForNewSet(it);
            return {
              ...it,
              sets,
              done: [...it.done, ...Array(add).fill(false)],
              weights: [
                ...it.weights,
                ...Array(add).fill(it.weighted ? inheritW : null),
              ],
              reps: it.reps
                ? [...it.reps, ...Array(add).fill(inheritR)]
                : it.reps,
              minutes: it.minutes
                ? [...it.minutes, ...Array(add).fill(null)]
                : it.minutes,
            };
          }
          return {
            ...it,
            sets,
            done: it.done.slice(0, sets),
            weights: it.weights.slice(0, sets),
            reps: it.reps?.slice(0, sets),
            minutes: it.minutes?.slice(0, sets),
          };
        });
        return { ...a, items };
      });
    },
    [updateActive],
  );

  const swap = useCallback((
    itemIndex: number,
  ): { item: WorkoutItem; part: string } | null => {
    const active = cache.doc.active;
    if (!active) return null;
    const next = swapExercise(active, itemIndex, cache.doc);
    if (!next) return null;
    apply((d) => {
      if (!d.active) return d;
      const items = d.active.items.map((it, i) =>
        i === itemIndex ? next.item : it,
      );
      return { ...d, active: { ...d.active, items } };
    });
    return next;
  }, []);

  const excludeAndReplace = useCallback((itemIndex: number) => {
    const active = cache.doc.active;
    if (!active) return null;
    const name = active.items[itemIndex]?.name;
    if (!name) return null;
    apply((d) => {
      if (!d.active) return d;
      const excluded = d.excluded.includes(name)
        ? d.excluded
        : [...d.excluded, name];
      const withExcluded = { ...d, excluded };
      const swapped = swapExercise(d.active, itemIndex, withExcluded);
      if (!swapped) {
        return { ...d, excluded };
      }
      const items = d.active.items.map((it, i) =>
        i === itemIndex ? swapped.item : it,
      );
      return {
        ...d,
        excluded,
        active: { ...d.active, items },
      };
    });
    return name;
  }, []);

  const shuffleAll = useCallback(() => {
    const active = cache.doc.active;
    if (!active) return null;
    const result = shuffleAllExercises(active, cache.doc);
    if (!result) return null;
    apply((d) => {
      if (!d.active) return d;
      return { ...d, active: { ...d.active, items: result.items } };
    });
    return result;
  }, []);

  const deleteSession = useCallback((id: string) => {
    pendingDeletes.add(id);
    apply((d) => ({
      ...d,
      sessions: d.sessions.filter((s) => s.id !== id),
    }));
  }, []);

  const undoDelete = useCallback((session: Session) => {
    pendingDeletes.delete(session.id);
    apply((d) => {
      if (d.sessions.some((s) => s.id === session.id)) return d;
      return {
        ...d,
        sessions: [session, ...d.sessions].sort((a, b) =>
          a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
        ),
      };
    });
  }, []);

  const updateSession = useCallback((session: Session) => {
    apply((d) => ({
      ...d,
      sessions: d.sessions.map((s) => (s.id === session.id ? session : s)),
    }));
  }, []);

  const mergeSameDay = useCallback((date: string, bodyPart: string) => {
    apply((d) => {
      const matches = d.sessions.filter(
        (s) => s.date === date && s.bodyPart === bodyPart,
      );
      if (matches.length < 2) return d;
      const keep = matches[0]!;
      const remove = matches.slice(1);
      const exercises = [...keep.exercises];
      for (const s of remove) exercises.push(...s.exercises);
      const merged: Session = {
        ...keep,
        exercises,
        durationMin: Math.min(
          600,
          (keep.durationMin ?? 0) +
            remove.reduce((a, s) => a + (s.durationMin ?? 0), 0),
        ),
      };
      const removeIds = new Set(remove.map((s) => s.id));
      for (const id of removeIds) pendingDeletes.add(id);
      return {
        ...d,
        sessions: [
          merged,
          ...d.sessions.filter(
            (s) => s.id !== keep.id && !removeIds.has(s.id),
          ),
        ],
      };
    });
  }, []);

  const mergeSessions = useCallback((incoming: Session[]) => {
    apply((d) => {
      const ids = new Set(d.sessions.map((s) => s.id));
      const fresh = incoming.filter((s) => !ids.has(s.id));
      const sessions = [...d.sessions, ...fresh].sort((a, b) =>
        a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
      );
      return { ...d, sessions };
    });
  }, []);

  const replaceDoc = useCallback((doc: AppDocument) => {
    writeDocument(doc);
    cache = { doc, status: "ok" };
    emit();
  }, []);

  const replaceActive = useCallback((active: ActiveWorkout | null) => {
    apply((d) => ({ ...d, active }));
  }, []);

  return {
    doc,
    status,
    pendingDeletes,
    setUnit,
    setTimerSec,
    setSound,
    setRest,
    setRestSec,
    setTheme,
    setWeeklyGoal,
    setGym,
    setGymOnly,
    toggleExcluded,
    markBodyweight,
    unmarkBodyweight,
    setCoachOff,
    dismissCoach,
    setDeload,
    startWorkout,
    discardWorkout,
    finishWorkout,
    toggleSet,
    setWeight,
    setReps,
    setMinutes,
    markExerciseDone,
    changeSets,
    swap,
    excludeAndReplace,
    shuffleAll,
    deleteSession,
    undoDelete,
    updateSession,
    mergeSameDay,
    mergeSessions,
    replaceDoc,
    replaceActive,
    patch,
  };
}

export function useLiveRegion() {
  const [message, setMessage] = useState("");
  const announce = useCallback((msg: string) => {
    setMessage("");
    requestAnimationFrame(() => setMessage(msg));
  }, []);
  return useMemo(() => ({ message, announce }), [message, announce]);
}

export function useRoutineSize(selectedCount: number, isRecovery: boolean) {
  const key = isRecovery
    ? "dwp-routine-size-recovery"
    : selectedCount >= 2
      ? "dwp-routine-size-dual"
      : "dwp-routine-size";
  const [size, setSize] = useState<RoutineSize>(() => {
    try {
      const v = localStorage.getItem(key);
      const n = Number(v);
      if ([4, 5, 6, 7, 8].includes(n)) return n as RoutineSize;
    } catch {
      /* ignore */
    }
    return isRecovery ? 6 : selectedCount >= 2 ? 6 : 5;
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, String(size));
    } catch {
      /* ignore */
    }
  }, [key, size]);
  return [size, setSize] as const;
}
