import { chime } from "./audio";
import { FACILITIES, RESEARCH } from "./catalog";
import {
  advance,
  createGame,
  redeemWire,
  reforge,
  step,
} from "./sim";
import {
  CHASSIS_IDS,
  FACILITY_IDS,
  MODULE_IDS,
  RESEARCH_IDS,
  type ChassisId,
  type Droid,
  type Duty,
  type FacilityId,
  type GameState,
  type Job,
  type ModuleId,
  type Policies,
  type ResearchId,
} from "./types";
import { makeRaceCode, makeYardCode, parseParcel } from "./wire";

const KEY = "droid-tycoon-v1";
const BAK = "droid-tycoon-backup";

const SERVER_STATE = createGame(1, "Helix Yard");

let state: GameState = SERVER_STATE;
let booted = false;
let dirty = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getGame() {
  return state;
}

export function getServerGame() {
  return SERVER_STATE;
}

function num(v: unknown, fallback: number, min = 0, max = 1e9) {
  return typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

function isChassis(v: unknown): v is ChassisId {
  return typeof v === "string" && (CHASSIS_IDS as readonly string[]).includes(v);
}
function isModule(v: unknown): v is ModuleId {
  return typeof v === "string" && (MODULE_IDS as readonly string[]).includes(v);
}
function isResearch(v: unknown): v is ResearchId {
  return typeof v === "string" && (RESEARCH_IDS as readonly string[]).includes(v);
}
function isDuty(v: unknown): v is Duty {
  return v === "floor" || v === "job" || v === "repair" || v === "down";
}

export function sanitize(raw: unknown): GameState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<GameState>;
  if (r.version !== 1 || typeof r.seed !== "number" || !Number.isFinite(r.seed)) return null;
  const company = typeof r.company === "string" && r.company.trim() ? r.company.trim().slice(0, 24) : "Helix Yard";
  const s = createGame(r.seed >>> 0 || 1, company);
  s.rng = num(r.rng, s.rng, 1, 2 ** 32 - 1);
  s.serial = Math.floor(num(r.serial, s.serial, 1, 1e9));
  s.seenIntro = r.seenIntro === true;
  s.credits = num(r.credits, s.credits);
  s.scrap = num(r.scrap, s.scrap);
  s.cells = num(r.cells, s.cells);
  s.firmware = num(r.firmware, s.firmware);
  s.heat = num(r.heat, s.heat, 0, 100);
  s.morale = num(r.morale, s.morale, 0, 100);
  s.reputation = num(r.reputation, s.reputation, 0, 100);
  s.archive = Math.floor(num(r.archive, 0, 0, 99));
  s.tick = num(r.tick, 0);
  s.bucket = Math.floor(num(r.bucket, 0));
  s.speed = r.speed === 0 || r.speed === 3 ? r.speed : 1;
  s.sound = r.sound !== false;
  s.goalsDismissed = r.goalsDismissed === true;
  if (typeof r.lesson === "number" && Number.isFinite(r.lesson)) {
    s.lesson = Math.max(-1, Math.min(5, Math.floor(r.lesson)));
  }
  s.vouchersMinted = Math.floor(num(r.vouchersMinted, 0));
  s.jobRefresh = num(r.jobRefresh, 16, 0, 120);
  s.eventIn = num(r.eventIn, 40, 0, 300);
  s.lastWall = num(r.lastWall, Date.now(), 0, Date.now() + 1000);
  for (const id of FACILITY_IDS) {
    const level = Math.floor(num(r.facilities?.[id], id === "berths" ? 1 : 0, 0, FACILITIES[id].max));
    s.facilities[id] = level;
  }
  if (s.facilities.berths < 1) s.facilities.berths = 1;
  s.research = Array.isArray(r.research) ? r.research.filter(isResearch) : [];
  s.researching = isResearch(r.researching) && !s.research.includes(r.researching) ? r.researching : null;
  s.labProgress = {};
  if (r.labProgress && typeof r.labProgress === "object") {
    for (const id of RESEARCH_IDS) {
      const have = num((r.labProgress as Partial<Record<ResearchId, number>>)[id], 0, 0, RESEARCH[id].cost);
      if (have > 0) s.labProgress[id] = have;
    }
  }
  s.locker = Array.isArray(r.locker) ? r.locker.filter(isModule).slice(0, 40) : [];
  s.droids = [];
  if (Array.isArray(r.droids)) {
    for (const item of r.droids.slice(0, 24)) {
      if (!item || typeof item !== "object") continue;
      const d = item as Partial<Droid>;
      if (!isChassis(d.chassis) || typeof d.id !== "string") continue;
      s.droids.push({
        id: d.id.slice(0, 24),
        name: typeof d.name === "string" && d.name.trim() ? d.name.trim().slice(0, 16) : "Frame",
        chassis: d.chassis,
        tier: Math.floor(num(d.tier, 1, 1, 5)),
        condition: num(d.condition, 100, 0, 100),
        spirit: num(d.spirit, 70, 0, 100),
        modules: Array.isArray(d.modules) ? d.modules.filter(isModule).slice(0, 3) : [],
        duty: isDuty(d.duty) ? d.duty : "floor",
        jobId: typeof d.jobId === "string" ? d.jobId : null,
      });
    }
  }
  s.jobs = [];
  if (Array.isArray(r.jobs)) {
    for (const item of r.jobs.slice(0, 12)) {
      if (!item || typeof item !== "object") continue;
      const j = item as Partial<Job>;
      if (typeof j.id !== "string" || typeof j.title !== "string") continue;
      const prefer = Array.isArray(j.prefer) ? j.prefer.filter(isChassis).slice(0, 2) : [];
      s.jobs.push({
        id: j.id.slice(0, 24),
        title: j.title.slice(0, 40),
        client: typeof j.client === "string" ? j.client.slice(0, 40) : "Client",
        blurb: typeof j.blurb === "string" ? j.blurb.slice(0, 140) : "",
        seconds: num(j.seconds, 40, 10, 240),
        progress: num(j.progress, 0, 0, 240),
        pay: {
          c: num(j.pay?.c, 0),
          s: num(j.pay?.s, 0),
          e: num(j.pay?.e, 0),
          f: num(j.pay?.f, 0),
        },
        risk: num(j.risk, 0.2, 0, 0.8),
        prefer: prefer.length ? prefer : ["scrapper"],
        repNeed: num(j.repNeed, 0, 0, 100),
        slots: Math.floor(num(j.slots, 1, 1, 3)),
        assigned: Array.isArray(j.assigned) ? j.assigned.filter((id) => typeof id === "string").slice(0, 3) : [],
        status: j.status === "run" ? "run" : "open",
      });
    }
  }
  const liveIds = new Set(s.droids.map((d) => d.id));
  for (const job of s.jobs) {
    job.assigned = job.assigned.filter((id) => liveIds.has(id));
    if (job.assigned.length === 0) job.status = "open";
  }
  for (const d of s.droids) {
    if (d.duty === "job" && !s.jobs.some((j) => j.assigned.includes(d.id))) {
      d.duty = "floor";
      d.jobId = null;
    }
  }
  if (r.queue && typeof r.queue === "object" && isChassis(r.queue.chassis)) {
    s.queue = {
      chassis: r.queue.chassis,
      left: num(r.queue.left, 5, 0, 120),
      total: num(r.queue.total, 8, 1, 120),
    };
  } else s.queue = null;
  const defaults = s.policies;
  const p = (r.policies ?? {}) as Partial<Policies>;
  s.policies = {
    autoAssign: p.autoAssign === true,
    overtime: p.overtime === true,
    safety: p.safety === true,
    night: p.night === true && s.research.includes("night"),
    bids: p.bids === true && s.research.includes("bids"),
    autoRepair: p.autoRepair !== false,
    repairAt: [25, 30, 40, 55, 70].includes(Number(p.repairAt)) ? Number(p.repairAt) : defaults.repairAt,
    scrapDown: p.scrapDown === true,
    sellCells: p.sellCells === true,
    pr: p.pr === true,
    union: p.union === true && s.research.includes("union"),
    cover: p.cover === true,
    wages: p.wages === "stingy" || p.wages === "generous" ? p.wages : "fair",
    focus:
      p.focus === "credits" || p.focus === "scrap" || p.focus === "cells" || p.focus === "firmware"
        ? p.focus
        : "balanced",
  };
  s.objectives = {
    build: r.objectives?.build === true || s.stats.built > 0,
    job: r.objectives?.job === true,
    works: r.objectives?.works === true,
  };
  if (r.stats && typeof r.stats === "object") {
    s.stats = {
      earned: num(r.stats.earned, 0),
      wages: num(r.stats.wages, 0),
      wiredOut: num(r.stats.wiredOut, 0),
      wiredIn: num(r.stats.wiredIn, 0),
      bonuses: num(r.stats.bonuses, 0),
      built: num(r.stats.built, 0),
      scrapped: num(r.stats.scrapped, 0),
      jobs: num(r.stats.jobs, 0),
      fails: num(r.stats.fails, 0),
      events: num(r.stats.events, 0),
      peak: num(r.stats.peak, 0),
    };
  }
  s.milestones = Array.isArray(r.milestones) ? r.milestones.filter((id) => typeof id === "string").slice(0, 40) : [];
  s.redeemed = Array.isArray(r.redeemed) ? r.redeemed.filter((id) => typeof id === "string").slice(-200) : [];
  s.log = Array.isArray(r.log)
    ? r.log
        .filter((row) => row && typeof row.text === "string")
        .slice(0, 40)
        .map((row) => ({ t: num(row.t, 0), text: row.text.slice(0, 180) }))
    : s.log;
  s.history = Array.isArray(r.history)
    ? r.history
        .filter((row) => row && typeof row.worth === "number")
        .slice(-90)
        .map((row) => ({ t: num(row.t, 0), worth: num(row.worth, 0) }))
    : s.history;
  if (r.lastWire && typeof r.lastWire.code === "string" && typeof r.lastWire.amount === "number") {
    s.lastWire = {
      code: r.lastWire.code.slice(0, 8000),
      amount: num(r.lastWire.amount, 0),
      note: typeof r.lastWire.note === "string" ? r.lastWire.note.slice(0, 48) : "",
      to: typeof r.lastWire.to === "string" ? r.lastWire.to.slice(0, 32) : "Friend",
    };
  } else s.lastWire = null;
  s.event = null;
  s.offlineNote = null;
  let maxId = s.serial;
  for (const d of s.droids) {
    const n = Number(d.id.replace(/\D/g, ""));
    if (Number.isFinite(n) && n >= maxId) maxId = n + 1;
  }
  s.serial = maxId;
  return s;
}

function persist() {
  try {
    const prev = localStorage.getItem(KEY);
    if (prev) localStorage.setItem(BAK, prev);
    const blob = JSON.stringify({ ...state, offlineNote: null, lastWall: Date.now() });
    localStorage.setItem(KEY, blob);
  } catch {
    /* private mode or quota */
  }
}

let saveTimer = 0;
function queueSave() {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(persist, 400);
}

let hiddenAt = 0;
function onVisibility() {
  if (document.hidden) {
    hiddenAt = Date.now();
    persist();
    return;
  }
  if (!hiddenAt) return;
  const sec = (Date.now() - hiddenAt) / 1000;
  hiddenAt = 0;
  if (sec > 20 && state.seenIntro && !state.event && !state.offlineNote) {
    const before = { c: state.credits, s: state.scrap, e: state.cells, f: state.firmware };
    const capped = Math.min(7200, sec);
    state = advance(state, capped, "away");
    state.offlineNote = {
      seconds: capped,
      credits: state.credits - before.c,
      scrap: state.scrap - before.s,
      cells: state.cells - before.e,
      firmware: state.firmware - before.f,
    };
    emit();
    persist();
  }
}

export function bootGame() {
  if (booted || typeof window === "undefined") return;
  booted = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) state = createGame(Math.floor(Math.random() * 1e9) + 1);
    else {
      const loaded = sanitize(JSON.parse(raw) as unknown);
      state = loaded ?? createGame(Math.floor(Math.random() * 1e9) + 1);
      const away = Math.max(0, (Date.now() - state.lastWall) / 1000);
      if (loaded && away > 20 && state.seenIntro) {
        const before = { c: state.credits, s: state.scrap, e: state.cells, f: state.firmware };
        const capped = Math.min(7200, away);
        state = advance(state, capped, "away");
        state.offlineNote = {
          seconds: capped,
          credits: state.credits - before.c,
          scrap: state.scrap - before.s,
          cells: state.cells - before.e,
          firmware: state.firmware - before.f,
        };
      }
    }
  } catch {
    state = createGame(Math.floor(Math.random() * 1e9) + 1);
  }
  state.lastWall = Date.now();
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", persist);
  emit();
}

export function commit(next: GameState) {
  const prevBuilt = state.stats.built;
  const prevJobs = state.stats.jobs;
  state = next;
  if (state.sound && (state.stats.built > prevBuilt || state.stats.jobs > prevJobs)) chime();
  dirty = false;
  emit();
  queueSave();
}

export function backupNow() {
  try {
    localStorage.setItem(BAK, JSON.stringify({ ...state, offlineNote: null }));
  } catch {
    /* ignore */
  }
}

export function hasBackup() {
  try {
    return Boolean(localStorage.getItem(BAK));
  } catch {
    return false;
  }
}

export function restoreBackup() {
  try {
    const raw = localStorage.getItem(BAK);
    if (!raw) return "No backup is sitting on this device.";
    const next = sanitize(JSON.parse(raw) as unknown);
    if (!next) return "The backup could not be opened.";
    next.seenIntro = true;
    next.offlineNote = null;
    next.lastWall = Date.now();
    state = next;
    emit();
    persist();
    return null;
  } catch {
    return "The backup could not be opened.";
  }
}

export function yardCode() {
  return makeYardCode({ ...state, offlineNote: null, event: null });
}

export function raceCode() {
  return makeRaceCode(state.seed, state.company);
}

export function applyCode(raw: string): string | null {
  const parcel = parseParcel(raw);
  if (!parcel) return "That code could not be read.";
  if (parcel.k === "pay") {
    if (state.lastWire) {
      const own = parseParcel(state.lastWire.code);
      if (own && own.k === "pay" && own.id === parcel.id) {
        return "That's your outgoing wire. Send the link to a friend.";
      }
    }
    if (state.redeemed.includes(parcel.id)) return "This wire was already received.";
    state = redeemWire(state, parcel.id, parcel.credits, parcel.from ?? "", parcel.note ?? "");
    emit();
    persist();
    return null;
  }
  if (parcel.k === "race") {
    backupNow();
    const company = state.company;
    const sound = state.sound;
    state = createGame(parcel.seed >>> 0 || 1, company);
    state.seenIntro = true;
    state.sound = sound;
    emit();
    persist();
    return null;
  }
  const next = sanitize(parcel.snap);
  if (!next) return "That yard could not be opened.";
  backupNow();
  next.seenIntro = true;
  next.offlineNote = null;
  next.lastWall = Date.now();
  state = next;
  emit();
  persist();
  return null;
}

export function reforgeYard() {
  backupNow();
  state = reforge(state);
  emit();
  persist();
}

let raf = 0;
let last = 0;
let acc = 0;
let sinceEmit = 0;
let sinceSave = 0;

export function startLoop() {
  stopLoop();
  last = performance.now();
  const frame = (now: number) => {
    const wall = Math.min(0.1, (now - last) / 1000);
    last = now;
    const g = state;
    if (g.seenIntro && !g.event && !g.offlineNote && g.speed > 0) {
      acc += wall * g.speed;
      let guard = 0;
      while (acc >= 0.1 && guard < 6) {
        const prevBuilt = state.stats.built;
        const prevJobs = state.stats.jobs;
        state = step(state, 0.1, "live");
        acc -= 0.1;
        guard += 1;
        dirty = true;
        if (state.sound && (state.stats.built > prevBuilt || state.stats.jobs > prevJobs)) chime();
      }
    }
    sinceEmit += wall;
    sinceSave += wall;
    if (dirty && sinceEmit >= 0.2) {
      sinceEmit = 0;
      dirty = false;
      emit();
    }
    if (sinceSave >= 4) {
      sinceSave = 0;
      persist();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return stopLoop;
}

function stopLoop() {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}

export function wipeGame() {
  backupNow();
  state = createGame(Math.floor(Math.random() * 1e9) + 1, "Helix Yard");
  state.seenIntro = false;
  emit();
  persist();
}
