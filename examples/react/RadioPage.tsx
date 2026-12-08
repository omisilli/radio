import { campaigns } from "./data";
import { OnAir, PageSounds, RadioSettingsPanel } from "./Example";
import { shop } from "./radio";

/*
 * The radio's settings, to try them: how the campaigns play, how often,
 * which ones, and on which station. Each change is on air at once — the
 * station tunes again to its new programme — and kept in this browser.
 * The parts are Example.tsx's.
 */
export function RadioPage() {
    return (
        <div className="radio-settings">
            <h1>Radio settings</h1>
            <p className="lead">
                How the campaigns play between the songs — try them here. A change is on air at once: the station
                tunes again to its new programme. Kept in this browser.
            </p>
            <OnAir stations={shop.stations} />
            <RadioSettingsPanel lib={shop}>
                <PageSounds src={campaigns[1].src} />
            </RadioSettingsPanel>
        </div>
    );
}
