import {
  CHASSIS,
  FACILITIES,
  MODULES,
  RESEARCH,
  blackStock,
  droidCost,
  facilityCost,
  makeJob,
  nextRand,
  quote,
  rollEvent,
  wireCap,
} from "./catalog";
import type {
  ChassisId,
  Droid,
  FacilityId,
  Focus,
  GameState,
  Job,
  ModuleId,
  Pocket,
  Policies,
  ResearchId,
  WageBand,
} from "./types";
import { FACILITY_IDS, RESEARCH_IDS } from "./types";
import { freshId, makePaycode } from "./wire";

const NAMES = [
  "Nock", "Pell", "Vesper", "Quill", "Brine", "Hatch", "Loom", "Keel", "Sable", "Moth",
  "Cairn", "Wick", "Pinion", "Gray", "Solace", "Umber", "Tack", "Vale", "Hinge", "Cinder",
  "Marsh", "Plinth", "Odds", "Nim", "Quay", "Bram", "Silt", "Plover", "Ash", "Ket",
];

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function capacity(s: GameState) {
  return 2 + 2 * s.facilities.berths;
}

export function moduleSlots(d: Droid) {
  return d.tier >= 4 ? 3 : 2;
}

export function netWorth(s: GameState) {
  const fac = FACILITY_IDS.reduce((sum, id) => sum + s.facilities[id], 0);
  return (
    s.credits +
    s.scrap * 2 +
    s.cells * 6 +
    s.firmware * 20 +
    s.droids.length * 100 +
    fac * 220 +
    s.research.length * 150
  );
}

export function reforgeAt(archive: number) {
  return 12000 + archive * 18000;
}

export function knows(s: GameState, id: ResearchId) {
  return s.research.includes(id);
}

export function chassisOpen(s: GameState, id: ChassisId) {
  const need = CHASSIS[id].unlock;
  return !need || knows(s, need);
}

export function moduleOpen(s: GameState, id: ModuleId) {
  const need = MODULES[id].unlock;
  return !need || knows(s, need);
}

function log(s: GameState, text: string) {
  s.log = [{ t: Math.floor(s.tick), text }, ...s.log].slice(0, 40);
}

function award(s: GameState, id: string, text: string) {
  if (s.milestones.includes(id)) return;
  s.milestones = [...s.milestones, id];
  log(s, text);
}

export function canAfford(s: GameState, cost: Partial<Pocket> | undefined) {
  if (!cost) return true;
  return (
    s.credits >= (cost.c ?? 0) &&
    s.scrap >= (cost.s ?? 0) &&
    s.cells >= (cost.e ?? 0) &&
    s.firmware >= (cost.f ?? 0)
  );
}

function spend(s: GameState, cost: Partial<Pocket> | undefined) {
  if (!cost) return;
  s.credits -= cost.c ?? 0;
  s.scrap -= cost.s ?? 0;
  s.cells -= cost.e ?? 0;
  s.firmware -= cost.f ?? 0;
}

function focusMul(focus: Focus, key: "c" | "s" | "e" | "f") {
  if (focus === "balanced") return 1;
  const map = { c: "credits", s: "scrap", e: "cells", f: "firmware" } as const;
  return focus === map[key] ? 1.2 : 0.9;
}

function outputMult(d: Droid, s: GameState) {
  let m = 1 + (d.tier - 1) * 0.42;
  m *= 0.25 + 0.75 * (d.condition / 100);
  m *= 0.8 + 0.004 * s.morale;
  m *= 0.7 + 0.3 * (d.spirit / 100);
  if (s.heat > 60) m *= Math.max(0.5, 1 - (s.heat - 60) / 90);
  if (s.policies.overtime) m *= 1.22;
  if (s.policies.safety) m *= 0.84;
  if (s.policies.night && knows(s, "night")) m *= 1.12;
  return m;
}

function channel(d: Droid, s: GameState, key: "c" | "s" | "e" | "f") {
  let v = CHASSIS[d.chassis].out[key] * outputMult(d, s) * focusMul(s.policies.focus, key);
  if (key === "c" && d.modules.includes("ledger")) v *= 1.22;
  if (key === "c" && d.modules.includes("cargo")) v *= 1.12;
  if (key === "s" && d.modules.includes("claws")) v *= 1.28;
  if (key === "s" && d.modules.includes("sieve")) v *= 1.18;
  if (key === "s" && d.modules.includes("cargo")) v *= 1.12;
  if (key === "e" && d.modules.includes("seam")) v *= 1.32;
  if (key === "f" && d.modules.includes("ghost")) v *= 1.4;
  if (d.modules.includes("coil")) v *= 1.22;
  if (d.modules.includes("luck")) v *= 1.06;
  return v;
}

function heatOf(d: Droid, s: GameState) {
  let h = CHASSIS[d.chassis].heat;
  if (d.modules.includes("quiet")) h *= 0.68;
  if (d.modules.includes("loop")) h *= 0.72;
  if (d.modules.includes("coil")) h *= 1.35;
  if (s.policies.overtime) h *= 1.3;
  return h;
}

export function lineRates(s: GameState) {
  let c = 0;
  let scrap = 0;
  let e = 0;
  let f = 0;
  let heat = 0;
  for (const d of s.droids) {
    if (d.duty !== "floor") continue;
    c += channel(d, s, "c");
    scrap += channel(d, s, "s");
    e += channel(d, s, "e");
    f += channel(d, s, "f");
    heat += heatOf(d, s);
  }
  c *= 1 + 0.06 * s.facilities.desk;
  scrap *= 1 + 0.1 * s.facilities.yard;
  e *= 1 + 0.12 * s.facilities.forge;
  f *= 1 + 0.12 * s.facilities.lab;
  const reactor = 1 + 0.04 * s.facilities.reactor;
  c *= reactor;
  scrap *= reactor;
  e *= reactor;
  f *= reactor;
  const arch = 1 + 0.04 * s.archive;
  c *= arch;
  scrap *= arch;
  e *= arch;
  f *= arch;
  heat += 0.04 * s.facilities.reactor;
  return { c, s: scrap, e, f, heat };
}

export function wageOf(d: Droid, s: GameState) {
  let w = CHASSIS[d.chassis].wage;
  if (s.policies.wages === "stingy") w *= 0.68;
  if (s.policies.wages === "generous") w *= 1.42;
  if (s.policies.union && knows(s, "union")) w *= 1.18;
  if (knows(s, "wage")) w *= 0.92;
  if (d.modules.includes("chip")) w *= 0.72;
  return w;
}

export function wageRate(s: GameState) {
  return s.droids.reduce((sum, d) => (d.duty === "down" ? sum : sum + wageOf(d, s)), 0);
}

function wearMult(d: Droid, s: GameState) {
  let w = 1;
  if (s.policies.overtime) w *= 1.45;
  if (s.policies.safety) w *= 0.6;
  if (s.policies.night && knows(s, "night")) w *= 1.22;
  if (d.modules.includes("plating")) w *= 0.68;
  if (d.modules.includes("spare")) w *= 0.75;
  if (d.modules.includes("coil")) w *= 1.45;
  return w;
}

function buildRate(s: GameState) {
  let r = 1 + Math.max(0, s.facilities.berths - 1) * 0.06;
  for (const d of s.droids) {
    if (d.chassis === "rigger" && d.duty === "floor") r += 0.4;
  }
  return r;
}

export function buildSeconds(s: GameState, id: ChassisId) {
  return CHASSIS[id].build / buildRate(s);
}

function ownedChassis(s: GameState, id: ChassisId) {
  const queued = s.queue?.chassis === id ? 1 : 0;
  return s.droids.filter((d) => d.chassis === id).length + queued;
}

function detach(s: GameState, droidId: string) {
  for (const job of s.jobs) {
    if (!job.assigned.includes(droidId)) continue;
    job.assigned = job.assigned.filter((id) => id !== droidId);
    if (job.assigned.length === 0 && job.status === "run") job.status = "open";
  }
}

function findDroid(s: GameState, id: string) {
  return s.droids.find((d) => d.id === id) ?? null;
}

function nameFor(s: GameState) {
  const used = new Set(s.droids.map((d) => d.name));
  const free = NAMES.filter((n) => !used.has(n));
  if (free.length) return free[Math.floor(nextRand(s) * free.length)]!;
  return `Frame ${s.serial}`;
}

function pushDroid(s: GameState, chassis: ChassisId, name?: string) {
  const d: Droid = {
    id: `d${s.serial++}`,
    name: name ?? nameFor(s),
    chassis,
    tier: 1,
    condition: 100,
    spirit: 70,
    modules: [],
    duty: "floor",
    jobId: null,
  };
  s.droids.push(d);
  return d;
}

function scrapInto(s: GameState, id: string) {
  const d = findDroid(s, id);
  if (!d) return;
  const cost = droidCost(d.chassis, 0);
  s.credits += Math.round(cost.c * 0.35);
  s.scrap += Math.round(cost.s * 0.5) + 4;
  detach(s, id);
  s.droids = s.droids.filter((x) => x.id !== id);
  s.stats.scrapped += 1;
  log(s, `${d.name} was broken down for parts.`);
}

function successChance(s: GameState, job: Job, covered: boolean) {
  let p = 0.84 - job.risk;
  p += s.facilities.gate * 0.04;
  if (s.policies.safety) p += 0.06;
  if (knows(s, "sure")) p += 0.05;
  if (covered) p += 0.04;
  if (s.heat > 78) p -= 0.1;
  let sentries = 0;
  for (const id of job.assigned) {
    const d = findDroid(s, id);
    if (!d) continue;
    if (d.chassis === "sentry") sentries += 1;
    if (d.modules.includes("optics")) p += 0.06;
    if (d.modules.includes("charm")) p += 0.05;
    if (d.modules.includes("luck")) p += 0.04;
    if (d.modules.includes("ghost")) p -= 0.06;
    p += (d.condition - 50) / 400;
  }
  p += Math.min(0.15, sentries * 0.05);
  const floorS = s.droids.filter((d) => d.chassis === "sentry" && d.duty === "floor").length;
  p += Math.min(0.1, floorS * 0.03);
  return clamp(p, 0.08, 0.97);
}

function resolveJob(s: GameState, job: Job, covered: boolean) {
  const ok = nextRand(s) < successChance(s, job, covered);
  let mult = 1 + s.facilities.desk * 0.05;
  if (s.policies.bids && knows(s, "bids")) mult *= 1.15;
  for (const id of job.assigned) {
    const d = findDroid(s, id);
    if (d?.chassis === "envoy") mult += 0.12;
  }
  if (!ok) mult *= covered ? 0.55 + 0.08 * s.facilities.cover : 0.32;
  s.credits += job.pay.c * mult;
  s.scrap += job.pay.s * mult;
  s.cells += job.pay.e * mult;
  s.firmware += job.pay.f * mult;
  s.stats.earned += job.pay.c * mult;
  if (ok) {
    s.stats.jobs += 1;
    s.objectives.job = true;
    s.reputation = clamp(s.reputation + 1.4, 0, 100);
    log(s, `${job.title} paid. ${job.client} is satisfied.`);
  } else {
    s.stats.fails += 1;
    s.reputation = clamp(s.reputation - 2, 0, 100);
    log(s, `${job.title} failed. ${job.client} paid a fraction.`);
  }
  for (const id of job.assigned) {
    const d = findDroid(s, id);
    if (!d) continue;
    d.condition = Math.max(0, d.condition - (ok ? 5 : 16));
    d.jobId = null;
    if (d.condition <= 0) {
      d.condition = 0;
      d.duty = "down";
      log(s, `${d.name} seized on ${job.title}.`);
    } else {
      d.duty = "floor";
    }
  }
  s.jobs = s.jobs.filter((j) => j.id !== job.id);
}

function finishBuild(s: GameState) {
  if (!s.queue) return;
  if (s.droids.length >= capacity(s)) return;
  const chassis = s.queue.chassis;
  const d = pushDroid(s, chassis);
  s.queue = null;
  s.stats.built += 1;
  s.objectives.build = true;
  log(s, `${d.name} came off the berth. ${CHASSIS[chassis].name}.`);
}

function watch(s: GameState) {
  const worth = netWorth(s);
  if (worth > s.stats.peak) s.stats.peak = worth;
  if (s.stats.built >= 1) award(s, "first-frame", "First frame left the berth.");
  if (s.droids.length >= 6) award(s, "crew-6", "Six frames on the books.");
  if (s.droids.length >= 12) award(s, "crew-12", "A full yard. Twelve frames.");
  if (s.stats.jobs >= 1) award(s, "job-1", "First contract closed.");
  if (s.stats.jobs >= 10) award(s, "job-10", "Ten contracts closed.");
  if (s.stats.jobs >= 25) award(s, "job-25", "Twenty-five contracts. The dock knows your name.");
  if (s.reputation >= 50) award(s, "rep-50", "Reputation is holding at 50.");
  if (s.reputation >= 90) award(s, "rep-90", "The pier speaks well of you.");
  if (s.research.length >= 1) award(s, "lab-1", "The lab finished its first note.");
  if (s.research.length >= RESEARCH_IDS.length) award(s, "lab-all", "The archive is complete.");
  if (worth >= 1000) award(s, "worth-1k", "The yard is worth a thousand.");
  if (worth >= 10000) award(s, "worth-10k", "Five figures. The clerks noticed.");
  if (worth >= 50000) award(s, "worth-50k", "A serious yard.");
  if (s.stats.wiredOut > 0) award(s, "wire-out", "You paid another yard.");
  if (s.stats.wiredIn > 0) award(s, "wire-in", "A wire landed from outside.");
  if (s.archive >= 1) award(s, "archive-1", "The yard was reforged.");
  if (s.droids.some((d) => d.chassis === "prime")) award(s, "prime", "A Prime walks the floor.");
  if (s.heat >= 90) award(s, "heat-90", "The stacks nearly cooked.");
  const fac = FACILITY_IDS.reduce((sum, id) => sum + s.facilities[id], 0);
  if (fac > 1 || s.facilities.berths > 1) s.objectives.works = true;
  const bucket = Math.floor(s.tick / 12);
  if (bucket !== s.bucket) {
    s.bucket = bucket;
    s.history.push({ t: Math.floor(s.tick), worth: Math.round(worth) });
    if (s.history.length > 90) s.history.shift();
  }
}

function mutate(s: GameState, dt: number, mode: "live" | "away") {
  if (dt <= 0) return;
  const rates = lineRates(s);
  s.credits += rates.c * dt;
  s.scrap += rates.s * dt;
  s.cells += rates.e * dt;
  s.firmware += rates.f * dt;
  s.stats.earned += rates.c * dt;

  const dues = s.droids.filter((d) => d.duty !== "down");
  const wageDue = dues.reduce((sum, d) => sum + wageOf(d, s) * dt, 0);
  const paid = s.credits >= wageDue;
  if (paid) {
    s.credits -= wageDue;
    s.stats.wages += wageDue;
  }
  const aim = s.policies.wages === "generous" ? 86 : s.policies.wages === "stingy" ? 46 : 68;
  for (const d of dues) {
    if (paid) d.spirit += (aim - d.spirit) * Math.min(1, dt * 0.04);
    else d.spirit = Math.max(0, d.spirit - 3 * dt);
    d.spirit = clamp(d.spirit, 0, 100);
  }

  let target = 58 + s.facilities.canteen * 6;
  if (s.policies.wages === "generous") target += 12;
  if (s.policies.wages === "stingy") target -= 14;
  if (s.policies.union && knows(s, "union")) target += 8;
  if (s.heat > 70) target -= 12;
  if (s.policies.night && knows(s, "night")) target -= 4;
  if (!paid && dues.length) target -= 16;
  s.morale = clamp(s.morale + (target - s.morale) * Math.min(1, dt * 0.04), 0, 100);

  let rep = 0;
  for (const d of s.droids) {
    if (d.chassis === "envoy" && d.duty === "floor") rep += 0.012;
  }
  s.reputation = clamp(s.reputation + rep * dt, 0, 100);

  if (s.policies.pr) {
    const cost = 0.4 * dt;
    if (s.credits >= cost) {
      s.credits -= cost;
      s.reputation = clamp(s.reputation + 0.02 * dt * (1 + s.facilities.desk * 0.25), 0, 100);
    }
  }

  let covered = false;
  if (s.policies.cover && s.facilities.cover > 0) {
    const cost = 0.16 * dt;
    if (s.credits >= cost) {
      s.credits -= cost;
      covered = true;
    }
  }

  if (s.policies.sellCells && s.cells > 80) {
    const n = Math.min(s.cells - 80, 1.5 * dt);
    s.cells -= n;
    s.credits += n * (1 + 0.08 * Math.sin(s.tick / 48 + (s.seed % 7))) * 5;
  }

  const cool = (0.09 + 0.11 * s.facilities.stacks) * dt;
  s.heat = clamp(s.heat + rates.heat * dt - cool, 0, 100);

  const seized: string[] = [];
  for (const d of s.droids) {
    if (d.duty === "down") continue;
    if (d.duty === "repair") {
      const scrapUse = 0.45 * dt;
      if (s.scrap >= scrapUse) {
        s.scrap -= scrapUse;
        const help = s.droids.some((m) => m.chassis === "mender" && m.duty === "floor") ? 1.45 : 1;
        d.condition = Math.min(100, d.condition + 9 * help * dt);
        if (d.condition >= 100) {
          d.condition = 100;
          d.duty = "floor";
        }
      }
      continue;
    }
    const wear = CHASSIS[d.chassis].wear * wearMult(d, s) * dt * (d.duty === "job" ? 0.55 : 1);
    d.condition -= wear;
    if (d.condition <= 0) {
      d.condition = 0;
      d.duty = "down";
      d.jobId = null;
      seized.push(d.id);
    }
  }
  for (const id of seized) {
    detach(s, id);
    const d = findDroid(s, id);
    if (!d) continue;
    log(s, `${d.name} seized on the line.`);
    if (s.policies.scrapDown) scrapInto(s, id);
  }

  for (const m of s.droids) {
    if (m.duty !== "floor") continue;
    let heal = 0;
    if (m.chassis === "mender") heal += 2.4;
    if (m.modules.includes("beacon")) heal += m.chassis === "mender" ? 1.2 : 0.7;
    if (heal <= 0) continue;
    let worst: Droid | null = null;
    for (const d of s.droids) {
      if (d.id === m.id || d.condition >= 100) continue;
      if (!worst || d.condition < worst.condition) worst = d;
    }
    if (worst && worst.duty !== "down") worst.condition = Math.min(100, worst.condition + heal * dt);
  }

  if (s.queue) {
    s.queue.left -= dt * buildRate(s);
    if (s.queue.left <= 0) {
      if (s.droids.length >= capacity(s)) s.queue.left = 0;
      else finishBuild(s);
    }
  }

  if (s.researching) {
    const spec = RESEARCH[s.researching];
    const have = s.labProgress[s.researching] ?? 0;
    const room = Math.max(0, spec.cost - have);
    const drain = Math.min(s.firmware, room, 0.22 * (1 + s.facilities.lab) * dt);
    s.firmware -= drain;
    s.labProgress[s.researching] = have + drain;
    if ((s.labProgress[s.researching] ?? 0) >= spec.cost - 1e-6) completeResearch(s, s.researching);
  }

  const finished: Job[] = [];
  for (const job of s.jobs) {
    if (job.status !== "run") continue;
    let power = 0;
    for (const id of job.assigned) {
      const d = findDroid(s, id);
      if (!d || d.duty !== "job") continue;
      const match = job.prefer.includes(d.chassis) ? 1 : 0.62;
      const cond = 0.35 + 0.65 * (d.condition / 100);
      const spirit = 0.75 + 0.25 * (d.spirit / 100);
      power += match * cond * spirit;
    }
    job.progress += power * dt;
    if (job.progress >= job.seconds) finished.push(job);
  }
  for (const job of finished) resolveJob(s, job, covered);

  s.jobRefresh -= dt;
  if (s.jobRefresh <= 0) {
    const cap = 3 + s.facilities.dock;
    if (s.jobs.length < cap) s.jobs.push(makeJob(s));
    s.jobRefresh = 16;
  }

  if (mode === "live") {
    s.eventIn -= dt;
    if (!s.event && s.eventIn <= 0) {
      s.event = rollEvent(s);
      s.eventIn = 80 + nextRand(s) * 45;
    }
  }

  if (s.policies.autoRepair) {
    for (const d of s.droids) {
      if (d.duty === "floor" && d.condition < s.policies.repairAt) d.duty = "repair";
    }
  }
  if (s.policies.autoAssign) autoAssign(s);

  s.tick += dt;
  s.credits = clamp(s.credits, 0, 1e9);
  s.scrap = clamp(s.scrap, 0, 1e9);
  s.cells = clamp(s.cells, 0, 1e9);
  s.firmware = clamp(s.firmware, 0, 1e9);
  watch(s);
}

function autoAssign(s: GameState) {
  for (const job of s.jobs) {
    if (s.reputation < job.repNeed) continue;
    if (job.status === "open" || job.assigned.length < job.slots) {
      while (job.assigned.length < job.slots) {
        const idle = s.droids.filter((d) => d.duty === "floor");
        if (!idle.length) return;
        idle.sort((a, b) => jobScore(b, job) - jobScore(a, job));
        const d = idle[0]!;
        d.duty = "job";
        d.jobId = job.id;
        job.assigned.push(d.id);
        job.status = "run";
      }
    }
  }
}

function jobScore(d: Droid, job: Job) {
  return (job.prefer.includes(d.chassis) ? 2 : 0) + d.condition / 100 + d.tier * 0.2;
}

function completeResearch(s: GameState, id: ResearchId) {
  if (s.research.includes(id)) return;
  s.research = [...s.research, id];
  s.labProgress[id] = RESEARCH[id].cost;
  if (s.researching === id) s.researching = null;
  log(s, `Lab note filed: ${RESEARCH[id].name}.`);
}

export function cloneState(s: GameState): GameState {
  return {
    ...s,
    facilities: { ...s.facilities },
    research: s.research.slice(),
    labProgress: { ...s.labProgress },
    droids: s.droids.map((d) => ({ ...d, modules: d.modules.slice() })),
    locker: s.locker.slice(),
    queue: s.queue ? { ...s.queue } : null,
    jobs: s.jobs.map((j) => ({
      ...j,
      pay: { ...j.pay },
      prefer: j.prefer.slice(),
      assigned: j.assigned.slice(),
    })),
    event: s.event
      ? {
          ...s.event,
          choices: s.event.choices.map((c) => ({ ...c, need: c.need ? { ...c.need } : undefined })),
        }
      : null,
    policies: { ...s.policies },
    log: s.log.slice(),
    milestones: s.milestones.slice(),
    redeemed: s.redeemed.slice(),
    stats: { ...s.stats },
    objectives: { ...s.objectives },
    history: s.history.slice(),
    offlineNote: s.offlineNote ? { ...s.offlineNote } : null,
    lastWire: s.lastWire ? { ...s.lastWire } : null,
  };
}

export function step(prev: GameState, dt: number, mode: "live" | "away" = "live") {
  const s = cloneState(prev);
  mutate(s, Math.min(dt, 1), mode);
  return s;
}

export function advance(prev: GameState, seconds: number, mode: "live" | "away") {
  const s = cloneState(prev);
  let left = Math.max(0, seconds);
  while (left > 0) {
    const dt = Math.min(1, left);
    mutate(s, dt, mode);
    left -= dt;
  }
  return s;
}

function act(prev: GameState, fn: (s: GameState) => void) {
  const s = cloneState(prev);
  fn(s);
  s.credits = clamp(s.credits, 0, 1e9);
  s.scrap = clamp(s.scrap, 0, 1e9);
  s.cells = clamp(s.cells, 0, 1e9);
  s.firmware = clamp(s.firmware, 0, 1e9);
  return s;
}

export function createGame(seed: number, company = "Helix Yard"): GameState {
  const facilities = Object.fromEntries(FACILITY_IDS.map((id) => [id, 0])) as Record<FacilityId, number>;
  facilities.berths = 1;
  const policies: Policies = {
    autoAssign: false,
    overtime: false,
    safety: false,
    night: false,
    bids: false,
    autoRepair: true,
    repairAt: 30,
    scrapDown: false,
    sellCells: false,
    pr: false,
    union: false,
    cover: false,
    wages: "fair",
    focus: "balanced",
  };
  const s: GameState = {
    version: 1,
    company,
    seed: seed >>> 0 || 1,
    rng: (seed >>> 0) || 1,
    serial: 1,
    seenIntro: false,
    credits: 480,
    scrap: 90,
    cells: 20,
    firmware: 2,
    heat: 12,
    morale: 72,
    reputation: 18,
    archive: 0,
    tick: 0,
    bucket: 0,
    speed: 1,
    sound: true,
    facilities,
    research: [],
    labProgress: {},
    researching: null,
    droids: [],
    locker: ["plating"],
    queue: null,
    jobs: [],
    jobRefresh: 22,
    event: null,
    eventIn: 55,
    policies,
    log: [],
    milestones: [],
    redeemed: [],
    vouchersMinted: 0,
    lastWire: null,
    goalsDismissed: false,
    lesson: 0,
    objectives: { build: false, job: false, works: false },
    stats: {
      earned: 0,
      wages: 0,
      wiredOut: 0,
      wiredIn: 0,
      bonuses: 0,
      built: 0,
      scrapped: 0,
      jobs: 0,
      fails: 0,
      events: 0,
      peak: 0,
    },
    history: [],
    offlineNote: null,
    lastWall: Date.now(),
  };
  pushDroid(s, "scrapper", "Rivet");
  pushDroid(s, "courier", "Flick");
  s.jobs = [makeJob(s), makeJob(s), makeJob(s)];
  s.history = [{ t: 0, worth: Math.round(netWorth(s)) }];
  s.stats.peak = netWorth(s);
  log(s, "The yard is yours. Rivet and Flick are already on the clock.");
  return s;
}

export function openYard(prev: GameState, company: string) {
  return act(prev, (s) => {
    const name = company.trim().slice(0, 24);
    if (name) s.company = name;
    s.seenIntro = true;
  });
}

export function setSpeed(prev: GameState, speed: 0 | 1 | 3) {
  return act(prev, (s) => {
    s.speed = speed;
  });
}

export function toggleSound(prev: GameState) {
  return act(prev, (s) => {
    s.sound = !s.sound;
  });
}

export function dismissOffline(prev: GameState) {
  return act(prev, (s) => {
    s.offlineNote = null;
  });
}

export function dismissGoals(prev: GameState) {
  return act(prev, (s) => {
    s.goalsDismissed = true;
  });
}

export function setLesson(prev: GameState, lesson: number) {
  return act(prev, (s) => {
    const next = Math.floor(lesson);
    s.lesson = next < 0 || next > 5 ? -1 : next;
  });
}

export function clearWire(prev: GameState) {
  return act(prev, (s) => {
    s.lastWire = null;
  });
}

export function renameCompany(prev: GameState, company: string) {
  return act(prev, (s) => {
    const name = company.trim().slice(0, 24);
    if (name) s.company = name;
  });
}

export function chooseEvent(prev: GameState, index: number) {
  return act(prev, (s) => {
    const ev = s.event;
    if (!ev) return;
    const choice = ev.choices[index];
    if (!choice || !canAfford(s, choice.need)) return;
    spend(s, choice.need);
    applyEffect(s, choice.effect);
    s.event = null;
    s.stats.events += 1;
  });
}

function applyEffect(s: GameState, effect: string) {
  if (effect === "inspectPay") {
    s.reputation = clamp(s.reputation + 8, 0, 100);
    log(s, "The clerk left happy.");
  } else if (effect === "inspectRefuse") {
    s.reputation = clamp(s.reputation - 6, 0, 100);
    s.heat = clamp(s.heat + 10, 0, 100);
    log(s, "The clerk left a mark in the book.");
  } else if (effect === "glutSell") {
    const n = Math.min(40, s.scrap);
    s.scrap -= n;
    s.credits += n * 3.2;
    log(s, `Sold ${Math.floor(n)} scrap into the glut.`);
  } else if (effect === "glutKeep") {
    s.scrap += 25;
    log(s, "The heap grew by 25 scrap.");
  } else if (effect === "brownout") {
    s.heat = clamp(s.heat - 30, 0, 100);
    s.morale = clamp(s.morale - 6, 0, 100);
    for (const d of s.droids) d.spirit = clamp(d.spirit - 4, 0, 100);
    log(s, "The shift idled. The stacks cooled.");
  } else if (effect === "burnCells") {
    s.heat = clamp(s.heat - 12, 0, 100);
    s.credits += 50;
    log(s, "Cells burned. The invoices kept moving.");
  } else if (effect === "rivalSteal") {
    s.reputation = clamp(s.reputation - 4, 0, 100);
    const job = makeJob(s);
    job.pay.c = Math.round(job.pay.c * 1.85);
    job.risk = Math.min(0.55, job.risk + 0.08);
    s.jobs.push(job);
    log(s, "You took the client. A richer job is on the board.");
  } else if (effect === "rivalIgnore") {
    s.reputation = clamp(s.reputation + 1.5, 0, 100);
    log(s, "You let the rival have it.");
  } else if (effect === "pressPay") {
    s.reputation = clamp(s.reputation + 7, 0, 100);
    log(s, "The broadsheet was kind.");
  } else if (effect === "pressLie") {
    s.credits += 120;
    s.heat = clamp(s.heat + 12, 0, 100);
    s.reputation = clamp(s.reputation - 3, 0, 100);
    log(s, "The quote ran. The yard ran hotter.");
  } else if (effect === "walkoutPay") {
    s.morale = clamp(s.morale + 14, 0, 100);
    for (const d of s.droids) d.spirit = clamp(d.spirit + 8, 0, 100);
    log(s, "The bonus landed. The line is quiet.");
  } else if (effect === "walkoutNo") {
    s.morale = clamp(s.morale - 16, 0, 100);
    for (const d of s.droids) d.spirit = clamp(d.spirit - 10, 0, 100);
    log(s, "The crew went back, sullen.");
  } else if (effect === "sisterWire") {
    const id = freshId(s);
    const code = makePaycode(150, s.company, "Sister yard", id);
    s.lastWire = { code, amount: 150, note: "Sister yard", to: "Sister yard" };
    s.stats.wiredOut += 150;
    s.reputation = clamp(s.reputation + 4, 0, 100);
    log(s, "A 150 paycode is waiting on the Pay desk.");
  } else if (effect === "sisterNo") {
    s.reputation = clamp(s.reputation - 1, 0, 100);
    log(s, "You kept the credits.");
  } else if (effect === "rareCore") {
    s.firmware += 6;
    log(s, "The core cracked. 6 firmware.");
  }
}

export function startBuild(prev: GameState, chassis: ChassisId) {
  return act(prev, (s) => {
    if (!chassisOpen(s, chassis) || s.queue) return;
    if (s.droids.length >= capacity(s)) return;
    const cost = droidCost(chassis, ownedChassis(s, chassis));
    if (!canAfford(s, cost)) return;
    spend(s, cost);
    const total = buildSeconds(s, chassis);
    s.queue = { chassis, left: total, total };
    log(s, `Berth started a ${CHASSIS[chassis].name}.`);
  });
}

export function rushBuild(prev: GameState) {
  return act(prev, (s) => {
    if (!s.queue) return;
    const cost = Math.max(8, Math.ceil(s.queue.left * 8));
    if (s.credits < cost) return;
    if (s.droids.length >= capacity(s)) return;
    s.credits -= cost;
    s.queue.left = 0;
    finishBuild(s);
  });
}

export function cancelBuild(prev: GameState) {
  return act(prev, (s) => {
    if (!s.queue) return;
    const cost = droidCost(s.queue.chassis, Math.max(0, ownedChassis(s, s.queue.chassis) - 1));
    s.credits += Math.round(cost.c * 0.7);
    s.scrap += Math.round(cost.s * 0.7);
    s.cells += Math.round(cost.e * 0.7);
    s.firmware += Math.round(cost.f * 0.7);
    log(s, "Build cancelled. Most of the cost came back.");
    s.queue = null;
  });
}

export function patchFrame(prev: GameState, id: string) {
  return act(prev, (s) => {
    const d = findDroid(s, id);
    if (!d || s.scrap < 8 || d.condition >= 100) return;
    s.scrap -= 8;
    d.condition = Math.min(100, d.condition + 30);
    if (d.duty === "down") d.duty = "floor";
    log(s, `${d.name} was patched.`);
  });
}

export function setRepair(prev: GameState, id: string, repair: boolean) {
  return act(prev, (s) => {
    const d = findDroid(s, id);
    if (!d || d.duty === "job") return;
    if (repair) d.duty = "repair";
    else if (d.duty !== "down") d.duty = "floor";
  });
}

export function scrapDroid(prev: GameState, id: string) {
  return act(prev, (s) => scrapInto(s, id));
}

export function promoteDroid(prev: GameState, id: string) {
  return act(prev, (s) => {
    const d = findDroid(s, id);
    if (!d || d.tier >= 5) return;
    const spec = CHASSIS[d.chassis];
    const cost = { c: Math.round(spec.cost.c * d.tier * 1.8), s: Math.round(spec.cost.s * d.tier), e: 0, f: 0 };
    if (!canAfford(s, cost)) return;
    spend(s, cost);
    d.tier += 1;
    log(s, `${d.name} is now tier ${d.tier}.`);
  });
}

export function renameDroid(prev: GameState, id: string, name: string) {
  return act(prev, (s) => {
    const d = findDroid(s, id);
    if (!d) return;
    const next = name.trim().slice(0, 16);
    if (next) d.name = next;
  });
}

export function buyAndFit(prev: GameState, droidId: string, moduleId: ModuleId) {
  return act(prev, (s) => {
    const d = findDroid(s, droidId);
    if (!d || !moduleOpen(s, moduleId) || d.modules.includes(moduleId)) return;
    if (d.modules.length >= moduleSlots(d)) return;
    const cost = MODULES[moduleId].cost;
    if (!canAfford(s, cost)) return;
    spend(s, cost);
    d.modules.push(moduleId);
    log(s, `${d.name} fitted ${MODULES[moduleId].name}.`);
  });
}

export function fitFromLocker(prev: GameState, droidId: string, index: number) {
  return act(prev, (s) => {
    const d = findDroid(s, droidId);
    const moduleId = s.locker[index];
    if (!d || !moduleId || d.modules.includes(moduleId)) return;
    if (d.modules.length >= moduleSlots(d)) return;
    s.locker.splice(index, 1);
    d.modules.push(moduleId);
    log(s, `${d.name} fitted ${MODULES[moduleId].name} from the locker.`);
  });
}

export function unequip(prev: GameState, droidId: string, moduleId: ModuleId) {
  return act(prev, (s) => {
    const d = findDroid(s, droidId);
    if (!d || !d.modules.includes(moduleId)) return;
    d.modules = d.modules.filter((id) => id !== moduleId);
    s.locker.push(moduleId);
  });
}

export function buyBlack(prev: GameState, moduleId: ModuleId) {
  return act(prev, (s) => {
    const row = blackStock(s).find((item) => item.id === moduleId);
    if (!row || s.credits < row.price) return;
    s.credits -= row.price;
    s.locker.push(moduleId);
    log(s, `${MODULES[moduleId].name} is in the locker.`);
  });
}

export function sellLocker(prev: GameState, index: number) {
  return act(prev, (s) => {
    const moduleId = s.locker[index];
    if (!moduleId) return;
    s.locker.splice(index, 1);
    s.credits += Math.round(MODULES[moduleId].cost.c * 0.4);
  });
}

export function assignJob(prev: GameState, jobId: string, droidId: string) {
  return act(prev, (s) => {
    const job = s.jobs.find((j) => j.id === jobId);
    const d = findDroid(s, droidId);
    if (!job || !d || d.duty !== "floor") return;
    if (s.reputation < job.repNeed) return;
    if (job.assigned.length >= job.slots) return;
    d.duty = "job";
    d.jobId = job.id;
    job.assigned.push(d.id);
    job.status = "run";
  });
}

export function unassign(prev: GameState, droidId: string) {
  return act(prev, (s) => {
    const d = findDroid(s, droidId);
    if (!d || d.duty !== "job") return;
    detach(s, droidId);
    d.duty = "floor";
    d.jobId = null;
    s.reputation = clamp(s.reputation - 0.4, 0, 100);
  });
}

export function callDock(prev: GameState) {
  return act(prev, (s) => {
    const cap = 3 + s.facilities.dock;
    if (s.jobs.length >= cap || s.credits < 25) return;
    s.credits -= 25;
    s.jobs.push(makeJob(s));
    log(s, "You called the dock. New work posted.");
  });
}

export function raiseFacility(prev: GameState, id: FacilityId) {
  return act(prev, (s) => {
    const level = s.facilities[id];
    if (level >= FACILITIES[id].max) return;
    const cost = facilityCost(id, level);
    if (!canAfford(s, cost)) return;
    spend(s, cost);
    s.facilities[id] = level + 1;
    s.objectives.works = true;
    log(s, `${FACILITIES[id].name} is now level ${level + 1}.`);
  });
}

export function selectResearch(prev: GameState, id: ResearchId) {
  return act(prev, (s) => {
    if (s.research.includes(id)) return;
    const spec = RESEARCH[id];
    if (!spec.requires.every((req) => s.research.includes(req))) return;
    s.researching = id;
    log(s, `Lab turned to ${spec.name}.`);
  });
}

export function fundResearch(prev: GameState) {
  return act(prev, (s) => {
    if (!s.researching) return;
    const id = s.researching;
    const spec = RESEARCH[id];
    const have = s.labProgress[id] ?? 0;
    const need = Math.max(0, spec.cost - have);
    if (need <= 0) {
      completeResearch(s, id);
      return;
    }
    if (s.firmware < need) return;
    s.firmware -= need;
    s.labProgress[id] = spec.cost;
    completeResearch(s, id);
  });
}

export function patchPolicy<K extends keyof Policies>(prev: GameState, key: K, value: Policies[K]) {
  return act(prev, (s) => {
    if ((key === "night" && !knows(s, "night")) || (key === "bids" && !knows(s, "bids"))) return;
    if (key === "union" && !knows(s, "union")) return;
    s.policies[key] = value;
  });
}

export function trade(prev: GameState, good: "scrap" | "cells" | "firmware", side: "buy" | "sell", qty: number) {
  return act(prev, (s) => {
    const n = Math.max(0, Math.floor(qty));
    if (!n) return;
    const price = quote(s.tick, s.seed, good);
    if (side === "buy") {
      const cost = price.buy * n;
      if (s.credits < cost) return;
      s.credits -= cost;
      if (good === "scrap") s.scrap += n;
      if (good === "cells") s.cells += n;
      if (good === "firmware") s.firmware += n;
    } else {
      const have = good === "scrap" ? s.scrap : good === "cells" ? s.cells : s.firmware;
      if (have < n) return;
      if (good === "scrap") s.scrap -= n;
      if (good === "cells") s.cells -= n;
      if (good === "firmware") s.firmware -= n;
      s.credits += price.sell * n;
    }
  });
}

export function payBonus(prev: GameState) {
  return act(prev, (s) => {
    const cost = 40 + 15 * s.droids.length;
    if (s.credits < cost || s.droids.length === 0) return;
    s.credits -= cost;
    s.stats.bonuses += cost;
    s.morale = clamp(s.morale + 8, 0, 100);
    for (const d of s.droids) d.spirit = clamp(d.spirit + 10, 0, 100);
    log(s, `Bonus paid. ${cost} credits left the desk.`);
  });
}

export function mintWire(prev: GameState, amount: number, note: string) {
  return act(prev, (s) => {
    const cap = wireCap(s.facilities.wire);
    const n = Math.floor(amount);
    if (n < 25 || n > cap || s.credits < n) return;
    s.credits -= n;
    s.stats.wiredOut += n;
    const id = freshId(s);
    const clean = note.trim().slice(0, 48);
    const code = makePaycode(n, s.company, clean, id);
    s.redeemed = [...s.redeemed, id].slice(-200);
    s.lastWire = { code, amount: n, note: clean, to: "Friend" };
    log(s, `Paycode minted for ${n} credits.`);
  });
}

export function redeemWire(prev: GameState, id: string, credits: number, from: string, note: string) {
  return act(prev, (s) => {
    if (s.redeemed.includes(id)) return;
    const n = Math.round(credits);
    if (n < 1 || n > 100000) return;
    s.redeemed = [...s.redeemed, id].slice(-200);
    s.credits += n;
    s.stats.wiredIn += n;
    const who = from.trim().slice(0, 24) || "A yard";
    const extra = note.trim() ? ` ${note.trim().slice(0, 48)}` : "";
    log(s, `Wire from ${who} landed: ${n} credits.${extra}`);
  });
}

export function reforge(prev: GameState) {
  if (netWorth(prev) < reforgeAt(prev.archive)) return prev;
  const next = createGame((prev.seed ^ ((prev.archive + 1) * 0x9e3779b9)) >>> 0, prev.company);
  next.archive = prev.archive + 1;
  next.research = prev.research.slice();
  next.labProgress = { ...prev.labProgress };
  next.redeemed = prev.redeemed.slice();
  next.stats = { ...prev.stats };
  next.milestones = prev.milestones.filter((id) => id !== "archive-1");
  next.seenIntro = true;
  next.sound = prev.sound;
  next.policies = { ...prev.policies };
  next.credits = 480 + next.archive * 220;
  next.scrap = 90 + next.archive * 40;
  next.cells = 20 + next.archive * 8;
  next.firmware = 2 + next.archive * 2;
  next.reputation = 22;
  next.morale = 78;
  next.heat = 10;
  next.goalsDismissed = true;
  next.lesson = -1;
  next.vouchersMinted = prev.vouchersMinted;
  next.history = [{ t: 0, worth: Math.round(netWorth(next)) }];
  next.stats.peak = Math.max(next.stats.peak, netWorth(next));
  log(next, `Reforged. Archive ${next.archive}. The line is 4% stronger, permanently.`);
  return next;
}

export function blackRows(s: GameState) {
  return blackStock(s);
}
