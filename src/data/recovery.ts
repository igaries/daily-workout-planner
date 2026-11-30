export type StretchArea = "upper" | "lower" | "back";

export type StretchFocus =
  | "Full body"
  | "Upper body"
  | "Lower body"
  | "Back & hips";

export interface RecoveryStretch {
  name: string;
  areas: StretchArea[];
  holdSeconds: number;
  eachSide: boolean;
  reps?: number;
}

/** Appendix B — 25 Recovery stretches. */
export const RECOVERY_STRETCHES: RecoveryStretch[] = [
  {
    name: "Cross-Body Shoulder Stretch",
    areas: ["upper"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Overhead Triceps Stretch",
    areas: ["upper"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Doorway Chest Stretch",
    areas: ["upper"],
    holdSeconds: 30,
    eachSide: false,
  },
  {
    name: "Biceps Wall Stretch",
    areas: ["upper"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Neck Side Stretch",
    areas: ["upper"],
    holdSeconds: 20,
    eachSide: true,
  },
  {
    name: "Wrist Flexor Stretch",
    areas: ["upper"],
    holdSeconds: 20,
    eachSide: true,
  },
  {
    name: "Wrist Extensor Stretch",
    areas: ["upper"],
    holdSeconds: 20,
    eachSide: true,
  },
  {
    name: "Kneeling Lat Stretch",
    areas: ["upper", "back"],
    holdSeconds: 30,
    eachSide: false,
  },
  {
    name: "Thread the Needle",
    areas: ["upper", "back"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Cat-Cow",
    areas: ["back"],
    holdSeconds: 0,
    eachSide: false,
    reps: 10,
  },
  {
    name: "Child's Pose",
    areas: ["back"],
    holdSeconds: 45,
    eachSide: false,
  },
  {
    name: "Knees-to-Chest Stretch",
    areas: ["back", "lower"],
    holdSeconds: 30,
    eachSide: false,
  },
  {
    name: "Supine Spinal Twist",
    areas: ["back"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Cobra Stretch",
    areas: ["back"],
    holdSeconds: 30,
    eachSide: false,
  },
  {
    name: "Seated Forward Fold",
    areas: ["back", "lower"],
    holdSeconds: 45,
    eachSide: false,
  },
  {
    name: "Standing Quad Stretch",
    areas: ["lower"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Kneeling Hip Flexor Stretch",
    areas: ["lower"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Pigeon Pose",
    areas: ["lower", "back"],
    holdSeconds: 45,
    eachSide: true,
  },
  {
    name: "Figure-Four Stretch",
    areas: ["lower", "back"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Seated Hamstring Stretch",
    areas: ["lower"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Butterfly Stretch",
    areas: ["lower"],
    holdSeconds: 45,
    eachSide: false,
  },
  {
    name: "Frog Stretch",
    areas: ["lower"],
    holdSeconds: 45,
    eachSide: false,
  },
  {
    name: "Wall Calf Stretch",
    areas: ["lower"],
    holdSeconds: 30,
    eachSide: true,
  },
  {
    name: "Downward Dog",
    areas: ["lower", "upper"],
    holdSeconds: 45,
    eachSide: false,
  },
  {
    name: "World's Greatest Stretch",
    areas: ["lower", "upper", "back"],
    holdSeconds: 0,
    eachSide: true,
    reps: 5,
  },
];

const BACK_HIPS_EXTRA = new Set([
  "Pigeon Pose",
  "Kneeling Hip Flexor Stretch",
  "Butterfly Stretch",
  "Frog Stretch",
]);

export function stretchesForFocus(focus: StretchFocus): RecoveryStretch[] {
  switch (focus) {
    case "Full body":
      return RECOVERY_STRETCHES;
    case "Upper body":
      return RECOVERY_STRETCHES.filter((s) => s.areas.includes("upper"));
    case "Lower body":
      return RECOVERY_STRETCHES.filter((s) => s.areas.includes("lower"));
    case "Back & hips":
      return RECOVERY_STRETCHES.filter(
        (s) => s.areas.includes("back") || BACK_HIPS_EXTRA.has(s.name),
      );
  }
}

export const STRETCH_FOCUSES: StretchFocus[] = [
  "Full body",
  "Upper body",
  "Lower body",
  "Back & hips",
];
