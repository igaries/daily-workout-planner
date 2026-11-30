export type Unit = "lb" | "kg";

export type SoundId =
  | "alarm"
  | "airhorn"
  | "siren"
  | "whistle"
  | "bell"
  | "buzzer"
  | "triple";

export type StretchFocus =
  | "Full body"
  | "Upper body"
  | "Lower body"
  | "Back & hips";

export type ThemeId =
  | "mint"
  | "teal"
  | "ocean"
  | "indigo"
  | "purple"
  | "pink"
  | "red"
  | "rust"
  | "slate"
  | `custom:${number}:${number}`;

export interface CatalogExercise {
  name: string;
  bodyParts: string[];
  link: string | null;
  weighted: boolean;
  timed?: boolean;
  hold?: { seconds: number; eachSide: boolean };
}

export interface WorkoutItem {
  name: string;
  link: string | null;
  sets: number;
  done: boolean[];
  weights: (number | null)[];
  weighted: boolean;
  timed?: boolean;
  minutes?: (number | null)[];
  reps?: (number | null)[];
  part?: string;
}

export interface WodResult {
  score: string;
  value?: number;
  rx?: boolean;
}

export interface ActiveWorkout {
  id: string;
  date: string;
  bodyPart: string;
  items: WorkoutItem[];
  startedAt?: number;
  wod?: { name: string };
  focus?: StretchFocus;
}

export interface SessionExercise {
  name: string;
  sets: number;
  setsDone: number;
  weights?: (number | null)[];
  minutes?: (number | null)[];
  reps?: (number | null)[];
}

export interface Session {
  id: string;
  date: string;
  bodyPart: string;
  exercises: SessionExercise[];
  durationMin?: number;
  wod?: WodResult;
}

export interface AppDocument {
  version: 2;
  active: ActiveWorkout | null;
  sessions: Session[];
  unit: Unit;
  timerSec: number;
  sound: SoundId;
  rest: boolean;
  restSec: number;
  theme: string;
  excluded: string[];
  weeklyGoal: number;
  coachOff: string[];
  coachDismissed: Record<string, string>;
  deloadUntil: string | null;
  bodyweight: string[];
  gym: string[];
  gymOnly: boolean;
}

export type TabId = "workout" | "timer" | "progress";

export const SOUND_OPTIONS: { id: SoundId; label: string }[] = [
  { id: "alarm", label: "Alarm clock" },
  { id: "airhorn", label: "Air horn" },
  { id: "siren", label: "Siren" },
  { id: "whistle", label: "Coach whistle" },
  { id: "bell", label: "Boxing bell" },
  { id: "buzzer", label: "Gym buzzer" },
  { id: "triple", label: "Triple beep" },
];

export const THEME_PRESETS: { id: ThemeId; label: string; hue: number }[] = [
  { id: "mint", label: "Mint", hue: 147 },
  { id: "teal", label: "Teal", hue: 180 },
  { id: "ocean", label: "Ocean", hue: 210 },
  { id: "indigo", label: "Indigo", hue: 255 },
  { id: "purple", label: "Purple", hue: 290 },
  { id: "pink", label: "Pink", hue: 340 },
  { id: "red", label: "Red", hue: 25 },
  { id: "rust", label: "Rust", hue: 45 },
  { id: "slate", label: "Slate", hue: 230 },
];

export const REST_OPTIONS = [30, 45, 60, 90, 120] as const;

export const DEFAULT_DOC: AppDocument = {
  version: 2,
  active: null,
  sessions: [],
  unit: "lb",
  timerSec: 60,
  sound: "alarm",
  rest: true,
  restSec: 60,
  theme: "mint",
  excluded: [],
  weeklyGoal: 4,
  coachOff: [],
  coachDismissed: {},
  deloadUntil: null,
  bodyweight: [],
  gym: [],
  gymOnly: true,
};
