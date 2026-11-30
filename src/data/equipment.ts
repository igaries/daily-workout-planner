/**
 * Gym equipment inventory (§11.1) and exercise requirements (Appendix C).
 * Exercises with no entry need only floor space.
 */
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
export const EXERCISE_EQUIPMENT: Record<string, string[][]> = {
  "Back Extension": [
    [
      "backext"
    ]
  ],
  "Band External Shoulder Rotation": [
    [
      "bands"
    ]
  ],
  "Band Internal Shoulder Rotation": [
    [
      "bands"
    ]
  ],
  "Band Pull-Apart": [
    [
      "bands"
    ]
  ],
  "Banded Side Kicks": [
    [
      "bands"
    ]
  ],
  "Bar Dip": [
    [
      "dipbars"
    ]
  ],
  "Bar Hang": [
    [
      "pullupbar"
    ]
  ],
  "Barbell Curl": [
    [
      "barbell"
    ]
  ],
  "Barbell Front Raise": [
    [
      "barbell"
    ]
  ],
  "Barbell Hack Squat": [
    [
      "barbell"
    ]
  ],
  "Barbell Lunge": [
    [
      "barbell"
    ],
    [
      "rack"
    ]
  ],
  "Barbell Lying Triceps Extension": [
    [
      "barbell"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Barbell Preacher Curl": [
    [
      "barbell"
    ],
    [
      "preacher"
    ]
  ],
  "Barbell Rear Delt Row": [
    [
      "barbell"
    ]
  ],
  "Barbell Row": [
    [
      "barbell"
    ]
  ],
  "Barbell Shrug": [
    [
      "barbell"
    ]
  ],
  "Barbell Squats": [
    [
      "barbell"
    ],
    [
      "rack"
    ]
  ],
  "Barbell Standing Triceps Extension": [
    [
      "barbell"
    ],
    [
      "overhead"
    ]
  ],
  "Barbell Upright Row": [
    [
      "barbell"
    ]
  ],
  "Barbell Walking Lunge": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "walk"
    ]
  ],
  "Barbell Wrist Curl Behind the Back": [
    [
      "barbell"
    ]
  ],
  "Barbell Wrist Curl": [
    [
      "barbell"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Barbell Wrist Extension": [
    [
      "barbell"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Behind the Neck Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "overhead"
    ]
  ],
  "Belt Squat": [
    [
      "beltsquat"
    ]
  ],
  "Bench Dip": [
    [
      "bench",
      "incline"
    ]
  ],
  "Bench Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Block Snatch": [
    [
      "barbell"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Bodyweight Curl": [
    [
      "pullupbar",
      "rings"
    ]
  ],
  "Box Squat": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "box",
      "bench"
    ]
  ],
  "Bulgarian Split Squat": [
    [
      "bench",
      "box"
    ]
  ],
  "Cable Chest Press": [
    [
      "cable"
    ]
  ],
  "Cable Close Grip Seated Row": [
    [
      "latpull",
      "cable"
    ]
  ],
  "Cable Crunch": [
    [
      "cable",
      "latpull"
    ]
  ],
  "Cable Curl With Bar": [
    [
      "cable"
    ]
  ],
  "Cable Curl With Rope": [
    [
      "cable"
    ]
  ],
  "Cable Lateral Raise": [
    [
      "cable"
    ]
  ],
  "Cable Pull Through": [
    [
      "cable"
    ]
  ],
  "Cable Rear Delt Row": [
    [
      "cable"
    ]
  ],
  "Cable Wide Grip Seated Row": [
    [
      "latpull",
      "cable"
    ]
  ],
  "Chair Squat": [
    [
      "bench",
      "box"
    ]
  ],
  "Chin-Up": [
    [
      "pullupbar"
    ]
  ],
  "Clean and Jerk": [
    [
      "barbell"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Clean": [
    [
      "barbell"
    ],
    [
      "platform"
    ]
  ],
  "Close-Grip Bench Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Close-Grip Feet-Up Bench Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Concentration Curl": [
    [
      "dumbbells"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Deadlift": [
    [
      "barbell"
    ]
  ],
  "Decline Bench Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "incline"
    ]
  ],
  "Deficit Deadlift": [
    [
      "barbell"
    ],
    [
      "platform",
      "box"
    ]
  ],
  "Donkey Calf Raise": [
    [
      "box"
    ]
  ],
  "Dumbbell Chest Fly": [
    [
      "dumbbells"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Dumbbell Chest Press": [
    [
      "dumbbells"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Dumbbell Curl": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Deadlift": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Decline Chest Press": [
    [
      "dumbbells"
    ],
    [
      "incline"
    ]
  ],
  "Dumbbell Floor Press": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Frog Pumps": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Front Raise": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Horizontal External Shoulder Rotation": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Horizontal Internal Shoulder Rotation": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Lateral Raise": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Lunge": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Lying Triceps Extension": [
    [
      "dumbbells"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Dumbbell Preacher Curl": [
    [
      "dumbbells"
    ],
    [
      "preacher",
      "incline"
    ]
  ],
  "Dumbbell Pullover": [
    [
      "dumbbells"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Dumbbell Rear Delt Row": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Romanian Deadlift": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Row": [
    [
      "dumbbells"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Dumbbell Shoulder Press": [
    [
      "dumbbells"
    ],
    [
      "overhead"
    ]
  ],
  "Dumbbell Shrug": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Squat": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Standing Triceps Extension": [
    [
      "dumbbells"
    ],
    [
      "overhead"
    ]
  ],
  "Dumbbell Wrist Curl": [
    [
      "dumbbells"
    ]
  ],
  "Dumbbell Wrist Extension": [
    [
      "dumbbells"
    ]
  ],
  "Eccentric Heel Drop": [
    [
      "box"
    ]
  ],
  "Face Pull": [
    [
      "cable",
      "bands"
    ]
  ],
  "Farmers Walk": [
    [
      "dumbbells",
      "kettlebell",
      "trapbar"
    ],
    [
      "walk"
    ]
  ],
  "Fat Bar Deadlift": [
    [
      "barbell"
    ]
  ],
  "Feet-Up Bench Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Floor Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ]
  ],
  "Front Hold": [
    [
      "plates",
      "dumbbells"
    ]
  ],
  "Front Squat": [
    [
      "barbell"
    ],
    [
      "rack"
    ]
  ],
  "Goblet Squat": [
    [
      "dumbbells",
      "kettlebell"
    ]
  ],
  "Good Morning": [
    [
      "barbell"
    ],
    [
      "rack"
    ]
  ],
  "Gripper": [
    [
      "gripper"
    ]
  ],
  "Hack Squat Machine": [
    [
      "legpress"
    ]
  ],
  "Hammer Curl": [
    [
      "dumbbells"
    ]
  ],
  "Hang Clean": [
    [
      "barbell"
    ],
    [
      "platform"
    ]
  ],
  "Hang Power Clean": [
    [
      "barbell"
    ],
    [
      "platform"
    ]
  ],
  "Hang Power Snatch": [
    [
      "barbell"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Hang Snatch": [
    [
      "barbell"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Hanging Knee Raise": [
    [
      "pullupbar"
    ]
  ],
  "Hanging Leg Raise": [
    [
      "pullupbar"
    ]
  ],
  "Hanging Sit-Up": [
    [
      "pullupbar"
    ]
  ],
  "High to Low Wood Chop with Band": [
    [
      "bands",
      "cable"
    ]
  ],
  "Hip Abduction Against Band": [
    [
      "bands"
    ]
  ],
  "Hip Abduction Machine": [
    [
      "hipmachine"
    ]
  ],
  "Hip Adduction Machine": [
    [
      "hipmachine"
    ]
  ],
  "Hip Thrust Machine": [
    [
      "glutemachine"
    ]
  ],
  "Hip Thrust With Band Around Knees": [
    [
      "bands"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Hip Thrust": [
    [
      "barbell"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Horizontal Wood Chop with Band": [
    [
      "bands",
      "cable"
    ]
  ],
  "Incline Bench Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "incline"
    ]
  ],
  "Incline Dumbbell Curl": [
    [
      "dumbbells"
    ],
    [
      "incline"
    ]
  ],
  "Incline Dumbbell Press": [
    [
      "dumbbells"
    ],
    [
      "incline"
    ]
  ],
  "Incline Push-Up": [
    [
      "bench",
      "box"
    ]
  ],
  "Inverted Row with Underhand Grip": [
    [
      "rack",
      "smith",
      "rings"
    ]
  ],
  "Inverted Row": [
    [
      "rack",
      "smith",
      "rings"
    ]
  ],
  "Jump Rope": [
    [
      "jumprope"
    ]
  ],
  "Kettlebell Swing": [
    [
      "kettlebell",
      "dumbbells"
    ]
  ],
  "Kneeling Ab Wheel Roll-Out": [
    [
      "abwheel"
    ]
  ],
  "Kneeling Incline Push-Up": [
    [
      "bench",
      "box"
    ]
  ],
  "Landmine Hack Squat": [
    [
      "landmine"
    ],
    [
      "barbell"
    ]
  ],
  "Landmine Squat": [
    [
      "landmine"
    ],
    [
      "barbell"
    ]
  ],
  "Lat Pulldown With Pronated Grip": [
    [
      "latpull",
      "cable"
    ]
  ],
  "Lat Pulldown With Supinated Grip": [
    [
      "latpull",
      "cable"
    ]
  ],
  "Lateral Walk With Band": [
    [
      "bands"
    ]
  ],
  "Leg Extension": [
    [
      "legcurl"
    ]
  ],
  "Leg Press": [
    [
      "legpress"
    ]
  ],
  "Lying Dumbbell External Shoulder Rotation": [
    [
      "dumbbells"
    ]
  ],
  "Lying Dumbbell Internal Shoulder Rotation": [
    [
      "dumbbells"
    ]
  ],
  "Lying Leg Curl": [
    [
      "legcurl"
    ]
  ],
  "Machine Bicep Curl": [
    [
      "curlmachine"
    ]
  ],
  "Machine Chest Fly": [
    [
      "chestmachine"
    ]
  ],
  "Machine Chest Press": [
    [
      "chestmachine"
    ]
  ],
  "Machine Crunch": [
    [
      "abmachine"
    ]
  ],
  "Machine Glute Kickbacks": [
    [
      "glutemachine"
    ]
  ],
  "Machine Lateral Raise": [
    [
      "shouldermachine"
    ]
  ],
  "Machine Shoulder Press": [
    [
      "shouldermachine"
    ]
  ],
  "Monkey Row": [
    [
      "barbell"
    ]
  ],
  "One-Handed Bar Hang": [
    [
      "pullupbar"
    ]
  ],
  "One-Handed Cable Row": [
    [
      "cable"
    ]
  ],
  "One-Handed Lat Pulldown": [
    [
      "latpull",
      "cable"
    ]
  ],
  "One-Legged Hip Thrust": [
    [
      "bench",
      "incline"
    ]
  ],
  "Overhead Cable Triceps Extension": [
    [
      "cable"
    ]
  ],
  "Overhead Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "overhead"
    ]
  ],
  "Pause Deadlift": [
    [
      "barbell"
    ]
  ],
  "Pause Squat": [
    [
      "barbell"
    ],
    [
      "rack"
    ]
  ],
  "Pec Deck": [
    [
      "chestmachine"
    ]
  ],
  "Pendlay Row": [
    [
      "barbell"
    ]
  ],
  "Plate Front Raise": [
    [
      "plates",
      "barbell"
    ]
  ],
  "Plate Pinch": [
    [
      "plates",
      "barbell"
    ]
  ],
  "Plate Wrist Curl": [
    [
      "plates",
      "barbell"
    ]
  ],
  "Power Clean": [
    [
      "barbell"
    ],
    [
      "platform"
    ]
  ],
  "Power Jerk": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Power Snatch": [
    [
      "barbell"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Pull-Up": [
    [
      "pullupbar"
    ]
  ],
  "Push Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "overhead"
    ]
  ],
  "Push-Ups With Feet in Rings": [
    [
      "rings"
    ]
  ],
  "Rack Pull": [
    [
      "barbell"
    ],
    [
      "rack"
    ]
  ],
  "Resistance Band Chest Fly": [
    [
      "bands"
    ]
  ],
  "Reverse Cable Flyes": [
    [
      "cable"
    ]
  ],
  "Reverse Dumbbell Flyes": [
    [
      "dumbbells"
    ]
  ],
  "Reverse Machine Fly": [
    [
      "chestmachine"
    ]
  ],
  "Romanian Deadlift": [
    [
      "barbell"
    ]
  ],
  "Safety Bar Squat": [
    [
      "safetybar"
    ],
    [
      "rack"
    ]
  ],
  "Seal Row": [
    [
      "barbell",
      "dumbbells"
    ],
    [
      "incline",
      "bench"
    ]
  ],
  "Seated Barbell Overhead Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "bench",
      "incline"
    ],
    [
      "overhead"
    ]
  ],
  "Seated Calf Raise": [
    [
      "calfmachine"
    ]
  ],
  "Seated Dumbbell Shoulder Press": [
    [
      "dumbbells"
    ],
    [
      "incline"
    ],
    [
      "overhead"
    ]
  ],
  "Seated Leg Curl": [
    [
      "legcurl"
    ]
  ],
  "Seated Machine Row": [
    [
      "rowmachine",
      "latpull"
    ]
  ],
  "Seated Smith Machine Shoulder Press": [
    [
      "smith"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Single Leg Romanian Deadlift": [
    [
      "dumbbells",
      "kettlebell"
    ]
  ],
  "Smith Machine Bench Press": [
    [
      "smith"
    ],
    [
      "bench",
      "incline"
    ]
  ],
  "Smith Machine Incline Bench Press": [
    [
      "smith"
    ],
    [
      "incline"
    ]
  ],
  "Smith Machine Squat": [
    [
      "smith"
    ]
  ],
  "Snatch Grip Behind the Neck Press": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "overhead"
    ]
  ],
  "Snatch Grip Deadlift": [
    [
      "barbell"
    ]
  ],
  "Snatch": [
    [
      "barbell"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Spider Curl": [
    [
      "dumbbells",
      "barbell"
    ],
    [
      "incline"
    ]
  ],
  "Split Jerk": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Squat Jerk": [
    [
      "barbell"
    ],
    [
      "rack"
    ],
    [
      "platform"
    ],
    [
      "overhead"
    ]
  ],
  "Standing Cable Chest Fly": [
    [
      "cable"
    ]
  ],
  "Standing Calf Raise": [
    [
      "calfmachine",
      "smith",
      "box"
    ]
  ],
  "Standing Glute Kickback in Machine": [
    [
      "glutemachine"
    ]
  ],
  "Standing Resistance Band Chest Fly": [
    [
      "bands"
    ]
  ],
  "Stationary Bike": [
    [
      "bike"
    ]
  ],
  "Step Up": [
    [
      "box",
      "bench"
    ]
  ],
  "Stiff-Legged Deadlift": [
    [
      "barbell"
    ]
  ],
  "Straight Arm Lat Pulldown": [
    [
      "cable",
      "latpull"
    ]
  ],
  "Sumo Deadlift": [
    [
      "barbell"
    ]
  ],
  "T-Bar Row": [
    [
      "landmine"
    ]
  ],
  "Towel Pull-Up": [
    [
      "pullupbar"
    ]
  ],
  "Trap Bar Deadlift With High Handles": [
    [
      "trapbar"
    ]
  ],
  "Trap Bar Deadlift With Low Handles": [
    [
      "trapbar"
    ]
  ],
  "Treadmill": [
    [
      "treadmill"
    ]
  ],
  "Tricep Bodyweight Extension": [
    [
      "rack",
      "smith",
      "bench"
    ]
  ],
  "Tricep Pushdown With Bar": [
    [
      "cable",
      "latpull"
    ]
  ],
  "Tricep Pushdown With Rope": [
    [
      "cable",
      "latpull"
    ]
  ],

  // Catalog exercises not listed in Appendix C (inferred for gym filtering).
  "Assisted Dip": [["dipbars"]],
  "Band-Assisted Bench Press": [["barbell"], ["rack"], ["bench", "incline"]],
  "Bench Press Against Band": [
    ["barbell"],
    ["rack"],
    ["bench", "incline"],
    ["bands"],
  ],
  "Board Press": [["barbell"], ["rack"], ["bench", "incline"]],
  "Kettlebell Floor Press": [["kettlebell"]],
  "Assisted Chin-Up": [["latpull"]],
  "Assisted Pull-Up": [["latpull"]],
  "Chest-Supported Dumbbell Row": [["dumbbells"], ["bench", "incline"]],
  "Close-Grip Lat Pulldown": [["latpull", "cable"]],
  "Kettlebell Row": [["kettlebell"]],
  "Kroc Row": [["dumbbells"]],
  "Lat Pulldown With Neutral Grip": [["latpull", "cable"]],
  "Machine Lat Pulldown": [["latpull"]],
  "Pull-Up With a Neutral Grip": [["pullupbar"]],
  "Renegade Row": [["dumbbells"]],
  "Smith Machine Deadlift": [["smith"]],
  "Arnold Press": [["dumbbells"], ["overhead"]],
  "Banded Face Pull": [["bands"]],
  "Cable External Shoulder Rotation": [["cable"]],
  "Cable Front Raise": [["cable"]],
  "Kettlebell Press": [["kettlebell"], ["overhead"]],
  "Kettlebell Push Press": [["kettlebell"], ["overhead"]],
  "Landmine Press": [["landmine"], ["barbell"], ["overhead"]],
  "One-Arm Landmine Press": [["landmine"], ["barbell"], ["overhead"]],
  "Resistance Band Lateral Raise": [["bands"]],
  "Z Press": [["barbell", "dumbbells"], ["overhead"]],
  "EZ Curl": [["barbell"]],
  "Machine Overhead Triceps Extension": [["cable"]],
  "Overhead Cable Triceps Extension (Upper Position)": [["cable"]],
  "Dumbbell Walking Lunge": [["dumbbells"], ["walk"]],
  "Leg Curl On Ball": [["legcurl"]],
  "Nordic Hamstring Eccentric": [["rack"]],
  "Squat": [["barbell"], ["rack"]],
  "Vertical Leg Press": [["legpress"]],
  "Zercher Squat": [["barbell"]],
  "Kettlebell Front Squat": [["kettlebell"]],
  "Cable Glute Kickback": [["cable"]],
  "Reverse Hyperextension": [["backext"]],
  "Smith Machine Hip Thrust": [["smith"], ["bench", "incline"]],
  "Barbell Standing Calf Raise": [["barbell"]],
  "Calf Raise in Leg Press": [["legpress"]],
  "Pallof Press": [["cable"]],
  "Wrist Roller": [["plates"]],
};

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
    const slot = unmet[0]!;
    for (const id of slot) {
      if (have.has(id)) continue;
      unlockCounts.set(id, (unlockCounts.get(id) ?? 0) + 1);
    }
  }

  return [...unlockCounts.entries()]
    .map(([id, unlocks]) => ({ id, label: equipmentLabel(id), unlocks }))
    .sort((a, b) => b.unlocks - a.unlocks || a.label.localeCompare(b.label))
    .slice(0, limit);
}
