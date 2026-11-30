import equipmentRaw from "./equipment-raw.json";
/** Appendix C — exercise → equipment slots. */
export type EquipmentId = string;

export const EQUIPMENT_GROUPS: {
  id: string;
  label: string;
  items: { id: EquipmentId; label: string }[];
}[] = [
  {
    "id": "free",
    "label": "Free weights",
    "items": [
      {
        "id": "barbell",
        "label": "Barbell and plates"
      },
      {
        "id": "dumbbells",
        "label": "Dumbbells"
      },
      {
        "id": "kettlebell",
        "label": "Kettlebells"
      },
      {
        "id": "plates",
        "label": "Weight plates"
      },
      {
        "id": "trapbar",
        "label": "Trap (hex) bar"
      },
      {
        "id": "safetybar",
        "label": "Safety squat bar"
      },
      {
        "id": "landmine",
        "label": "Landmine or T-bar row"
      }
    ]
  },
  {
    "id": "racks",
    "label": "Racks, benches and bars",
    "items": [
      {
        "id": "rack",
        "label": "Squat or power rack"
      },
      {
        "id": "bench",
        "label": "Flat bench"
      },
      {
        "id": "incline",
        "label": "Adjustable bench (incline/decline)"
      },
      {
        "id": "preacher",
        "label": "Preacher curl bench"
      },
      {
        "id": "pullupbar",
        "label": "Pull-up bar"
      },
      {
        "id": "dipbars",
        "label": "Dip bars"
      },
      {
        "id": "rings",
        "label": "Gymnastic rings or suspension straps"
      },
      {
        "id": "backext",
        "label": "Back extension (Roman chair)"
      },
      {
        "id": "box",
        "label": "Plyo box or step"
      }
    ]
  },
  {
    "id": "machines",
    "label": "Machines",
    "items": [
      {
        "id": "cable",
        "label": "Cable station (adjustable pulleys)"
      },
      {
        "id": "latpull",
        "label": "Lat pulldown / low row station"
      },
      {
        "id": "smith",
        "label": "Smith machine"
      },
      {
        "id": "legpress",
        "label": "Leg press or hack squat machine"
      },
      {
        "id": "legcurl",
        "label": "Leg extension / leg curl machine"
      },
      {
        "id": "chestmachine",
        "label": "Chest press or fly (pec deck) machine"
      },
      {
        "id": "shouldermachine",
        "label": "Shoulder press or lateral raise machine"
      },
      {
        "id": "rowmachine",
        "label": "Seated row machine"
      },
      {
        "id": "curlmachine",
        "label": "Bicep curl machine"
      },
      {
        "id": "abmachine",
        "label": "Ab crunch machine"
      },
      {
        "id": "hipmachine",
        "label": "Hip abduction / adduction machine"
      },
      {
        "id": "glutemachine",
        "label": "Glute kickback or hip thrust machine"
      },
      {
        "id": "calfmachine",
        "label": "Calf raise machine"
      },
      {
        "id": "beltsquat",
        "label": "Belt squat machine"
      }
    ]
  },
  {
    "id": "accessories",
    "label": "Accessories and cardio",
    "items": [
      {
        "id": "bands",
        "label": "Resistance bands"
      },
      {
        "id": "jumprope",
        "label": "Jump rope"
      },
      {
        "id": "abwheel",
        "label": "Ab wheel"
      },
      {
        "id": "gripper",
        "label": "Hand gripper"
      },
      {
        "id": "treadmill",
        "label": "Treadmill"
      },
      {
        "id": "bike",
        "label": "Stationary bike"
      }
    ]
  },
  {
    "id": "room",
    "label": "Room",
    "items": [
      {
        "id": "walk",
        "label": "Room to walk 10 m / 30 ft (walking lunges, carries)"
      },
      {
        "id": "platform",
        "label": "Lifting platform or drop-safe floor (Olympic lifts)"
      },
      {
        "id": "overhead",
        "label": "Ceiling high enough to press overhead"
      }
    ]
  }
];

const LABEL_BY_ID: Record<string, string> = Object.fromEntries(
  EQUIPMENT_GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.label])),
);

export function equipmentLabel(id: string): string {
  return LABEL_BY_ID[id] ?? id;
}

/** name → requirement slots; each slot is met by any listed id. */
export const EXERCISE_EQUIPMENT: Record<string, string[][]> = equipmentRaw as Record<string, string[][]>;

export function requirementsFor(name: string): string[][] {
  return EXERCISE_EQUIPMENT[name] ?? [];
}

export function canDoExercise(name: string, gym: string[]): boolean {
  const slots = requirementsFor(name);
  if (slots.length === 0) return true;
  const have = new Set(gym);
  return slots.every((slot) => slot.some((id) => have.has(id)));
}

export function missingEquipment(name: string, gym: string[]): string[] {
  const slots = requirementsFor(name);
  const have = new Set(gym);
  const missing: string[] = [];
  for (const slot of slots) {
    if (slot.some((id) => have.has(id))) continue;
    missing.push(slot.map((id) => equipmentLabel(id)).join(" or "));
  }
  return missing;
}

export function countDoable(
  exerciseNames: string[],
  gym: string[],
): { doable: number; total: number } {
  const total = exerciseNames.length;
  if (gym.length === 0) return { doable: total, total };
  const doable = exerciseNames.filter((n) => canDoExercise(n, gym)).length;
  return { doable, total };
}

export function topMissingItems(
  allExerciseNames: string[],
  gym: string[],
  limit = 3,
): { id: string; label: string; unlocks: number }[] {
  const have = new Set(gym);
  const unlockCounts = new Map<string, number>();
  for (const name of allExerciseNames) {
    const slots = requirementsFor(name);
    if (slots.length === 0) continue;
    if (canDoExercise(name, gym)) continue;
    const unmet = slots.filter((slot) => !slot.some((id) => have.has(id)));
    if (unmet.length !== 1) continue;
    for (const id of unmet[0]!) {
      if (have.has(id)) continue;
      unlockCounts.set(id, (unlockCounts.get(id) ?? 0) + 1);
    }
  }
  return [...unlockCounts.entries()]
    .map(([id, unlocks]) => ({ id, label: equipmentLabel(id), unlocks }))
    .sort((a, b) => b.unlocks - a.unlocks || a.label.localeCompare(b.label))
    .slice(0, limit);
}
