"use client";

import {
    useEffect,
    useLayoutEffect,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type ReactNode,
} from "react";
import { ReactLenis, useLenis } from "lenis/react";
import { initImage } from "@plusguard/image";
import { initLoadingProgress, startLoading } from "@plusguard/loading-progress";
import {
    duckRadio,
    getRadioState,
    holdRadio,
    initRadio,
    openRadio,
    playRadio,
    skipToBreak,
    type RadioOptions,
    type RadioSong,
    type RadioState,
    type RadioStation,
} from "@plusguard/radio";
import { initScrollbar } from "@plusguard/scrollbar";
import "lenis/dist/lenis.css";
import "@plusguard/radio/index.css";
import "@plusguard/image/index.css";
import "@plusguard/skeleton/index.css";
import "@plusguard/loading-progress/index.css";
import "@plusguard/scrollbar/index.css";
import "../example.css";
import { DATA } from "./data";
// Demo only: the box at the top left. On a site, leave both out.
import { DemoWait, readWait } from "./DemoWait";
import "../demo.css";

/*
 * radio, in practice: the same page as examples/static, the way we would build it
 * on a site — with our other packages doing their part.
 *
 *   skeleton           grey before the data: what is on air, the campaigns, the
 *                      stations' cards — each the size of the real one
 *   loading-progress   the line along the top until all of it is there
 *   image              the stations' logos: grey until each is loaded, those
 *                      further down fetched as you come to them
 *   scrollbar, Lenis   Plus Scroll: the page's scroll and its bar — what we
 *                      recommend; the page works the same without them
 *
 * The list of stations comes after the page; the radio starts once it is here. No
 * song comes with it: one is fetched as its station is chosen — or, on from an
 * earlier visit, once the browser lets it play.
 *
 * On the skeleton every site of ours has: .pg-body > .pg-bodyUp +
 * .pg-bodyDown.
 *
 * Next (App Router). Mount once, high in the tree — the root layout:
 *
 *   <body>
 *       <LoadingLine />
 *       <PlusGuard />
 *       <SmoothScroll />
 *       <Bar />
 *       <div className="pg-body">…</div>
 *   </body>
 *
 * The radio starts in the same place (useRadioSettings below): a layout is not
 * mounted again as the pages change, so the music plays on from page to page.
 *
 * On Next, loading-progress wants to hear of a route change as well:
 * doneLoading(), in its README.
 */
export function PlusGuard() {
    // A layout effect: it runs before the page is drawn, so nothing comes in
    // before the packages are there to see it.
    useLayoutEffect(() => {
        const stops = [initLoadingProgress(), initImage(), initScrollbar()];
        return () => stops.reverse().forEach((stop) => stop());
    }, []);
    return null;
}

/* Written "loading": it runs from the first paint, and fills once the page has
   loaded and nothing on it is aria-busy any more. */
export function LoadingLine() {
    return <div data-pg-loading-progress="" data-pg-loading-progress-state="loading" suppressHydrationWarning />;
}

/* Plus Scroll, recommended: Lenis and our own bar. Either works without the
   other, and there is nothing to hand over: the bar reads the real scroll, which
   Lenis moves. autoToggle stops Lenis while the open wheel locks the page. */
export function SmoothScroll() {
    return (
        <ReactLenis root options={{ autoRaf: true, autoToggle: true }}>
            <LenisHands />
        </ReactLenis>
    );
}

/* Our own bar taken hold of, a glide still running stops there. */
function LenisHands() {
    const lenis = useLenis();
    useEffect(() => {
        if (!lenis) return;
        const onPress = (e: PointerEvent) => {
            if ((e.target as Element).closest('[data-pg-scrollbar=""]')) lenis.scrollTo(lenis.scroll, { immediate: true });
        };
        addEventListener("pointerdown", onPress, true);
        return () => removeEventListener("pointerdown", onPress, true);
    }, [lenis]);
    return null;
}

/* The page's bar: the strip along the edge, the grip you hold, the thumb you
   see. Left out, the browser's own shows. */
export function Bar() {
    return (
        <div data-pg-scrollbar="">
            <div data-pg-scrollbar-grip="">
                <div data-pg-scrollbar-thumb="" />
            </div>
        </div>
    );
}

/* The server, played by a timer: on a site, a fetch — or the server's own HTML,
   with no wait at all. It takes as long as the box at the top left says. The line
   at the top runs meanwhile. */
function useServer<T>(answer: T): T | null {
    const [here, setHere] = useState<T | null>(null);
    useEffect(() => {
        const done = startLoading();
        const timer = setTimeout(() => {
            setHere(answer);
            done();
        }, readWait());
        return () => {
            clearTimeout(timer);
            done();
        };
    }, [answer]);
    return here;
}

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/* ---------------------------------------------------------------------
 * The radio.
 * ------------------------------------------------------------------- */

/* What the server sends: names, logos, the songs' addresses — not one song. */
export type RadioData = {
    stations: (RadioStation & { color: string; text: string })[];
    jingles: RadioSong[];
    campaigns: (RadioSong & { text: string })[];
};

/* The radio's settings on this page, kept in this browser. */
export type RadioSettings = {
    /** "all", or one station's id: the rest keep the site's defaults. */
    target: string;
    campaignMode: "duck" | "pause";
    /** A campaign after every this many songs; 0, none. */
    campaignEvery: number;
    jingleEvery: number;
    /** The music under a campaign, 0–1. */
    duck: number;
    /** The campaigns that take turns, by file; null, all the server sends. */
    campaigns: string[] | null;
    /** A first visit finds the radio on (sounding at the first tap), or off. */
    startOn: boolean;
    /** And its volume, 0–1. */
    startVolume: number;
};

const KEY = "pg-example-radio-in-practice";
const SHOP: RadioSettings = {
    target: "all",
    campaignMode: "duck",
    campaignEvery: 3,
    jingleEvery: 2,
    duck: 0.2,
    campaigns: null,
    startOn: true,
    startVolume: 0.8,
};

function radioOptions(data: RadioData, s: RadioSettings): RadioOptions {
    const rules = {
        campaigns: data.campaigns.filter((c) => !s.campaigns || s.campaigns.includes(c.src)),
        campaignMode: s.campaignMode,
        campaignEvery: s.campaignEvery,
        jingleEvery: s.jingleEvery,
    };
    const all = s.target === "all";
    return {
        // One station: its own rules; every station: the radio's.
        stations: all ? data.stations : data.stations.map((st) => (st.id === s.target ? { ...st, ...rules } : st)),
        defaultStation: "example-radio",
        jingles: data.jingles,
        ...(all
            ? rules
            : {
                  campaigns: data.campaigns,
                  campaignMode: SHOP.campaignMode,
                  campaignEvery: SHOP.campaignEvery,
                  jingleEvery: SHOP.jingleEvery,
              }),
        duck: s.duck,
        startOn: s.startOn,
        startVolume: s.startVolume,
        // Change it when the stations change: everyone starts on the default again.
        version: "2-in-practice",
    };
}

/* The settings, and the radio with them: it starts once the stations are here —
   its button comes up in the corner — and a change after that is on air at once,
   initRadio again with the new options. It hangs on <body>, not on the app, and
   is not torn down: no cleanup. */
function useRadioSettings(data: RadioData | null) {
    const [s, setS] = useState(SHOP);
    const [read, setRead] = useState(false);
    // What this browser keeps is read once the page is there: the server does not
    // know it, and its HTML must match the first render.
    useLayoutEffect(() => {
        try {
            setS({ ...SHOP, ...JSON.parse(localStorage.getItem(KEY) || "{}") });
        } catch {}
        setRead(true);
    }, []);
    useEffect(() => {
        if (data && read) initRadio(radioOptions(data, s));
    }, [data, read, s]);
    const set = (change: Partial<RadioSettings>) => {
        const next = { ...s, ...change };
        try {
            localStorage.setItem(KEY, JSON.stringify(next));
        } catch {}
        setS(next);
    };
    return [s, set] as const;
}

/* What the radio is doing — on, the station, the song, muted, held — kept up to
   date by its pg-radio:change event. */
export function useRadioState() {
    const [state, setState] = useState<RadioState>(getRadioState);
    useEffect(() => {
        const on = (e: Event) => setState((e as CustomEvent<RadioState>).detail);
        addEventListener("pg-radio:change", on);
        setState(getRadioState());
        return () => removeEventListener("pg-radio:change", on);
    }, []);
    return state;
}

const KIND: Record<string, string> = { song: "Song", jingle: "Jingle", campaign: "Campaign" };

/* On air: the station and the song, what kind it is, muted or held; a button that
   opens the wheel, and two that jump to just before the next break — waiting for a
   song to end takes minutes. */
export function OnAir({ data }: { data: RadioData | null }) {
    const radio = useRadioState();
    const [note, setNote] = useState("");
    useEffect(() => setNote(""), [radio]);
    const station = data?.stations.find((st) => st.id === radio.station);
    const skip = (kind: "campaign" | "jingle") =>
        setNote(skipToBreak(kind) ? "" : `${station?.name ?? "This station"} has no ${kind}s with these settings.`);

    return (
        <section className="now" aria-busy={!data} aria-label={data ? undefined : "Loading the radio"}>
            <div>
                <span className="muted">On air</span>
                <strong data-now="">
                    {!data ? (
                        <span data-pg-skeleton="text" style={{ "--pg-skeleton-last": "100%" } as Vars} />
                    ) : radio.on ? (
                        `${station?.name ?? radio.station}${radio.song ? ` — ${radio.song.title}` : ""}`
                    ) : (
                        "Off"
                    )}
                </strong>
                {data && radio.on && radio.kind && (
                    <span className="tag" data-kind={radio.kind}>
                        {KIND[radio.kind]}
                    </span>
                )}
                {data && radio.muted && <span className="tag">Muted</span>}
                {data && radio.held && <span className="tag">Held</span>}
            </div>
            <button type="button" className="button" disabled={!data} onClick={openRadio}>
                Pick a station
            </button>
            <div className="skip">
                {(["campaign", "jingle"] as const).map((kind) => (
                    <button
                        key={kind}
                        type="button"
                        className="button secondary"
                        disabled={!data || !radio.on}
                        onClick={() => skip(kind)}
                    >
                        Jump to the next {kind}
                    </button>
                ))}
                {data ? (
                    <p key="here" className="muted" data-note="">
                        {note ||
                            (radio.on
                                ? "4 seconds before it — on this page only; a reload puts it back on the shared clock."
                                : "Turn the radio on first.")}
                    </p>
                ) : (
                    <p key="grey" className="muted" data-note="" data-pg-skeleton="text" />
                )}
            </div>
        </section>
    );
}

const EVERY = [0, 1, 2, 3, 4, 5];
const every = (n: number) => (n === 0 ? "— none —" : n === 1 ? "song" : `${n} songs`);

function Choice({
    type = "radio",
    name,
    checked,
    onChange,
    title,
    children,
}: {
    type?: "radio" | "checkbox";
    name?: string;
    checked: boolean;
    onChange: (on: boolean) => void;
    title: string;
    children: ReactNode;
}) {
    return (
        <label className="choice">
            <input type={type} name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} />
            <span>
                <strong>{title}</strong>
                <span className="muted">{children}</span>
            </span>
        </label>
    );
}

function Every({ value, onChange, children }: { value: number; onChange: (n: number) => void; children: ReactNode }) {
    return (
        <label className="row">
            {children}
            <select value={value} onChange={(e) => onChange(Number(e.target.value))}>
                {EVERY.map((n) => (
                    <option key={n} value={n}>
                        {every(n)}
                    </option>
                ))}
            </select>
        </label>
    );
}

function Level({ value, onChange }: { value: number; onChange: (n: number) => void }) {
    return (
        <>
            <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} />
            <span>{Math.round(value * 100)}%</span>
        </>
    );
}

/* The settings: how the campaigns play, how often, which ones, on which station,
   and how a first visit finds the radio. What needs the server's answer — the
   stations' names, the campaigns — waits for it; the rest works at once, and is
   heard once the radio starts. children: between the settings and "Start over". */
export function RadioSettingsPanel({
    data,
    s,
    set,
    children,
}: {
    data: RadioData | null;
    s: RadioSettings;
    set: (change: Partial<RadioSettings>) => void;
    children?: ReactNode;
}) {
    const chosen = data?.campaigns.map((c) => c.src).filter((src) => !s.campaigns || s.campaigns.includes(src)) ?? [];
    return (
        <>
            <fieldset>
                <legend>Apply to</legend>
                <select
                    disabled={!data}
                    value={data ? s.target : "all"}
                    aria-label="Apply to"
                    onChange={(e) => set({ target: e.target.value })}
                >
                    <option value="all">Every station</option>
                    {data?.stations.map((st) => (
                        <option key={st.id} value={st.id}>
                            Only {st.name}
                        </option>
                    ))}
                </select>
                <p className="muted">With one station chosen, the others keep the shop&apos;s settings.</p>
            </fieldset>

            <fieldset>
                <legend>A campaign plays</legend>
                <Choice
                    name="mode"
                    checked={s.campaignMode === "duck"}
                    onChange={() => set({ campaignMode: "duck" })}
                    title="Over the music"
                >
                    The next song starts quietly under it, and comes up when it ends.
                </Choice>
                <Choice
                    name="mode"
                    checked={s.campaignMode === "pause"}
                    onChange={() => set({ campaignMode: "pause" })}
                    title="Between the songs"
                >
                    The music stops, the campaign plays, then the next song.
                </Choice>
            </fieldset>

            <fieldset>
                <legend>How often</legend>
                <Every value={s.campaignEvery} onChange={(campaignEvery) => set({ campaignEvery })}>
                    A campaign after every
                </Every>
                <Every value={s.jingleEvery} onChange={(jingleEvery) => set({ jingleEvery })}>
                    A jingle after every
                </Every>
                <p className="muted">Where a campaign falls, no jingle.</p>
            </fieldset>

            <fieldset disabled={s.campaignMode !== "duck"}>
                <legend>The music under a campaign</legend>
                <label className="row">
                    <Level value={s.duck} onChange={(duck) => set({ duck })} />
                </label>
                <p className="muted">Also how loud it stays while a video of the page plays.</p>
            </fieldset>

            <fieldset>
                <legend>Campaigns, in turn</legend>
                <div data-campaigns="" aria-busy={!data} aria-label={data ? undefined : "Loading the campaigns"}>
                    {data
                        ? data.campaigns.map((c) => (
                              <Choice
                                  key={c.src}
                                  type="checkbox"
                                  checked={chosen.includes(c.src)}
                                  onChange={(on) =>
                                      set({ campaigns: on ? [...chosen, c.src] : chosen.filter((src) => src !== c.src) })
                                  }
                                  title={c.title}
                              >
                                  {c.text} {c.duration} s.
                              </Choice>
                          ))
                        : [0, 1].map((i) => (
                              <div key={i} className="choice" aria-hidden="true">
                                  <i className="box" data-pg-skeleton="" />
                                  <span>
                                      <strong data-pg-skeleton="text" />
                                      <span className="muted" data-pg-skeleton="text" />
                                  </span>
                              </div>
                          ))}
                </div>
            </fieldset>

            <fieldset>
                <legend>On a first visit</legend>
                <Choice name="start" checked={s.startOn} onChange={() => set({ startOn: true })} title="The radio is on">
                    On the default station. Browsers hold sound back until the visitor taps: the button pulses, and plays
                    when pressed.
                </Choice>
                <Choice name="start" checked={!s.startOn} onChange={() => set({ startOn: false })} title="The radio is off">
                    Until the visitor turns it on.
                </Choice>
                <label className="row">
                    Volume
                    <Level value={s.startVolume} onChange={(startVolume) => set({ startVolume })} />
                </label>
                <p className="muted">
                    Only a visitor this browser has not seen — after that, their own. “Start as a first visit” below shows
                    it.
                </p>
            </fieldset>

            {children}

            <fieldset>
                <legend>Start over</legend>
                <div className="actions">
                    <button type="button" className="button secondary" onClick={() => forgetRadio(false)}>
                        Start as a first visit
                    </button>
                    <button type="button" className="button secondary" onClick={() => forgetRadio(true)}>
                        Reset everything
                    </button>
                    <p className="muted">
                        The first forgets the radio — on or off, station, mute, volume — and keeps these settings; the
                        second forgets these too. Then the page reloads.
                    </p>
                </div>
            </fieldset>

            <button type="button" className="button secondary" onClick={() => set(SHOP)}>
                Back to the shop&apos;s settings
            </button>
        </>
    );
}

/* Forgets what this browser remembers — the radio's own (pg-radio), and these
   settings too with `all` — and starts again. */
function forgetRadio(all: boolean) {
    try {
        localStorage.removeItem("pg-radio");
        if (all) localStorage.removeItem(KEY);
    } catch {}
    location.reload();
}

/*
 * The page's own sounds, and the radio stepping back for them: a video or audio
 * of the page, marked data-pg-radio-media — duck, pause or ignore; with no mark
 * it turns the radio down — and two of a site's own from code, duckRadio for a
 * voice assistant, holdRadio for a call.
 */
const MEDIA = [
    ["duck", "Turns the radio down"],
    ["pause", "Has the radio silent"],
    ["ignore", "Leaves the radio alone"],
] as const;

export function PageSounds({ src }: { src: string }) {
    const [media, setMedia] = useState<(typeof MEDIA)[number][0]>("duck");
    const [ducking, setDucking] = useState(false);
    const [holding, setHolding] = useState(false);
    // Leaving the page lets go: the radio is not left down or silent.
    useEffect(
        () => () => {
            duckRadio("assistant", false);
            holdRadio("call", false);
        },
        [],
    );
    return (
        <fieldset>
            <legend>Other sounds of the page</legend>
            <label className="row">
                A video or audio of the page
                <select value={media} onChange={(e) => setMedia(e.target.value as typeof media)}>
                    {MEDIA.map(([value, label]) => (
                        <option key={value} value={value}>
                            {label}
                        </option>
                    ))}
                </select>
            </label>
            <audio controls preload="none" src={src} data-pg-radio-media={media} />
            <p className="muted">
                Play it while the radio is on. Marked data-pg-radio-media=&quot;{media}&quot;; with no mark, it turns the
                radio down.
            </p>
            <div className="actions">
                <button
                    type="button"
                    className="button secondary"
                    aria-pressed={ducking}
                    onClick={() => {
                        duckRadio("assistant", !ducking);
                        setDucking(!ducking);
                    }}
                >
                    {ducking ? "The assistant is done" : "A voice assistant speaks"}
                </button>
                <button
                    type="button"
                    className="button secondary"
                    aria-pressed={holding}
                    onClick={() => {
                        holdRadio("call", !holding);
                        setHolding(!holding);
                    }}
                >
                    {holding ? "The call ends" : "A call comes in"}
                </button>
                <p className="muted">
                    duckRadio(&quot;assistant&quot;) turns it down while it speaks; holdRadio(&quot;call&quot;) has it
                    silent, then back on air where the clock is.
                </p>
            </div>
        </fieldset>
    );
}

/* The stations: grey cards, then the real ones. A card's button plays its station
   — that one's song is fetched now, and no other's. The logo is an address too:
   grey until its file is here, and fetched only as its card comes near. */
export function Stations({ data }: { data: RadioData | null }) {
    return (
        <div className="stations" aria-busy={!data} aria-label={data ? undefined : "Loading the stations"}>
            {data
                ? data.stations.map((st) => (
                      <article key={st.id} className="station" style={{ "--station": st.color } as Vars}>
                          <div className="station-head">
                              <div className="pg-imageGroup station-logo" data-pg-image-frame="">
                                  <img data-pg-image="" loading="lazy" src={st.logo} alt="" width={200} height={200} />
                              </div>
                              <div>
                                  <h3>{st.name}</h3>
                                  <p className="station-genre">{st.genre}</p>
                              </div>
                          </div>
                          <p>{st.text}</p>
                          <ol className="songs">
                              {st.songs.map((song) => (
                                  <li key={song.src}>
                                      <span>{song.title}</span>
                                      <span className="artist">{song.artist}</span>
                                  </li>
                              ))}
                          </ol>
                          <button type="button" className="button secondary" onClick={() => playRadio(st.id)}>
                              Play {st.name}
                          </button>
                      </article>
                  ))
                : LINES.map(([text, ...songs], i) => (
                      <article key={i} className="station" aria-hidden="true">
                          <div className="station-head">
                              <div data-pg-skeleton="circle" style={{ width: "4rem" }} />
                              <div className="words">
                                  <h3 data-pg-skeleton="text" />
                                  <p className="station-genre" data-pg-skeleton="text" />
                              </div>
                          </div>
                          <p data-pg-skeleton="text" style={lines(text)} />
                          <div className="songs">
                              {songs.map((n, k) => (
                                  <span key={k} data-pg-skeleton="text" style={lines(n)} />
                              ))}
                          </div>
                          <span className="play" data-pg-skeleton="" />
                      </article>
                  ))}
        </div>
    );
}

/* A card's grey, line by line: the text, then each song — [on a phone, where the
   cards stand side by side]. */
type Lines = [phone: number, wide: number];
const lines = ([phone, wide]: Lines) => ({ "--lines": phone, "--wide": wide }) as Vars;
const LINES: Lines[][] = [
    [[2, 2], [1, 2], [1, 1]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [2, 2], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [2, 2], [2, 2], [1, 1], [1, 1]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 3], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [2, 2], [1, 1], [1, 2], [1, 2]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
    [[2, 2], [1, 1], [1, 1], [1, 1], [1, 1]],
];

/* ---------------------------------------------------------------------
 * The example page, as the static one. The switches are links to this page,
 * each keeping the other, read once the page is on screen.
 * ------------------------------------------------------------------- */

function useQuery(): URLSearchParams {
    const [query, setQuery] = useState(() => new URLSearchParams());
    useEffect(() => setQuery(new URLSearchParams(location.search)), []);
    return query;
}

function Switch({ query, name, value, children }: { query: URLSearchParams; name: string; value: string; children: ReactNode }) {
    const next = new URLSearchParams(query);
    if (value) next.set(name, value);
    else next.delete(name);
    return (
        <a href={`?${next}`} aria-current={(query.get(name) ?? "") === value ? "true" : undefined}>
            {children}
        </a>
    );
}

export default function InPractice() {
    const query = useQuery();
    const withLenis = query.get("lenis") !== "0";
    const withBar = query.get("bar") !== "0";
    // On a site, at the top — the layout — so that the radio plays on from page to
    // page; the cards and the settings read the same answer.
    const data = useServer<RadioData>(DATA);
    const [settings, setSettings] = useRadioSettings(data);

    return (
        <>
            {/* Demo only: how long the made-up server takes. */}
            <DemoWait />
            <LoadingLine />
            <PlusGuard />
            {withLenis && <SmoothScroll />}
            {withBar && <Bar />}

            {/* The skeleton: the page in .pg-bodyUp, the footer in .pg-bodyDown. What
                is fixed over the page stands outside it. */}
            <div className="pg-body">
                <div className="pg-bodyUp">
                    <header className="site-header">
                        <span className="logo">Corner Shop</span>
                        <nav aria-label="Main">
                            <a href="?" aria-current="page">
                                Radio
                            </a>
                            <a href="/convert">Convert songs</a>
                        </nav>
                    </header>
                    <main>
                        <SchemeSwitch />
                        <div className="radio-settings">
                            <h1>Radio settings</h1>
                            <p className="lead">
                                How the campaigns play between the songs — try them here. A change is on air at once: the
                                station tunes again to its new programme. Kept in this browser.
                            </p>
                            <p className="lead">
                                The stations and the campaigns are fetched after the page: grey until they are here, and the
                                radio starts with them. No song comes along — a station&apos;s is fetched once you choose it.
                            </p>
                            <div className="switches">
                                <div>
                                    <span>Smooth scroll</span>
                                    <Switch query={query} name="lenis" value="">
                                        with Lenis
                                    </Switch>
                                    <Switch query={query} name="lenis" value="0">
                                        without Lenis
                                    </Switch>
                                </div>
                                <div>
                                    <span>Scrollbar</span>
                                    <Switch query={query} name="bar" value="">
                                        our scrollbar
                                    </Switch>
                                    <Switch query={query} name="bar" value="0">
                                        the browser&apos;s
                                    </Switch>
                                </div>
                            </div>
                            <OnAir data={data} />
                            <RadioSettingsPanel data={data} s={settings} set={setSettings}>
                                <PageSounds src="/media/radio/campaigns/tropicorp-advertisement.mp3" />
                            </RadioSettingsPanel>
                        </div>

                        <h2>The stations</h2>
                        <Stations data={data} />
                    </main>
                </div>
                <div className="pg-bodyDown">
                    <footer className="foot">@plusguard/radio</footer>
                </div>
            </div>
        </>
    );
}

/* ---------- The example's own: the colour scheme, one for every example ---- */

function SchemeSwitch() {
    const [choice, setChoice] = useScheme();
    // Before the paint, not after it: no flash of the other one.
    useLayoutEffect(() => {
        const system = matchMedia("(prefers-color-scheme: dark)");
        const apply = () => {
            const dark = choice === "dark" || (choice === "system" && system.matches);
            document.documentElement.dataset.scheme = dark ? "dark" : "light";
        };
        apply();
        system.addEventListener("change", apply);
        return () => system.removeEventListener("change", apply);
    }, [choice]);
    return (
        <div className="scheme" role="group" aria-label="Colour scheme">
            {["system", "light", "dark"].map((c) => (
                <button key={c} type="button" aria-pressed={c === choice} onClick={() => setChoice(c)}>
                    {c[0].toUpperCase() + c.slice(1)}
                </button>
            ))}
        </div>
    );
}

function useScheme() {
    const value = useSyncExternalStore(
        listen,
        () => localStorage.getItem("pg-example-scheme") || "system",
        () => "system",
    );
    const set = (next: string) => {
        localStorage.setItem("pg-example-scheme", next);
        dispatchEvent(new Event("pg-example:kept"));
    };
    return [value, set] as const;
}
function listen(changed: () => void) {
    addEventListener("storage", changed);
    addEventListener("pg-example:kept", changed);
    return () => {
        removeEventListener("storage", changed);
        removeEventListener("pg-example:kept", changed);
    };
}
