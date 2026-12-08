import type { RadioStation } from "@plusguard/radio";
import { campaigns, jingles, stations } from "./data";
import type { RadioLibrary } from "./Example";

/*
 * The shop's radio: its stations, its breaks, its own settings. Started
 * once by <RadioInit> in App; the Radio page changes the settings
 * (Example.tsx).
 */

// A station of your own, if there is a local-station.ts (never published):
// it goes first on the wheel and plays first.
const local = Object.values(import.meta.glob<{ station: RadioStation }>("./local-station.ts", { eager: true }))[0]?.station;

export const shop: RadioLibrary = {
    stations: [...(local ? [local] : []), ...stations.map((s) => ({ ...s, logo: `/media/stations/${s.id}.svg` }))],
    jingles,
    campaigns,
    defaults: {
        target: "all",
        campaignMode: "duck",
        campaignEvery: 3,
        jingleEvery: 2,
        duck: 0.2,
        campaigns: campaigns.map((c) => c.src),
        startOn: true,
        startVolume: 0.8,
    },
    defaultStation: local?.id ?? "example-radio",
    // Change it when the stations change: everyone starts on the default again.
    version: local ? "2-local" : "2",
};
