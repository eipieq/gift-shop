// Wrapping options, all from /public/assets (see design/assets-shortlist.md).
export type Paper = { id: string; name: string; src: string };
export type Bow = { id: string; name: string; src: string; ribbon: string; thin?: boolean };

const w = (f: string) => `/assets/wrap/${f}`;
export const PAPERS: Paper[] = [
  { id: "holly", name: "Holly", src: w("t174-christmas-6778786.jpg") },
  { id: "post", name: "Postmarks", src: w("t145-letters-9152282.jpg") },
  { id: "garnet", name: "Garnet", src: w("t125-christmas-4563458.jpg") },
  { id: "mistletoe", name: "Mistletoe", src: w("t119-mistletoe-4586126.png") },
  { id: "poinsettia", name: "Poinsettia", src: w("t150-christmas-4664912.jpg") },
  { id: "kiss", name: "Under the mistletoe", src: w("t161-mistletoe-2879595.png") },
  { id: "winter", name: "Winter garden", src: w("t104-doodleplaystudio-seamless-pattern-10588685.jpg") },
  { id: "evergreen", name: "Evergreen", src: w("t165-christmas-9937026.jpg") },
  { id: "sprig", name: "Sprig", src: w("t142-christmas-7601893.jpg") },
  { id: "starry", name: "Starry night", src: w("t132-flower-7570849.png") },
  { id: "ruby", name: "Ruby", src: w("t171-pattern-9266360.jpg") },
  { id: "gold-stars", name: "Gold stars", src: w("t167-star-1806980.jpg") },
  { id: "forest", name: "Forest", src: w("t134-christmas-trees-5778006.jpg") },
  { id: "candy", name: "Candy cane", src: w("t105-stripes-898260.jpg") },
  { id: "confetti", name: "Gold confetti", src: w("t109-christmas-5828882.jpg") },
  { id: "kraft", name: "Kraft", src: "/assets/paper/t75-grain-5746249.jpg" },
];

const d = (f: string) => `/assets/decor/${f}`;
export const BOWS: Bow[] = [
  { id: "satin-red", name: "Red satin", src: d("d2-ribbon-8951323.png"), ribbon: "#b3463a" },
  { id: "satin-green", name: "Green satin", src: d("d21-gift-8308519.png"), ribbon: "#1f4a33" },
  { id: "painted-red", name: "Painted red", src: d("d10-bow-5934541.png"), ribbon: "#c0544a" },
  { id: "string", name: "String", src: d("d66-bow-5934540.png"), ribbon: "#4c5a46", thin: true },
];

export const paperBySrc = (src: string) => PAPERS.find((p) => p.src === src) ?? PAPERS[0];
export const bowBySrc = (src: string) => BOWS.find((b) => b.src === src) ?? BOWS[0];
