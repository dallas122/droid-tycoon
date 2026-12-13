import type { GameState, Tab } from "./types";

export type Lesson = {
  tab: Tab;
  title: string;
  body: string;
  cta: string;
  ready: (game: GameState) => boolean;
};

export const LESSONS: Lesson[] = [
  {
    tab: "yard",
    title: "The yard is already working",
    body: "Rivet and Flick earn while the shift runs. The strip is credits, scrap, cells, and firmware. Heat slows everyone. Morale keeps them willing. 1 is real time, 3 is faster, and pause stops the clock.",
    cta: "Show me the crew",
    ready: () => true,
  },
  {
    tab: "crew",
    title: "Lay a frame",
    body: "Build adds a droid to an empty berth. A scrapper brings scrap. A courier brings credits. Tap Build, then wait out the bar or rush it. Wages come out of credits the whole time they exist.",
    cta: "Frame is down",
    ready: (game) => game.objectives.build || game.queue !== null,
  },
  {
    tab: "jobs",
    title: "Send someone out",
    body: "A job pays a lump when its clock finishes. Tap Assign, then a droid who is free on the line. A chassis the job wants fails less often. They stop line pay while they are out.",
    cta: "They're out",
    ready: (game) => game.objectives.job || game.droids.some((droid) => droid.duty === "job"),
  },
  {
    tab: "works",
    title: "Raise a works",
    body: "Works are permanent. The wire office is the cheap one: it raises how much you can pay a friend in one link. Berths add room. Cooling stacks bleed heat. Tap Raise on any of them.",
    cta: "Works are up",
    ready: (game) => game.objectives.works,
  },
  {
    tab: "pay",
    title: "Pay a friend",
    body: "Mint a paycode and share the link. Their game shows your name and the amount. Take the wire puts those credits in their yard. You cannot cash your own link. You can skip this until you want to send one.",
    cta: "Next",
    ready: () => true,
  },
  {
    tab: "yard",
    title: "Where the rest lives",
    body: "More holds the lab, the market, payroll orders, and the book. Firmware in the lab unlocks new chassis. Orders set wages and overtime. The book can replay this lesson, and later reforge the yard.",
    cta: "Run the yard",
    ready: () => true,
  },
];
