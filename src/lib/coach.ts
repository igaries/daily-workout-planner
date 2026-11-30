/**
 * Rule-based Coach notes engine (§10) — on-device, no AI.
 */
import {
  differenceInCalendarDays,
  format,
  getISODay,
  parseISO,
  subDays,
} from "date-fns";
import type { AppDocument, Session, Unit } from "./types";
import { todayKey, formatDateKey } from "./dates";
import { bestWeight, epley1RM } from "./weights";

export type CoachTag = "Good" | "Watch" | "Try";

export interface CoachNote {
  id: string;
  tag: CoachTag;
  category: string;
  subject: string;
  text: string;
  actionLabel: string | null;
  action: CoachAction | null;
}

export type CoachAction =
  | { type: "start"; bodyPart: string }
  | { type: "tab"; tab: "workout" | "progress" }
  | { type: "raise-goal" }
  | { type: "mark-bodyweight"; exercise: string }
  | { type: "merge"; date: string; bodyPart: string }
  | { type: "dismiss" };

const CFG = {
  windowDays: 28,
  minSessions: 2,
  newUserDays: 7,
  maxNotes: 5,
  dismissDays: 7,
  staleGroupDays: 7,
  untrainedGroups: 3,
  dominantShare: 0.5,
  dominantMinSessions: 3,
  pushPullDays: 14,
  pushSessions: 3,
  upperLowerDays: 14,
  upperLowerSessions: 3,
  recoveryGapDays: 1,
  streakRestDays: 5,
  noRecoveryDays: 14,
  noRecoveryStrength: 4,
  bumpLb: 5,
  bumpKg: 2.5,
  dropShare: 0.2,
  volumeUp: 0.3,
  volumeDown: 0.4,
  gapDays: 5,
  goalCheckDay: 5,
  goalLeft: 2,
  streakGood: 3,
  noCardioDays: 14,
  shortSessionMin: 15,
  zeroWeightSessions: 2,
  noRepsSessions: 2,
};

const GROUPS = [
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Legs",
  "Glutes",
  "Abs",
] as const;

const PUSH = new Set(["Chest", "Shoulders", "Triceps"]);
const PULL = new Set(["Back", "Biceps"]);
const UPPER = new Set([
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Abs",
]);
const LOWER = new Set(["Legs", "Glutes"]);

function partsOf(label: string): string[] {
  if (label === "WOD") return [];
  if (label === "Recovery" || label === "Rest" || label === "Cardio") {
    return [label === "Rest" ? "Recovery" : label];
  }
  return label.split(" & ").map((p) => p.trim());
}

function inWindow(sessions: Session[], days: number): Session[] {
  const today = todayKey();
  return sessions.filter((s) => {
    const d = differenceInCalendarDays(parseISO(today), parseISO(s.date));
    return d >= 0 && d < days;
  });
}

function dismissKey(note: Pick<CoachNote, "id" | "subject" | "text">): string {
  return `${note.id}|${note.subject}|${note.text}`;
}

function isDismissed(
  note: CoachNote,
  dismissed: Record<string, string>,
): boolean {
  const until = dismissed[dismissKey(note)];
  if (!until) return false;
  return until >= todayKey();
}

function volumeOf(session: Session): number {
  let v = 0;
  for (const ex of session.exercises) {
    for (let i = 0; i < ex.setsDone; i++) {
      const w = ex.weights?.[i];
      const r = ex.reps?.[i];
      if (typeof w === "number") {
        v += typeof r === "number" ? w * r : w;
      }
    }
  }
  return v;
}

function streakDays(sessions: Session[]): number {
  const dates = new Set(sessions.map((s) => s.date));
  if (dates.size === 0) return 0;
  let cursor = todayKey();
  if (!dates.has(cursor)) {
    const y = parseISO(cursor);
    y.setDate(y.getDate() - 1);
    cursor = formatDateKey(y);
    if (!dates.has(cursor)) return 0;
  }
  let n = 0;
  while (dates.has(cursor)) {
    n++;
    const d = parseISO(cursor);
    d.setDate(d.getDate() - 1);
    cursor = formatDateKey(d);
  }
  return n;
}

export function coachDismissUntil(): string {
  return formatDateKey(subDays(new Date(), -CFG.dismissDays));
}

export function noteDismissKey(note: CoachNote): string {
  return dismissKey(note);
}

export function generateCoachNotes(doc: AppDocument): {
  notes: CoachNote[];
  header: string;
  emptyMessage: string | null;
} {
  const today = todayKey();
  const window = inWindow(doc.sessions, CFG.windowDays);
  const headerStart = formatDateKey(subDays(parseISO(today), CFG.windowDays - 1));
  const header = `Based on the last 28 days (${headerStart} – ${today})`;

  if (doc.sessions.length < CFG.minSessions) {
    return {
      notes: [],
      header,
      emptyMessage: "Log a few more workouts and I'll start giving feedback.",
    };
  }

  const first = [...doc.sessions].sort((a, b) =>
    a.date < b.date ? -1 : 1,
  )[0]!;
  const newUser =
    differenceInCalendarDays(parseISO(today), parseISO(first.date)) <
    CFG.newUserDays;

  const deload =
    doc.deloadUntil != null && doc.deloadUntil >= today;

  const candidates: CoachNote[] = [];
  const off = new Set(doc.coachOff);

  const add = (note: CoachNote) => {
    if (off.has(note.category) || off.has(note.id)) return;
    if (isDismissed(note, doc.coachDismissed)) return;
    // New user: only Good tag, Consistency and Data categories
    if (newUser) {
      const allowed =
        note.tag === "Good" ||
        note.category === "Consistency" ||
        note.category === "Data";
      if (!allowed) return;
    }
    if (deload && ["P1", "P4", "V2"].includes(note.id)) return;
    candidates.push(note);
  };

  // --- Balance B1–B5 ---
  const trainedDays = new Map<string, string>();
  for (const s of window) {
    for (const p of partsOf(s.bodyPart)) {
      if (!GROUPS.includes(p as (typeof GROUPS)[number])) continue;
      if (!trainedDays.has(p)) trainedDays.set(p, s.date);
    }
  }
  const stale: { muscle: string; n: number }[] = [];
  for (const g of GROUPS) {
    const last = trainedDays.get(g);
    if (!last) {
      stale.push({ muscle: g, n: CFG.windowDays });
      continue;
    }
    const n = differenceInCalendarDays(parseISO(today), parseISO(last));
    if (n >= CFG.staleGroupDays) stale.push({ muscle: g, n });
  }
  const anyTrained = GROUPS.some((g) => trainedDays.has(g));
  if (anyTrained) {
    for (const s of stale.filter((x) => trainedDays.has(x.muscle) || x.n >= CFG.staleGroupDays)) {
      if (s.n >= CFG.staleGroupDays && trainedDays.size > 0) {
        add({
          id: "B1",
          tag: "Watch",
          category: "Balance",
          subject: s.muscle,
          text: `No ${s.muscle} work in ${s.n} days.`,
          actionLabel: `Start ${s.muscle} workout`,
          action: { type: "start", bodyPart: s.muscle },
        });
        break;
      }
    }
  }
  const never = GROUPS.filter((g) => !trainedDays.has(g));
  if (never.length >= CFG.untrainedGroups) {
    add({
      id: "B2",
      tag: "Try",
      category: "Balance",
      subject: never.join(","),
      text: `You haven't trained ${never.slice(0, 4).join(", ")} in the last 4 weeks.`,
      actionLabel: "See all muscle groups",
      action: { type: "tab", tab: "workout" },
    });
  }

  // set shares
  const setCounts = new Map<string, number>();
  let totalSets = 0;
  for (const s of window) {
    for (const p of partsOf(s.bodyPart)) {
      if (!GROUPS.includes(p as (typeof GROUPS)[number])) continue;
      const sets = s.exercises.reduce((a, e) => a + e.setsDone, 0);
      setCounts.set(p, (setCounts.get(p) ?? 0) + sets);
      totalSets += sets;
    }
  }
  if (totalSets > 0) {
    let top: string | null = null;
    let topShare = 0;
    for (const [g, c] of setCounts) {
      const share = c / totalSets;
      if (share > topShare) {
        topShare = share;
        top = g;
      }
    }
    if (top && topShare >= CFG.dominantShare) {
      const pct = Math.round(topShare * 100);
      const text =
        window.length < CFG.dominantMinSessions
          ? `Most of your recent sets are ${top}. Spread it out for a more balanced routine.`
          : `${top} is ${pct}% of your sets in the last 4 weeks. Spread it out for a more balanced routine.`;
      add({
        id: "B3",
        tag: "Watch",
        category: "Balance",
        subject: top,
        text,
        actionLabel: "Pick another group",
        action: { type: "tab", tab: "workout" },
      });
    }
  }

  const recent14 = inWindow(doc.sessions, CFG.pushPullDays);
  const pushN = recent14.filter((s) =>
    partsOf(s.bodyPart).some((p) => PUSH.has(p)),
  ).length;
  const pullN = recent14.filter((s) =>
    partsOf(s.bodyPart).some((p) => PULL.has(p)),
  ).length;
  if (pushN >= CFG.pushSessions && pullN === 0) {
    add({
      id: "B4",
      tag: "Watch",
      category: "Balance",
      subject: "pull",
      text: `${pushN} push sessions and no pull work in 2 weeks. Add back or biceps to keep shoulders balanced.`,
      actionLabel: "Start Back workout",
      action: { type: "start", bodyPart: "Back" },
    });
  }
  const upperN = recent14.filter((s) =>
    partsOf(s.bodyPart).some((p) => UPPER.has(p)),
  ).length;
  const lowerN = recent14.filter((s) =>
    partsOf(s.bodyPart).some((p) => LOWER.has(p)),
  ).length;
  if (
    recent14.length >= CFG.upperLowerSessions &&
    ((upperN > 0 && lowerN === 0) || (lowerN > 0 && upperN === 0))
  ) {
    const side = upperN > 0 ? "upper" : "lower";
    const other = side === "upper" ? "lower" : "upper";
    add({
      id: "B5",
      tag: "Try",
      category: "Balance",
      subject: side,
      text: `All your recent sessions are ${side} body. Mix in some ${other} work.`,
      actionLabel: "Choose body part",
      action: { type: "tab", tab: "workout" },
    });
  }

  // Recovery R1–R3
  const strengthDates = doc.sessions
    .filter((s) => {
      const p = partsOf(s.bodyPart);
      return p.some((x) => GROUPS.includes(x as (typeof GROUPS)[number]));
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  for (let i = 0; i < strengthDates.length - 1; i++) {
    const a = strengthDates[i]!;
    const b = strengthDates[i + 1]!;
    const shared = partsOf(a.bodyPart).filter((p) =>
      partsOf(b.bodyPart).includes(p),
    );
    if (!shared.length) continue;
    const gap = differenceInCalendarDays(parseISO(a.date), parseISO(b.date));
    if (gap <= CFG.recoveryGapDays) {
      const muscle = shared[0]!;
      add({
        id: "R1",
        tag: "Watch",
        category: "Recovery",
        subject: muscle,
        text: `${muscle} was trained on ${format(parseISO(b.date), "MMM d")} and again on ${format(parseISO(a.date), "MMM d")}. Most people recover better with 48 hours between hard sessions.`,
        actionLabel: "Pick a different group",
        action: { type: "tab", tab: "workout" },
      });
      break;
    }
  }

  const streak = streakDays(doc.sessions);
  if (streak >= CFG.streakRestDays) {
    add({
      id: "R2",
      tag: "Try",
      category: "Recovery",
      subject: "streak",
      text: `${streak} training days in a row. Consider a Recovery day.`,
      actionLabel: "Start Recovery",
      action: { type: "start", bodyPart: "Recovery" },
    });
  }
  const last14 = inWindow(doc.sessions, CFG.noRecoveryDays);
  const recoveryN = last14.filter(
    (s) => s.bodyPart === "Recovery" || s.bodyPart === "Rest",
  ).length;
  const strengthN = last14.filter((s) =>
    partsOf(s.bodyPart).some((p) =>
      GROUPS.includes(p as (typeof GROUPS)[number]),
    ),
  ).length;
  if (recoveryN === 0 && strengthN >= CFG.noRecoveryStrength) {
    add({
      id: "R3",
      tag: "Try",
      category: "Recovery",
      subject: "mobility",
      text: "No recovery or mobility work in 2 weeks. A short stretch session helps.",
      actionLabel: "Start Recovery",
      action: { type: "start", bodyPart: "Recovery" },
    });
  }

  // If B1 and R1 for same muscle, keep only R1
  const r1 = candidates.find((n) => n.id === "R1");
  if (r1) {
    for (let i = candidates.length - 1; i >= 0; i--) {
      if (candidates[i]!.id === "B1" && candidates[i]!.subject === r1.subject) {
        candidates.splice(i, 1);
      }
    }
  }

  // Progression P1–P4
  const byExercise = new Map<string, Session[]>();
  for (const s of doc.sessions) {
    for (const ex of s.exercises) {
      if (!ex.weights?.some((w) => typeof w === "number")) continue;
      const list = byExercise.get(ex.name) ?? [];
      list.push(s);
      byExercise.set(ex.name, list);
    }
  }
  const bump = doc.unit === "lb" ? CFG.bumpLb : CFG.bumpKg;
  for (const [name, list] of byExercise) {
    if (list.length < 2) continue;
    const a = list[0]!;
    const b = list[1]!;
    const ea = a.exercises.find((e) => e.name === name)!;
    const eb = b.exercises.find((e) => e.name === name)!;
    const wa = Math.max(
      ...(ea.weights ?? []).filter((w): w is number => typeof w === "number"),
    );
    const wb = Math.max(
      ...(eb.weights ?? []).filter((w): w is number => typeof w === "number"),
    );
    if (!Number.isFinite(wa) || !Number.isFinite(wb)) continue;
    if (wa === wb && ea.setsDone === eb.setsDone && ea.setsDone > 0) {
      add({
        id: "P1",
        tag: "Try",
        category: "Progression",
        subject: name,
        text: `${name}: ${wa} ${doc.unit} × ${ea.setsDone} sets twice in a row. Try ${wa + bump} ${doc.unit} next time.`,
        actionLabel: "View trend",
        action: { type: "tab", tab: "progress" },
      });
    } else if (wa > wb) {
      add({
        id: "P2",
        tag: "Good",
        category: "Progression",
        subject: name,
        text: `${name} is up ${Math.round((wa - wb) * 10) / 10} ${doc.unit} since ${format(parseISO(b.date), "MMM d")}.`,
        actionLabel: "View trend",
        action: { type: "tab", tab: "progress" },
      });
    } else if (wb > 0 && (wb - wa) / wb >= CFG.dropShare) {
      add({
        id: "P4",
        tag: "Watch",
        category: "Progression",
        subject: name,
        text: `${name} went from ${wb} to ${wa} ${doc.unit}. Fine if you're deloading or easing back in.`,
        actionLabel: "Dismiss",
        action: { type: "dismiss" },
      });
    }
  }
  // P3 new PR — approximate: heaviest in most recent session equals overall best and is unique
  for (const [name, list] of byExercise) {
    const best = bestWeight(name, doc.sessions);
    if (best == null) continue;
    const latest = list[0]!.exercises.find((e) => e.name === name)!;
    const latestMax = Math.max(
      ...(latest.weights ?? []).filter((w): w is number => typeof w === "number"),
    );
    if (latestMax === best) {
      const reps = latest.reps?.find((r) => typeof r === "number");
      const result =
        typeof reps === "number"
          ? `${best} ${doc.unit} × ${reps} reps (est. 1RM ${Math.round(epley1RM(best, reps))})`
          : `${best} ${doc.unit}`;
      add({
        id: "P3",
        tag: "Good",
        category: "Progression",
        subject: name,
        text: `New PR: ${name}, ${result}.`,
        actionLabel: "View records",
        action: { type: "tab", tab: "progress" },
      });
      break;
    }
  }

  // Volume V1/V2
  const week = inWindow(doc.sessions, 7);
  const prevWeek = doc.sessions.filter((s) => {
    const d = differenceInCalendarDays(parseISO(today), parseISO(s.date));
    return d >= 7 && d < 14;
  });
  const vol = week.reduce((a, s) => a + volumeOf(s), 0);
  const prevVol = prevWeek.reduce((a, s) => a + volumeOf(s), 0);
  if (prevVol > 0) {
    const change = (vol - prevVol) / prevVol;
    if (change >= CFG.volumeUp) {
      add({
        id: "V1",
        tag: "Watch",
        category: "Volume",
        subject: "volume",
        text: `Volume is up ${Math.round(change * 100)}% on the week before. Ramp up gradually to keep soreness and injury risk down.`,
        actionLabel: "Dismiss",
        action: { type: "dismiss" },
      });
    } else if (change <= -CFG.volumeDown) {
      add({
        id: "V2",
        tag: "Try",
        category: "Volume",
        subject: "volume",
        text: `Volume is down ${Math.round(Math.abs(change) * 100)}% on the week before. Light week, or time to ramp back up?`,
        actionLabel: "Start workout",
        action: { type: "tab", tab: "workout" },
      });
    }
  }

  // Consistency C1–C4 — count workouts this ISO week (Mon–Sun)
  const isoDay = getISODay(parseISO(today)); // 1=Mon
  const weekStart = formatDateKey(subDays(parseISO(today), isoDay - 1));
  const thisWeek = doc.sessions.filter((s) => s.date >= weekStart);
  const done = thisWeek.length;
  if (done >= doc.weeklyGoal) {
    add({
      id: "C1",
      tag: "Good",
      category: "Consistency",
      subject: "goal",
      text: `Weekly goal reached: ${done} of ${doc.weeklyGoal} workouts.`,
      actionLabel: "Raise goal",
      action: { type: "raise-goal" },
    });
  }
  if (streak >= CFG.streakGood) {
    add({
      id: "C2",
      tag: "Good",
      category: "Consistency",
      subject: "streak",
      text: `${streak}-day streak. Keep it going.`,
      actionLabel: null,
      action: null,
    });
  }
  if (doc.sessions[0]) {
    const gap = differenceInCalendarDays(
      parseISO(today),
      parseISO(doc.sessions[0].date),
    );
    if (gap >= CFG.gapDays) {
      add({
        id: "C3",
        tag: "Try",
        category: "Consistency",
        subject: "gap",
        text: `It's been ${gap} days since your last workout. A short session counts.`,
        actionLabel: "Quick workout",
        action: { type: "tab", tab: "workout" },
      });
    }
  }
  const left = doc.weeklyGoal - done;
  if (isoDay >= CFG.goalCheckDay && left >= CFG.goalLeft) {
    add({
      id: "C4",
      tag: "Try",
      category: "Consistency",
      subject: "goal",
      text: `${left} workouts left to hit your goal this week.`,
      actionLabel: "Start workout",
      action: { type: "tab", tab: "workout" },
    });
  }

  // Misc M1–M2
  const cardioGap = doc.sessions.find((s) =>
    partsOf(s.bodyPart).includes("Cardio"),
  );
  const daysSinceCardio = cardioGap
    ? differenceInCalendarDays(parseISO(today), parseISO(cardioGap.date))
    : 999;
  if (daysSinceCardio >= CFG.noCardioDays) {
    add({
      id: "M1",
      tag: "Try",
      category: "Misc",
      subject: "cardio",
      text: "No cardio in 2 weeks. Even 15 minutes helps.",
      actionLabel: "Start Cardio",
      action: { type: "start", bodyPart: "Cardio" },
    });
  }
  const strengthSessions = window.filter(
    (s) =>
      s.durationMin != null &&
      partsOf(s.bodyPart).some((p) =>
        GROUPS.includes(p as (typeof GROUPS)[number]),
      ),
  );
  if (strengthSessions.length >= 2) {
    const avg =
      strengthSessions.reduce((a, s) => a + (s.durationMin ?? 0), 0) /
      strengthSessions.length;
    if (avg < CFG.shortSessionMin) {
      add({
        id: "M2",
        tag: "Try",
        category: "Misc",
        subject: "duration",
        text: `Your strength sessions average ${Math.round(avg)} minutes. Add a set or an exercise if you have time.`,
        actionLabel: null,
        action: null,
      });
    }
  }

  // Data D1–D3
  const zeroMap = new Map<string, number>();
  for (const s of doc.sessions.slice(0, 10)) {
    for (const ex of s.exercises) {
      if (!ex.weights) continue;
      if (ex.weights.some((w) => w === 0)) {
        zeroMap.set(ex.name, (zeroMap.get(ex.name) ?? 0) + 1);
      }
    }
  }
  for (const [name, count] of zeroMap) {
    if (count >= 1) {
      add({
        id: "D1",
        tag: "Try",
        category: "Data",
        subject: name,
        text: `${name} shows 0 ${doc.unit}. If it's a bodyweight move, mark it so it's tracked properly.`,
        actionLabel: "Mark bodyweight",
        action: { type: "mark-bodyweight", exercise: name },
      });
      break;
    }
  }
  let noReps = 0;
  for (const s of doc.sessions.slice(0, 10)) {
    const strength = s.exercises.some(
      (e) => e.weights?.some((w) => typeof w === "number" && w > 0),
    );
    const missing = s.exercises.every((e) => !e.reps?.length);
    if (strength && missing) noReps++;
  }
  if (noReps >= CFG.noRepsSessions) {
    add({
      id: "D2",
      tag: "Try",
      category: "Data",
      subject: "reps",
      text: "Log reps on each set to get accurate volume and 1-rep max estimates.",
      actionLabel: null,
      action: null,
    });
  }
  const byDayMuscle = new Map<string, Session[]>();
  for (const s of inWindow(doc.sessions, 14)) {
    for (const p of partsOf(s.bodyPart)) {
      if (!GROUPS.includes(p as (typeof GROUPS)[number])) continue;
      const key = `${s.date}|${p}`;
      const list = byDayMuscle.get(key) ?? [];
      list.push(s);
      byDayMuscle.set(key, list);
    }
  }
  for (const [key, list] of byDayMuscle) {
    if (list.length < 2) continue;
    const [date, muscle] = key.split("|") as [string, string];
    add({
      id: "D3",
      tag: "Try",
      category: "Data",
      subject: muscle,
      text: `Two ${muscle} sessions on ${format(parseISO(date), "MMM d")}. Merge them into one?`,
      actionLabel: "Merge",
      action: { type: "merge", date, bodyPart: muscle },
    });
    break;
  }

  // Select 3–5 notes, at most one per category, Watch → Try → Good, always ≥1 Good if any
  const tagOrder: CoachTag[] = ["Watch", "Try", "Good"];
  const byCat = new Map<string, CoachNote>();
  const sorted = [...candidates].sort(
    (a, b) => tagOrder.indexOf(a.tag) - tagOrder.indexOf(b.tag),
  );
  for (const n of sorted) {
    if (!byCat.has(n.category)) byCat.set(n.category, n);
  }
  let notes = [...byCat.values()].sort(
    (a, b) => tagOrder.indexOf(a.tag) - tagOrder.indexOf(b.tag),
  );
  const goods = candidates.filter((n) => n.tag === "Good");
  if (goods.length && !notes.some((n) => n.tag === "Good")) {
    notes = [...notes.slice(0, CFG.maxNotes - 1), goods[0]!];
  }
  notes = notes.slice(0, CFG.maxNotes);

  return {
    notes,
    header,
    emptyMessage: notes.length
      ? null
      : "Nothing to flag. You're on track.",
  };
}

export type { Unit };
