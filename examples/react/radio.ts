import { initRadio, type RadioStation } from "@plusguard/radio";
import "@plusguard/radio/index.css";
import { campaigns, jingles, stations } from "./data";

/*
 * The radio, set up once, outside React: it hangs on <body>, not on the
 * app, so no page change and no re-render ever touches it.
 */

// A station of your own, if there is a local-station.ts (never published):
// it goes first on the wheel and plays first.
const local = Object.values(import.meta.glob<{ station: RadioStation }>("./local-station.ts", { eager: true }))[0]?.station;

initRadio({
    stations: [...(local ? [local] : []), ...stations.map((s) => ({ ...s, logo: `/media/stations/${s.id}.svg` }))],
    defaultStation: local?.id ?? "corner-fm",
    jingles,
    campaigns,
    // A campaign after every 3 songs, over the music turned down.
    campaignEvery: 3,
    campaignMode: "duck",
    jingleEvery: 2,
    // Change it when the stations change: everyone starts on the default again.
    version: local ? "1-local" : "1",
});
