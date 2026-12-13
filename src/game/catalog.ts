import type {
  ChassisId,
  Choice,
  FacilityId,
  GameState,
  ModuleId,
  Pocket,
  ResearchId,
  YardEvent,
} from "./types";

export type ChassisSpec = {
  name: string;
  role: string;
  blurb: string;
  unlock: ResearchId | null;
  cost: Pocket;
  build: number;
  out: Pocket;
  heat: number;
  wear: number;
  wage: number;
  mark: "block" | "round" | "diamond" | "wide" | "tall" | "split";
};

export const CHASSIS: Record<ChassisId, ChassisSpec> = {
  scrapper: {
    name: "Scrapper",
    role: "Scrap line",
    blurb: "Pulls plate and wire out of the pier heap.",
    unlock: null,
    cost: { c: 40, s: 14, e: 0, f: 0 },
    build: 7,
    out: { c: 0.1, s: 0.9, e: 0, f: 0 },
    heat: 0.03,
    wear: 0.03,
    wage: 0.05,
    mark: "block",
  },
  hauler: {
    name: "Hauler",
    role: "Mixed freight",
    blurb: "Credits with a little scrap still stuck to the pallet.",
    unlock: null,
    cost: { c: 75, s: 10, e: 0, f: 0 },
    build: 8,
    out: { c: 0.7, s: 0.08, e: 0, f: 0 },
    heat: 0.025,
    wear: 0.02,
    wage: 0.08,
    mark: "wide",
  },
  miner: {
    name: "Miner",
    role: "Cell seams",
    blurb: "Cuts power cells out of the under-dock.",
    unlock: null,
    cost: { c: 60, s: 16, e: 4, f: 0 },
    build: 10,
    out: { c: 0.08, s: 0.1, e: 0.22, f: 0 },
    heat: 0.05,
    wear: 0.035,
    wage: 0.06,
    mark: "tall",
  },
  courier: {
    name: "Courier",
    role: "Fast invoices",
    blurb: "Turns errands into credits and not much else.",
    unlock: null,
    cost: { c: 85, s: 6, e: 0, f: 0 },
    build: 6,
    out: { c: 1, s: 0, e: 0, f: 0 },
    heat: 0.02,
    wear: 0.028,
    wage: 0.1,
    mark: "round",
  },
  sentry: {
    name: "Sentry",
    role: "Yard watch",
    blurb: "Jobs fail less often while a sentry is on the clock.",
    unlock: "sentry",
    cost: { c: 100, s: 12, e: 2, f: 0 },
    build: 9,
    out: { c: 0.05, s: 0, e: 0, f: 0 },
    heat: 0.01,
    wear: 0.012,
    wage: 0.08,
    mark: "split",
  },
  rigger: {
    name: "Rigger",
    role: "Build crew",
    blurb: "Does little selling. Speeds every frame on the berth.",
    unlock: "rigger",
    cost: { c: 120, s: 24, e: 0, f: 0 },
    build: 11,
    out: { c: 0, s: 0.05, e: 0, f: 0 },
    heat: 0.015,
    wear: 0.015,
    wage: 0.07,
    mark: "wide",
  },
  scribe: {
    name: "Scribe",
    role: "Firmware",
    blurb: "Writes the soft parts the lab can spend.",
    unlock: "scribe",
    cost: { c: 150, s: 8, e: 6, f: 0 },
    build: 10,
    out: { c: 0.05, s: 0, e: 0, f: 0.08 },
    heat: 0.02,
    wear: 0.018,
    wage: 0.11,
    mark: "diamond",
  },
  breaker: {
    name: "Breaker",
    role: "Heavy scrap",
    blurb: "A violent scrapper. Heat comes with the haul.",
    unlock: "breaker",
    cost: { c: 70, s: 30, e: 0, f: 0 },
    build: 12,
    out: { c: 0.15, s: 1.55, e: 0, f: 0 },
    heat: 0.1,
    wear: 0.065,
    wage: 0.05,
    mark: "block",
  },
  envoy: {
    name: "Envoy",
    role: "Clients",
    blurb: "Lifts reputation and the payout on any job they join.",
    unlock: "envoy",
    cost: { c: 180, s: 4, e: 0, f: 2 },
    build: 9,
    out: { c: 0.25, s: 0, e: 0, f: 0.02 },
    heat: 0.01,
    wear: 0.01,
    wage: 0.13,
    mark: "round",
  },
  surveyor: {
    name: "Surveyor",
    role: "Better jobs",
    blurb: "The dock posts richer work while a surveyor is on the floor.",
    unlock: "surveyor",
    cost: { c: 140, s: 18, e: 4, f: 1 },
    build: 10,
    out: { c: 0.22, s: 0.16, e: 0.05, f: 0.03 },
    heat: 0.02,
    wear: 0.02,
    wage: 0.09,
    mark: "diamond",
  },
  mender: {
    name: "Mender",
    role: "Repair aura",
    blurb: "Slowly lifts the worst frame in the yard.",
    unlock: "mender",
    cost: { c: 160, s: 14, e: 4, f: 0 },
    build: 10,
    out: { c: 0, s: 0, e: 0, f: 0 },
    heat: 0.01,
    wear: 0.008,
    wage: 0.12,
    mark: "tall",
  },
  prime: {
    name: "Prime",
    role: "Flagship",
    blurb: "One expensive frame that does a bit of everything.",
    unlock: "prime",
    cost: { c: 420, s: 40, e: 16, f: 8 },
    build: 16,
    out: { c: 0.6, s: 0.4, e: 0.1, f: 0.04 },
    heat: 0.055,
    wear: 0.04,
    wage: 0.16,
    mark: "split",
  },
};

export type ModuleSpec = {
  name: string;
  detail: string;
  unlock: ResearchId | null;
  cost: Pocket;
};

export const MODULES: Record<ModuleId, ModuleSpec> = {
  plating: { name: "Plating", detail: "Wear drops sharply.", unlock: null, cost: { c: 36, s: 8, e: 0, f: 0 } },
  quiet: { name: "Quiet servos", detail: "Less heat off this frame.", unlock: null, cost: { c: 32, s: 4, e: 0, f: 0 } },
  claws: { name: "Grip claws", detail: "More scrap from this frame.", unlock: null, cost: { c: 40, s: 10, e: 0, f: 0 } },
  ledger: { name: "Ledger chip", detail: "More credits from this frame.", unlock: null, cost: { c: 48, s: 0, e: 0, f: 0 } },
  chip: { name: "Wage chip", detail: "This frame draws a lighter wage.", unlock: null, cost: { c: 44, s: 0, e: 2, f: 0 } },
  cargo: { name: "Cargo rack", detail: "A little more credits and scrap.", unlock: null, cost: { c: 38, s: 12, e: 0, f: 0 } },
  loop: { name: "Cooling loop", detail: "Cuts this frame's heat.", unlock: null, cost: { c: 42, s: 6, e: 2, f: 0 } },
  spare: { name: "Spare core", detail: "Wear is gentler.", unlock: null, cost: { c: 52, s: 8, e: 4, f: 0 } },
  seam: { name: "Seam reader", detail: "More cells from this frame.", unlock: "seam", cost: { c: 70, s: 6, e: 4, f: 1 } },
  charm: { name: "Charm protocol", detail: "Jobs this frame joins fail less often.", unlock: "charm", cost: { c: 64, s: 0, e: 0, f: 2 } },
  optics: { name: "Night optics", detail: "Sharper on risky jobs.", unlock: "optics", cost: { c: 66, s: 4, e: 2, f: 1 } },
  coil: { name: "Overclock coil", detail: "More of everything. More wear and heat.", unlock: "coil", cost: { c: 80, s: 10, e: 6, f: 0 } },
  ghost: { name: "Ghost firmware", detail: "A lot more firmware. Riskier on jobs.", unlock: "ghost", cost: { c: 90, s: 0, e: 4, f: 3 } },
  beacon: { name: "Mend beacon", detail: "Helps the yard's worst frame, more on a mender.", unlock: "mender", cost: { c: 74, s: 8, e: 2, f: 0 } },
  luck: { name: "Lucky stamp", detail: "A small lift to output and safer jobs.", unlock: "sure", cost: { c: 60, s: 0, e: 0, f: 2 } },
  sieve: { name: "Salvage sieve", detail: "Extra scrap on an already dirty frame.", unlock: "breaker", cost: { c: 58, s: 16, e: 0, f: 0 } },
};

export type FacilitySpec = {
  name: string;
  detail: string;
  max: number;
  base: Pocket;
};

export const FACILITIES: Record<FacilityId, FacilitySpec> = {
  berths: { name: "Assembly berths", detail: "Two more frames per level.", max: 8, base: { c: 160, s: 40, e: 0, f: 0 } },
  yard: { name: "Scrap yard", detail: "+10% scrap per level.", max: 8, base: { c: 120, s: 30, e: 0, f: 0 } },
  forge: { name: "Cell forge", detail: "+12% cells per level.", max: 8, base: { c: 160, s: 16, e: 4, f: 0 } },
  lab: { name: "Firmware lab", detail: "+12% firmware and faster research spend.", max: 8, base: { c: 200, s: 8, e: 6, f: 0 } },
  stacks: { name: "Cooling stacks", detail: "The yard sheds heat faster.", max: 8, base: { c: 140, s: 36, e: 0, f: 0 } },
  desk: { name: "Contract desk", detail: "+6% credits and richer posted jobs.", max: 6, base: { c: 180, s: 0, e: 0, f: 0 } },
  gate: { name: "Gatehouse", detail: "Jobs fail less often.", max: 6, base: { c: 130, s: 24, e: 0, f: 0 } },
  reactor: { name: "Yard reactor", detail: "+4% all line output. Adds heat.", max: 5, base: { c: 260, s: 40, e: 8, f: 0 } },
  dock: { name: "Transit dock", detail: "One more open job on the board.", max: 5, base: { c: 170, s: 20, e: 0, f: 0 } },
  canteen: { name: "Canteen", detail: "Morale settles higher.", max: 5, base: { c: 100, s: 16, e: 0, f: 0 } },
  wire: { name: "Wire office", detail: "Raises how much you can pay a friend in one code.", max: 3, base: { c: 90, s: 0, e: 0, f: 0 } },
  cover: { name: "Mutual cover", detail: "Failed jobs pay more when the policy is on.", max: 4, base: { c: 150, s: 0, e: 0, f: 0 } },
};

export const RESEARCH: Record<
  ResearchId,
  { name: string; detail: string; cost: number; requires: ResearchId[] }
> = {
  sentry: { name: "Gate doctrine", detail: "Build Sentry droids.", cost: 8, requires: [] },
  rigger: { name: "Berth crews", detail: "Build Rigger droids.", cost: 10, requires: [] },
  scribe: { name: "Soft archive", detail: "Build Scribe droids.", cost: 12, requires: [] },
  night: { name: "Night charter", detail: "Unlock the night-shift order.", cost: 8, requires: [] },
  seam: { name: "Seam readers", detail: "Fit seam modules.", cost: 10, requires: ["scribe"] },
  bids: { name: "Hard bids", detail: "Unlock aggressive bidding.", cost: 10, requires: ["sentry"] },
  breaker: { name: "Breaker frames", detail: "Build Breaker droids.", cost: 14, requires: ["rigger"] },
  charm: { name: "Charm protocol", detail: "Fit charm modules.", cost: 12, requires: ["sentry"] },
  optics: { name: "Night optics", detail: "Fit optics modules.", cost: 12, requires: ["night"] },
  envoy: { name: "Client desk", detail: "Build Envoy droids.", cost: 18, requires: ["charm"] },
  surveyor: { name: "Survey charts", detail: "Build Surveyor droids.", cost: 18, requires: ["seam"] },
  union: { name: "Yard compact", detail: "Unlock the union order.", cost: 14, requires: ["bids"] },
  mender: { name: "Mender oath", detail: "Build Mender droids.", cost: 20, requires: ["breaker"] },
  coil: { name: "Overclock coils", detail: "Fit coil modules.", cost: 16, requires: ["breaker"] },
  ghost: { name: "Ghost firmware", detail: "Fit ghost modules and open the back catalog sooner.", cost: 22, requires: ["scribe"] },
  wage: { name: "Payroll math", detail: "Wages run 8% lighter.", cost: 16, requires: ["union"] },
  prime: { name: "Prime pattern", detail: "Build a Prime.", cost: 40, requires: ["envoy", "surveyor"] },
  sure: { name: "Surety drills", detail: "Jobs fail less often. Unlocks the lucky stamp.", cost: 18, requires: ["optics"] },
};

const JOB_TITLES = [
  "Pier salvage",
  "Night invoice",
  "Seam cut",
  "Embassy crate",
  "Civic sweep",
  "Black file",
  "Dock bones",
  "Clinic parts",
  "Archive dust",
  "Rail teeth",
  "Quiet escort",
  "Ledger run",
  "Brine haul",
  "Paper chase",
  "Gate audit",
  "Cell tithe",
];

const CLIENTS = [
  "North Pier",
  "Kite Mutual",
  "Vellum Line",
  "Ash Court",
  "Low Orbit Clerk",
  "Brine & Co",
  "Mute Station",
  "Paper Vicars",
  "Hinge Civic",
  "Silt Exchange",
];

const BLURBS = [
  "They want it done before the tide ledger closes.",
  "Pay is fair. The alley is not.",
  "A short contract with a long memory if you miss.",
  "Bring the right frames and they stop asking questions.",
  "The client pretends this is routine.",
];

export function facilityCost(id: FacilityId, level: number): Pocket {
  const base = FACILITIES[id].base;
  const k = Math.pow(1.58, level);
  return {
    c: Math.round(base.c * k),
    s: Math.round(base.s * k),
    e: Math.round(base.e * k),
    f: Math.round(base.f * k),
  };
}

export function droidCost(id: ChassisId, owned: number): Pocket {
  const base = CHASSIS[id].cost;
  const k = Math.pow(1.14, owned);
  return {
    c: Math.round(base.c * k),
    s: Math.round(base.s * k),
    e: Math.round(base.e * k),
    f: Math.round(base.f * k),
  };
}

export function wireCap(level: number): number {
  if (level <= 0) return 250;
  if (level === 1) return 2500;
  if (level === 2) return 25000;
  return 100000;
}

export function quote(tick: number, seed: number, good: "scrap" | "cells" | "firmware") {
  const wave = 1 + 0.08 * Math.sin(tick / 48 + (seed % 7));
  if (good === "scrap") return { buy: 2.4 * wave, sell: 1.55 * wave };
  if (good === "cells") return { buy: 8 * wave, sell: 5 * wave };
  return { buy: 26 * wave, sell: 15 * wave };
}

export function nextRand(s: GameState): number {
  let a = s.rng | 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  s.rng = (t ^ (t >>> 14)) >>> 0;
  return s.rng / 4294967296;
}

function pick<T>(s: GameState, list: readonly T[]): T {
  return list[Math.floor(nextRand(s) * list.length)]!;
}

export function makeJob(s: GameState): GameState["jobs"][number] {
  const surveyors = s.droids.filter((d) => d.chassis === "surveyor" && d.duty !== "down").length;
  let q = 1 + s.reputation / 220 + s.facilities.desk * 0.06 + surveyors * 0.1;
  if (s.policies.bids && s.research.includes("bids")) q *= 1.08;
  const seconds = Math.round(28 + nextRand(s) * 52);
  const risk = Math.round((0.08 + nextRand(s) * 0.36) * 100) / 100;
  const pay: Pocket = {
    c: Math.round(seconds * (1.5 + risk * 4.2) * q),
    s: nextRand(s) < 0.45 ? Math.round(6 + nextRand(s) * 18 * q) : 0,
    e: nextRand(s) < 0.35 ? Math.round(1 + nextRand(s) * 4 * q) : 0,
    f: nextRand(s) < 0.33 ? 1 + Math.floor(nextRand(s) * 3) : 0,
  };
  const unlocked = (Object.keys(CHASSIS) as ChassisId[]).filter((id) => {
    const need = CHASSIS[id].unlock;
    return !need || s.research.includes(need);
  });
  const prefer = [pick(s, unlocked)];
  if (nextRand(s) > 0.55) {
    const extra = pick(s, unlocked);
    if (extra !== prefer[0]) prefer.push(extra);
  }
  const repNeed = nextRand(s) > 0.72 ? [15, 30, 45][Math.floor(nextRand(s) * 3)]! : 0;
  let slots = 1;
  if (nextRand(s) > 0.62) slots = 2;
  if (s.facilities.dock >= 3 && nextRand(s) > 0.8) slots = 3;
  return {
    id: `j${s.serial++}`,
    title: pick(s, JOB_TITLES),
    client: pick(s, CLIENTS),
    blurb: pick(s, BLURBS),
    seconds,
    progress: 0,
    pay,
    risk,
    prefer,
    repNeed,
    slots,
    assigned: [],
    status: "open",
  };
}

function choice(label: string, detail: string, effect: string, need?: Partial<Pocket>): Choice {
  return { label, detail, effect, need };
}

export function rollEvent(s: GameState): YardEvent {
  const n = Math.floor(nextRand(s) * 8);
  const id = `e${s.serial++}`;
  if (n === 0) {
    return {
      id,
      title: "Pier inspection",
      body: "A clerk is on the ramp with a clean notebook and a dirty coat. They can be paid to remember you kindly.",
      choices: [
        choice("Pay the clerk", "120 credits. Reputation rises.", "inspectPay", { c: 120 }),
        choice("Send them off", "Reputation drops. The yard runs hot.", "inspectRefuse"),
      ],
    };
  }
  if (n === 1) {
    return {
      id,
      title: "Scrap glut",
      body: "A barge wants to dump plate at a panic price, or you can keep the heap and pick it yourself.",
      choices: [
        choice("Sell into the glut", "Move up to 40 scrap at a premium.", "glutSell"),
        choice("Keep the heap", "Gain a pile of unsorted scrap.", "glutKeep"),
      ],
    };
  }
  if (n === 2) {
    return {
      id,
      title: "Brownout",
      body: "The stacks flicker. You can idle the shift and cool, or burn cells and keep the invoices moving.",
      choices: [
        choice("Idle the shift", "Heat falls. Morale dips.", "brownout"),
        choice("Burn cells", "8 cells. Some heat leaves and a rush fee lands.", "burnCells", { e: 8 }),
      ],
    };
  }
  if (n === 3) {
    return {
      id,
      title: "Rival bid",
      body: "Another yard wants the same client. You can muscle in, or let the dock stay civil.",
      choices: [
        choice("Take the client", "Reputation slips. A rich job posts.", "rivalSteal"),
        choice("Let it pass", "A little goodwill.", "rivalIgnore"),
      ],
    };
  }
  if (n === 4) {
    return {
      id,
      title: "Press on the ramp",
      body: "A broadsheet wants a quote about how clean your droids are. You know how clean they are.",
      choices: [
        choice("Pay for the kind edit", "80 credits. Reputation rises.", "pressPay", { c: 80 }),
        choice("Invent a quote", "Credits now. Heat and a worse name later.", "pressLie"),
      ],
    };
  }
  if (n === 5) {
    return {
      id,
      title: "Walkout weather",
      body: "The crew is loud about wages. A bonus ends it. Silence makes the line sullen.",
      choices: [
        choice("Pay the bonus", "200 credits. Morale and spirit jump.", "walkoutPay", { c: 200 }),
        choice("Tell them to work", "Morale and spirit fall.", "walkoutNo"),
      ],
    };
  }
  if (n === 6) {
    return {
      id,
      title: "Sister yard",
      body: `${s.company} can wire 150 credits as a paycode. Whoever holds the code can redeem it in their own yard.`,
      choices: [
        choice("Wire 150", "Spend 150. The paycode waits on the Pay desk. Reputation rises.", "sisterWire", { c: 150 }),
        choice("Not this shift", "A small reputation nick.", "sisterNo"),
      ],
    };
  }
  return {
    id,
    title: "Rare core",
    body: "Someone left a sealed core in a crate marked as dishes. It can be cracked for firmware, if you spend the scrap and cells.",
    choices: [
      choice("Crack it", "20 scrap and 12 cells. Firmware comes out.", "rareCore", { s: 20, e: 12 }),
      choice("Leave it", "Nothing changes.", "leave"),
    ],
  };
}

export function blackStock(s: GameState): { id: ModuleId; price: number }[] {
  const open = s.facilities.wire >= 1 || s.research.includes("ghost");
  if (!open) return [];
  const ids = Object.keys(MODULES) as ModuleId[];
  const bucket = Math.floor(s.tick / 75) + (s.seed % 17);
  const a = ids[bucket % ids.length]!;
  const b = ids[(bucket * 3 + 5) % ids.length]!;
  const rows = a === b ? [a] : [a, b];
  return rows.map((id) => ({
    id,
    price: Math.round((MODULES[id].cost.c + MODULES[id].cost.e * 6 + MODULES[id].cost.f * 20) * 2.1) + 24,
  }));
}
