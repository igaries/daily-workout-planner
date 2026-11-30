/**
 * Body-map polygon coordinates for front/back figures (460 × 1287).
 * Areas are drawn on the viewer's left and mirrored around the centre line.
 */
export const FRONT_CENTER = 232;
export const BACK_CENTER = 237;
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
    points: "145,210 175,195 200,220 190,265 155,275 130,245",
  },
  {
    id: "Chest",
    points: "175,250 232,245 232,360 175,355 155,300",
  },
  {
    id: "Biceps",
    points: "125,280 155,275 160,360 130,370 110,320",
  },
  {
    id: "Triceps",
    points: "105,285 125,280 120,365 95,360 90,310",
  },
  {
    id: "Forearm Flexors",
    points: "95,370 125,375 120,470 90,465 80,410",
  },
  {
    id: "Back",
    points: "195,280 220,275 225,400 200,405 185,340",
  },
  {
    id: "Abs",
    points: "175,360 232,365 232,520 175,515 160,440",
  },
  {
    id: "Legs",
    points: "165,520 232,525 220,900 175,895 150,700",
  },
  {
    id: "Calves",
    points: "175,900 215,905 205,1120 170,1115 160,1000",
  },
];

export const BACK_AREAS: { id: MapAreaId; points: string }[] = [
  {
    id: "Back",
    points: "175,230 237,225 237,480 175,475 150,350",
  },
  {
    id: "Shoulders",
    points: "145,210 175,195 200,220 190,265 155,275 130,245",
  },
  {
    id: "Triceps",
    points: "105,285 125,280 120,365 95,360 90,310",
  },
  {
    id: "Forearm Extensor",
    points: "95,370 125,375 120,470 90,465 80,410",
  },
  {
    id: "Glutes",
    points: "165,480 237,485 237,600 165,595 150,540",
  },
  {
    id: "Legs",
    points: "165,600 230,605 220,900 175,895 150,750",
  },
  {
    id: "Calves",
    points: "175,900 215,905 205,1120 170,1115 160,1000",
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
