import { useSyncExternalStore, useEffect, useState, lazy, Suspense, type ReactNode } from "react";
import {
  BookOpen,
  ClipboardList,
  Coins,
  Cpu,
  Factory,
  FlaskConical,
  Hammer,
  Package,
  Pause,
  Play,
  Send,
  SlidersHorizontal,
  Store,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { unlockAudio } from "@/game/audio";
import {
  CHASSIS,
  FACILITIES,
  MODULES,
  RESEARCH,
  blackStock,
  droidCost,
  facilityCost,
  quote,
  wireCap,
} from "@/game/catalog";
import { fmt, fmtDuration, fmtSigned, perMin, riskWord } from "@/game/format";
import { LESSONS } from "@/game/lessons";
import {
  assignJob,
  buildSeconds,
  buyAndFit,
  buyBlack,
  callDock,
  canAfford,
  cancelBuild,
  capacity,
  chassisOpen,
  chooseEvent,
  clearWire,
  dismissGoals,
  dismissOffline,
  fitFromLocker,
  fundResearch,
  lineRates,
  mintWire,
  moduleOpen,
  moduleSlots,
  netWorth,
  openYard,
  patchFrame,
  patchPolicy,
  payBonus,
  promoteDroid,
  raiseFacility,
  reforgeAt,
  renameCompany,
  renameDroid,
  rushBuild,
  scrapDroid,
  selectResearch,
  sellLocker,
  setLesson,
  setRepair,
  setSpeed,
  startBuild,
  toggleSound,
  trade,
  unassign,
  unequip,
  wageRate,
} from "@/game/sim";
import {
  applyCode,
  commit,
  getGame,
  getServerGame,
  hasBackup,
  raceCode,
  reforgeYard,
  restoreBackup,
  subscribe,
  wipeGame,
  yardCode,
} from "@/game/store";
import { shareText, parseParcel } from "@/game/wire";
import type { ChassisId, Droid, GameState, ModuleId, Pocket, ResearchId, Tab } from "@/game/types";
import { CHASSIS_IDS, FACILITY_IDS, MODULE_IDS, RESEARCH_IDS } from "@/game/types";
import { cn } from "@/lib/cn";

const WorthChart = lazy(() => import("./worth-chart").then((m) => ({ default: m.WorthChart })));

const MOBILE: { id: Tab | "more"; label: string; icon: typeof Factory }[] = [
  { id: "yard", label: "Yard", icon: Factory },
  { id: "crew", label: "Crew", icon: Users },
  { id: "jobs", label: "Jobs", icon: ClipboardList },
  { id: "pay", label: "Pay", icon: Send },
  { id: "more", label: "More", icon: BookOpen },
];

const MORE: { id: Tab; label: string; icon: typeof Factory }[] = [
  { id: "works", label: "Works", icon: Hammer },
  { id: "lab", label: "Lab", icon: FlaskConical },
  { id: "market", label: "Market", icon: Store },
  { id: "orders", label: "Orders", icon: SlidersHorizontal },
  { id: "book", label: "Book", icon: BookOpen },
];

const ALL: { id: Tab; label: string; icon: typeof Factory }[] = [
  { id: "yard", label: "Yard", icon: Factory },
  { id: "crew", label: "Crew", icon: Users },
  { id: "jobs", label: "Jobs", icon: ClipboardList },
  { id: "pay", label: "Pay", icon: Send },
  ...MORE,
];

export function GameApp() {
  const game = useSyncExternalStore(subscribe, getGame, getServerGame);
  const [tab, setTab] = useState<Tab>("yard");
  const [more, setMore] = useState(false);
  const [droidId, setDroidId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; body: string; label: string; go: () => void } | null>(null);
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [inboxError, setInboxError] = useState("");

  useEffect(() => {
    setInbox(readInbox());
  }, []);

  useEffect(() => {
    if (game.lesson < 0) return;
    const step = LESSONS[game.lesson];
    if (step) setTab(step.tab);
    document.querySelector("main")?.scrollTo({ top: 0 });
  }, [game.lesson]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if (event.code === "Space") {
        event.preventDefault();
        const now = getGame();
        commit(setSpeed(now, now.speed === 0 ? 1 : 0));
      }
    };
    const onPointer = () => unlockAudio();
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  if (!game.seenIntro) return <Intro inbox={inbox} onDismissInbox={() => setInbox(clearInbox())} />;

  const droid = game.droids.find((item) => item.id === droidId) ?? null;
  const moreOn = MORE.some((item) => item.id === tab);

  return (
    <div className="flex h-dvh min-h-0 flex-col">
      <Header game={game} />
      <div className="flex min-h-0 flex-1">
        <nav className="hidden w-52 shrink-0 flex-col gap-1 overflow-y-auto border-r border-line p-3 lg:flex">
          {ALL.map((item) => (
            <NavButton key={item.id} item={item} active={tab === item.id} onClick={() => setTab(item.id)} />
          ))}
        </nav>
        <main className="min-w-0 flex-1 overflow-y-auto px-4 pt-4 pb-24 lg:pb-8">
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {game.lesson >= 0 && LESSONS[game.lesson] && (
              <LessonCard
                index={game.lesson}
                game={game}
                onAdvance={() => commit(setLesson(getGame(), game.lesson + 1))}
                onEnd={() => commit(setLesson(getGame(), -1))}
              />
            )}
            {tab === "yard" && <Yard game={game} onOpen={setDroidId} onPay={() => setTab("pay")} />}
            {tab === "crew" && <Crew game={game} onOpen={setDroidId} />}
            {tab === "jobs" && <Jobs game={game} />}
            {tab === "pay" && <Pay game={game} onWorks={() => setTab("works")} />}
            {tab === "works" && <Works game={game} />}
            {tab === "market" && <Market game={game} />}
            {tab === "lab" && <Lab game={game} />}
            {tab === "orders" && <Orders game={game} />}
            {tab === "book" && (
              <Book
                game={game}
                onConfirm={setConfirm}
                onRename={(name) => commit(renameCompany(getGame(), name))}
                onReplay={() => {
                  commit(setLesson(getGame(), 0));
                  setTab("yard");
                }}
              />
            )}
          </div>
        </main>
      </div>
      <nav className="safe-dock fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ink lg:hidden">
        <div className="grid grid-cols-5">
          {MOBILE.map((item) => {
            const active = item.id === "more" ? moreOn : tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={cn("flex min-h-14 flex-col items-center justify-center gap-1 text-xs", active ? "text-paper" : "text-faint")}
                onClick={() => {
                  if (item.id === "more") setMore(true);
                  else setTab(item.id);
                }}
              >
                <Icon className="size-5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      <Modal open={more} onOpenChange={setMore} title="More" description="The rest of the yard.">
        <div className="grid grid-cols-2 gap-3">
          {MORE.map((item) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.id}
                variant={tab === item.id ? "primary" : "quiet"}
                onClick={() => {
                  setTab(item.id);
                  setMore(false);
                }}
              >
                <Icon className="size-4" aria-hidden="true" />
                {item.label}
              </Button>
            );
          })}
        </div>
      </Modal>

      <Modal
        open={Boolean(inbox) && !game.event}
        onOpenChange={(open) => {
          if (!open) {
            setInbox(clearInbox());
            setInboxError("");
          }
        }}
        title={inbox?.kind === "race" ? "Same opening deal" : "A wire landed"}
        description={
          inbox?.kind === "pay"
            ? `${inbox.from} sent this to your yard.`
            : inbox?.kind === "race"
              ? `${inbox.from} shared their opening. Your current yard is backed up first.`
              : undefined
        }
      >
        {inbox?.kind === "pay" && (
          <div className="flex flex-col gap-3">
            <div className="rounded-lg bg-paper p-4 text-ink">
              <p className="text-xs tracking-widest uppercase">{inbox.from}</p>
              <p className="mt-2 font-display text-5xl leading-none tabular">{fmt(inbox.credits)}</p>
              <p className="mt-2 text-sm">{inbox.note || "Credits, no note."}</p>
            </div>
            <Button
              variant="primary"
              onClick={() => {
                const error = applyCode(inbox.code);
                if (error) setInboxError(error);
                else {
                  setInbox(clearInbox());
                  setInboxError("");
                  setTab("pay");
                }
              }}
            >
              Take the wire
            </Button>
            {inboxError && <p className="text-sm text-rust">{inboxError}</p>}
          </div>
        )}
        {inbox?.kind === "race" && (
          <div className="flex flex-col gap-3">
            <Button
              variant="danger"
              onClick={() => {
                const error = applyCode(inbox.code);
                if (error) setInboxError(error);
                else {
                  setInbox(clearInbox());
                  setInboxError("");
                }
              }}
            >
              Start that deal
            </Button>
            {inboxError && <p className="text-sm text-rust">{inboxError}</p>}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(game.event)}
        onOpenChange={() => {}}
        dismissable={false}
        title={game.event?.title ?? "Event"}
        description={game.event?.body}
      >
        <div className="flex flex-col gap-3">
          {game.event?.choices.map((choice, index) => {
            const afford = canAfford(game, choice.need);
            return (
              <Button
                key={choice.label}
                variant={index === 0 ? "primary" : "quiet"}
                disabled={!afford}
                onClick={() => commit(chooseEvent(getGame(), index))}
              >
                <span className="flex flex-col items-start gap-1 text-left">
                  <span>{choice.label}</span>
                  <span className="text-xs font-normal opacity-80">{choice.detail}</span>
                </span>
              </Button>
            );
          })}
        </div>
      </Modal>

      <Modal
        open={Boolean(game.offlineNote)}
        onOpenChange={() => commit(dismissOffline(getGame()))}
        title="While you were out"
        description={
          game.offlineNote
            ? `The yard kept ${fmtDuration(game.offlineNote.seconds)}${game.offlineNote.seconds >= 7200 ? ", capped at two hours" : ""}.`
            : undefined
        }
      >
        {game.offlineNote && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-paper tabular">
              Credits {fmtSigned(game.offlineNote.credits)} · Scrap {fmtSigned(game.offlineNote.scrap)} · Cells{" "}
              {fmtSigned(game.offlineNote.cells)} · Firmware {fmtSigned(game.offlineNote.firmware)}
            </p>
            <Button variant="primary" onClick={() => commit(dismissOffline(getGame()))}>
              Back to the yard
            </Button>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(droid)}
        onOpenChange={(open) => {
          if (!open) setDroidId(null);
        }}
        title={droid ? droid.name : "Frame"}
        description={droid ? `${CHASSIS[droid.chassis].name} · tier ${droid.tier} · ${dutyWord(droid)}` : undefined}
      >
        {droid && <DroidSheet game={game} droid={droid} onConfirm={setConfirm} onClose={() => setDroidId(null)} />}
      </Modal>

      <Modal
        open={Boolean(confirm)}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title={confirm?.title ?? ""}
        description={confirm?.body}
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            variant="danger"
            onClick={() => {
              confirm?.go();
              setConfirm(null);
            }}
          >
            {confirm?.label ?? "Confirm"}
          </Button>
          <Button variant="quiet" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function Intro({ inbox, onDismissInbox }: { inbox: Inbox | null; onDismissInbox: () => void }) {
  const [name, setName] = useState("Helix Yard");
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6 py-16">
      <p className="text-xs tracking-widest text-faint">Night foundry</p>
      <h1 className="mt-3 font-display text-5xl leading-none text-paper">Droid Tycoon</h1>
      <p className="mt-4 text-base leading-relaxed text-mute">
        Build a crew, take the dock, and wire credits to a friend who has their own. A short lesson starts when the yard opens.
      </p>
      <ul className="mt-6 flex flex-col gap-2 text-sm text-paper">
        <li>Lay frames and keep them on the line.</li>
        <li>Send a crew out on a contract.</li>
        <li>Pay a friend with a link they can open.</li>
      </ul>
      {inbox?.kind === "pay" && (
        <div className="mt-6 rounded-lg bg-paper p-4 text-ink">
          <p className="text-xs tracking-widest uppercase">{inbox.from || "A yard"}</p>
          <p className="mt-1 font-display text-4xl leading-none tabular">{fmt(inbox.credits)}</p>
          <p className="mt-1 text-sm">credits waiting{inbox.note ? ` · ${inbox.note}` : ""}</p>
          <p className="mt-3 text-sm">Open the yard, then take the wire.</p>
          <button type="button" className="mt-3 text-sm underline-offset-2 hover:underline" onClick={onDismissInbox}>
            Dismiss
          </button>
        </div>
      )}
      {inbox?.kind === "race" && (
        <div className="mt-6 rounded-lg border border-line bg-panel p-4">
          <p className="text-sm text-paper">{inbox.from || "A friend"} shared their opening deal.</p>
          <p className="mt-1 text-sm text-mute">Name the company, then start on that same seed.</p>
        </div>
      )}
      <label className="mt-8 text-sm text-mute" htmlFor="company">
        Company
      </label>
      <input
        id="company"
        value={name}
        maxLength={24}
        onChange={(event) => setName(event.target.value)}
        className="mt-2 min-h-11 rounded-sm border border-line bg-panel px-3 text-base text-paper"
      />
      <Button
        className="mt-4"
        variant="primary"
        onClick={() => {
          unlockAudio();
          commit(openYard(getGame(), name));
          if (inbox?.kind === "race") {
            const error = applyCode(inbox.code);
            if (!error) onDismissInbox();
          }
        }}
      >
        {inbox?.kind === "race" ? "Open on their deal" : "Open the yard"}
      </Button>
    </main>
  );
}

function Header({ game }: { game: GameState }) {
  const rates = lineRates(game);
  return (
    <header className="shrink-0 border-b border-line bg-ink px-4 py-3">
      <div className="mx-auto flex max-w-5xl flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl leading-tight text-paper">{game.company}</h1>
            <p className="text-xs text-mute tabular">
              Worth {fmt(netWorth(game))} · Rep {Math.round(game.reputation)}
              {game.archive > 0 ? ` · Arc ${game.archive}` : ""}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant={game.speed === 0 ? "primary" : "quiet"} onClick={() => commit(setSpeed(getGame(), 0))} aria-label="Pause">
              <Pause className="size-4" aria-hidden="true" />
            </Button>
            <Button size="sm" variant={game.speed === 1 ? "primary" : "quiet"} onClick={() => commit(setSpeed(getGame(), 1))}>
              <Play className="size-4" aria-hidden="true" />1
            </Button>
            <Button size="sm" variant={game.speed === 3 ? "primary" : "quiet"} onClick={() => commit(setSpeed(getGame(), 3))}>
              3
            </Button>
            <Button size="sm" variant="ghost" onClick={() => commit(toggleSound(getGame()))} aria-label={game.sound ? "Mute" : "Sound"}>
              {game.sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
            </Button>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          <Chip icon={Coins} label="Cr" value={fmt(game.credits)} hint={perMin(rates.c - wageRate(game))} />
          <Chip icon={Package} label="Scrap" value={fmt(game.scrap)} hint={perMin(rates.s)} />
          <Chip icon={Zap} label="Cells" value={fmt(game.cells)} hint={perMin(rates.e)} />
          <Chip icon={Cpu} label="FW" value={fmt(game.firmware)} hint={perMin(rates.f)} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Meter label="Heat" value={game.heat} hot={game.heat > 70} />
          <Meter label="Morale" value={game.morale} hot={false} />
        </div>
      </div>
    </header>
  );
}

function Chip({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Package;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-line bg-panel px-3">
      <Icon className="size-4 text-faint" aria-hidden="true" />
      <span className="text-xs text-faint">{label}</span>
      <span className="text-sm text-paper tabular">{value}</span>
      <span className="text-xs text-mute tabular">{hint}/m</span>
    </div>
  );
}

function Meter({ label, value, hot }: { label: string; value: number; hot: boolean }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-mute">
        <span>{label}</span>
        <span className="tabular">{Math.round(value)}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-raised">
        <div className={cn("h-full", hot ? "bg-rust" : "bg-steel")} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

function NavButton({
  item,
  active,
  onClick,
}: {
  item: { id: string; label: string; icon: typeof Factory };
  active: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-11 items-center gap-2 rounded-sm px-3 text-left text-sm",
        active ? "bg-raised text-paper" : "text-mute hover:text-paper",
      )}
    >
      <Icon className="size-4" aria-hidden="true" />
      {item.label}
    </button>
  );
}

function LessonCard({
  index,
  game,
  onAdvance,
  onEnd,
}: {
  index: number;
  game: GameState;
  onAdvance: () => void;
  onEnd: () => void;
}) {
  const step = LESSONS[index];
  if (!step) return null;
  const ready = step.ready(game);
  return (
    <aside>
      <div className="rounded-xl border border-steel bg-panel p-4">
        <p className="text-xs tracking-widest text-faint tabular">
          Lesson {index + 1} of {LESSONS.length}
        </p>
        <h2 className="mt-1 font-display text-2xl leading-tight text-paper">{step.title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-mute">{step.body}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" disabled={!ready} onClick={onAdvance}>
            {ready ? step.cta : "Do this first"}
          </Button>
          {!ready && (
            <Button variant="quiet" onClick={onAdvance}>
              Skip step
            </Button>
          )}
          <Button variant="ghost" onClick={onEnd}>
            End lesson
          </Button>
        </div>
      </div>
    </aside>
  );
}

function Card({ title, children, extra }: { title: string; children: ReactNode; extra?: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-panel p-4">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-xl text-paper">{title}</h2>
        {extra}
      </div>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Yard({ game, onOpen, onPay }: { game: GameState; onOpen: (id: string) => void; onPay?: () => void }) {
  const rates = lineRates(game);
  const goals = [
    { done: game.objectives.build, label: "Lay a new frame" },
    { done: game.objectives.job, label: "Close a contract" },
    { done: game.objectives.works, label: "Raise a works" },
  ];
  return (
    <>
      {!game.goalsDismissed && game.lesson < 0 && (
        <Card
          title="This shift"
          extra={
            <Button size="sm" variant="ghost" onClick={() => commit(dismissGoals(getGame()))}>
              Hide
            </Button>
          }
        >
          <ul className="flex flex-col gap-2">
            {goals.map((goal) => (
              <li key={goal.label} className={cn("text-sm", goal.done ? "text-faint" : "text-paper")}>
                {goal.done ? "Done" : "Open"} · {goal.label}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Line">
        <p className="text-sm text-mute tabular">
          {perMin(rates.c)} cr/m · {perMin(rates.s)} scrap/m · wages {perMin(wageRate(game))} cr/m
        </p>
        {game.queue ? (
          <div className="rounded-sm bg-raised p-3">
            <p className="text-sm text-paper">
              Building {CHASSIS[game.queue.chassis].name} · {Math.max(0, Math.ceil(game.queue.left))}s
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink">
              <div
                className="h-full bg-steel"
                style={{ width: `${Math.max(4, 100 - (game.queue.left / game.queue.total) * 100)}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => commit(rushBuild(getGame()))} disabled={game.credits < Math.max(8, Math.ceil(game.queue.left * 8))}>
                Rush · {Math.max(8, Math.ceil(game.queue.left * 8))} cr
              </Button>
              <Button size="sm" variant="danger" onClick={() => commit(cancelBuild(getGame()))}>
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-mute">The berth is clear. Lay a frame from Crew.</p>
        )}
        {game.lastWire && (
          <button type="button" className="rounded-lg bg-paper p-3 text-left text-ink" onClick={() => onPay?.()}>
            <p className="text-xs tracking-widest uppercase">Paycode on the desk</p>
            <p className="mt-1 font-display text-3xl leading-none tabular">{fmt(game.lastWire.amount)}</p>
            <p className="mt-1 text-sm">Send the link from Pay.</p>
          </button>
        )}
      </Card>
      <Card title="Berths">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {game.droids.map((droid) => (
            <button
              key={droid.id}
              type="button"
              onClick={() => onOpen(droid.id)}
              className={cn(
                "rounded-sm border p-3 text-left",
                droid.duty === "down" ? "border-rust" : "border-line bg-raised",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <Mark mark={CHASSIS[droid.chassis].mark} working={droid.duty === "floor" || droid.duty === "job"} />
                <span className="text-xs text-faint">T{droid.tier}</span>
              </div>
              <p className="mt-2 truncate text-sm text-paper">{droid.name}</p>
              <p className="text-xs text-mute">{CHASSIS[droid.chassis].name}</p>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink">
                <div
                  className={cn("h-full", droid.condition < 30 ? "bg-rust" : "bg-steel")}
                  style={{ width: `${Math.max(0, Math.min(100, droid.condition))}%` }}
                />
              </div>
              <p className="mt-1 text-xs text-faint tabular">{dutyWord(droid)}</p>
            </button>
          ))}
          {Array.from({ length: Math.max(0, capacity(game) - game.droids.length) }, (_, index) => (
            <div key={`empty-${index}`} className="rounded-sm border border-dashed border-line p-3 text-sm text-faint">
              Empty berth
            </div>
          ))}
        </div>
      </Card>
      <Card title="Worth">
        <Suspense fallback={<div className="h-24" />}>
          <WorthChart data={game.history} />
        </Suspense>
      </Card>
      <Card title="Log">
        {game.log.length === 0 && <p className="text-sm text-mute">The book is quiet.</p>}
        <ul className="flex flex-col gap-2">
          {game.log.slice(0, 8).map((row, index) => (
            <li key={`${row.t}-${index}`} className="text-sm text-mute">
              <span className="text-faint tabular">{row.t}s</span> {row.text}
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}

function Mark({ mark, working }: { mark: (typeof CHASSIS)[ChassisId]["mark"]; working: boolean }) {
  const shape =
    mark === "round"
      ? "size-8 rounded-full"
      : mark === "diamond"
        ? "size-6 rotate-45"
        : mark === "wide"
          ? "h-5 w-9"
          : mark === "tall"
            ? "h-9 w-5"
            : mark === "split"
              ? "size-8 rounded-sm"
              : "size-8";
  return (
    <span className="relative inline-flex size-8 items-center justify-center" aria-hidden="true">
      <span className={cn("border border-steel", shape)} />
      {working && <span className="berth-dot absolute top-0 right-0 size-1.5 rounded-full bg-steel" />}
    </span>
  );
}

function dutyWord(droid: Droid) {
  if (droid.duty === "floor") return "Line";
  if (droid.duty === "job") return "Job";
  if (droid.duty === "repair") return "Repair";
  return "Down";
}

function Crew({ game, onOpen }: { game: GameState; onOpen: (id: string) => void }) {
  const full = game.droids.length >= capacity(game);
  return (
    <>
      <Card title="Lay a frame" extra={<span className="text-xs text-faint">{game.droids.length}/{capacity(game)}</span>}>
        <div className="flex flex-col gap-2">
          {CHASSIS_IDS.map((id) => {
            const spec = CHASSIS[id];
            const open = chassisOpen(game, id);
            const owned = game.droids.filter((d) => d.chassis === id).length + (game.queue?.chassis === id ? 1 : 0);
            const cost = droidCost(id, owned);
            const afford = canAfford(game, cost);
            return (
              <div key={id} className="flex flex-col gap-2 rounded-sm bg-raised p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-paper">{spec.name}</p>
                  <p className="text-xs text-mute">{spec.blurb}</p>
                  <p className="mt-1 text-xs text-faint tabular">
                    {open ? `${costText(cost)} · ${Math.ceil(buildSeconds(game, id))}s` : `Locked · ${RESEARCH[spec.unlock!].name}`}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  disabled={!open || !afford || Boolean(game.queue) || full}
                  onClick={() => commit(startBuild(getGame(), id))}
                >
                  {full ? "Full" : game.queue ? "Busy" : "Build"}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
      <Card title="Crew">
        {game.droids.length === 0 && <p className="text-sm text-mute">No frames on the floor.</p>}
        {game.droids.map((droid) => (
          <button
            key={droid.id}
            type="button"
            onClick={() => onOpen(droid.id)}
            className="flex min-h-11 items-center justify-between gap-3 rounded-sm bg-raised px-3 py-2 text-left"
          >
            <span>
              <span className="block text-sm text-paper">{droid.name}</span>
              <span className="block text-xs text-mute">
                {CHASSIS[droid.chassis].name} · {dutyWord(droid)} · cond {Math.round(droid.condition)}
              </span>
            </span>
            <span className="text-xs text-faint">T{droid.tier}</span>
          </button>
        ))}
      </Card>
    </>
  );
}

function Jobs({ game }: { game: GameState }) {
  const [pick, setPick] = useState<string | null>(null);
  const cap = 3 + game.facilities.dock;
  return (
    <Card
      title="Dock"
      extra={
        <Button size="sm" disabled={game.jobs.length >= cap || game.credits < 25} onClick={() => commit(callDock(getGame()))}>
          Call dock · 25
        </Button>
      }
    >
      <p className="text-sm text-mute">
        {game.jobs.length}/{cap} posted. New work arrives on its own.
      </p>
      {game.jobs.length === 0 && <p className="text-sm text-mute">The dock is quiet.</p>}
      {game.jobs.map((job) => {
        const names = job.assigned
          .map((id) => game.droids.find((d) => d.id === id)?.name)
          .filter(Boolean)
          .join(", ");
        const idle = game.droids.filter((d) => d.duty === "floor");
        return (
          <article key={job.id} className="rounded-sm bg-raised p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm text-paper">{job.title}</h3>
                <p className="text-xs text-mute">{job.client}</p>
              </div>
              <p className="text-xs text-faint">{riskWord(job.risk)}</p>
            </div>
            <p className="mt-2 text-sm text-mute">{job.blurb}</p>
            <p className="mt-2 text-xs text-faint tabular">
              {costText(job.pay)} · {Math.round(job.seconds)}s · {job.slots} slots · wants {job.prefer.map((id) => CHASSIS[id].name).join(", ")}
              {job.repNeed ? ` · rep ${job.repNeed}` : ""}
            </p>
            {job.status === "run" && (
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink">
                <div className="h-full bg-steel" style={{ width: `${Math.min(100, (job.progress / job.seconds) * 100)}%` }} />
              </div>
            )}
            {names && <p className="mt-2 text-xs text-mute">Out: {names}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {job.assigned.length < job.slots && game.reputation >= job.repNeed && (
                <Button size="sm" variant="primary" onClick={() => setPick(pick === job.id ? null : job.id)}>
                  Assign
                </Button>
              )}
              {game.reputation < job.repNeed && <p className="text-xs text-rust">Need reputation {job.repNeed}.</p>}
              {job.assigned.map((id) => (
                <Button key={id} size="sm" variant="quiet" onClick={() => commit(unassign(getGame(), id))}>
                  Recall {game.droids.find((d) => d.id === id)?.name}
                </Button>
              ))}
            </div>
            {pick === job.id && (
              <div className="mt-3 flex flex-col gap-2">
                {idle.length === 0 && <p className="text-sm text-mute">No one is free on the line.</p>}
                {idle.map((droid) => (
                  <Button
                    key={droid.id}
                    size="sm"
                    onClick={() => {
                      commit(assignJob(getGame(), job.id, droid.id));
                      setPick(null);
                    }}
                  >
                    {droid.name} · {CHASSIS[droid.chassis].name}
                    {job.prefer.includes(droid.chassis) ? " · fit" : ""}
                  </Button>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </Card>
  );
}

function Pay({ game, onWorks }: { game: GameState; onWorks: () => void }) {
  const cap = wireCap(game.facilities.wire);
  const [amount, setAmount] = useState(() => Math.min(100, cap));
  const [note, setNote] = useState("");
  const [incoming, setIncoming] = useState("");
  const [message, setMessage] = useState("");
  const [race, setRace] = useState("");
  const [yard, setYard] = useState("");
  const presets = [50, 100, 250, 1000, 5000].filter((preset) => preset <= cap);

  return (
    <>
      <Card title="Pay a friend">
        <p className="text-sm leading-relaxed text-mute">
          Credits leave your yard and become a link. A friend opens it in their own game and takes the wire.
        </p>
        <p className="text-sm text-paper tabular">
          Balance {fmt(game.credits)} · cap {fmt(cap)}
        </p>
        <button type="button" className="self-start text-sm text-mute underline-offset-2 hover:underline" onClick={onWorks}>
          Raise the wire office to lift the cap
        </button>
        {game.lastWire && (
          <div className="rounded-lg bg-paper p-4 text-ink">
            <p className="text-xs tracking-widest uppercase">From {game.company}</p>
            <p className="mt-2 font-display text-5xl leading-none tabular">{fmt(game.lastWire.amount)}</p>
            {game.lastWire.note ? <p className="mt-2 text-sm">{game.lastWire.note}</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                className="bg-ink text-paper hover:bg-raised"
                onClick={() => {
                  const slip = getGame().lastWire;
                  if (!slip) return;
                  void copyText(linkFor("pay", slip.code)).then((ok) => setMessage(ok ? (IS_LOCAL_APP ? "Code copied." : "Link copied.") : "Copy failed."));
                }}
              >
                Copy link
              </Button>
              <Button
                className="bg-ink text-paper hover:bg-raised"
                onClick={() => {
                  const slip = getGame().lastWire;
                  if (!slip) return;
                  const url = linkFor("pay", slip.code);
                  void shareOut(shareText(getGame().company, slip, url), url).then((result) => {
                    if (result === "shared") setMessage("Shared.");
                    else if (result === "copied") setMessage("Link copied.");
                    else if (result === "fail") setMessage("Could not share.");
                  });
                }}
              >
                Share
              </Button>
              <Button
                variant="ghost"
                className="text-ink hover:text-ink"
                onClick={() => {
                  void copyText(game.lastWire?.code ?? "").then((ok) => setMessage(ok ? "Code copied." : "Copy failed."));
                }}
              >
                Copy code
              </Button>
            </div>
          </div>
        )}
        <label className="text-xs text-faint" htmlFor="amount">
          Amount
        </label>
        <input
          id="amount"
          type="number"
          min={25}
          max={cap}
          value={amount}
          onChange={(event) => setAmount(Number(event.target.value))}
          className="min-h-11 rounded-sm border border-line bg-ink px-3 text-base text-paper"
        />
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <Button key={preset} size="sm" variant={amount === preset ? "primary" : "quiet"} onClick={() => setAmount(preset)}>
              {preset >= 1000 ? fmt(preset) : preset}
            </Button>
          ))}
          <Button size="sm" variant={amount === cap ? "primary" : "quiet"} onClick={() => setAmount(cap)}>
            Cap
          </Button>
        </div>
        <label className="text-xs text-faint" htmlFor="note">
          Note
        </label>
        <input
          id="note"
          value={note}
          maxLength={48}
          placeholder="For the pier job"
          onChange={(event) => setNote(event.target.value)}
          className="min-h-11 rounded-sm border border-line bg-ink px-3 text-base text-paper placeholder:text-faint"
        />
        <Button
          variant="primary"
          disabled={amount < 25 || amount > cap || game.credits < amount}
          onClick={() => {
            commit(mintWire(getGame(), amount, note));
            setMessage(getGame().lastWire ? "Paycode is ready. Send the link." : "Could not mint that amount.");
          }}
        >
          Mint paycode
        </Button>
        {game.lastWire && (
          <Button size="sm" variant="ghost" onClick={() => commit(clearWire(getGame()))}>
            Clear the slip
          </Button>
        )}
        {message && <p className="text-sm text-mute">{message}</p>}
      </Card>
      <Card title="Take a wire">
        <p className="text-sm text-mute">Paste a link or a paycode. A link you open also lands here on its own.</p>
        <textarea
          value={incoming}
          onChange={(event) => setIncoming(event.target.value)}
          placeholder="Paste a link or paycode"
          className="min-h-24 w-full rounded-sm border border-line bg-ink p-3 text-base text-paper placeholder:text-faint"
        />
        <Button
          variant="primary"
          disabled={!incoming.trim()}
          onClick={() => {
            const error = applyCode(incoming);
            setMessage(error ?? "Wire received.");
            if (!error) setIncoming("");
          }}
        >
          Receive
        </Button>
        <p className="text-xs text-faint tabular">
          Sent {fmt(game.stats.wiredOut)} · received {fmt(game.stats.wiredIn)}
        </p>
      </Card>
      <Card title="Same opening deal">
        <p className="text-sm text-mute">A friend who opens your race link starts with the same seed, crew, and first contracts. Their current yard is backed up.</p>
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => {
              const url = linkFor("race", raceCode());
              void copyText(url).then((ok) => setMessage(ok ? (IS_LOCAL_APP ? "Race code copied." : "Race link copied.") : "Copy failed."));
            }}
          >
            Copy race link
          </Button>
          <Button
            variant="quiet"
            onClick={() => {
              void copyText(raceCode()).then((ok) => setMessage(ok ? "Race code copied." : "Copy failed."));
            }}
          >
            Copy code
          </Button>
        </div>
        <textarea
          value={race}
          onChange={(event) => setRace(event.target.value)}
          placeholder="Paste a race link or code"
          className="min-h-20 w-full rounded-sm border border-line bg-ink p-3 text-base text-paper placeholder:text-faint"
        />
        <Button
          variant="danger"
          disabled={!race.trim()}
          onClick={() => {
            const error = applyCode(race);
            setMessage(error ?? "Fresh yard, same deal. The previous yard is backed up.");
            if (!error) setRace("");
          }}
        >
          Start that deal
        </Button>
      </Card>
      <Card title="Hand over the yard">
        <p className="text-sm text-mute">The long code is your whole company. Importing one replaces this yard. A backup is kept first.</p>
        <Button onClick={() => void copyText(yardCode()).then((ok) => setMessage(ok ? "Yard code copied." : "Copy failed."))}>
          Copy yard code
        </Button>
        <textarea
          value={yard}
          onChange={(event) => setYard(event.target.value)}
          placeholder="Paste a yard code"
          className="min-h-24 w-full rounded-sm border border-line bg-ink p-3 text-base text-paper placeholder:text-faint"
        />
        <Button
          variant="danger"
          disabled={!yard.trim()}
          onClick={() => {
            const error = applyCode(yard);
            setMessage(error ?? "Yard opened. The previous one is backed up in the Book.");
            if (!error) setYard("");
          }}
        >
          Open that yard
        </Button>
      </Card>
    </>
  );
}

function Market({ game }: { game: GameState }) {
  return (
    <>
      <Trade game={game} />
      <Card title="Back catalog">
        {blackStock(game).length === 0 ? (
          <p className="text-sm text-mute">Raise the wire office, or finish Ghost firmware, to buy modules the lab has not cleared.</p>
        ) : (
          blackStock(game).map((row) => (
            <div key={row.id} className="flex items-center justify-between gap-3 rounded-sm bg-raised p-3">
              <div>
                <p className="text-sm text-paper">{MODULES[row.id].name}</p>
                <p className="text-xs text-mute">{MODULES[row.id].detail}</p>
              </div>
              <Button size="sm" disabled={game.credits < row.price} onClick={() => commit(buyBlack(getGame(), row.id))}>
                {fmt(row.price)} cr
              </Button>
            </div>
          ))
        )}
        {game.locker.length > 0 && (
          <div className="flex flex-col gap-2">
            <p className="text-xs text-faint">Locker</p>
            {game.locker.map((id, index) => (
              <div key={`${id}-${index}`} className="flex items-center justify-between gap-3 text-sm text-paper">
                <span>{MODULES[id].name}</span>
                <Button size="sm" variant="ghost" onClick={() => commit(sellLocker(getGame(), index))}>
                  Sell
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}


function Trade({ game }: { game: GameState }) {
  const goods = ["scrap", "cells", "firmware"] as const;
  return (
    <Card title="Trade">
      {goods.map((good) => {
        const price = quote(game.tick, game.seed, good);
        const label = good === "firmware" ? "Firmware" : good === "cells" ? "Cells" : "Scrap";
        return (
          <div key={good} className="rounded-sm bg-raised p-3">
            <p className="text-sm text-paper">{label}</p>
            <p className="text-xs text-mute tabular">
              Buy {price.buy.toFixed(1)} · sell {price.sell.toFixed(1)}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {[1, 5, 20].map((qty) => (
                <Button key={`b${qty}`} size="sm" disabled={game.credits < price.buy * qty} onClick={() => commit(trade(getGame(), good, "buy", qty))}>
                  Buy {qty}
                </Button>
              ))}
              {[1, 5, 20].map((qty) => {
                const have = good === "scrap" ? game.scrap : good === "cells" ? game.cells : game.firmware;
                return (
                  <Button key={`s${qty}`} size="sm" variant="quiet" disabled={have < qty} onClick={() => commit(trade(getGame(), good, "sell", qty))}>
                    Sell {qty}
                  </Button>
                );
              })}
            </div>
          </div>
        );
      })}
    </Card>
  );
}

function Works({ game }: { game: GameState }) {
  return (
    <Card title="Works">
      {FACILITY_IDS.map((id) => {
        const spec = FACILITIES[id];
        const level = game.facilities[id];
        const maxed = level >= spec.max;
        const cost = facilityCost(id, level);
        return (
          <div key={id} className="flex flex-col gap-2 rounded-sm bg-raised p-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-paper">
                {spec.name} · {level}/{spec.max}
              </p>
              <p className="text-xs text-mute">{spec.detail}</p>
              {!maxed && <p className="mt-1 text-xs text-faint tabular">{costText(cost)}</p>}
            </div>
            <Button size="sm" variant="primary" disabled={maxed || !canAfford(game, cost)} onClick={() => commit(raiseFacility(getGame(), id))}>
              {maxed ? "Max" : "Raise"}
            </Button>
          </div>
        );
      })}
    </Card>
  );
}

function Lab({ game }: { game: GameState }) {
  const active = game.researching;
  const have = active ? (game.labProgress[active] ?? 0) : 0;
  const need = active ? RESEARCH[active].cost : 0;
  return (
    <Card
      title="Lab"
      extra={
        active ? (
          <Button size="sm" variant="primary" disabled={game.firmware < need - have} onClick={() => commit(fundResearch(getGame()))}>
            Fund rest
          </Button>
        ) : null
      }
    >
      <p className="text-sm text-mute">Firmware you hold is spent into the open note. Scribes and the market fill the tank.</p>
      {RESEARCH_IDS.map((id) => {
        const spec = RESEARCH[id];
        const done = game.research.includes(id);
        const locked = spec.requires.some((req) => !game.research.includes(req));
        const progress = game.labProgress[id] ?? 0;
        return (
          <button
            key={id}
            type="button"
            disabled={done || locked}
            onClick={() => commit(selectResearch(getGame(), id as ResearchId))}
            className={cn(
              "rounded-sm px-3 py-3 text-left",
              active === id ? "bg-ink" : "bg-raised",
              done || locked ? "opacity-60" : "",
            )}
          >
            <span className="block text-sm text-paper">
              {spec.name}
              {done ? " · filed" : active === id ? " · open" : ""}
            </span>
            <span className="block text-xs text-mute">{spec.detail}</span>
            <span className="mt-1 block text-xs text-faint tabular">
              {done ? "Complete" : locked ? `Needs ${spec.requires.map((req) => RESEARCH[req].name).join(", ")}` : `${progress.toFixed(1)} / ${spec.cost} firmware`}
            </span>
          </button>
        );
      })}
    </Card>
  );
}

function Orders({ game }: { game: GameState }) {
  const bonus = 40 + 15 * game.droids.length;
  return (
    <>
      <Card title="Payroll">
        <p className="text-sm text-mute">
          The line draws {perMin(wageRate(game))} cr/m. A bonus spends {fmt(bonus)} and lifts morale.
        </p>
        <div className="flex flex-wrap gap-2">
          {(["stingy", "fair", "generous"] as const).map((band) => (
            <Button key={band} size="sm" variant={game.policies.wages === band ? "primary" : "quiet"} onClick={() => commit(patchPolicy(getGame(), "wages", band))}>
              {band}
            </Button>
          ))}
        </div>
        <Button variant="primary" disabled={game.credits < bonus || game.droids.length === 0} onClick={() => commit(payBonus(getGame()))}>
          Pay bonus
        </Button>
        <p className="text-xs text-faint">Focus the line</p>
        <div className="flex flex-wrap gap-2">
          {(["balanced", "credits", "scrap", "cells", "firmware"] as const).map((focus) => (
            <Button key={focus} size="sm" variant={game.policies.focus === focus ? "primary" : "quiet"} onClick={() => commit(patchPolicy(getGame(), "focus", focus))}>
              {focus}
            </Button>
          ))}
        </div>
      </Card>
      <Card title="Orders">
        <Toggle
          on={game.policies.overtime}
          label="Overtime"
          detail="More output, more wear and heat."
          onClick={() => commit(patchPolicy(getGame(), "overtime", !game.policies.overtime))}
        />
        <Toggle
          on={game.policies.safety}
          label="Safety"
          detail="Slower line. Jobs fail less. Wear drops."
          onClick={() => commit(patchPolicy(getGame(), "safety", !game.policies.safety))}
        />
        <Toggle
          on={game.policies.night}
          label="Night shift"
          detail={game.research.includes("night") ? "More output, harder on morale and wear." : "Locked until Night charter."}
          disabled={!game.research.includes("night")}
          onClick={() => commit(patchPolicy(getGame(), "night", !game.policies.night))}
        />
        <Toggle
          on={game.policies.bids}
          label="Hard bids"
          detail={game.research.includes("bids") ? "Contracts pay more. The dock likes you less." : "Locked until Hard bids."}
          disabled={!game.research.includes("bids")}
          onClick={() => commit(patchPolicy(getGame(), "bids", !game.policies.bids))}
        />
        <Toggle
          on={game.policies.union}
          label="Union compact"
          detail={game.research.includes("union") ? "Higher wages, steadier morale." : "Locked until Yard compact."}
          disabled={!game.research.includes("union")}
          onClick={() => commit(patchPolicy(getGame(), "union", !game.policies.union))}
        />
        <Toggle
          on={game.policies.autoAssign}
          label="Auto assign"
          detail="Idle frames take open jobs on their own."
          onClick={() => commit(patchPolicy(getGame(), "autoAssign", !game.policies.autoAssign))}
        />
        <Toggle
          on={game.policies.autoRepair}
          label="Auto repair"
          detail={`Pull the line into repair under condition ${game.policies.repairAt}.`}
          onClick={() => commit(patchPolicy(getGame(), "autoRepair", !game.policies.autoRepair))}
        />
        <Button
          onClick={() => {
            const order = [25, 30, 40, 55, 70];
            const next = order[(order.indexOf(game.policies.repairAt) + 1) % order.length] ?? 30;
            commit(patchPolicy(getGame(), "repairAt", next));
          }}
        >
          Repair under {game.policies.repairAt}
        </Button>
        <Toggle
          on={game.policies.scrapDown}
          label="Scrap seized frames"
          detail="A frame that seizes is broken for parts at once."
          onClick={() => commit(patchPolicy(getGame(), "scrapDown", !game.policies.scrapDown))}
        />
        <Toggle
          on={game.policies.sellCells}
          label="Sell surplus cells"
          detail="Cells above 80 trickle onto the market."
          onClick={() => commit(patchPolicy(getGame(), "sellCells", !game.policies.sellCells))}
        />
        <Toggle
          on={game.policies.pr}
          label="Press retainer"
          detail="A slow credit drain for a slow reputation gain."
          onClick={() => commit(patchPolicy(getGame(), "pr", !game.policies.pr))}
        />
        <Toggle
          on={game.policies.cover}
          label="Mutual cover"
          detail={game.facilities.cover > 0 ? "A premium. Failed jobs pay more." : "Raise Mutual cover in Works first."}
          disabled={game.facilities.cover < 1}
          onClick={() => commit(patchPolicy(getGame(), "cover", !game.policies.cover))}
        />
      </Card>
    </>
  );
}

function Toggle({
  on,
  label,
  detail,
  disabled,
  onClick,
}: {
  on: boolean;
  label: string;
  detail: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-11 items-center justify-between gap-3 rounded-sm bg-raised px-3 py-2 text-left disabled:opacity-40"
    >
      <span>
        <span className="block text-sm text-paper">{label}</span>
        <span className="block text-xs text-mute">{detail}</span>
      </span>
      <span className={cn("text-xs", on ? "text-paper" : "text-faint")}>{on ? "On" : "Off"}</span>
    </button>
  );
}

function Book({
  game,
  onConfirm,
  onRename,
  onReplay,
}: {
  game: GameState;
  onConfirm: (value: { title: string; body: string; label: string; go: () => void }) => void;
  onRename: (name: string) => void;
  onReplay: () => void;
}) {
  const [name, setName] = useState(game.company);
  const [message, setMessage] = useState("");
  const worth = netWorth(game);
  const gate = reforgeAt(game.archive);
  return (
    <>
      <Card title="Company">
        <input
          value={name}
          maxLength={24}
          onChange={(event) => setName(event.target.value)}
          className="min-h-11 rounded-sm border border-line bg-ink px-3 text-base text-paper"
        />
        <Button onClick={() => onRename(name)}>Rename</Button>
        <Button variant="quiet" onClick={onReplay}>
          Replay the lesson
        </Button>
        <p className="text-sm text-mute">Space pauses the shift. The yard saves on this device.</p>
      </Card>
      <Card title="Ledger">
        <p className="text-sm text-mute tabular">
          Earned {fmt(game.stats.earned)} · wages {fmt(game.stats.wages)} · bonuses {fmt(game.stats.bonuses)}
        </p>
        <p className="text-sm text-mute tabular">
          Built {fmt(game.stats.built)} · scrapped {fmt(game.stats.scrapped)} · jobs {fmt(game.stats.jobs)} · fails {fmt(game.stats.fails)}
        </p>
        <p className="text-sm text-mute tabular">Peak worth {fmt(game.stats.peak)}</p>
        <p className="text-sm text-paper">Milestones</p>
        {game.milestones.length === 0 && <p className="text-sm text-faint">None yet.</p>}
        <ul className="flex flex-col gap-1">
          {game.milestones.map((id) => (
            <li key={id} className="text-sm text-mute">
              {id.replaceAll("-", " ")}
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Reforge">
        <p className="text-sm leading-relaxed text-mute">
          At {fmt(gate)} worth the yard can be reforged. Research, the company name, and lifetime stats stay. Crew, works, and the pocket reset, with a stipend. Each archive adds 4% to the line forever. You are at {fmt(worth)}.
        </p>
        <Button
          variant="danger"
          disabled={worth < gate}
          onClick={() =>
            onConfirm({
              title: "Reforge the yard?",
              body: "A backup of this yard is kept first. The crew and the works do not come with you.",
              label: "Reforge",
              go: () => reforgeYard(),
            })
          }
        >
          Reforge
        </Button>
      </Card>
      <Card title="This device">
        <Button
          disabled={!hasBackup()}
          onClick={() => setMessage(restoreBackup() ?? "Backup restored.")}
        >
          Restore backup
        </Button>
        <Button
          variant="danger"
          onClick={() =>
            onConfirm({
              title: "Wipe the yard?",
              body: "A backup is kept first. This starts a new company.",
              label: "Wipe",
              go: () => wipeGame(),
            })
          }
        >
          Wipe yard
        </Button>
        {message && <p className="text-sm text-mute">{message}</p>}
      </Card>
      <Card title="Log">
        {game.log.map((row, index) => (
          <p key={`${row.t}-${index}`} className="text-sm text-mute">
            <span className="text-faint tabular">{row.t}s</span> {row.text}
          </p>
        ))}
      </Card>
    </>
  );
}

function DroidSheet({
  game,
  droid,
  onConfirm,
  onClose,
}: {
  game: GameState;
  droid: Droid;
  onConfirm: (value: { title: string; body: string; label: string; go: () => void }) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(droid.name);
  const spec = CHASSIS[droid.chassis];
  const promo = { c: Math.round(spec.cost.c * droid.tier * 1.8), s: Math.round(spec.cost.s * droid.tier) };
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-mute">{spec.blurb}</p>
      <p className="text-xs text-faint tabular">
        Condition {Math.round(droid.condition)} · spirit {Math.round(droid.spirit)} · wage {perMin(spec.wage)} cr/m base
      </p>
      <div className="flex gap-2">
        <input
          value={name}
          maxLength={16}
          onChange={(event) => setName(event.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded-sm border border-line bg-ink px-3 text-base text-paper"
        />
        <Button onClick={() => commit(renameDroid(getGame(), droid.id, name))}>Rename</Button>
      </div>
      <div className="flex flex-wrap gap-2">
        {droid.duty !== "job" && droid.duty !== "repair" && (
          <Button onClick={() => commit(setRepair(getGame(), droid.id, true))}>Send to repair</Button>
        )}
        {droid.duty === "repair" && (
          <Button onClick={() => commit(setRepair(getGame(), droid.id, false))}>Back to the line</Button>
        )}
        <Button disabled={game.scrap < 8 || droid.condition >= 100} onClick={() => commit(patchFrame(getGame(), droid.id))}>
          Patch · 8 scrap
        </Button>
        <Button disabled={droid.tier >= 5 || !canAfford(game, promo)} onClick={() => commit(promoteDroid(getGame(), droid.id))}>
          {droid.tier >= 5 ? "Max tier" : `Promote · ${costText(promo)}`}
        </Button>
      </div>
      <p className="text-xs text-faint">
        Modules {droid.modules.length}/{moduleSlots(droid)}
      </p>
      {droid.modules.map((id) => (
        <div key={id} className="flex items-center justify-between gap-2 text-sm text-paper">
          <span>{MODULES[id].name}</span>
          <Button size="sm" variant="ghost" onClick={() => commit(unequip(getGame(), droid.id, id))}>
            Unfit
          </Button>
        </div>
      ))}
      {game.locker.map((id, index) => (
        <Button key={`${id}-${index}`} size="sm" disabled={droid.modules.includes(id) || droid.modules.length >= moduleSlots(droid)} onClick={() => commit(fitFromLocker(getGame(), droid.id, index))}>
          Fit {MODULES[id].name} from locker
        </Button>
      ))}
      <p className="text-xs text-faint">Buy and fit</p>
      {MODULE_IDS.filter((id) => moduleOpen(game, id) && !droid.modules.includes(id)).map((id) => (
        <Button
          key={id}
          size="sm"
          disabled={droid.modules.length >= moduleSlots(droid) || !canAfford(game, MODULES[id].cost)}
          onClick={() => commit(buyAndFit(getGame(), droid.id, id))}
        >
          {MODULES[id].name} · {costText(MODULES[id].cost)}
        </Button>
      ))}
      <Button
        variant="danger"
        onClick={() =>
          onConfirm({
            title: `Scrap ${droid.name}?`,
            body: "You get a portion of the frame back as credits and scrap.",
            label: "Scrap",
            go: () => {
              commit(scrapDroid(getGame(), droid.id));
              onClose();
            },
          })
        }
      >
        Scrap frame
      </Button>
    </div>
  );
}

function costText(cost: Partial<Pocket>) {
  const parts: string[] = [];
  if (cost.c) parts.push(`${fmt(cost.c)} cr`);
  if (cost.s) parts.push(`${fmt(cost.s)} scrap`);
  if (cost.e) parts.push(`${fmt(cost.e)} cells`);
  if (cost.f) parts.push(`${fmt(cost.f)} firm`);
  return parts.join(" · ") || "none";
}

type Inbox =
  | { kind: "pay"; code: string; from: string; credits: number; note: string }
  | { kind: "race"; code: string; from: string };

const INBOX_KEY = "dt-inbox";

function readInbox(): Inbox | null {
  if (typeof window === "undefined") return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const pay = params.get("pay");
    const race = params.get("race");
    let stored = sessionStorage.getItem(INBOX_KEY);
    if (pay || race) {
      stored = pay ? `pay\n${pay}` : `race\n${race}`;
      sessionStorage.setItem(INBOX_KEY, stored);
      params.delete("pay");
      params.delete("race");
      const query = params.toString();
      const next = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      window.history.replaceState(null, "", next);
    }
    if (!stored) return null;
    const split = stored.indexOf("\n");
    if (split < 1) return null;
    const kind = stored.slice(0, split);
    const code = stored.slice(split + 1);
    const parcel = parseParcel(code);
    if (kind === "pay" && parcel?.k === "pay") {
      return {
        kind: "pay",
        code,
        from: parcel.from || "A yard",
        credits: parcel.credits,
        note: parcel.note || "",
      };
    }
    if (kind === "race" && parcel?.k === "race") {
      return { kind: "race", code, from: parcel.from || "A friend" };
    }
    return null;
  } catch {
    return null;
  }
}

function clearInbox(): null {
  try {
    sessionStorage.removeItem(INBOX_KEY);
  } catch {
    /* private mode */
  }
  return null;
}

// The desktop and phone apps load from the device (file:// in Electron,
// capacitor:// on iOS, https://localhost on Android) and have no public web
// address, so there they share the bare code instead of a link.
const IS_LOCAL_APP =
  typeof window !== "undefined" &&
  (["file:", "capacitor:"].includes(window.location.protocol) ||
    (window.location.hostname === "localhost" && !import.meta.env.DEV));

function linkFor(kind: "pay" | "race", code: string): string {
  if (IS_LOCAL_APP) return code;
  const url = new URL(window.location.href);
  url.searchParams.delete("pay");
  url.searchParams.delete("race");
  url.searchParams.set(kind, code);
  url.hash = "";
  return url.toString();
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement("textarea");
      el.value = text;
      el.setAttribute("readonly", "true");
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand("copy");
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

async function shareOut(text: string, url?: string) {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share(url ? { title: "Droid Tycoon", text, url } : { title: "Droid Tycoon", text });
      return "shared" as const;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "abort" as const;
    }
  }
  const ok = await copyText(url ?? text);
  return ok ? ("copied" as const) : ("fail" as const);
}
