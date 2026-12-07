import { initRadio, type RadioOptions, type RadioStation } from "@plusguard/radio";
import "@plusguard/radio/index.css";
import { campaigns, jingles, stations } from "./data";

/*
 * The radio, set up once, outside React: it hangs on <body>, not on the
 * app, so no page change and no re-render ever touches it. The Radio page
 * changes its settings — initRadio again, with the new ones.
 */

// A station of your own, if there is a local-station.ts (never published):
// it goes first on the wheel and plays first.
const local = Object.values(import.meta.glob<{ station: RadioStation }>("./local-station.ts", { eager: true }))[0]?.station;

export const radioStations: RadioStation[] = [
    ...(local ? [local] : []),
    ...stations.map((s) => ({ ...s, logo: `/media/stations/${s.id}.svg` })),
];

export type RadioSettings = {
    /** "all", or one station's id: the rest keep the shop's defaults. */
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

export const shopDefaults: RadioSettings = {
    target: "all",
    campaignMode: "duck",
    campaignEvery: 3,
    jingleEvery: 2,
    duck: 0.2,
    campaigns: campaigns.map((c) => c.src),
    startOn: true,
    startVolume: 0.8,
};

const KEY = "pg-example-radio-settings";

/** Forgets what this browser remembers — the radio's, and these settings too with `all` — and starts again. */
export function forgetRadio(all: boolean) {
    try {
        localStorage.removeItem("pg-radio");
        if (all) localStorage.removeItem(KEY);
    } catch {}
    location.reload();
}

export function loadRadioSettings(): RadioSettings {
    try {
        return { ...shopDefaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
        return shopDefaults;
    }
}

function options(s: RadioSettings): RadioOptions {
    const rules = {
        campaigns: campaigns.filter((c) => s.campaigns.includes(c.src)),
        campaignMode: s.campaignMode,
        campaignEvery: s.campaignEvery,
        jingleEvery: s.jingleEvery,
    };
    const all = s.target === "all";
    return {
        // One station: its own rules; every station: the radio's.
        stations: all ? radioStations : radioStations.map((st) => (st.id === s.target ? { ...st, ...rules } : st)),
        defaultStation: local?.id ?? "example-radio",
        jingles,
        ...(all ? rules : { campaigns, campaignMode: shopDefaults.campaignMode, campaignEvery: shopDefaults.campaignEvery, jingleEvery: shopDefaults.jingleEvery }),
        duck: s.duck,
        startOn: s.startOn,
        startVolume: s.startVolume,
        // Change it when the stations change: everyone starts on the default again.
        version: local ? "2-local" : "2",
    };
}

/** Kept in this browser, and on air at once. */
export function applyRadioSettings(s: RadioSettings) {
    try {
        localStorage.setItem(KEY, JSON.stringify(s));
    } catch {}
    initRadio(options(s));
}

initRadio(options(loadRadioSettings()));
