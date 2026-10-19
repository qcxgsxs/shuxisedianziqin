import type { Timbre } from "./audio";
import bg1 from "@/assets/bg1.asset.json";
import bg2 from "@/assets/bg2.asset.json";
import bg3 from "@/assets/bg3.asset.json";
import bg4 from "@/assets/bg4.asset.json";
import bg5 from "@/assets/bg5.asset.json";
import bg6 from "@/assets/bg6.asset.json";
import bg7 from "@/assets/bg7.asset.json";
import bg8 from "@/assets/bg8.asset.json";
import bg9 from "@/assets/bg9.asset.json";
import bg10 from "@/assets/bg10.asset.json";

export const BG = {
  icon: bg1.url,
  piano: bg2.url,
  guitar: bg3.url,
  violin: bg4.url,
  viola: bg5.url,
  cello: bg6.url,
  erhu: bg7.url,
  register: bg8.url,
  login: bg9.url,
  home: bg10.url,
};
const ALL = [bg1.url, bg2.url, bg3.url, bg4.url, bg5.url, bg6.url, bg7.url, bg8.url, bg9.url, bg10.url];

export type Layout =
  | { kind: "keyboard"; low: number; high: number }
  | { kind: "fretboard"; strings: number[]; frets: number; fretless?: boolean }
  | { kind: "strings"; notes: number[] }
  | { kind: "bars"; low: number; high: number }
  | { kind: "drums" };

export type Instrument = { id: string; name: string; desc: string; timbre: Timbre; layout: Layout; bg: string; sustain?: boolean; sample?: string };

const pick = (id: string) => ALL[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % ALL.length]!;

// Pentatonic D-major guzheng: 21 strings D2..D6
const guzheng: number[] = [];
for (let o = 0; o < 4; o++) [38, 40, 42, 45, 47].forEach((n) => guzheng.push(n + o * 12));
guzheng.push(86);
// Concert harp: 47 diatonic strings C1..G7
const harp: number[] = [];
const diatonic = [0, 2, 4, 5, 7, 9, 11];
for (let m = 24; harp.length < 47; m++) if (diatonic.includes(m % 12)) harp.push(m);

const make = (i: Omit<Instrument, "bg"> & { bg?: string }): Instrument => ({ ...i, bg: i.bg ?? pick(i.id) });

export const INSTRUMENTS: Instrument[] = [
  make({ id: "piano", sample: "acoustic_grand_piano", name: "钢琴", desc: "88 键 · A0–C8", timbre: "piano", layout: { kind: "keyboard", low: 21, high: 108 }, bg: BG.piano }),
  make({ id: "guitar", sample: "acoustic_guitar_nylon", name: "吉他", desc: "6 弦 · 19 品 · 标准调弦 EADGBE", timbre: "pluck", layout: { kind: "fretboard", strings: [40, 45, 50, 55, 59, 64], frets: 19 }, bg: BG.guitar }),
  make({ id: "violin", sample: "violin", name: "小提琴", desc: "4 弦 · G D A E", timbre: "bow", sustain: true, layout: { kind: "fretboard", strings: [55, 62, 69, 76], frets: 24, fretless: true }, bg: BG.violin }),
  make({ id: "viola", sample: "viola", name: "中提琴", desc: "4 弦 · C G D A", timbre: "bow", sustain: true, layout: { kind: "fretboard", strings: [48, 55, 62, 69], frets: 24, fretless: true }, bg: BG.viola }),
  make({ id: "cello", sample: "cello", name: "大提琴", desc: "4 弦 · C G D A", timbre: "bow", sustain: true, layout: { kind: "fretboard", strings: [36, 43, 50, 57], frets: 24, fretless: true }, bg: BG.cello }),
  make({ id: "erhu", sample: "violin", name: "二胡", desc: "2 弦 · 内弦 D4 外弦 A4", timbre: "bow", sustain: true, layout: { kind: "fretboard", strings: [62, 69], frets: 26, fretless: true }, bg: BG.erhu }),
  make({ id: "contrabass", sample: "contrabass", name: "低音提琴", desc: "4 弦 · E A D G", timbre: "bow", sustain: true, layout: { kind: "fretboard", strings: [28, 33, 38, 43], frets: 24, fretless: true } }),
  make({ id: "bass", sample: "electric_bass_finger", name: "电贝斯", desc: "4 弦 · 20 品 · EADG", timbre: "pluck", layout: { kind: "fretboard", strings: [28, 33, 38, 43], frets: 20 } }),
  make({ id: "ukulele", sample: "acoustic_guitar_nylon", name: "尤克里里", desc: "4 弦 · 12 品 · GCEA", timbre: "pluck", layout: { kind: "fretboard", strings: [67, 60, 64, 69], frets: 12 } }),
  make({ id: "pipa", sample: "shamisen", name: "琵琶", desc: "4 弦 · 30 相品 · ADEA", timbre: "pluck", layout: { kind: "fretboard", strings: [45, 50, 52, 57], frets: 30 } }),
  make({ id: "guzheng", sample: "koto", name: "古筝", desc: "21 弦 · D 调五声音阶", timbre: "pluck", layout: { kind: "strings", notes: guzheng } }),
  make({ id: "harp", sample: "orchestral_harp", name: "竖琴", desc: "47 弦 · C1–G7", timbre: "pluck", layout: { kind: "strings", notes: harp } }),
  make({ id: "organ", sample: "church_organ", name: "管风琴", desc: "61 键 · C2–C7", timbre: "organ", sustain: true, layout: { kind: "keyboard", low: 36, high: 96 } }),
  make({ id: "accordion", sample: "accordion", name: "手风琴", desc: "41 键 · F3–A6", timbre: "reed", sustain: true, layout: { kind: "keyboard", low: 53, high: 93 } }),
  make({ id: "xylophone", sample: "xylophone", name: "木琴", desc: "3.5 八度 · F4–C8", timbre: "mallet", layout: { kind: "bars", low: 65, high: 108 } }),
  make({ id: "marimba", sample: "marimba", name: "马林巴", desc: "5 八度 · C2–C7", timbre: "mallet", layout: { kind: "bars", low: 36, high: 96 } }),
  make({ id: "flute", sample: "flute", name: "长笛", desc: "C4–D7", timbre: "wind", sustain: true, layout: { kind: "keyboard", low: 60, high: 98 } }),
  make({ id: "drums", name: "架子鼓", desc: "军鼓 · 底鼓 · 嗵鼓 · 镲", timbre: "pluck", layout: { kind: "drums" } }),
];

export const getInstrument = (id: string) => INSTRUMENTS.find((i) => i.id === id);
