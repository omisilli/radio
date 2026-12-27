"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import {
    duckRadio,
    getRadioState,
    holdRadio,
    initRadio,
    openRadio,
    skipToBreak,
    type RadioOptions,
    type RadioSong,
    type RadioState,
    type RadioStation,
} from "@plusguard/radio";
import "@plusguard/radio/index.css";

/*
 * Next (App Router). The radio hangs on <body>, not on the app: once
 * started, no page change and no re-render touches it. Start it once, in
 * the root layout — a layout is not mounted again as the pages change, so
 * the music plays on from page to page:
 *
 *   <body>
 *       <RadioInit options={{ stations, jingles, campaigns, startOn: true }} />
 *       {children}
 *   </body>
 *
 * Once for the app, not once per mount: React runs an effect twice in
 * development, and the radio is not to be torn down — so a flag, and no
 * cleanup. Settings changed later go through initRadio again (below).
 */
let started = false;

export function RadioInit({ options }: { options: RadioOptions }) {
    useEffect(() => {
        if (started) return;
        started = true;
        initRadio(options);
        // options: read once, at the start.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    return null;
}

/* What the radio is doing — on, the station, the song, muted, held — kept
   up to date by its pg-radio:change event. Read once more as it starts
   listening: on the first page, RadioInit's effect starts the radio after
   this component's first render, and its first change may come before the
   listener. */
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

/*
 * On air: the station and the song, what kind it is, muted or held; a
 * button that opens the wheel (openRadio), and two that jump to just
 * before the next break — waiting for a song to end takes minutes.
 */
export function OnAir({ stations }: { stations: RadioStation[] }) {
    const radio = useRadioState();
    // The jump buttons' word, until the radio changes — another station,
    // new settings.
    const [note, setNote] = useState("");
    useEffect(() => setNote(""), [radio]);
    const station = stations.find((st) => st.id === radio.station);
    const skip = (kind: "campaign" | "jingle") =>
        setNote(skipToBreak(kind) ? "" : `${station?.name ?? "This station"} has no ${kind}s with these settings.`);

    return (
        <section className="now">
            <div>
                <span className="muted">On air</span>
                <strong>
                    {radio.on ? `${station?.name ?? radio.station}${radio.song ? ` — ${radio.song.title}` : ""}` : "Off"}
                </strong>
                {radio.on && radio.kind && (
                    <span className="tag" data-kind={radio.kind}>
                        {KIND[radio.kind]}
                    </span>
                )}
                {radio.muted && <span className="tag">Muted</span>}
                {radio.held && <span className="tag">Held</span>}
            </div>
            <button type="button" className="button" onClick={openRadio}>
                Pick a station
            </button>
            <div className="skip">
                <button type="button" className="button secondary" disabled={!radio.on} onClick={() => skip("campaign")}>
                    Jump to the next campaign
                </button>
                <button type="button" className="button secondary" disabled={!radio.on} onClick={() => skip("jingle")}>
                    Jump to the next jingle
                </button>
                <p className="muted">
                    {note ||
                        (radio.on
                            ? "4 seconds before it — on this page only; a reload puts it back on the shared clock."
                            : "Turn the radio on first.")}
                </p>
            </div>
        </section>
    );
}

/*
 * The page's own sounds, and the radio stepping back for them: a video or
 * audio of the page, marked data-pg-radio-media — duck, pause or ignore;
 * with no mark it turns the radio down — and two of a site's own from code,
 * duckRadio for a voice assistant, holdRadio for a call.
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
                Play it while the radio is on. Marked data-pg-radio-media=&quot;{media}&quot;; with no mark, it turns
                the radio down.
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

/*
 * The radio's settings, to try them: how the campaigns play, how often,
 * which ones, on which station, and how a first visit finds it. Kept in
 * this browser, and on air at once — initRadio again with the new options:
 * the same sound, the station tuned again to its new programme.
 */
export type RadioSettings = {
    /** "all", or one station's id: the rest keep the site's defaults. */
    target: string;
    campaignMode: "duck" | "pause";
    /** A campaign after every this many songs; 0, none. */
    campaignEvery: number;
    jingleEvery: number;
    /** The music under a campaign, 0–1. */
    duck: number;
    /** The campaigns that take turns, by file. */
    campaigns: string[];
    /** A first visit finds the radio on (sounding at the first tap), or off. */
    startOn: boolean;
    /** And its volume, 0–1. */
    startVolume: number;
};

/* What the settings are chosen from: the site's stations and breaks, and
   its own defaults. */
export type RadioLibrary = {
    stations: RadioStation[];
    jingles: RadioSong[];
    campaigns: (RadioSong & { text?: string })[];
    defaults: RadioSettings;
    defaultStation?: string;
    /** Change it when the stations change: everyone starts on the default again. */
    version?: string;
};

const KEY = "pg-example-radio-settings";

export function loadRadioSettings(lib: RadioLibrary): RadioSettings {
    try {
        return { ...lib.defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
        return lib.defaults;
    }
}

/* The settings as the radio's options. */
export function radioOptions(lib: RadioLibrary, s: RadioSettings): RadioOptions {
    const d = lib.defaults;
    const rules = {
        campaigns: lib.campaigns.filter((c) => s.campaigns.includes(c.src)),
        campaignMode: s.campaignMode,
        campaignEvery: s.campaignEvery,
        jingleEvery: s.jingleEvery,
    };
    const all = s.target === "all";
    return {
        // One station: its own rules; every station: the radio's.
        stations: all ? lib.stations : lib.stations.map((st) => (st.id === s.target ? { ...st, ...rules } : st)),
        defaultStation: lib.defaultStation,
        jingles: lib.jingles,
        ...(all
            ? rules
            : {
                  campaigns: lib.campaigns.filter((c) => d.campaigns.includes(c.src)),
                  campaignMode: d.campaignMode,
                  campaignEvery: d.campaignEvery,
                  jingleEvery: d.jingleEvery,
              }),
        duck: s.duck,
        startOn: s.startOn,
        startVolume: s.startVolume,
        version: lib.version,
    };
}

/* Kept in this browser, and on air at once. */
export function applyRadioSettings(lib: RadioLibrary, s: RadioSettings) {
    try {
        localStorage.setItem(KEY, JSON.stringify(s));
    } catch {}
    initRadio(radioOptions(lib, s));
}

/* Forgets what this browser remembers — the radio's own (pg-radio), and
   these settings too with `all` — and starts again. */
export function forgetRadio(all: boolean) {
    try {
        localStorage.removeItem("pg-radio");
        if (all) localStorage.removeItem(KEY);
    } catch {}
    location.reload();
}

const EVERY = [0, 1, 2, 3, 4, 5];
const every = (n: number) => (n === 0 ? "— none —" : n === 1 ? "song" : `${n} songs`);

/* children: shown between the settings and "Start over" — the page's
   own sounds, on the example's page. */
export function RadioSettingsPanel({ lib, children }: { lib: RadioLibrary; children?: ReactNode }) {
    // What this browser keeps is read once the page is there: the server does
    // not know it, and its HTML must match the first render.
    const [s, setS] = useState<RadioSettings>(lib.defaults);
    useLayoutEffect(() => setS(loadRadioSettings(lib)), [lib]);
    const set = (change: Partial<RadioSettings>) => {
        const next = { ...s, ...change };
        setS(next);
        applyRadioSettings(lib, next);
    };
    const toggleCampaign = (src: string, on: boolean) =>
        set({ campaigns: on ? [...s.campaigns, src] : s.campaigns.filter((c) => c !== src) });

    return (
        <>
            <fieldset>
                <legend>Apply to</legend>
                <select value={s.target} onChange={(e) => set({ target: e.target.value })}>
                    <option value="all">Every station</option>
                    {lib.stations.map((st) => (
                        <option key={st.id} value={st.id}>
                            Only {st.name}
                        </option>
                    ))}
                </select>
                <p className="muted">With one station chosen, the others keep the shop&apos;s settings.</p>
            </fieldset>

            <fieldset>
                <legend>A campaign plays</legend>
                <label className="choice">
                    <input
                        type="radio"
                        name="mode"
                        checked={s.campaignMode === "duck"}
                        onChange={() => set({ campaignMode: "duck" })}
                    />
                    <span>
                        <strong>Over the music</strong>
                        <span className="muted">The next song starts quietly under it, and comes up when it ends.</span>
                    </span>
                </label>
                <label className="choice">
                    <input
                        type="radio"
                        name="mode"
                        checked={s.campaignMode === "pause"}
                        onChange={() => set({ campaignMode: "pause" })}
                    />
                    <span>
                        <strong>Between the songs</strong>
                        <span className="muted">The music stops, the campaign plays, then the next song.</span>
                    </span>
                </label>
            </fieldset>

            <fieldset>
                <legend>How often</legend>
                <label className="row">
                    A campaign after every
                    <select value={s.campaignEvery} onChange={(e) => set({ campaignEvery: Number(e.target.value) })}>
                        {EVERY.map((n) => (
                            <option key={n} value={n}>
                                {every(n)}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="row">
                    A jingle after every
                    <select value={s.jingleEvery} onChange={(e) => set({ jingleEvery: Number(e.target.value) })}>
                        {EVERY.map((n) => (
                            <option key={n} value={n}>
                                {every(n)}
                            </option>
                        ))}
                    </select>
                </label>
                <p className="muted">Where a campaign falls, no jingle.</p>
            </fieldset>

            <fieldset disabled={s.campaignMode !== "duck"}>
                <legend>The music under a campaign</legend>
                <label className="row">
                    <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={s.duck}
                        onChange={(e) => set({ duck: Number(e.target.value) })}
                    />
                    {Math.round(s.duck * 100)}%
                </label>
                <p className="muted">Also how loud it stays while a video of the page plays.</p>
            </fieldset>

            <fieldset>
                <legend>Campaigns, in turn</legend>
                {lib.campaigns.map((c) => (
                    <label key={c.src} className="choice">
                        <input
                            type="checkbox"
                            checked={s.campaigns.includes(c.src)}
                            onChange={(e) => toggleCampaign(c.src, e.target.checked)}
                        />
                        <span>
                            <strong>{c.title}</strong>
                            <span className="muted">
                                {c.text} {c.duration} s.
                            </span>
                        </span>
                    </label>
                ))}
            </fieldset>

            <fieldset>
                <legend>On a first visit</legend>
                <label className="choice">
                    <input type="radio" name="start" checked={s.startOn} onChange={() => set({ startOn: true })} />
                    <span>
                        <strong>The radio is on</strong>
                        <span className="muted">
                            On the default station. Browsers hold sound back until the visitor taps: the button
                            pulses, and plays when pressed.
                        </span>
                    </span>
                </label>
                <label className="choice">
                    <input type="radio" name="start" checked={!s.startOn} onChange={() => set({ startOn: false })} />
                    <span>
                        <strong>The radio is off</strong>
                        <span className="muted">Until the visitor turns it on.</span>
                    </span>
                </label>
                <label className="row">
                    Volume
                    <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={s.startVolume}
                        onChange={(e) => set({ startVolume: Number(e.target.value) })}
                    />
                    {Math.round(s.startVolume * 100)}%
                </label>
                <p className="muted">
                    Only a visitor this browser has not seen — after that, their own. “Start as a first visit” below
                    shows it.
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
                        The first forgets the radio — on or off, station, mute, volume — and keeps these settings;
                        the second forgets these too. Then the page reloads.
                    </p>
                </div>
            </fieldset>

            <button type="button" className="button secondary" onClick={() => set(lib.defaults)}>
                Back to the shop&apos;s settings
            </button>
        </>
    );
}
