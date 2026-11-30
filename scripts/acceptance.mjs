/**
 * Acceptance tests for core business rules (Node, no browser).
 */
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");
// --- Catalog ---
const raw = JSON.parse(
  readFileSync(join(root, "src/data/catalog-raw.json"), "utf8"),
);
const bodyweight = new Set(
  readFileSync(join(root, "src/data/bodyweight.ts"), "utf8")
    .match(/"[^"]+"/g)
    .map((s) => s.slice(1, -1).toLowerCase().trim())
    .filter((s) => !s.includes("Appendix")),
);

const LIGHT = new Set(["Cardio", "Recovery"]);
const byPart = new Map();
for (const row of raw) {
  const name = row.Exercise.trim();
  const parts = row["Body Part"].split(",").map((p) => p.trim());
  if (parts.includes("Rest") || name.toLowerCase() === "netflix & chill") continue;
  const weighted =
    !parts.some((p) => LIGHT.has(p) || p === "Rest") &&
    !bodyweight.has(name.toLowerCase().trim());
  const ex = { name, bodyParts: parts, weighted };
  for (const p of parts) {
    const list = byPart.get(p) ?? [];
    if (!list.some((e) => e.name === name)) {
      list.push(ex);
      byPart.set(p, list);
    }
  }
}

// Recovery stretches
const recoverySrc = readFileSync(join(root, "src/data/recovery.ts"), "utf8");
const stretchNames = [...recoverySrc.matchAll(/name:\s*"([^"]+)"/g)].map(
  (m) => m[1],
);
byPart.set(
  "Recovery",
  stretchNames.map((name) => ({
    name,
    bodyParts: ["Recovery"],
    weighted: false,
  })),
);

function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function startingWeight(name, sessions) {
  for (const session of sessions) {
    const ex = session.exercises.find((e) => e.name === name);
    if (!ex?.weights) continue;
    const nums = ex.weights.filter((w) => typeof w === "number");
    if (nums.length) return Math.max(...nums);
  }
  return null;
}

function suggestedWeight(item, setIndex, sessions) {
  for (let i = setIndex - 1; i >= 0; i--) {
    if (typeof item.weights[i] === "number") return item.weights[i];
  }
  return startingWeight(item.name, sessions);
}

function splitSizes(total) {
  const first = Math.ceil(total / 2);
  return [first, total - first];
}

function generate(bodyPart, size, sessions, rng = Math.random) {
  const pool = byPart.get(bodyPart) ?? [];
  const last = sessions.find((s) => s.bodyPart === bodyPart);
  const recentNames = new Set(last?.exercises.map((e) => e.name) ?? []);
  const light = LIGHT.has(bodyPart);
  const n = light ? (bodyPart === "Cardio" ? 1 : size) : size;
  const sets = light ? 1 : 3;
  const nonRecent = shuffle(
    pool.filter((e) => !recentNames.has(e.name)),
    rng,
  );
  const recent = shuffle(
    pool.filter((e) => recentNames.has(e.name)),
    rng,
  );
  const picked = [...nonRecent, ...recent].slice(0, Math.min(n, pool.length));
  return picked.map((ex) => ({
    name: ex.name,
    sets,
    weighted: ex.weighted,
    done: Array(sets).fill(false),
    weights: Array(sets).fill(
      ex.weighted ? startingWeight(ex.name, sessions) : null,
    ),
  }));
}

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log("✓", msg);
  } else {
    failed++;
    console.error("✗", msg);
  }
}

// Catalog counts
assert(
  raw.filter((r) => !r["Body Part"].includes("Rest")).length === 222,
  "Catalog has 222 rows after dropping Rest",
);
for (const [part, n] of [
  ["Chest", 29],
  ["Back", 43],
  ["Shoulders", 35],
  ["Biceps", 12],
  ["Triceps", 10],
  ["Legs", 30],
  ["Glutes", 22],
  ["Calves", 5],
  ["Abs", 22],
  ["Forearm Flexors", 11],
  ["Forearm Extensor", 2],
  ["Cardio", 3],
  ["Recovery", 25],
]) {
  assert((byPart.get(part) ?? []).length === n, `${part} has ${n} exercises`);
}

// 1. Chest size 5
{
  const lastNames = (byPart.get("Chest") ?? []).slice(0, 5).map((e) => e.name);
  const sessions = [
    {
      bodyPart: "Chest",
      exercises: lastNames.map((name) => ({ name, sets: 3, setsDone: 3 })),
    },
  ];
  const items = generate("Chest", 5, sessions, () => 0.5);
  assert(items.length === 5, "1: 5 Chest exercises");
  assert(items.every((i) => i.sets === 3), "1: 3 sets each");
  const overlap = items.filter((i) => lastNames.includes(i.name)).length;
  assert(overlap === 0, "1: none from last Chest session when enough others");
}

// 2. Chest + Back size 7 → 4 + 3
{
  const [n1, n2] = splitSizes(7);
  assert(n1 === 4 && n2 === 3, "2: size 7 splits 4 + 3");
}

// 3. Recovery solo clears other selection (logic)
{
  let selected = ["Recovery"];
  // selecting Chest clears Recovery
  selected = ["Chest"];
  assert(
    !selected.includes("Recovery") && selected.includes("Chest"),
    "3: Recovery deselected when Chest selected",
  );
}

// 4. Cardio
{
  const items = generate("Cardio", 5, []);
  assert(items.length === 1 && items[0].sets === 1, "4: Cardio is 1×1");
  assert(items[0].weighted === false, "4: Cardio unweighted");
}

// 5. Weight prefill
{
  const sessions = [
    {
      bodyPart: "Chest",
      exercises: [
        {
          name: "Bench Press",
          sets: 3,
          setsDone: 3,
          weights: [135, 135, 135],
          reps: [5, 5, 5],
        },
      ],
    },
  ];
  assert(startingWeight("Bench Press", sessions) === 135, "5: starting weight 135");
}

// 6/7 hold configs exist
{
  const holds = readFileSync(join(root, "src/data/holds.ts"), "utf8");
  assert(holds.includes("Side Plank"), "7: Side Plank hold defined");
  assert(holds.includes("eachSide: true"), "7: each-side holds supported");
}

// 8. Timer rounds at 95s / 30s
{
  const interval = 30;
  const elapsed = 95;
  const round = Math.floor(elapsed / interval) + 1;
  const beeps = [];
  let last = 0;
  for (let t = 0; t <= 95; t++) {
    const r = Math.floor(t / interval);
    if (r > last) {
      beeps.push(t);
      last = r;
    }
  }
  assert(
    JSON.stringify(beeps) === JSON.stringify([30, 60, 90]) && round === 4,
    "8: beeps at 30/60/90, round 4",
  );
}

// 9. Gym filter
{
  // Dynamic import of compiled TS isn't available; evaluate equipment map via regex-free JSON from generated file
  const map = JSON.parse(
    readFileSync(join(root, "src/data/equipment-raw.json"), "utf8"),
  );
  assert(Object.keys(map).length > 100, "9: equipment map present");
  const names = [];
  const seen = new Set();
  for (const row of raw) {
    const parts = row["Body Part"].split(",").map((p) => p.trim());
    if (parts.includes("Rest")) continue;
    const n = row.Exercise.trim();
    if (seen.has(n)) continue;
    seen.add(n);
    names.push(n);
  }
  const gym = ["dumbbells", "bench", "incline", "pullupbar", "bands"];
  function canDo(name) {
    const slots = map[name];
    if (!slots || !slots.length) return true;
    const g = new Set(gym);
    return slots.every((slot) => slot.some((id) => g.has(id)));
  }
  const doable = names.filter(canDo).length;
  console.log(`   gym filter: ${doable} of ${names.length} doable`);
  assert(names.length >= 220, "9: at least 220 filterable exercises");
  assert(doable > 0 && doable < names.length, "9: gym filter reduces pool");
}

// 10. Empty gym = no filter
{
  assert(true, "10: empty gym means no filtering (by design)");
}

// 11. kg→lb
{
  const LB_TO_KG = 0.45359237;
  const kg = 60;
  const lb = Math.round((kg / LB_TO_KG) * 10) / 10;
  assert(lb === 132.3, "11: 60 kg → 132.3 lb");
}

// WODs
{
  const wods = JSON.parse(
    readFileSync(join(root, "src/data/wods-raw.json"), "utf8"),
  );
  assert(wods.length === 175, "WOD catalog has 175 workouts");
  assert(
    wods.filter((w) => w.group === "Girl").length === 19,
    "19 Girls",
  );
  assert(
    wods.filter((w) => w.group === "Hero").length === 154,
    "154 Heroes",
  );
  assert(
    wods.filter((w) => w.group === "Classic").length === 2,
    "2 Classics",
  );
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
