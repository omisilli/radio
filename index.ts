/*
 * radio — stations for a store, picked from a wheel in the corner.
 *
 * Off until the visitor turns it on. Every station is always on air: its
 * songs, jingles and campaigns run on a clock, so tuning in lands mid-song
 * and everyone hears the same moment. The radio lives outside the page's
 * own content, so on a site that changes pages without reloading (React,
 * Vue…) it never stops; on one that reloads, it picks up where the clock
 * is. The station, the volume and on/off are kept in this browser.
 *
 *   initRadio({ stations: [...] })       once; calling again updates it
 *
 * or, with no script of your own, a <script type="application/json"
 * data-pg-radio> holding the same options.
 *
 * Only the playing file loads; the next one is fetched near the end of the
 * current one. Muting stops the download too: unmuted, the station jumps to
 * where its clock is now, so it seems never to have stopped.
 */

export type RadioSong = {
    /** The file: an MP3, 160 kbps stereo is plenty. */
    src: string;
    title: string;
    artist?: string;
    /** Its length in seconds: the station's clock is built from these. */
    duration: number;
};

export type RadioStation = {
    id: string;
    name: string;
    /** A square image: the station on the wheel and on the button. */
    logo?: string;
    genre?: string;
    songs: RadioSong[];
    /** This station's own; otherwise the radio's. */
    jingles?: RadioSong[];
    campaigns?: RadioSong[];
    campaignEvery?: number;
    campaignMode?: "duck" | "pause";
    jingleEvery?: number;
};

export type RadioOptions = {
    stations: RadioStation[];
    /** The station a first visit hears: the first one if not given. */
    defaultStation?: string;
    /** Short station calls between songs, for every station without its own. */
    jingles?: RadioSong[];
    /** Spoken campaigns, for every station without its own. */
    campaigns?: RadioSong[];
    /** A campaign after every this many songs; 0, none. Default 3. */
    campaignEvery?: number;
    /**
     * "duck": the next song starts quietly under the campaign, and comes up
     * when it ends. "pause": the music stops, the campaign plays, the next
     * song follows. Default "duck".
     */
    campaignMode?: "duck" | "pause";
    /** A jingle after every this many songs (where no campaign is); 0, none. Default 2. */
    jingleEvery?: number;
    /** How loud the music stays under a campaign or a video of the page: 0–1. Default 0.2. */
    duck?: number;
    /** A short burst of static between stations. Default true. */
    noise?: boolean;
    /**
     * A first visit finds the radio on, on the default station — sounding
     * at the first tap, as browsers want. Default false: off until turned on.
     */
    startOn?: boolean;
    /** A first visit's volume, 0–1; after that, the visitor's own. Default 0.8. */
    startVolume?: number;
    /** Change it to forget everyone's saved station (say, the stations changed). */
    version?: string;
    /** Words on the controls, for another language. */
    labels?: Partial<typeof LABELS>;
};

const LABELS = {
    radio: "Radio",
    stations: "Radio stations",
    off: "Radio off",
    mute: "Mute",
    unmute: "Unmute",
    volume: "Volume",
    close: "Close",
    pick: "Pick a station",
    resume: "Tap to resume the radio",
    campaign: "Campaign",
    jingle: "Station call",
};

export type RadioState = {
    on: boolean;
    muted: boolean;
    volume: number;
    station: string;
    song: RadioSong | null;
    /** "song", "jingle" or "campaign". */
    kind: Slot["kind"] | null;
    /** The browser would not start the sound without a tap. */
    blocked: boolean;
    /** Something of the page has the radio silent for now: holdRadio, or a data-pg-radio-media="pause" video. */
    held: boolean;
};

type Slot = { song: RadioSong; kind: "song" | "jingle" | "campaign"; start: number; overlay?: RadioSong };
type Programme = { slots: Slot[]; length: number; shift: number };

const KEY = "pg-radio";
const EVENT = "pg-radio:change";

let options: Required<Omit<RadioOptions, "defaultStation" | "version" | "labels" | "jingles" | "campaigns">> &
    Pick<RadioOptions, "jingles" | "campaigns" | "version"> & { defaultStation: string; labels: typeof LABELS };
let programmes = new Map<string, Programme>();
let state: RadioState = { on: false, muted: false, volume: 0.8, station: "", song: null, kind: null, blocked: false, held: false };

let music: HTMLAudioElement;
let overlay: HTMLAudioElement;
let next: HTMLAudioElement | null = null;
let playing: { station: string; index: number } | null = null;
let overlayOn = false;
// Seconds this page's clock runs ahead: only skipToBreak moves it.
let ahead = 0;
// What turns the radio down, and what has it silent: the page's own media,
// and names given to duckRadio / holdRadio.
const ducks = new Set<unknown>();
const holds = new Set<unknown>();

// --- Saved choice -------------------------------------------------------

type Saved = { v?: string; station?: string; on?: boolean; muted?: boolean; volume?: number };

function load(): Saved {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) || "{}") as Saved;
        // Another version of the stations: start over.
        return saved.v === (options.version ?? "") ? saved : {};
    } catch {
        return {};
    }
}

function save() {
    try {
        const saved: Saved = { v: options.version ?? "", station: state.station, on: state.on, muted: state.muted, volume: state.volume };
        localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {}
}

// --- The clock ----------------------------------------------------------

/*
 * A station's programme: its songs in order, a jingle or a campaign after
 * every so many, repeated until every song, jingle and campaign has had its
 * turn — then again, forever. A "duck" campaign takes no time of its own:
 * it rides on the start of the song after it.
 */
function build(station: RadioStation): Programme {
    const songs = station.songs;
    const campaigns = station.campaigns ?? options.campaigns ?? [];
    const jingles = station.jingles ?? options.jingles ?? [];
    const everyCampaign = campaigns.length ? (station.campaignEvery ?? options.campaignEvery) : 0;
    const everyJingle = jingles.length ? (station.jingleEvery ?? options.jingleEvery) : 0;
    const mode = station.campaignMode ?? options.campaignMode;

    const slots: Slot[] = [];
    let time = 0;
    let c = 0;
    let j = 0;
    let pending: RadioSong | undefined;
    const add = (song: RadioSong, kind: Slot["kind"]) => {
        slots.push({ song, kind, start: time, overlay: kind === "song" ? pending : undefined });
        if (kind === "song") pending = undefined;
        time += Math.max(1, song.duration);
    };

    for (let k = 0; k < songs.length * 24; k++) {
        add(songs[k % songs.length], "song");
        const count = k + 1;
        if (everyCampaign && count % everyCampaign === 0) {
            const campaign = campaigns[c++ % campaigns.length];
            if (mode === "duck") pending = campaign;
            else add(campaign, "campaign");
        } else if (everyJingle && count % everyJingle === 0) {
            add(jingles[j++ % jingles.length], "jingle");
        }
        const round = count % songs.length === 0;
        if (round && (!campaigns.length || c % campaigns.length === 0) && (!jingles.length || j % jingles.length === 0)) break;
    }
    // A campaign at the very end rides on the first song.
    if (pending && slots[0] && !slots[0].overlay) slots[0].overlay = pending;

    // Each station starts its programme at its own moment, so two stations
    // are not always at the top of a song together.
    let shift = 0;
    for (const ch of station.id) shift = (shift * 31 + ch.charCodeAt(0)) >>> 0;
    return { slots, length: time || 1, shift: shift % (time || 1) };
}

/** Where the station is now: which slot, and how far into it. */
function locate(id: string) {
    const p = programmes.get(id)!;
    const at = (((Date.now() / 1000 + ahead + p.shift) % p.length) + p.length) % p.length;
    let index = p.slots.length - 1;
    for (let i = 0; i < p.slots.length; i++) {
        if (p.slots[i].start + p.slots[i].song.duration > at) {
            index = i;
            break;
        }
    }
    return { index, offset: Math.max(0, at - p.slots[index].start) };
}

// --- Playing --------------------------------------------------------------

function station(id: string) {
    return options.stations.find((s) => s.id === id);
}

function seek(el: HTMLAudioElement, src: string, offset: number) {
    const go = () => {
        try {
            el.currentTime = offset;
        } catch {}
    };
    if (el.getAttribute("src") !== src) {
        el.src = src;
        el.addEventListener("loadedmetadata", go, { once: true });
    } else go();
}

function start(index: number, offset: number) {
    const p = programmes.get(state.station);
    if (!p) return;
    const slot = p.slots[index];
    playing = { station: state.station, index };
    state.song = slot.song;
    state.kind = slot.kind;
    // Fetched ahead for the station before this one: not wanted any more.
    if (next && next.getAttribute("src") !== slot.song.src) drop(next);
    next = null;

    seek(music, slot.song.src, offset);
    drop(overlay);
    overlayOn = false;
    if (slot.overlay && offset < slot.overlay.duration) {
        overlayOn = true;
        // What is heard is the campaign, the song under it: say so.
        state.song = slot.overlay;
        state.kind = "campaign";
        seek(overlay, slot.overlay.src, offset);
        play(overlay);
    }
    level(true);
    play(music);
    session();
    render();
}

function play(el: HTMLAudioElement) {
    el.play().then(
        () => {
            if (state.blocked) {
                state.blocked = false;
                render();
            }
        },
        (e: DOMException) => {
            // No tap yet on this page: the browser holds the sound back. Nor is
            // the file fetched for nothing — the visitor may never press.
            if (e.name === "NotAllowedError") {
                drop(music);
                drop(overlay);
                state.blocked = true;
                render();
            }
        },
    );
}

/** On air, where the station's clock is now. */
function tune() {
    if (!state.on || state.muted || state.held) return;
    const { index, offset } = locate(state.station);
    start(index, offset);
}

/** Lets go of the file: what is still on its way stops coming. */
function drop(el: HTMLAudioElement) {
    el.pause();
    if (!el.hasAttribute("src")) return;
    el.removeAttribute("src");
    el.load();
}

/** Silent. letGo — off, muted: what is on its way stops coming too. */
function stopSound(letGo = false) {
    music.pause();
    overlay.pause();
    overlayOn = false;
    if (letGo) for (const el of [music, overlay, next]) if (el) drop(el);
    next = null;
}

function onEnded() {
    if (!playing || playing.station !== state.station) return;
    const p = programmes.get(state.station)!;
    // Back to the clock — but never the same slot again: a file a little
    // shorter than its stated length would play twice.
    const now = locate(state.station);
    if (now.index === playing.index) start((playing.index + 1) % p.slots.length, 0);
    else start(now.index, now.offset);
}

function onTime() {
    if (next || !playing) return;
    const remaining = music.duration - music.currentTime;
    if (!(remaining < 20)) return;
    // Near the end: fetch the next file, so it starts at once.
    const p = programmes.get(playing.station)!;
    const slot = p.slots[(playing.index + 1) % p.slots.length];
    next = new Audio();
    next.preload = "auto";
    next.src = slot.song.src;
    if (slot.overlay) new Audio().src = slot.overlay.src;
}

// --- Loudness -------------------------------------------------------------

let ramp = 0;
/** The music's volume: lower under a campaign or a video of the page. */
function level(now = false) {
    const target = state.volume * (overlayOn || ducks.size ? options.duck : 1);
    overlay.volume = state.volume;
    clearInterval(ramp);
    if (now) {
        music.volume = target;
        return;
    }
    ramp = window.setInterval(() => {
        const step = (target - music.volume) * 0.35;
        if (Math.abs(step) < 0.005) {
            music.volume = target;
            clearInterval(ramp);
        } else music.volume = Math.min(1, Math.max(0, music.volume + step));
    }, 40);
}

/*
 * A sounding video or audio of the page turns the radio down — or, marked
 * data-pg-radio-media="pause", has it silent until it stops; "ignore", leaves
 * it alone.
 */
function watchMedia(e: Event) {
    const el = e.target;
    if (!(el instanceof HTMLMediaElement) || el === music || el === overlay) return;
    const how = el.getAttribute("data-pg-radio-media");
    const sounding = how !== "ignore" && !el.paused && !el.ended && !el.muted && el.volume > 0;
    ducks.delete(el);
    holds.delete(el);
    if (sounding) (how === "pause" ? holds : ducks).add(el);
    quiet();
}

/** After a duck or a hold comes or goes: the radio's loudness, and whether it sounds at all. */
function quiet() {
    if (!options) return;
    const held = holds.size > 0;
    if (held !== state.held) {
        state.held = held;
        // Silent: stopped, as muted. Free again: on air where the clock is now.
        if (held) stopSound();
        else tune();
        render();
    }
    level();
}

// --- Static between stations ---------------------------------------------

let audioCtx: AudioContext | null = null;
function noise() {
    if (!options.noise || state.muted) return;
    try {
        audioCtx ??= new AudioContext();
        const ctx = audioCtx;
        const length = Math.floor(ctx.sampleRate * 0.35);
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const band = ctx.createBiquadFilter();
        band.type = "bandpass";
        band.frequency.value = 1800;
        band.Q.value = 0.7;
        const gain = ctx.createGain();
        const t = ctx.currentTime;
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.12 * state.volume, t + 0.03);
        gain.gain.linearRampToValueAtTime(0, t + 0.35);
        src.connect(band).connect(gain).connect(ctx.destination);
        src.start();
    } catch {}
}

// --- The controls -----------------------------------------------------------

let root: HTMLElement;
let button: HTMLButtonElement;
let muteButton: HTMLButtonElement;
let wheel: HTMLDialogElement;
let center: HTMLElement;
let volume: HTMLInputElement;
let preview: string | null = null;

const ICON_RADIO =
    '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m7 7.5 9.5-4.5"/><rect x="2.5" y="7.5" width="19" height="13" rx="3.5"/><circle cx="8.75" cy="14" r="3.25"/><circle cx="8.75" cy="14" r=".9" fill="currentColor" stroke="none"/><path d="M15 11.5h3.5M15 14h3.5M15 16.5h3.5"/></svg>';
const ICON_OFF =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="m5.6 5.6 12.8 12.8" stroke="currentColor" stroke-width="2"/></svg>';
const ICON_SOUND =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICON_MUTED =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, html = "") {
    const node = document.createElement(tag);
    node.className = className;
    if (html) node.innerHTML = html;
    return node;
}

function logo(src: string | undefined, className: string) {
    const group = el("span", `pg-imageGroup ${className}`);
    if (src) {
        const img = document.createElement("img");
        img.src = src;
        img.alt = "";
        img.decoding = "async";
        group.append(img);
    }
    return group;
}

function mount() {
    const L = options.labels;
    root = el("div", "pg-radio");

    button = el("button", "pg-radio-button");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => {
        if (state.blocked) {
            state.blocked = false;
            tune();
            return;
        }
        open();
    });

    muteButton = el("button", "pg-radio-mute");
    muteButton.type = "button";
    muteButton.addEventListener("click", () => muteRadio(!state.muted));

    root.append(button, muteButton);

    wheel = el("dialog", "pg-radio-wheel");
    // Smooth-scroll libraries (Lenis) leave the page alone under it: index.css holds it still.
    wheel.setAttribute("data-lenis-prevent", "");
    wheel.setAttribute("aria-label", L.stations);
    const ring = el("div", "pg-radio-ring");
    const all = [...options.stations.map((s) => s.id), "off"];
    ring.style.setProperty("--pg-radio-count", String(all.length));
    all.forEach((id, i) => {
        const s = station(id);
        const item = el("button", `pg-radio-station${s ? "" : " pg-radio-off"}`);
        item.type = "button";
        item.dataset.pgRadioStation = id;
        item.style.setProperty("--pg-radio-i", String(i));
        item.setAttribute("aria-label", s ? s.name : L.off);
        item.append(s ? logo(s.logo, "pg-radio-station-logo") : el("span", "pg-radio-station-logo", ICON_OFF));
        item.addEventListener("click", () => {
            if (s) playRadio(s.id);
            else stopRadio();
            close();
        });
        const show = () => {
            preview = id;
            renderCenter();
        };
        const hide = () => {
            if (preview === id) preview = null;
            renderCenter();
        };
        item.addEventListener("pointerenter", show);
        item.addEventListener("focus", show);
        item.addEventListener("pointerleave", hide);
        item.addEventListener("blur", hide);
        ring.append(item);
    });

    center = el("div", "pg-radio-center");
    center.setAttribute("aria-live", "polite");
    const controls = el("div", "pg-radio-controls");
    const centerMute = el("button", "pg-radio-mute pg-radio-center-mute");
    centerMute.type = "button";
    centerMute.addEventListener("click", () => muteRadio(!state.muted));
    volume = el("input", "pg-radio-volume");
    volume.type = "range";
    volume.min = "0";
    volume.max = "1";
    volume.step = "0.05";
    volume.setAttribute("aria-label", L.volume);
    volume.addEventListener("input", () => setRadioVolume(Number(volume.value)));
    controls.append(centerMute, volume);
    // The middle of the wheel: what is on air, and under it the controls.
    const middle = el("div", "pg-radio-middle");
    middle.append(center, controls);
    ring.append(middle);

    const closeButton = el("button", "pg-radio-close", "×");
    closeButton.type = "button";
    closeButton.setAttribute("aria-label", L.close);
    closeButton.addEventListener("click", close);

    wheel.append(ring, closeButton);
    // A click on the dimmed page around the wheel closes it.
    wheel.addEventListener("click", (e) => {
        if (e.target === wheel) close();
    });
    wheel.addEventListener("keydown", keys);
    wheel.addEventListener("close", () => root.removeAttribute("data-pg-radio-open"));

    document.body.append(root, wheel);
}

// Arrows go round the wheel.
function keys(e: KeyboardEvent) {
    const items = [...wheel.querySelectorAll<HTMLButtonElement>(".pg-radio-station")];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let to: number | undefined;
    if (move) to = (at + move + items.length) % items.length;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = items.length - 1;
    if (to === undefined) return;
    e.preventDefault();
    items[to].focus();
}

function open() {
    if (wheel.open) return;
    wheel.showModal();
    root.setAttribute("data-pg-radio-open", "");
    const current = wheel.querySelector<HTMLButtonElement>(`[data-pg-radio-station="${state.on ? state.station : "off"}"]`);
    current?.focus();
}

function close() {
    if (wheel.open) wheel.close();
}

function renderCenter() {
    const L = options.labels;
    const id = preview ?? (state.on ? state.station : null);
    const s = id ? station(id) : undefined;
    const live = !!s && s.id === state.station && state.on;
    const song = live ? state.song : null;
    const kind = live && state.kind !== "song" ? (state.kind === "campaign" ? L.campaign : L.jingle) : "";
    center.innerHTML = "";
    if (id === "off") {
        center.append(el("span", "pg-radio-center-off", ICON_OFF), text("p", "pg-radio-name", L.off));
        return;
    }
    if (!s) {
        center.append(text("p", "pg-radio-name", L.pick));
        return;
    }
    center.append(logo(s.logo, "pg-radio-center-logo"), text("p", "pg-radio-name", s.name));
    if (song) {
        center.append(text("p", "pg-radio-song", kind || song.title));
        if (!kind && song.artist) center.append(text("p", "pg-radio-artist", song.artist));
    } else if (s.genre) center.append(text("p", "pg-radio-artist", s.genre));
}

function text(tag: "p" | "span", className: string, value: string) {
    const node = el(tag, className);
    node.textContent = value;
    return node;
}

function render() {
    if (!root) return;
    const L = options.labels;
    const s = station(state.station);
    const mode = !state.on ? "off" : state.blocked ? "blocked" : state.muted ? "muted" : state.held ? "held" : "on";
    root.dataset.pgRadioState = mode;

    button.innerHTML = "";
    // Off: ⊘ and, under it, "Radio".
    if (!state.on) button.append(el("span", "pg-radio-button-icon", ICON_OFF), text("span", "pg-radio-button-text", L.radio));
    else if (s?.logo) button.append(logo(s.logo, "pg-radio-button-logo"));
    else button.append(el("span", "pg-radio-button-icon", ICON_RADIO));
    button.append(el("span", "pg-radio-bars", "<i></i><i></i><i></i>"));
    const what = state.on && s ? `${s.name}${state.song && state.kind === "song" ? ` — ${state.song.title}` : ""}` : L.off;
    button.setAttribute("aria-label", state.blocked ? L.resume : `${L.radio}: ${what}`);
    button.title = state.blocked ? L.resume : what;

    for (const m of root.ownerDocument.querySelectorAll<HTMLButtonElement>(".pg-radio-mute")) {
        m.innerHTML = state.muted ? ICON_MUTED : ICON_SOUND;
        m.setAttribute("aria-label", state.muted ? L.unmute : L.mute);
        m.setAttribute("aria-pressed", String(state.muted));
        m.disabled = !state.on;
    }
    volume.value = String(state.volume);
    for (const item of wheel.querySelectorAll<HTMLButtonElement>(".pg-radio-station")) {
        const id = item.dataset.pgRadioStation;
        item.setAttribute("aria-pressed", String(state.on ? id === state.station : id === "off"));
    }
    renderCenter();
    window.dispatchEvent(new CustomEvent(EVENT, { detail: getRadioState() }));
}

// --- Lock screen and headphones --------------------------------------------

function session() {
    if (!("mediaSession" in navigator)) return;
    const s = station(state.station);
    if (!state.on || !s || !state.song) {
        navigator.mediaSession.metadata = null;
        return;
    }
    const L = options.labels;
    const kind = state.kind === "campaign" ? L.campaign : state.kind === "jingle" ? L.jingle : "";
    navigator.mediaSession.metadata = new MediaMetadata({
        title: kind || state.song.title,
        artist: kind ? s.name : state.song.artist ?? "",
        album: s.name,
        artwork: s.logo ? [{ src: new URL(s.logo, location.href).href }] : [],
    });
}

function hookSession() {
    if (!("mediaSession" in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (action: MediaSessionAction, fn: () => void) => {
        try {
            ms.setActionHandler(action, fn);
        } catch {}
    };
    set("play", () => (state.on ? muteRadio(false) : playRadio()));
    set("pause", () => muteRadio(true));
    set("nexttrack", () => nextStation());
    set("previoustrack", () => nextStation(-1));
}

// --- The API ------------------------------------------------------------------

/** Sets the radio up, or updates it. Its sound and controls stay put from then on. */
export function initRadio(opts: RadioOptions) {
    if (!opts.stations?.length) return;
    const first = !options;
    options = {
        stations: opts.stations,
        defaultStation: opts.stations.some((s) => s.id === opts.defaultStation) ? opts.defaultStation! : opts.stations[0].id,
        jingles: opts.jingles,
        campaigns: opts.campaigns,
        campaignEvery: opts.campaignEvery ?? 3,
        campaignMode: opts.campaignMode ?? "duck",
        jingleEvery: opts.jingleEvery ?? 2,
        duck: opts.duck ?? 0.2,
        noise: opts.noise ?? true,
        startOn: opts.startOn ?? false,
        startVolume: Math.min(1, Math.max(0, opts.startVolume ?? 0.8)),
        version: opts.version,
        labels: { ...LABELS, ...opts.labels },
    };
    programmes = new Map(opts.stations.map((s) => [s.id, build(s)]));

    if (!first) {
        // Updated: same sound, new stations.
        root?.remove();
        wheel?.remove();
        mount();
        if (!station(state.station)) state.station = options.defaultStation;
        render();
        // The programme may have changed (campaigns, jingles): on air from it now.
        if (state.on && !state.muted) tune();
        return;
    }

    music = new Audio();
    music.preload = "auto";
    overlay = new Audio();
    music.addEventListener("ended", onEnded);
    music.addEventListener("timeupdate", onTime);
    overlay.addEventListener("ended", () => {
        overlayOn = false;
        level();
        // The song comes up: it is on air now.
        const slot = playing && programmes.get(playing.station)?.slots[playing.index];
        if (slot && playing!.station === state.station) {
            state.song = slot.song;
            state.kind = slot.kind;
            session();
            render();
        }
    });
    for (const type of ["play", "pause", "ended", "volumechange"]) document.addEventListener(type, watchMedia, true);
    // Back to the tab after a while: back to the clock too.
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden && state.on && !state.muted && music.paused) tune();
    });

    const saved = load();
    state.station = saved.station && station(saved.station) ? saved.station : options.defaultStation;
    // Nothing saved yet — a first visit, or new stations: the shop decides.
    state.on = saved.on ?? options.startOn;
    state.muted = !!saved.muted;
    state.volume = typeof saved.volume === "number" ? Math.min(1, Math.max(0, saved.volume)) : options.startVolume;

    // holdRadio called before the radio was set up: it counts from the start.
    state.held = holds.size > 0;

    mount();
    hookSession();
    render();
    // It was playing on the last page: carry on, if the browser lets it.
    if (state.on && !state.muted) tune();
}

/** Turns the radio on: the given station, or the saved one. */
export function playRadio(id?: string) {
    if (!options) return;
    const changed = id && id !== state.station && station(id);
    if (changed) state.station = id;
    if (changed || !state.on) noise();
    state.on = true;
    state.muted = false;
    state.blocked = false;
    save();
    tune();
    render();
}

/** Turns the radio off. */
export function stopRadio() {
    if (!options) return;
    state.on = false;
    state.song = null;
    state.kind = null;
    playing = null;
    stopSound(true);
    save();
    session();
    render();
}

/** Quiet, or back on air. Muted, nothing downloads; unmuted, it is where the clock is. */
export function muteRadio(muted = true) {
    if (!options || !state.on) return;
    state.muted = muted;
    if (muted) stopSound(true);
    else tune();
    save();
    render();
}

export function setRadioVolume(value: number) {
    if (!options) return;
    state.volume = Math.min(1, Math.max(0, value));
    level(true);
    save();
}

/** The next station on the wheel (or the one before, with -1). */
export function nextStation(step = 1) {
    if (!options) return;
    const ids = options.stations.map((s) => s.id);
    const at = ids.indexOf(state.station);
    playRadio(ids[(at + step + ids.length) % ids.length]);
}

/**
 * Turns the radio down while something of yours speaks — duckRadio("assistant")
 * on, duckRadio("assistant", false) off. Any number at once, by name; the radio
 * comes back up when the last one is off. For the page's own <video> and
 * <audio> there is nothing to call: they do it by themselves.
 */
export function duckRadio(name: string, on = true) {
    if (on) ducks.add(name);
    else ducks.delete(name);
    if (options) level();
}

/**
 * Has the radio silent while something of yours needs the room — a voice
 * assistant, a call. holdRadio("assistant") on, holdRadio("assistant", false)
 * off; when the last one is off, it is back on air where the clock is. The
 * visitor's own setting (on, off, muted) is untouched.
 */
export function holdRadio(name: string, on = true) {
    if (on) holds.add(name);
    else holds.delete(name);
    quiet();
}

export function openRadio() {
    if (wheel) open();
}

export function closeRadio() {
    if (wheel) close();
}

/**
 * For trying campaigns and jingles: the station jumps to a few seconds
 * before its next campaign (or jingle). Only this page, until it reloads —
 * everyone else keeps the shared clock. False if the radio is off or the
 * station has none.
 */
export function skipToBreak(kind: "campaign" | "jingle" = "campaign", lead = 4) {
    if (!options || !state.on) return false;
    const p = programmes.get(state.station);
    if (!p) return false;
    const now = locate(state.station);
    const at = p.slots[now.index].start + now.offset;
    for (let k = 1; k <= p.slots.length; k++) {
        const slot = p.slots[(now.index + k) % p.slots.length];
        const hit = kind === "jingle" ? slot.kind === "jingle" : slot.kind === "campaign" || !!slot.overlay;
        if (!hit) continue;
        // A "duck" campaign rides on a song's start: the break is there too.
        ahead += (((slot.start - lead - at) % p.length) + p.length) % p.length;
        if (state.muted) state.muted = false;
        save();
        tune();
        return true;
    }
    return false;
}

export function getRadioState(): RadioState {
    return { ...state };
}

// With no script of its own, a page can set it up from JSON.
function auto() {
    const script = document.querySelector<HTMLScriptElement>('script[type="application/json"][data-pg-radio]');
    if (!script) return;
    try {
        initRadio(JSON.parse(script.textContent || "{}"));
    } catch (e) {
        console.error("radio: the JSON in data-pg-radio could not be read.", e);
    }
}
if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", auto, { once: true });
    else auto();
}
