import { useEffect, useState } from "react";
import { duckRadio, getRadioState, holdRadio, openRadio, skipToBreak, type RadioState } from "@plusguard/radio";
import { campaigns } from "./data";
import { applyRadioSettings, forgetRadio, loadRadioSettings, radioStations, shopDefaults, type RadioSettings } from "./radio";

/*
 * The radio's settings, to try them: how the campaigns play, how often,
 * which ones, and on which station. Each change is on air at once — the
 * station tunes again to its new programme — and kept in this browser.
 */

const EVERY = [0, 1, 2, 3, 4, 5];
const KIND: Record<string, string> = { song: "Song", jingle: "Jingle", campaign: "Campaign" };

function useRadioState() {
    const [state, setState] = useState<RadioState>(getRadioState);
    useEffect(() => {
        const on = (e: Event) => setState((e as CustomEvent<RadioState>).detail);
        addEventListener("pg-radio:change", on);
        return () => removeEventListener("pg-radio:change", on);
    }, []);
    return state;
}

// The page's own sounds, to see the radio step back: a stand-in for a product
// video's sound, and two of a site's own — a voice assistant, a call.
const MEDIA = [
    ["duck", "Turns the radio down"],
    ["pause", "Has the radio silent"],
    ["ignore", "Leaves the radio alone"],
] as const;

function PageSounds() {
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
            <audio controls src={campaigns[1].src} data-pg-radio-media={media} />
            <p className="muted">
                Play it while the radio is on. Marked data-pg-radio-media="{media}"; with no mark, it turns the radio
                down.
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
                    duckRadio("assistant") turns it down while it speaks; holdRadio("call") has it silent, then back on
                    air where the clock is.
                </p>
            </div>
        </fieldset>
    );
}

export function RadioPage() {
    const [s, setS] = useState<RadioSettings>(loadRadioSettings);
    const radio = useRadioState();
    // The jump buttons' word, until the settings or the station change.
    const [note, setNote] = useState("");
    useEffect(() => setNote(""), [radio.station]);
    const set = (change: Partial<RadioSettings>) => {
        const next = { ...s, ...change };
        setS(next);
        setNote("");
        applyRadioSettings(next);
    };
    const toggleCampaign = (src: string, on: boolean) =>
        set({ campaigns: on ? [...s.campaigns, src] : s.campaigns.filter((c) => c !== src) });

    const station = radioStations.find((st) => st.id === radio.station);
    // Waiting for a song to end takes minutes: jump to just before the break.
    const skip = (kind: "campaign" | "jingle") =>
        setNote(skipToBreak(kind) ? "" : `${station?.name ?? "This station"} has no ${kind}s with these settings.`);

    return (
        <div className="radio-settings">
            <h1>Radio settings</h1>
            <p className="lead">
                How the campaigns play between the songs — try them here. A change is on air at once: the station
                tunes again to its new programme. Kept in this browser.
            </p>

            <section className="now">
                <div>
                    <span className="muted">On air</span>
                    <strong>
                        {radio.on
                            ? `${station?.name ?? radio.station}${radio.song ? ` — ${radio.song.title}` : ""}`
                            : "Off"}
                    </strong>
                    {radio.on && radio.kind && <span className="tag" data-kind={radio.kind}>{KIND[radio.kind]}</span>}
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

            <fieldset>
                <legend>Apply to</legend>
                <select value={s.target} onChange={(e) => set({ target: e.target.value })}>
                    <option value="all">Every station</option>
                    {radioStations.map((st) => (
                        <option key={st.id} value={st.id}>
                            Only {st.name}
                        </option>
                    ))}
                </select>
                <p className="muted">With one station chosen, the others keep the shop's settings.</p>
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
                                {n === 0 ? "— none —" : n === 1 ? "song" : `${n} songs`}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="row">
                    A jingle after every
                    <select value={s.jingleEvery} onChange={(e) => set({ jingleEvery: Number(e.target.value) })}>
                        {EVERY.map((n) => (
                            <option key={n} value={n}>
                                {n === 0 ? "— none —" : n === 1 ? "song" : `${n} songs`}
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
                {campaigns.map((c) => (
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

            <PageSounds />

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

            <button type="button" className="button secondary" onClick={() => set(shopDefaults)}>
                Back to the shop's settings
            </button>
        </div>
    );
}
