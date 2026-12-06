import { useState, type ChangeEvent, type DragEvent } from "react";

/*
 * Songs for the radio, made ready in the browser: any file the browser
 * can play (MP3, WAV, M4A, FLAC…) comes out as a 160 kbps stereo MP3 at
 * 44.1 kHz, with a plain file name. Nothing leaves the computer.
 *
 * The browser decodes; LAME, compiled to WebAssembly (wasm-media-encoders,
 * installed with the example — no CDN), encodes. It loads only on this page.
 */

const RATE = 44100;
const BITRATE = 160;
// "Even out the volume": every song brought to about the same loudness —
// an average (RMS) of −16 dBFS — without a peak above −1 dBFS.
const TARGET_RMS = 10 ** (-16 / 20);
const PEAK_LIMIT = 10 ** (-1 / 20);
// Samples encoded at a time: small enough for the page to keep moving.
const CHUNK = 1152 * 100;

type Row = {
    id: number;
    name: string;
    from: string;
    size: number;
    state: "waiting" | "working" | "done" | "failed";
    progress: number;
    out?: { url: string; name: string; size: number; duration: number; gain: number };
    error?: string;
};

// "Gece Yolu (Final).wav" → "gece-yolu-final"
const TURKISH: Record<string, string> = { ç: "c", ğ: "g", ı: "i", İ: "i", ö: "o", ş: "s", ü: "u", Ç: "c", Ğ: "g", Ö: "o", Ş: "s", Ü: "u" };
export function slug(file: string) {
    return (
        file
            .replace(/\.[^.]+$/, "")
            .replace(/[çğıİöşüÇĞÖŞÜ]/g, (c) => TURKISH[c])
            .normalize("NFD")
            .replace(/[̀-ͯ]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "song"
    );
}

// "gece-yolu-final" → "Gece Yolu Final": a first guess at the title.
const title = (s: string) => s.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const kb = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const pause = () => new Promise((r) => setTimeout(r));

export async function convert(file: File, even: boolean, onProgress: (p: number) => void) {
    // Decoding into a 44.1 kHz context resamples on the way.
    const ctx = new OfflineAudioContext(2, 1, RATE);
    const audio = await ctx.decodeAudioData(await file.arrayBuffer());
    const left = audio.getChannelData(0);
    const right = audio.numberOfChannels > 1 ? audio.getChannelData(1) : left;

    let gain = 1;
    if (even) {
        let sum = 0;
        let peak = 0;
        for (let i = 0; i < left.length; i++) {
            const l = left[i];
            const r = right[i];
            sum += l * l + r * r;
            peak = Math.max(peak, Math.abs(l), Math.abs(r));
        }
        const rms = Math.sqrt(sum / (left.length * 2));
        if (rms > 0) gain = Math.min(TARGET_RMS / rms, PEAK_LIMIT / peak);
    }

    const { createMp3Encoder } = await import("wasm-media-encoders");
    const encoder = await createMp3Encoder();
    encoder.configure({ channels: 2, sampleRate: RATE, bitrate: BITRATE, outputSampleRate: RATE });

    const parts: Uint8Array[] = [];
    for (let i = 0; i < left.length; i += CHUNK) {
        let l = left.subarray(i, i + CHUNK);
        let r = right.subarray(i, i + CHUNK);
        if (gain !== 1) {
            l = l.map((v) => v * gain);
            r = r.map((v) => v * gain);
        }
        // The encoder owns what it returns: copy it out.
        parts.push(encoder.encode([l, r]).slice());
        onProgress(Math.min(1, (i + CHUNK) / left.length));
        await pause();
    }
    parts.push(encoder.finalize().slice());

    const blob = new Blob(parts as BlobPart[], { type: "audio/mpeg" });
    const name = `${slug(file.name)}.mp3`;
    return { url: URL.createObjectURL(blob), name, size: blob.size, duration: audio.duration, gain };
}

let nextId = 1;

export function ConvertPage() {
    const [rows, setRows] = useState<Row[]>([]);
    const [even, setEven] = useState(true);
    const [over, setOver] = useState(false);

    const update = (id: number, change: Partial<Row>) => setRows((all) => all.map((r) => (r.id === id ? { ...r, ...change } : r)));

    const add = async (files: FileList | null) => {
        if (!files?.length) return;
        const list = [...files].map((file) => ({
            file,
            row: {
                id: nextId++,
                name: file.name,
                from: file.type || file.name.split(".").pop() || "?",
                size: file.size,
                state: "waiting",
                progress: 0,
            } as Row,
        }));
        setRows((all) => [...all, ...list.map((l) => l.row)]);
        // One at a time: a long song takes the whole computer's attention.
        for (const { file, row } of list) {
            update(row.id, { state: "working" });
            try {
                const out = await convert(file, even, (progress) => update(row.id, { progress }));
                update(row.id, { state: "done", progress: 1, out });
            } catch (e) {
                update(row.id, { state: "failed", error: "The browser could not read this file." });
                console.error(e);
            }
        }
    };

    const onDrop = (e: DragEvent) => {
        e.preventDefault();
        setOver(false);
        add(e.dataTransfer.files);
    };

    const done = rows.filter((r) => r.out);
    // The lines for a station's list of songs, ready to paste.
    const json = JSON.stringify(
        done.map((r) => ({ src: r.out!.name, title: title(r.out!.name.replace(/\.mp3$/, "")), duration: Math.round(r.out!.duration) })),
        null,
        2,
    );

    return (
        <div className="convert">
            <h1>Convert songs</h1>
            <p className="lead">
                Drop songs here and each comes out ready for the radio: MP3, {BITRATE} kbps, stereo, 44.1 kHz, with a
                plain file name. It all happens in this browser; nothing is uploaded.
            </p>

            <label
                className="drop"
                data-over={over || undefined}
                onDragOver={(e) => {
                    e.preventDefault();
                    setOver(true);
                }}
                onDragLeave={() => setOver(false)}
                onDrop={onDrop}
            >
                <input
                    type="file"
                    accept="audio/*,.mp3,.wav,.m4a,.flac,.ogg,.aac"
                    multiple
                    onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        add(e.target.files);
                        e.target.value = "";
                    }}
                />
                <strong>Drop songs here</strong>
                <span>or click to choose — MP3, WAV, M4A, FLAC</span>
            </label>

            <label className="check">
                <input type="checkbox" checked={even} onChange={(e) => setEven(e.target.checked)} />
                Even out the volume, so no song is much louder than the next
            </label>

            {rows.length > 0 && (
                <ul className="files">
                    {rows.map((r) => (
                        <li key={r.id} data-state={r.state}>
                            <div className="file-name">
                                <strong>{r.out?.name ?? r.name}</strong>
                                <span>
                                    {r.from} · {kb(r.size)}
                                    {r.out && (
                                        <>
                                            {" → "}MP3 · {kb(r.out.size)} · {time(r.out.duration)}
                                            {r.out.gain !== 1 && ` · volume ×${r.out.gain.toFixed(2)}`}
                                        </>
                                    )}
                                </span>
                            </div>
                            {r.state === "working" && <progress value={r.progress} max={1} />}
                            {r.state === "waiting" && <span className="muted">Waiting</span>}
                            {r.state === "failed" && <span className="error">{r.error}</span>}
                            {r.out && (
                                <a className="button" href={r.out.url} download={r.out.name}>
                                    Download
                                </a>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {done.length > 0 && (
                <section className="json">
                    <h2>For the station's list</h2>
                    <p className="muted">The songs' files, titles and lengths in seconds — fix the titles, then paste.</p>
                    <textarea readOnly value={json} rows={Math.min(16, json.split("\n").length)} />
                </section>
            )}
        </div>
    );
}
