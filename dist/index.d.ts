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
declare const LABELS: {
    radio: string;
    stations: string;
    off: string;
    mute: string;
    unmute: string;
    volume: string;
    close: string;
    pick: string;
    resume: string;
    campaign: string;
    jingle: string;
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
type Slot = {
    song: RadioSong;
    kind: "song" | "jingle" | "campaign";
    start: number;
    overlay?: RadioSong;
};
/** Sets the radio up, or updates it. Its sound and controls stay put from then on. */
export declare function initRadio(opts: RadioOptions): void;
/** Turns the radio on: the given station, or the saved one. */
export declare function playRadio(id?: string): void;
/** Turns the radio off. */
export declare function stopRadio(): void;
/** Quiet, or back on air. Muted, nothing downloads; unmuted, it is where the clock is. */
export declare function muteRadio(muted?: boolean): void;
export declare function setRadioVolume(value: number): void;
/** The next station on the wheel (or the one before, with -1). */
export declare function nextStation(step?: number): void;
/**
 * Turns the radio down while something of yours speaks — duckRadio("assistant")
 * on, duckRadio("assistant", false) off. Any number at once, by name; the radio
 * comes back up when the last one is off. For the page's own <video> and
 * <audio> there is nothing to call: they do it by themselves.
 */
export declare function duckRadio(name: string, on?: boolean): void;
/**
 * Has the radio silent while something of yours needs the room — a voice
 * assistant, a call. holdRadio("assistant") on, holdRadio("assistant", false)
 * off; when the last one is off, it is back on air where the clock is. The
 * visitor's own setting (on, off, muted) is untouched.
 */
export declare function holdRadio(name: string, on?: boolean): void;
export declare function openRadio(): void;
export declare function closeRadio(): void;
/**
 * For trying campaigns and jingles: the station jumps to a few seconds
 * before its next campaign (or jingle). Only this page, until it reloads —
 * everyone else keeps the shared clock. False if the radio is off or the
 * station has none.
 */
export declare function skipToBreak(kind?: "campaign" | "jingle", lead?: number): boolean;
export declare function getRadioState(): RadioState;
export {};
