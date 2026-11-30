/**
 * Body-map polygon coordinates for front/back figures (460 × 1287).
 * Areas are drawn on the viewer's left and mirrored around the centre line.
 * Tuned to the photo assets in src/assets/body/{front,back}.jpg.
 */
export const FRONT_CENTER = 237;
export const BACK_CENTER = 233;
export const MAP_WIDTH = 460;
export const MAP_HEIGHT = 1287;

export type MapAreaId =
  | "Shoulders"
  | "Chest"
  | "Biceps"
  | "Triceps"
  | "Forearm Flexors"
  | "Forearm Extensor"
  | "Back"
  | "Abs"
  | "Legs"
  | "Calves"
  | "Glutes";

/** Left-side polygons (viewer left). Mirrored in the SVG for the right side. */
export const FRONT_AREAS: { id: MapAreaId; points: string }[] = [
  {
    id: "Shoulders",
    points: "115,220 160,200 195,225 190,300 145,315 105,270",
  },
  {
    id: "Chest",
    points: "165,255 237,250 237,375 175,370 145,310",
  },
  {
    id: "Biceps",
    points: "90,295 135,285 145,400 110,410 75,350",
  },
  {
    id: "Triceps",
    points: "48,310 88,300 95,410 60,415 35,355",
  },
  {
    id: "Forearm Flexors",
    points: "40,420 105,410 100,610 50,605 25,510",
  },
  {
    // Lat edge visible from the front (outer torso, not sternum)
    id: "Back",
    points: "145,320 170,315 175,480 150,485 135,395",
  },
  {
    id: "Abs",
    points: "175,380 237,385 237,560 175,555 160,465",
  },
  {
    id: "Legs",
    points: "145,575 237,580 220,920 160,915 125,740",
  },
  {
    id: "Calves",
    points: "150,930 210,935 200,1160 150,1155 140,1040",
  },
];

export const BACK_AREAS: { id: MapAreaId; points: string }[] = [
  {
    id: "Back",
    points: "155,240 233,235 233,520 160,515 135,370",
  },
  {
    id: "Shoulders",
    points: "105,220 155,200 185,235 175,295 130,305 95,265",
  },
  {
    id: "Triceps",
    points: "50,285 95,275 105,405 65,410 40,340",
  },
  {
    id: "Forearm Extensor",
    points: "40,415 100,405 95,595 50,590 30,500",
  },
  {
    id: "Glutes",
    points: "150,520 233,525 233,640 150,635 135,575",
  },
  {
    id: "Legs",
    points: "140,650 228,655 215,920 155,915 120,780",
  },
  {
    id: "Calves",
    points: "145,930 205,935 195,1145 145,1140 135,1030",
  },
];

/** Mirror polygon points around a vertical centre line. */
export function mirrorPoints(points: string, centerX: number): string {
  return points
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [x, y] = pair.split(",").map(Number);
      const mx = centerX * 2 - (x ?? 0);
      return `${mx},${y}`;
    })
    .join(" ");
}

export function recoveryTint(
  daysSince: number | null,
): string | null {
  if (daysSince == null) return null;
  if (daysSince <= 1) return "#E3181B";
  if (daysSince <= 3) return "#F59E0B";
  return "#16A34A";
}

export const SELECTED_FILL = "#1D4ED8";
export const SELECTED_STROKE = "#0B1F5C";
