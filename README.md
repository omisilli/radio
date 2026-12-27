# radio

A radio for a store: stations picked from a wheel in the corner, always on
air. Off until the visitor turns it on; once on, it keeps playing from page
to page and remembers the station. Jingles and spoken campaigns between the
songs. No dependencies.

```sh
npm install @plusguard/radio
```

```ts
import { initRadio } from "@plusguard/radio";
import "@plusguard/radio/index.css";

initRadio({
    stations: [
        {
            id: "corner-fm",
            name: "Corner FM",
            logo: "/radio/corner-fm.svg",
            songs: [
                { src: "/radio/corner-fm/city-sunshine.mp3", title: "City Sunshine", artist: "Kevin MacLeod", duration: 185 },
                { src: "/radio/corner-fm/funshine.mp3", title: "Funshine", artist: "Kevin MacLeod", duration: 165 },
            ],
        },
        // …more stations
    ],
});
```

Call it once. On a site that changes pages without reloading (React, Next,
Vue…) call it outside the app — in the entry file, not in a component — so
no page change or re-render ever touches it.

### React

In Next (App Router) there is no entry file of your own: start it in the
root layout, which is not mounted again as the pages change — once for the
app, with no cleanup, as React runs an effect twice in development:

```tsx
"use client";
import { useEffect } from "react";
import { initRadio, type RadioOptions } from "@plusguard/radio";

let started = false;

export function RadioInit({ options }: { options: RadioOptions }) {
    useEffect(() => {
        if (started) return;
        started = true;
        initRadio(options);
    }, []);
    return null;
}
```

What is on air, kept up to date — `pg-radio:change` carries the state:

```tsx
const [radio, setRadio] = useState(getRadioState);
useEffect(() => {
    const on = (e: Event) => setRadio((e as CustomEvent<RadioState>).detail);
    addEventListener("pg-radio:change", on);
    setRadio(getRadioState()); // it may have changed before this listened
    return () => removeEventListener("pg-radio:change", on);
}, []);
```

[`examples/react/Example.tsx`](examples/react/Example.tsx) has both, and
the rest of the Radio page as components.

### Without a build step

From npm, through jsDelivr — the npm package is the code alone; the
examples' songs stay in the GitHub repo.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@plusguard/radio@1.3.1/index.css" />
<script type="module">
    import { initRadio } from "https://cdn.jsdelivr.net/npm/@plusguard/radio@1.3.1/dist/index.js";
    initRadio({ stations: [/* … */] });
</script>
```

Or with no script of your own: the same options as JSON, and the module.

```html
<script type="application/json" data-pg-radio>
    { "stations": [ … ], "defaultStation": "corner-fm" }
</script>
<script type="module" src="https://cdn.jsdelivr.net/npm/@plusguard/radio@1.3.1/dist/index.js"></script>
```

## What it does

- **A button in the bottom-left corner.** Off, ⊘ over the word "Radio";
  on, the station's logo with three dancing bars, and a small speaker on
  top to mute. Pressed, it opens the **wheel**: every station round a
  circle, ⊘ to turn the radio off, what is playing in the middle, mute and
  volume under it. Arrow keys go round the wheel; Escape or a click
  outside closes it. While it is open the page under it stays still — with
  Lenis too (give Lenis `autoToggle: true`).
- **Always on air.** Every station runs on a clock: tuning in lands
  mid-song, and everyone hears the same moment. Each station starts its
  programme at its own point, so two stations are not at the top of a song
  together.
- **Only what plays loads.** The current file; the next one near the end of
  it (20 seconds left). A station not chosen downloads nothing — passing over
  it on the wheel neither. Nor does the chosen one while the radio is off,
  muted, or waiting for the visitor's first tap; turned on, it comes in where
  its clock is now, as if it never stopped.
- **Page to page.** On a site that does not reload, it never stops. On one
  that does, it picks up on the next page where the clock is, after a short
  gap.
- **A tap, when the browser wants one.** Browsers do not let a page start
  sound by itself until the visitor has touched it. So on a site that
  reloads, or when the visitor leaves and comes back later, the radio is
  still on but may wait silently: the button pulses, and pressing it starts
  the station — where the clock is by then. The state reports
  `blocked: true` meanwhile, and no music is downloaded: the visitor may
  never press. On a site that does not reload, this happens only on the
  first page of a visit.
- **Remembered** in this browser (localStorage, `pg-radio`): on or off, the
  station, mute, volume. Change `version` to make everyone start over on
  the default station.
- **Jingles** after every few songs, and **campaigns** — spoken adverts —
  after every few more: either over the next song, turned down
  (`"duck"`), or with the music stopped until it ends (`"pause"`). Several
  campaigns take turns.
- **Static between stations** — a short burst, made in the browser.
- **The page's own sound comes first.** A video or audio of the page that
  plays with sound turns the radio down until it stops — see
  [Other sounds of the page](#other-sounds-of-the-page).
- **Lock screen and headphones.** The station, song and logo show on the
  lock screen; play, pause and next/previous (station) work from there and
  from headphones.

## Options

| Option | | Default |
|---|---|---|
| `stations` | the stations, in the wheel's order (clockwise from the top) | — |
| `defaultStation` | the station a first visit hears | the first |
| `jingles` | short station calls between songs, for every station without its own | none |
| `campaigns` | spoken adverts, for every station without its own | none |
| `campaignEvery` | a campaign after every this many songs; `0`, none | `3` |
| `campaignMode` | `"duck"` over the next song, turned down · `"pause"` the music waits | `"duck"` |
| `jingleEvery` | a jingle after every this many songs (where no campaign is); `0`, none | `2` |
| `duck` | how loud the music stays under a campaign or a page video, 0–1 | `0.2` |
| `noise` | static between stations | `true` |
| `startOn` | a first visit finds the radio on, on the default station — it sounds at the first tap on its button, as browsers want | `false` |
| `startVolume` | a first visit's volume, 0–1; after that, the visitor's own | `0.8` |
| `version` | change it to forget everyone's saved station | — |
| `labels` | the words on the controls, for another language | English |

A station: `id`, `name`, `logo` (a square image), `genre` (shown in the
wheel when nothing plays), `songs`, and — its own instead of the radio's —
`jingles`, `campaigns`, `campaignEvery`, `campaignMode`, `jingleEvery`.

A song, a jingle or a campaign: `src`, `title`, `artist`, and `duration` in
seconds — the clock is built from these, so they should be right (a second
either way is fine).

`labels`: `radio`, `stations`, `off`, `mute`, `unmute`, `volume`, `close`,
`pick`, `resume`, `campaign`, `jingle`.

## The songs

MP3, 128–192 kbps, stereo — 160 kbps at 44.1 kHz is plenty, about 1.2 MB a
minute. Bring them to about the same loudness, so no song is much louder
than the next. The React example has a converter (`/convert`) that does
all of it in the browser: any file the browser plays in, an even 160 kbps
MP3 out, with a plain file name and the lines for the station's list.

## From code

```ts
import { playRadio, stopRadio, muteRadio, setRadioVolume, nextStation, openRadio, closeRadio, getRadioState, skipToBreak, duckRadio, holdRadio } from "@plusguard/radio";

playRadio("night-drive"); // on, this station (or the saved one, with none)
stopRadio();              // off
muteRadio(true);          // quiet — the radio stays on
setRadioVolume(0.5);
nextStation(-1);          // the station before on the wheel
openRadio();              // the wheel
skipToBreak("campaign");  // for trying: 4 s before the next campaign ("jingle" too)

addEventListener("pg-radio:change", (e) => {
    const { on, muted, station, song, kind, volume, blocked, held } = e.detail;
});
```

`kind` is `"song"`, `"jingle"` or `"campaign"` — a campaign over the music
too: `song` is the campaign then, and the song once it comes up; `blocked`,
the browser wants a tap before it plays.

`skipToBreak` is for testing campaigns and jingles without waiting a whole
song: it moves this page's clock only — a reload puts it back on everyone's
— and returns `false` when the station has none.

## Other sounds of the page

The radio steps back for the page's own sound, in two ways: **duck** —
turned down to `duck`, still playing — or **hold** — silent, and back on
air where the clock is once it is free. Neither touches the visitor's own
setting: on, off and muted stay as they were.

- **A `<video>` or `<audio>` of the page** ducks the radio while it plays
  with sound — nothing to call. Mark it to change that:

  ```html
  <video src="product.mp4" controls data-pg-radio-media="pause"></video>  <!-- holds it -->
  <audio src="click.mp3" data-pg-radio-media="ignore"></audio>             <!-- leaves it alone -->
  ```

- **Anything else that speaks** — a voice assistant, a call, a sound made
  with Web Audio — tells the radio itself, by a name of its own:

  ```ts
  import { duckRadio, holdRadio } from "@plusguard/radio";

  duckRadio("assistant");         // down…
  duckRadio("assistant", false);  // …and up again
  holdRadio("call");              // silent…
  holdRadio("call", false);       // …and back on air
  ```

  Any number at once: the radio comes back when the last one lets go.

- **Short interface sounds** — clicks and hovers, as
  [`@plusguard/ui-sound`](https://github.com/omisilli/ui-sound) plays them
  through Web Audio — leave the radio alone: they are too short to make
  room for, and the radio does not hear them.

While held, the state reports `held: true` and the corner carries
`data-pg-radio-state="held"`.

## CSS

Set on `:root`, `.pg-radio` (the corner) or `.pg-radio-wheel`:

| Property | | Default |
|---|---|---|
| `--pg-radio-inset` | the button's distance from the corner | `1rem` |
| `--pg-radio-size` | the button | `3.125rem` |
| `--pg-radio-accent` | the on-air ring, the chosen station, hover | `#ff3d9a` |
| `--pg-radio-bg` | the buttons' background | `#111113` |
| `--pg-radio-fg` | their icons | `#fff` |
| `--pg-radio-radius` | the wheel's radius | `min(40vmin, 15rem)` |
| `--pg-radio-item` | a station on the wheel | `clamp(3.25rem, 11vmin, 5.5rem)` |
| `--pg-radio-backdrop` | behind the wheel | `rgb(0 0 0 / 0.6)` |
| `--pg-radio-z` | above the page | `2147483000` |

The corner carries `data-pg-radio-state` — `off`, `on`, `muted`,
`blocked` or `held` — for your own styles. Every logo sits in a
`pg-imageGroup` box, round, the image filling it.

## Examples

[`examples/static`](examples/static) — no build step, the package from
jsDelivr: the same as the React example, but for moving between pages — a
site that reloads has none to play through. `index.html` is the Radio page
— every setting, the jump buttons, the page's own sounds, starting over —
and the thirteen stations; `convert.html` is the converter. Open them by
double-clicking; the songs and logos come from `examples/media` beside them.

[`examples/react`](examples/react) — a plain shop (Corner Shop) that never
reloads: a header, a few pages, a cart, and thirteen stations to try. Move
around while it plays. Its Radio page tries every setting; Convert turns
songs into the radio's format. The radio's parts are in
[`Example.tsx`](examples/react/Example.tsx), as components for Next (App
Router): the start for the root layout, a hook for what is on air, the
on-air box with the jump buttons, the page's own sounds and the settings.

```sh
cd examples/react
npm install
npm run dev   # http://localhost:5120
```

A station of your own songs, for your computer only: put the files in
`examples/media/radio/local/`, and the station in
`examples/react/local-station.ts` (`export const station = { … }`) and
`examples/static/local-station.js` (`window.pgRadioLocalStation = { … }`).
Git ignores all three; the station goes first on the wheel and plays first.

The music is free to use — CC0 (FreePD, Freesound) or public domain
(Wikimedia Commons) — but for Example Radio's two covers, which are all
rights reserved and not to be reused. Every file and where it is from in
[`examples/media/radio/CREDITS.md`](examples/media/radio/CREDITS.md). The
stations' logos are drawn for the example.

## In practice, with our other packages

The Radio page once more, the way we would build it on a site — start from
this one: [`examples/in-practice/static`](examples/in-practice/static/index.html),
[`examples/in-practice/react`](examples/in-practice/react/Example.tsx), and
the look they share, [`example.css`](examples/in-practice/example.css).

| Package | What it does there |
| --- | --- |
| `skeleton` | Grey before the data — what is on air, the campaigns, the stations' cards — each the size of the real one |
| `loading-progress` | The line along the top, until nothing on the page is `aria-busy` |
| `image` | The stations' logos: grey until each is loaded, those further down fetched as you come to them |
| `scrollbar`, Lenis | The page's scroll and its bar; both step aside while the wheel is open |

- **The stations can come after the page.** Call `initRadio` once their list
  is here: the button comes up in the corner, on the station this visitor
  left it on. Before that there is no button, and nothing to press in vain.

  ```js
  const data = await (await fetch("/api/radio")).json(); // names, logos, the songs' addresses
  initRadio({ ...data, startOn: true });
  ```

- **The list is light, the songs are not.** The answer carries addresses
  only. A song is fetched once its station is chosen — or, for a visitor who
  left the radio on, once the browser lets it play.
- **The page's own `<audio>` and `<video>`:** `preload="none"`, or the
  browser fetches them on a page where nobody presses play.
- **Lenis:** `autoToggle: true` stops it while the open wheel holds the page.
- **React:** the server's data and `initRadio` belong in the root layout; the
  settings a browser keeps are read after the first render, as the server
  does not know them.

## License

MIT
