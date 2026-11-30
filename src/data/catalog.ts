import catalogRaw from "./catalog-raw.json";
import { BODYWEIGHT_EXERCISES } from "./bodyweight";
import { RECOVERY_STRETCHES } from "./recovery";
import { getHoldConfig } from "./holds";
import type { CatalogExercise } from "../lib/types";

export const BODY_PART_ORDER = [
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Legs",
  "Glutes",
  "Calves",
  "Abs",
  "Forearm Flexors",
  "Forearm Extensor",
  "Cardio",
  "Recovery",
] as const;

export type BodyPart = (typeof BODY_PART_ORDER)[number];

/** Solo options that cannot be combined with another part. */
export const SOLO_BODY_PARTS = new Set<string>(["Recovery", "WOD"]);

export const LIGHT_BODY_PARTS = new Set<string>(["Cardio", "Recovery"]);

function normalizeLink(raw: string | null | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  let url = raw.trim();
  if (!/^https?:\/\//i.test(url)) {
    url = `https://${url}`;
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isBodyweightExercise(
  name: string,
  bodyParts: string[],
  userBodyweight: string[] = [],
): boolean {
  if (bodyParts.some((p) => LIGHT_BODY_PARTS.has(p))) return true;
  if (BODYWEIGHT_EXERCISES.has(name.toLowerCase().trim())) return true;
  return userBodyweight.some(
    (n) => n.toLowerCase().trim() === name.toLowerCase().trim(),
  );
}

const rows = catalogRaw as {
  Exercise: string;
  "Body Part": string;
  Link: string;
}[];

const byPart = new Map<string, CatalogExercise[]>();
const allExercises: CatalogExercise[] = [];

for (const row of rows) {
  const name = row.Exercise.trim();
  // Drop CSV "Rest" row (Netflix & Chill)
  const parts = row["Body Part"]
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.includes("Rest") || name.toLowerCase() === "netflix & chill") {
    continue;
  }
  const link = normalizeLink(row.Link);
  const weighted = !isBodyweightExercise(name, parts);
  const timed = parts.includes("Cardio");
  const hold = getHoldConfig(name) ?? undefined;
  const exercise: CatalogExercise = {
    name,
    bodyParts: parts,
    link,
    weighted,
    timed: timed || undefined,
    hold,
  };
  allExercises.push(exercise);

  for (const part of parts) {
    const list = byPart.get(part) ?? [];
    if (!list.some((e) => e.name === name)) {
      list.push(exercise);
      byPart.set(part, list);
    }
  }
}

// Recovery replaces Rest — 25 stretches
const recoveryExercises: CatalogExercise[] = RECOVERY_STRETCHES.map((s) => {
  const hold =
    s.holdSeconds > 0
      ? { seconds: s.holdSeconds, eachSide: s.eachSide }
      : undefined;
  return {
    name: s.name,
    bodyParts: ["Recovery"],
    link: null,
    weighted: false,
    hold,
  };
});
byPart.set("Recovery", recoveryExercises);
for (const ex of recoveryExercises) allExercises.push(ex);

/** Unknown parts appended alphabetically after known order. */
export function orderedBodyParts(): string[] {
  const known = new Set<string>(BODY_PART_ORDER);
  const extras = [...byPart.keys()]
    .filter((p) => !known.has(p))
    .sort((a, b) => a.localeCompare(b));
  return [...BODY_PART_ORDER.filter((p) => byPart.has(p)), ...extras];
}

/** Strength + cardio body parts shown on the map (not Recovery/WOD). */
export function mapBodyParts(): string[] {
  return orderedBodyParts().filter((p) => !SOLO_BODY_PARTS.has(p));
}

export function exercisesFor(bodyPart: string): CatalogExercise[] {
  return byPart.get(bodyPart) ?? [];
}

export function findExercise(name: string): CatalogExercise | undefined {
  for (const list of byPart.values()) {
    const hit = list.find((e) => e.name === name);
    if (hit) return hit;
  }
  return undefined;
}

export function isLightBodyPart(bodyPart: string): boolean {
  return LIGHT_BODY_PARTS.has(bodyPart);
}

export function isSoloBodyPart(bodyPart: string): boolean {
  return SOLO_BODY_PARTS.has(bodyPart);
}

/** Display label: legacy "Rest" → "Recovery". */
export function displayBodyPart(label: string): string {
  if (label === "Rest") return "Recovery";
  return label.replace(/\bRest\b/g, "Recovery");
}

/** All filterable exercises (strength + cardio), excluding Recovery. */
export function filterableExercises(): CatalogExercise[] {
  const seen = new Set<string>();
  const out: CatalogExercise[] = [];
  for (const ex of allExercises) {
    if (ex.bodyParts.includes("Recovery")) continue;
    if (seen.has(ex.name)) continue;
    seen.add(ex.name);
    out.push(ex);
  }
  return out;
}

export const CATALOG_COUNT = rows.filter((r) => {
  const parts = r["Body Part"].split(",").map((p) => p.trim());
  return !parts.includes("Rest") && r.Exercise.trim().toLowerCase() !== "netflix & chill";
}).length;

export const RECOVERY_COUNT = RECOVERY_STRETCHES.length;
