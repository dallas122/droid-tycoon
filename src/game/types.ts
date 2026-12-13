export const CHASSIS_IDS = [
  "scrapper",
  "hauler",
  "miner",
  "courier",
  "sentry",
  "rigger",
  "scribe",
  "breaker",
  "envoy",
  "surveyor",
  "mender",
  "prime",
] as const;
export type ChassisId = (typeof CHASSIS_IDS)[number];

export const MODULE_IDS = [
  "plating",
  "quiet",
  "claws",
  "ledger",
  "chip",
  "cargo",
  "loop",
  "spare",
  "seam",
  "charm",
  "optics",
  "coil",
  "ghost",
  "beacon",
  "luck",
  "sieve",
] as const;
export type ModuleId = (typeof MODULE_IDS)[number];

export const FACILITY_IDS = [
  "berths",
  "yard",
  "forge",
  "lab",
  "stacks",
  "desk",
  "gate",
  "reactor",
  "dock",
  "canteen",
  "wire",
  "cover",
] as const;
export type FacilityId = (typeof FACILITY_IDS)[number];

export const RESEARCH_IDS = [
  "sentry",
  "rigger",
  "scribe",
  "night",
  "seam",
  "bids",
  "breaker",
  "charm",
  "optics",
  "envoy",
  "surveyor",
  "union",
  "mender",
  "coil",
  "ghost",
  "wage",
  "prime",
  "sure",
] as const;
export type ResearchId = (typeof RESEARCH_IDS)[number];

export type Duty = "floor" | "job" | "repair" | "down";
export type WageBand = "stingy" | "fair" | "generous";
export type Focus = "balanced" | "credits" | "scrap" | "cells" | "firmware";
export type Tab = "yard" | "crew" | "jobs" | "pay" | "works" | "lab" | "orders" | "book" | "market";

export type Pocket = { c: number; s: number; e: number; f: number };

export type Droid = {
  id: string;
  name: string;
  chassis: ChassisId;
  tier: number;
  condition: number;
  spirit: number;
  modules: ModuleId[];
  duty: Duty;
  jobId: string | null;
};

export type Job = {
  id: string;
  title: string;
  client: string;
  blurb: string;
  seconds: number;
  progress: number;
  pay: Pocket;
  risk: number;
  prefer: ChassisId[];
  repNeed: number;
  slots: number;
  assigned: string[];
  status: "open" | "run";
};

export type Choice = {
  label: string;
  detail: string;
  effect: string;
  need?: Partial<Pocket>;
};

export type YardEvent = {
  id: string;
  title: string;
  body: string;
  choices: Choice[];
};

export type Policies = {
  autoAssign: boolean;
  overtime: boolean;
  safety: boolean;
  night: boolean;
  bids: boolean;
  autoRepair: boolean;
  repairAt: number;
  scrapDown: boolean;
  sellCells: boolean;
  pr: boolean;
  union: boolean;
  cover: boolean;
  wages: WageBand;
  focus: Focus;
};

export type WireSlip = {
  code: string;
  amount: number;
  note: string;
  to: string;
};

export type OfflineNote = {
  seconds: number;
  credits: number;
  scrap: number;
  cells: number;
  firmware: number;
};

export type GameState = {
  version: 1;
  company: string;
  seed: number;
  rng: number;
  serial: number;
  seenIntro: boolean;
  credits: number;
  scrap: number;
  cells: number;
  firmware: number;
  heat: number;
  morale: number;
  reputation: number;
  archive: number;
  tick: number;
  bucket: number;
  speed: 0 | 1 | 3;
  sound: boolean;
  facilities: Record<FacilityId, number>;
  research: ResearchId[];
  labProgress: Partial<Record<ResearchId, number>>;
  researching: ResearchId | null;
  droids: Droid[];
  locker: ModuleId[];
  queue: { chassis: ChassisId; left: number; total: number } | null;
  jobs: Job[];
  jobRefresh: number;
  event: YardEvent | null;
  eventIn: number;
  policies: Policies;
  log: { t: number; text: string }[];
  milestones: string[];
  redeemed: string[];
  vouchersMinted: number;
  lastWire: WireSlip | null;
  goalsDismissed: boolean;
  lesson: number;
  objectives: { build: boolean; job: boolean; works: boolean };
  stats: {
    earned: number;
    wages: number;
    wiredOut: number;
    wiredIn: number;
    bonuses: number;
    built: number;
    scrapped: number;
    jobs: number;
    fails: number;
    events: number;
    peak: number;
  };
  history: { t: number; worth: number }[];
  offlineNote: OfflineNote | null;
  lastWall: number;
};
