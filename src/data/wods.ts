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
): Wod | undefined {
  const pool = filterWods(filter).filter(
    (w) => !excludeName || w.name.toLowerCase() !== excludeName.toLowerCase(),
  );
  if (pool.length === 0) return undefined;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const WOD_COUNTS = {
  total: WODS.length,
  girls: WODS.filter((w) => w.group === "Girl").length,
  heroes: WODS.filter((w) => w.group === "Hero").length,
  classics: WODS.filter((w) => w.group === "Classic").length,
  bodyweight: WODS.filter((w) => w.bodyweight).length,
} as const;
