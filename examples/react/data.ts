/*
 * The shop's products: made up, plain. Each draws its own picture from
 * its colour — no image files to ship with the example.
 */
export type Product = {
    id: string;
    name: string;
    price: number;
    color: string;
    shape: "tee" | "mug" | "cap" | "bag";
    text: string;
};

export const products: Product[] = [
    { id: "sunset-tee", name: "Sunset Tee", price: 24, color: "#ff7a59", shape: "tee", text: "Soft cotton tee in a warm sunset orange." },
    { id: "night-mug", name: "Night Drive Mug", price: 14, color: "#5b5bd6", shape: "mug", text: "A big mug for the late hours." },
    { id: "palm-cap", name: "Palm Cap", price: 19, color: "#2f9e6e", shape: "cap", text: "Six panels, one curved brim, a palm on the front." },
    { id: "neon-tote", name: "Neon Tote", price: 22, color: "#e0368c", shape: "bag", text: "A canvas tote that carries a whole shop." },
    { id: "ocean-tee", name: "Ocean Tee", price: 24, color: "#2b8fd6", shape: "tee", text: "The same soft tee, in the colour of the sea." },
    { id: "sand-mug", name: "Sand Mug", price: 14, color: "#d4a24c", shape: "mug", text: "Matte glaze, warm as a beach at noon." },
    { id: "storm-cap", name: "Storm Cap", price: 19, color: "#4b5563", shape: "cap", text: "Grey as the clouds over the bay." },
    { id: "lime-tote", name: "Lime Tote", price: 22, color: "#8ac926", shape: "bag", text: "Bright enough to find in any crowd." },
];

export const find = (id: string) => products.find((p) => p.id === id);

/*
 * The radio's stations and their songs: free to use — CC0 from FreePD, or
 * public domain records from Wikimedia Commons — but for Example Radio's
 * two covers, which are not (see examples/media/radio/CREDITS.md). Each file is an MP3, 160 kbps, stereo, 44.1 kHz, made with
 * the converter (/convert); the lengths are in seconds.
 */
export type Song = { src: string; title: string; artist: string; duration: number };
export type Station = {
    id: string;
    name: string;
    genre: string;
    color: string;
    text: string;
    songs: Song[];
};

export const stations: Station[] = [
    {
        id: "example-radio",
        name: "Example Radio",
        genre: "Covers",
        color: "#c2408f",
        text: "Two covers, recorded for the shop — the one that plays first.",
        songs: [
            { src: "/media/radio/example-radio/inner-light.mp3", title: "Inner Light", artist: "Elderbrook & Bob Moses (cover)", duration: 214 },
            { src: "/media/radio/example-radio/flower-in-a-hurricane.mp3", title: "Flower In A Hurricane", artist: "Justice (cover)", duration: 162 },
        ],
    },
    {
        id: "corner-fm",
        name: "Corner FM",
        genre: "Feel-good pop",
        color: "#e0368c",
        text: "The shop's own station. Bright songs for browsing.",
        songs: [
            { src: "/media/radio/corner-fm/city-sunshine.mp3", title: "City Sunshine", artist: "Kevin MacLeod", duration: 185 },
            { src: "/media/radio/corner-fm/funshine.mp3", title: "Funshine", artist: "Kevin MacLeod", duration: 165 },
            { src: "/media/radio/corner-fm/happy-whistling-ukulele.mp3", title: "Happy Whistling Ukulele", artist: "Rafael Krux", duration: 123 },
            { src: "/media/radio/corner-fm/pickled-pink.mp3", title: "Pickled Pink", artist: "Kevin MacLeod", duration: 175 },
        ],
    },
    {
        id: "night-drive",
        name: "Night Drive",
        genre: "Synthwave",
        color: "#5b5bd6",
        text: "Neon, palm trees and an empty highway. Best after dark.",
        songs: [
            { src: "/media/radio/night-drive/soundtrack-from-the-starcourt-mall.mp3", title: "Soundtrack From the Starcourt Mall", artist: "Bryan Teoh", duration: 217 },
            { src: "/media/radio/night-drive/3-am-west-end.mp3", title: "3 am West End", artist: "statusq", duration: 291 },
            { src: "/media/radio/night-drive/chronos.mp3", title: "Chronos", artist: "Alexander Nakarada", duration: 129 },
            { src: "/media/radio/night-drive/circuit.mp3", title: "Circuit", artist: "FreePD", duration: 180 },
        ],
    },
    {
        id: "palm-lounge",
        name: "Palm Lounge",
        genre: "Lo-fi & chill",
        color: "#2f9e6e",
        text: "Slow beats for a slow scroll. Nothing loud, nothing in a hurry.",
        songs: [
            { src: "/media/radio/palm-lounge/study-and-relax.mp3", title: "Study and Relax", artist: "Kevin MacLeod", duration: 223 },
            { src: "/media/radio/palm-lounge/be-chillin.mp3", title: "Be Chillin", artist: "Alexander Nakarada", duration: 203 },
            { src: "/media/radio/palm-lounge/sunday-dub.mp3", title: "Sunday Dub", artist: "Kevin MacLeod", duration: 209 },
            { src: "/media/radio/palm-lounge/meditating-beat.mp3", title: "Meditating Beat", artist: "Kevin MacLeod", duration: 157 },
        ],
    },
    {
        id: "neon-beats",
        name: "Neon Beats",
        genre: "Dance & electronic",
        color: "#ff7a59",
        text: "Four on the floor for when the cart is filling up fast.",
        songs: [
            { src: "/media/radio/neon-beats/beat-one.mp3", title: "Beat One", artist: "Kevin MacLeod", duration: 180 },
            { src: "/media/radio/neon-beats/fireworks.mp3", title: "Fireworks", artist: "Alexander Nakarada", duration: 191 },
            { src: "/media/radio/neon-beats/blippy-trance.mp3", title: "Blippy Trance", artist: "Kevin MacLeod", duration: 120 },
            { src: "/media/radio/neon-beats/favorite.mp3", title: "Favorite", artist: "Alexander Nakarada", duration: 175 },
        ],
    },
    {
        id: "coffee-jazz",
        name: "Coffee Jazz",
        genre: "Jazz",
        color: "#d4a24c",
        text: "Brushes on the snare, a warm upright bass. A table by the window.",
        songs: [
            { src: "/media/radio/coffee-jazz/bass-meant-jazz.mp3", title: "Bass Meant Jazz", artist: "Kevin MacLeod", duration: 280 },
            { src: "/media/radio/coffee-jazz/bebop-for-joey.mp3", title: "BeBop for Joey", artist: "Kevin MacLeod", duration: 139 },
            { src: "/media/radio/coffee-jazz/flutey-jazz.mp3", title: "Flutey Jazz", artist: "Kevin MacLeod", duration: 247 },
            { src: "/media/radio/coffee-jazz/martini-sunset.mp3", title: "Martini Sunset", artist: "FreePD", duration: 174 },
        ],
    },
    {
        id: "makam-fm",
        name: "Makam FM",
        genre: "Turkish classical",
        color: "#1f6fb2",
        text: "Kemençe, oud and tanbur on old records: the music of late Ottoman Istanbul.",
        songs: [
            { src: "/media/radio/makam-fm/huseyni-saz-semaisi.mp3", title: "Hüseynî Saz Semaisi", artist: "Hafız Kemal Bey & Hayriye Hanım", duration: 189 },
            { src: "/media/radio/makam-fm/isfahan-gazel.mp3", title: "Isfahan Gazel", artist: "Musullu Molla Osman & Tanburi Cemil Bey", duration: 219 },
            { src: "/media/radio/makam-fm/sivastopol-marsi.mp3", title: "Sivastopol Marşı", artist: "Rifat Bey", duration: 192 },
            { src: "/media/radio/makam-fm/hos-gelisler-ola.mp3", title: "Hoş Gelişler Ola", artist: "Unknown", duration: 81 },
        ],
    },
    {
        id: "boutique",
        name: "Boutique",
        genre: "Soft pop & café",
        color: "#8c2f4f",
        text: "Light and easy, like a Sunday in a little shop in Paris. Made for women's fashion.",
        songs: [
            { src: "/media/radio/boutique/champ-de-tournesol.mp3", title: "Champ de tournesol", artist: "Komiku", duration: 118 },
            { src: "/media/radio/boutique/bleu.mp3", title: "Bleu", artist: "Komiku", duration: 211 },
            { src: "/media/radio/boutique/pina-colada.mp3", title: "Pina Colada", artist: "Alexander Nakarada", duration: 164 },
            { src: "/media/radio/boutique/relaxing-ballad.mp3", title: "Relaxing Ballad", artist: "Alexander Nakarada", duration: 209 },
        ],
    },
    {
        id: "toy-box",
        name: "Toy Box",
        genre: "Playful",
        color: "#ef476f",
        text: "Bouncy, silly and bright: for a toy shop, and for the little ones looking over your shoulder.",
        songs: [
            { src: "/media/radio/toy-box/my-giant-bunny-friend.mp3", title: "My Giant Bunny Friend", artist: "Bryan Teoh", duration: 165 },
            { src: "/media/radio/toy-box/llama-in-pajama.mp3", title: "Llama in Pajama", artist: "Rafael Krux", duration: 97 },
            { src: "/media/radio/toy-box/going-bananas.mp3", title: "Going Bananas", artist: "Bryan Teoh", duration: 141 },
            { src: "/media/radio/toy-box/spring-chicken.mp3", title: "Spring Chicken", artist: "Bryan Teoh", duration: 167 },
        ],
    },
    {
        id: "bazaar",
        name: "Bazaar",
        genre: "Arabic melodies",
        color: "#0d3b4c",
        text: "Oud, qanun and old Cairo records, between the spice stalls and the lanterns.",
        songs: [
            { src: "/media/radio/bazaar/the-desert.mp3", title: "The Desert", artist: "Alexander Nakarada", duration: 130 },
            { src: "/media/radio/bazaar/nomadic-sunset.mp3", title: "Nomadic Sunset", artist: "Alexander Nakarada", duration: 191 },
            { src: "/media/radio/bazaar/aldahre-kata-awsali.mp3", title: "Aldahre Kata Awsali", artist: "Munira al-Mahdiyya", duration: 190 },
            { src: "/media/radio/bazaar/pesrev-hicaz.mp3", title: "Peşrev in Maqam Hijaz", artist: "Egypt, 1931", duration: 218 },
        ],
    },
    {
        id: "classic",
        name: "Classic",
        genre: "Classical",
        color: "#141414",
        text: "Vivaldi, Chopin, Satie and Debussy: quiet and fine, for jewellery and watches.",
        songs: [
            { src: "/media/radio/classic/vivaldi-spring-allegro.mp3", title: "Spring: I. Allegro (Vivaldi)", artist: "The Modena Chamber Orchestra", duration: 214 },
            { src: "/media/radio/classic/chopin-waltz-op-64-no-2.mp3", title: "Waltz, Op. 64 No. 2 (Chopin)", artist: "Musopen", duration: 230 },
            { src: "/media/radio/classic/satie-gymnopedie-no-1.mp3", title: "Gymnopédie No. 1 (Satie)", artist: "Robin Alciatore", duration: 184 },
            { src: "/media/radio/classic/debussy-clair-de-lune.mp3", title: "Clair de lune (Debussy)", artist: "Laurens Goedhart", duration: 304 },
        ],
    },
    {
        id: "pulse",
        name: "Pulse",
        genre: "Workout",
        color: "#9ccc00",
        text: "Fast and loud, for sportswear and the gym bag.",
        songs: [
            { src: "/media/radio/pulse/energizing.mp3", title: "Energizing", artist: "Kevin MacLeod", duration: 133 },
            { src: "/media/radio/pulse/gotta-keep-on-movin.mp3", title: "Gotta Keep On Movin", artist: "Bryan Teoh", duration: 144 },
            { src: "/media/radio/pulse/funky-energy-loop.mp3", title: "Funky Energy Loop", artist: "Kevin MacLeod", duration: 202 },
            { src: "/media/radio/pulse/hip-hop-driver.mp3", title: "Hip Hop Driver", artist: "Frank Nora", duration: 107 },
        ],
    },
    {
        id: "holiday",
        name: "Holiday",
        genre: "Festive",
        color: "#c8102e",
        text: "For the holidays and the big sale days: bells, cheer and a campaign or two.",
        songs: [
            { src: "/media/radio/holiday/deck-the-halls.mp3", title: "Deck the Halls", artist: "FreePD", duration: 107 },
            { src: "/media/radio/holiday/we-wish-you-a-merry-christmas.mp3", title: "We Wish You a Merry Christmas", artist: "FreePD", duration: 87 },
            { src: "/media/radio/holiday/holiday-weasel.mp3", title: "Holiday Weasel", artist: "Kevin MacLeod", duration: 85 },
            { src: "/media/radio/holiday/celebration.mp3", title: "Celebration", artist: "Alexander Nakarada", duration: 143 },
        ],
    },
];

// Short pieces played between songs: music only for now, no voice.
export const jingles: Song[] = [
    { src: "/media/radio/jingles/cha-cha-ender.mp3", title: "Cha-Cha Ender", artist: "FreePD", duration: 5 },
    { src: "/media/radio/jingles/quick-metal-riff.mp3", title: "Quick Metal Riff", artist: "Brett VanDonsel", duration: 7 },
];

// Campaigns, spoken between songs. Stand-ins for the shop's own: two free
// (CC0) adverts for made-up products, from Freesound — see CREDITS.md.
export type Campaign = { src: string; title: string; text: string; duration: number };
export const campaigns: Campaign[] = [
    {
        src: "/media/radio/campaigns/pulsefuel-gummies.mp3",
        title: "PulseFuel Gummies",
        text: "A spoken advert for made-up energy gummies.",
        duration: 46,
    },
    {
        src: "/media/radio/campaigns/tropicorp-advertisement.mp3",
        title: "Tropicorp",
        text: "A tongue-in-cheek advert for a made-up company, with music.",
        duration: 38,
    },
];

// What the radio does, in the shop's words.
export const features: [title: string, text: string][] = [
    ["Off until you say so", "Nothing plays when you arrive. Press the radio in the corner to turn it on."],
    ["Never stops between pages", "Move from the shop to a product to your cart: the song goes on."],
    ["Remembers your station", "Come back tomorrow and your station is waiting."],
    ["Plays like it is live", "Every station is always on air. Tune in and you land mid-song, like a real radio."],
    ["Quiet or off", "Mute it and the station keeps its time. Turn it off from the wheel when you are done."],
    ["Jingles between songs", "Short station calls between the songs, the way radio sounds."],
    ["From your lock screen", "Change station from the phone's lock screen or your headphones."],
    ["Steps aside for videos", "A product video with sound turns the radio down, and back up when it ends."],
];
