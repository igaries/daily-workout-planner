import wodsRaw from "./wods-raw.json";

export type WodGroup = "Girl" | "Hero" | "Classic";
export type WodFormat = "For time" | "AMRAP" | "EMOM";
export type WodFilter = "All" | "Girls" | "Heroes" | "Bodyweight";

export interface Wod {
  name: string;
  group: WodGroup;
  format: WodFormat;
  minutes: number;
  scheme: string;
  moves: string[];
  bodyweight: boolean;
  scale: string;
}

export const WODS: Wod[] = wodsRaw as Wod[];

export function findWod(name: string): Wod | undefined {
  const key = name.toLowerCase().trim();
  return WODS.find((w) => w.name.toLowerCase() === key);
}

export function filterWods(filter: WodFilter): Wod[] {
  switch (filter) {
    case "All":
      return WODS;
    case "Girls":
      return WODS.filter((w) => w.group === "Girl");
    case "Heroes":
      return WODS.filter((w) => w.group === "Hero");
    case "Bodyweight":
      return WODS.filter((w) => w.bodyweight);
  }
}

export function randomWod(
  filter: WodFilter = "All",
  excludeName?: string,
): Wod {
  const pool = filterWods(filter).filter(
    (w) => !excludeName || w.name.toLowerCase() !== excludeName.toLowerCase(),
  );
  const list = pool.length ? pool : filterWods(filter);
  return list[Math.floor(Math.random() * list.length)]!;
}

/** Comparison value for ranking (higher is better except For time). */
export function wodValue(
  format: WodFormat,
  opts: { seconds?: number; rounds?: number; reps?: number },
): number {
  if (format === "For time") return opts.seconds ?? 0;
  if (format === "AMRAP") {
    return (opts.rounds ?? 0) * 1000 + (opts.reps ?? 0);
  }
  return opts.rounds ?? 0;
}

export function formatWodScore(
  format: WodFormat,
  opts: {
    minutes?: number;
    seconds?: number;
    rounds?: number;
    reps?: number;
    ofRounds?: number;
    rx: boolean;
  },
): string {
  const tag = opts.rx ? "Rx" : "Scaled";
  if (format === "For time") {
    const m = opts.minutes ?? 0;
    const s = opts.seconds ?? 0;
    return `${m}:${String(s).padStart(2, "0")} · ${tag}`;
  }
  if (format === "AMRAP") {
    return `${opts.rounds ?? 0} rounds + ${opts.reps ?? 0} reps · ${tag}`;
  }
  return `${opts.rounds ?? 0} of ${opts.ofRounds ?? 0} rounds · ${tag}`;
}

export function isBetterWodScore(
  format: WodFormat,
  a: number,
  b: number,
): boolean {
  if (format === "For time") return a < b;
  return a > b;
}

export const WOD_COUNTS = {
  total: WODS.length,
  girls: WODS.filter((w) => w.group === "Girl").length,
  heroes: WODS.filter((w) => w.group === "Hero").length,
  classics: WODS.filter((w) => w.group === "Classic").length,
  bodyweight: WODS.filter((w) => w.bodyweight).length,
} as const;
