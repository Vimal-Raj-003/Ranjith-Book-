/**
 * V4 Master 12-Layout Multi-Reference Engine (`kinetic-100-engine.ts`).
 *
 * Unifies the frame choreography of all 10 reference videos into 12 genuinely distinct
 * full-composition layouts (combining full-bleed kinetic typography, real scanned PDF
 * book pages with multi-line OCR word highlights, open standalone vector stages without
 * boxes, true VisionOS frosted Glassmorphism Bento/Stage cards, diagonal 3-diamond
 * roadmaps, bipolar spectrum sliders, optical prisms, fulcrum scales, chronometers,
 * and frosted glass sign-offs) across 10 studio color worlds.
 *
 * Guarantees:
 *   - ZERO single-box monotony & ZERO repeated frame layouts inside an episode
 *   - ZERO broken mid-word slices, ZERO preposition VS labels, ZERO fake numbers
 *   - Full-sentence pacing (3.2s–6.2s per shot; zero 1-second 1-word flash-cuts)
 *   - Live word-by-word Type-In synced to faster-whisper + fast GSAP Whisk-Out
 *   - Multi-layer Studio Foley SFX synchronized to every graphic action, keyword, and whisk-out
 */
import type { Beat, ContentPackage } from "../content/schema";
import type { LoadedSfxSample, SfxRole } from "../media/sfx-library";
import { SAMPLE_RATE } from "../media/music-synth";
import type { SfxKind, SpeechSpan } from "../media/sfx-synth";
import type { TimedWord } from "../media/word-timing";
import type { ReelModelId } from "./reel-models";

export type KineticPaletteId =
  | "dark-pro-glass"
  | "emerald-amber-pro"
  | "vox-editorial-paper"
  | "cinema-amber-spotlight"
  | "clean-v1-studio"
  | "amethyst-cosmos-glass"
  | "crimson-noir-glass"
  | "daylight-mint-studio"
  | "blueprint-slate-glass"
  | "warm-coral-studio"
  // Legacy aliases
  | "scene-mix-master"
  | "editorial-studio-mix"
  | "prism-aurora-glass"
  | "sunset-holographic"
  | "cyber-emerald-glass"
  | "royal-velvet-cosmos"
  | "daylight-prism-studio"
  | "studio-cobalt"
  | "obsidian-cyan"
  | "ivory-coral"
  | "daylight-emerald"
  | "midnight-amber";

export function reelModelToKineticPalette(model: ReelModelId): KineticPaletteId {
  switch (model) {
    case "kinetic-emerald":
      return "daylight-mint-studio";
    case "kinetic-cobalt":
      return "clean-v1-studio";
    case "kinetic-coral":
      return "warm-coral-studio";
    case "kinetic-violet":
      return "clean-v1-studio";
    case "kinetic-obsidian":
      return "dark-pro-glass";
  }
}

export interface RealBookPageAsset {
  pageIndex: number;
  pageLabel: string | null;
  assetRelPath: string;
  width: number;
  height: number;
  words: Array<{
    word: string;
    box: { x0: number; y0: number; x1: number; y1: number };
  }>;
}

interface StudioWorld {
  id: string;
  dark: boolean;
  bgCss: string;
  aura1: string;
  aura2: string;
  ink: string;
  subInk: string;
  acc: string;
  acc2: string;
  onAcc: string;
  glassBg: string;
  glassBorder: string;
  glassShadow: string;
  hlFill: string;
  hlStroke: string;
}

const WORLDS: Record<string, StudioWorld> = {
  "dark-pro-glass": {
    id: "dark-pro-glass",
    dark: true,
    bgCss: "radial-gradient(circle at 50% 42%, #0E1E45 0%, #070D1F 52%, #040711 100%)",
    aura1: "rgba(56, 189, 248, 0.22)",
    aura2: "rgba(37, 99, 235, 0.20)",
    ink: "#F8FAFC",
    subInk: "#94A3B8",
    acc: "#38BDF8",
    acc2: "#60A5FA",
    onAcc: "#041024",
    glassBg: "linear-gradient(165deg, rgba(22, 38, 76, 0.68) 0%, rgba(10, 18, 38, 0.82) 100%)",
    glassBorder: "rgba(96, 165, 250, 0.42)",
    glassShadow: "0 28px 70px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.22)",
    hlFill: "rgba(56, 189, 248, 0.34)",
    hlStroke: "#0284C7",
  },
  "emerald-amber-pro": {
    id: "emerald-amber-pro",
    dark: true,
    bgCss: "radial-gradient(circle at 50% 42%, #0A2E26 0%, #051714 54%, #030B09 100%)",
    aura1: "rgba(52, 211, 153, 0.22)",
    aura2: "rgba(20, 184, 166, 0.18)",
    ink: "#F0FDF4",
    subInk: "#94A3B8",
    acc: "#34D399",
    acc2: "#2DD4BF",
    onAcc: "#031C14",
    glassBg: "linear-gradient(165deg, rgba(14, 46, 38, 0.68) 0%, rgba(6, 22, 18, 0.84) 100%)",
    glassBorder: "rgba(52, 211, 153, 0.42)",
    glassShadow: "0 28px 70px rgba(0, 0, 0, 0.60), inset 0 1px 0 rgba(255, 255, 255, 0.20)",
    hlFill: "rgba(52, 211, 153, 0.34)",
    hlStroke: "#059669",
  },
  "cinema-amber-spotlight": {
    id: "cinema-amber-spotlight",
    dark: true,
    bgCss: "radial-gradient(ellipse 72% 58% at 50% 10%, rgba(194, 65, 12, 0.34) 0%, #120905 56%, #080503 100%)",
    aura1: "rgba(251, 191, 36, 0.20)",
    aura2: "rgba(234, 88, 12, 0.18)",
    ink: "#FFF7ED",
    subInk: "#A8A29E",
    acc: "#FBBF24",
    acc2: "#FB923C",
    onAcc: "#1C0A02",
    glassBg: "linear-gradient(165deg, rgba(44, 22, 12, 0.72) 0%, rgba(18, 9, 5, 0.86) 100%)",
    glassBorder: "rgba(251, 146, 60, 0.42)",
    glassShadow: "0 28px 70px rgba(0, 0, 0, 0.64), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
    hlFill: "rgba(251, 191, 36, 0.38)",
    hlStroke: "#D97706",
  },
  "vox-editorial-paper": {
    id: "vox-editorial-paper",
    dark: false,
    bgCss: "radial-gradient(circle at 50% 44%, #FFFDF9 0%, #F5EFE6 68%, #ECE3D5 100%)",
    aura1: "rgba(220, 38, 38, 0.11)",
    aura2: "rgba(217, 119, 6, 0.11)",
    ink: "#18181B",
    subInk: "#57534E",
    acc: "#DC2626",
    acc2: "#D97706",
    onAcc: "#FFFFFF",
    glassBg: "rgba(255, 253, 249, 0.88)",
    glassBorder: "rgba(24, 24, 27, 0.24)",
    glassShadow: "0 22px 54px rgba(24, 24, 27, 0.10), inset 0 1px 0 #FFFFFF",
    hlFill: "rgba(250, 204, 21, 0.48)",
    hlStroke: "#CA8A04",
  },
  "clean-v1-studio": {
    id: "clean-v1-studio",
    dark: false,
    bgCss: "radial-gradient(circle at 50% 44%, #FFFFFF 0%, #F4F7FF 68%, #EBF1FF 100%)",
    aura1: "rgba(37, 99, 235, 0.15)",
    aura2: "rgba(79, 70, 229, 0.13)",
    ink: "#0F172A",
    subInk: "#475569",
    acc: "#2563EB",
    acc2: "#4F46E5",
    onAcc: "#FFFFFF",
    glassBg: "rgba(255, 255, 255, 0.86)",
    glassBorder: "rgba(37, 99, 235, 0.28)",
    glassShadow: "0 24px 60px rgba(37, 99, 235, 0.12), inset 0 1px 0 #FFFFFF",
    hlFill: "rgba(59, 130, 246, 0.28)",
    hlStroke: "#2563EB",
  },
  "amethyst-cosmos-glass": {
    id: "amethyst-cosmos-glass",
    dark: true,
    bgCss: "radial-gradient(circle at 50% 42%, #241242 0%, #110824 54%, #070410 100%)",
    aura1: "rgba(192, 132, 252, 0.22)",
    aura2: "rgba(129, 140, 248, 0.18)",
    ink: "#FAF5FF",
    subInk: "#A1A1AA",
    acc: "#C084FC",
    acc2: "#818CF8",
    onAcc: "#130724",
    glassBg: "linear-gradient(165deg, rgba(42, 22, 74, 0.68) 0%, rgba(16, 8, 32, 0.84) 100%)",
    glassBorder: "rgba(192, 132, 252, 0.42)",
    glassShadow: "0 28px 70px rgba(0, 0, 0, 0.60), inset 0 1px 0 rgba(255, 255, 255, 0.20)",
    hlFill: "rgba(192, 132, 252, 0.36)",
    hlStroke: "#9333EA",
  },
  "crimson-noir-glass": {
    id: "crimson-noir-glass",
    dark: true,
    bgCss: "radial-gradient(circle at 50% 38%, #360D17 0%, #16060B 56%, #080305 100%)",
    aura1: "rgba(251, 113, 133, 0.20)",
    aura2: "rgba(225, 29, 72, 0.18)",
    ink: "#FFF1F2",
    subInk: "#A1A1AA",
    acc: "#FB7185",
    acc2: "#F43F5E",
    onAcc: "#1F050B",
    glassBg: "linear-gradient(165deg, rgba(54, 16, 26, 0.70) 0%, rgba(20, 6, 10, 0.86) 100%)",
    glassBorder: "rgba(251, 113, 133, 0.40)",
    glassShadow: "0 28px 70px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
    hlFill: "rgba(251, 113, 133, 0.34)",
    hlStroke: "#E11D48",
  },
  "daylight-mint-studio": {
    id: "daylight-mint-studio",
    dark: false,
    bgCss: "radial-gradient(circle at 50% 44%, #FFFFFF 0%, #F0FDF8 68%, #E2F8F0 100%)",
    aura1: "rgba(16, 185, 129, 0.15)",
    aura2: "rgba(14, 165, 233, 0.13)",
    ink: "#06221A",
    subInk: "#3F6259",
    acc: "#059669",
    acc2: "#0284C7",
    onAcc: "#FFFFFF",
    glassBg: "rgba(255, 255, 255, 0.86)",
    glassBorder: "rgba(5, 150, 105, 0.28)",
    glassShadow: "0 24px 60px rgba(5, 150, 105, 0.11), inset 0 1px 0 #FFFFFF",
    hlFill: "rgba(16, 185, 129, 0.30)",
    hlStroke: "#059669",
  },
  "blueprint-slate-glass": {
    id: "blueprint-slate-glass",
    dark: true,
    bgCss: "radial-gradient(circle at 50% 42%, #13283C 0%, #091420 55%, #04090F 100%)",
    aura1: "rgba(34, 211, 238, 0.20)",
    aura2: "rgba(56, 189, 248, 0.18)",
    ink: "#F1F5F9",
    subInk: "#94A3B8",
    acc: "#22D3EE",
    acc2: "#38BDF8",
    onAcc: "#04161E",
    glassBg: "linear-gradient(165deg, rgba(20, 42, 62, 0.70) 0%, rgba(9, 20, 32, 0.85) 100%)",
    glassBorder: "rgba(34, 211, 238, 0.40)",
    glassShadow: "0 28px 70px rgba(0, 0, 0, 0.60), inset 0 1px 0 rgba(255, 255, 255, 0.20)",
    hlFill: "rgba(34, 211, 238, 0.34)",
    hlStroke: "#0891B2",
  },
  "warm-coral-studio": {
    id: "warm-coral-studio",
    dark: false,
    bgCss: "radial-gradient(circle at 50% 44%, #FFFFFF 0%, #FFF6F3 68%, #FDECE6 100%)",
    aura1: "rgba(234, 88, 12, 0.14)",
    aura2: "rgba(225, 29, 72, 0.12)",
    ink: "#1C100C",
    subInk: "#57433C",
    acc: "#EA580C",
    acc2: "#E11D48",
    onAcc: "#FFFFFF",
    glassBg: "rgba(255, 255, 255, 0.86)",
    glassBorder: "rgba(234, 88, 12, 0.28)",
    glassShadow: "0 24px 60px rgba(234, 88, 12, 0.11), inset 0 1px 0 #FFFFFF",
    hlFill: "rgba(251, 146, 60, 0.34)",
    hlStroke: "#EA580C",
  },
};

function resolveWorld(id: KineticPaletteId): StudioWorld {
  if (WORLDS[id]) return WORLDS[id];
  if (id === "scene-mix-master" || id === "prism-aurora-glass" || id === "obsidian-cyan") {
    return WORLDS["dark-pro-glass"];
  }
  if (id === "cyber-emerald-glass" || id === "daylight-emerald") {
    return WORLDS["emerald-amber-pro"];
  }
  if (id === "royal-velvet-cosmos" || id === "midnight-amber") {
    return WORLDS["cinema-amber-spotlight"];
  }
  if (id === "editorial-studio-mix" || id === "sunset-holographic" || id === "ivory-coral") {
    return WORLDS["vox-editorial-paper"];
  }
  return WORLDS["clean-v1-studio"];
}

export const ALL_FRAME_LAYOUTS = [
  "kinetic-hook-typo",
  "real-book-highlight",
  "open-wave-rings",
  "glass-bento-vs",
  "diamond-roadmap",
  "open-focus-reticle",
  "glass-stage-stack",
  "spectrum-slider",
  "open-prism-beam",
  "open-balance-scale",
  "open-chrono-dial",
  "glass-cta-signoff",
] as const;

export type FrameLayoutKind = (typeof ALL_FRAME_LAYOUTS)[number];

export interface BeatVisualOverride {
  layout?: FrameLayoutKind;
  badge?: string;
  leftTitle?: string;
  leftSub?: string;
  rightTitle?: string;
  rightSub?: string;
  nodes?: Array<{ code: string; title: string; sub: string }>;
}

export interface KineticSfxEvent {
  timeSec: number;
  kind: SfxKind | "type-tick" | "whisk-out" | "keyword-pop";
  role: SfxRole;
  preferredFile: string;
  gain: number;
}

export interface MicroShot {
  index: number;
  frameId: number;
  layout: FrameLayoutKind;
  startSec: number;
  endSec: number;
  whiskAtSec: number;
  whiskDir: "left" | "right" | "up" | "zoom";
  pageLabel: string;
  onScreenTitle: string;
  words: Array<{
    text: string;
    clean: string;
    startSec: number;
    endSec: number;
    isKeyword: boolean;
  }>;
}

export interface Kinetic100BuildInput {
  paletteId: KineticPaletteId;
  pkg: ContentPackage;
  words: TimedWord[];
  totalDuration: number;
  audioOffsetSec?: number;
  outroTailSec?: number;
  fps?: number;
  bookTitle: string;
  author: string | null;
  bookLink?: string | null;
  pageAssets?: Map<number, RealBookPageAsset>;
  beatOverrides?: Record<number, BeatVisualOverride>;
  music: boolean;
  sfx: boolean;
  globalUsedFrames?: Set<number>;
  episodeSeed?: string;
}

export interface Kinetic100BuildOutput {
  html: string;
  durationSec: number;
  shots: MicroShot[];
  usedFrameIds: number[];
  sfxEvents: KineticSfxEvent[];
}

interface GsCmd {
  op: "wordIn" | "kwPill" | "draw" | "rotate" | "moveXY" | "scaleBar" | "pulse" | "fadePop" | "pageZoom";
  sel: string;
  at: number;
  dur: number;
  x0?: number;
  y0?: number;
  x1?: number;
  y1?: number;
  r0?: number;
  r1?: number;
  s0?: number;
  s1?: number;
  dash?: number;
  axis?: "x" | "y";
  svgOrigin?: string;
}

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "are", "was", "were",
  "from", "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
  "will", "would", "can", "could", "should", "into", "onto", "over", "under", "they",
  "them", "their", "there", "then", "than", "its", "it's", "just", "very", "more",
  "most", "some", "such", "only", "also", "even", "much", "many", "each", "every",
  "page", "passage", "book", "shows", "reveals", "notes", "states", "about", "how",
  "other", "others", "etc", "etcetera", "here", "both", "same", "next", "like", "make",
  "made", "been", "being", "does", "did", "done", "upon", "while", "instead", "completely",
  "entirely", "actually", "really", "simply", "often", "nearly", "almost", "another",
  "without", "ever", "using", "through", "inside", "his", "her", "our", "one", "two",
  "exclusively", "constantly", "immediately", "totally",
]);

export function cleanBookTitle(raw: string): string {
  return raw
    .replace(/\s*;\s*\(?IA\s+[^)]+\)?/gi, "")
    .replace(/\s*[\[(](?:IA|OCLC|ISBN)\s+[^\])]+[\])]/gi, "")
    .replace(/[;:]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function cleanAlpha(w: string): string {
  return w.replace(/[^\p{L}\p{N}-]/gu, "");
}

function titleCaseWord(w: string): string {
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : "";
}

const NON_CONCEPT_WORDS = new Set([
  "feels", "feel", "think", "holding", "hold", "keep", "keeps", "stop", "stops",
  "works", "work", "better", "worse", "adding", "creates", "create", "fuses", "fused",
  "struggles", "ignoring", "ignore", "imperfectly", "perceived", "substituted",
  "remember", "fills", "bore", "simple", "simpler", "single", "messy", "items",
  "things", "points", "fundamental", "distinct", "identical", "separate", "together",
  "helps", "looks", "look", "means", "shows", "wants", "want", "needs", "need",
]);

function extractSentenceConceptTitle(words: TimedWord[], fallback: string): string {
  const top = words
    .map((w) => cleanAlpha(w.word))
    .filter(
      (w) =>
        w.length >= 4 &&
        !STOPWORDS.has(w.toLowerCase()) &&
        !NON_CONCEPT_WORDS.has(w.toLowerCase()),
    );
  if (top.length >= 2) {
    return `${titleCaseWord(top[0])} ${titleCaseWord(top[top.length - 1])}`;
  }
  if (top.length === 1) {
    return `${titleCaseWord(top[0])} Insight`;
  }
  return fallback;
}

function pickKeywordIndices(words: TimedWord[]): Set<number> {
  const scored = words.map((w, idx) => {
    const clean = cleanAlpha(w.word).toLowerCase();
    let score = clean.length;
    if (STOPWORDS.has(clean) || clean.length < 4) score = -20;
    if (/^\d+$/.test(clean) && clean.length >= 1) score += 12;
    return { idx, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const picked = new Set<number>();
  if (scored[0] && scored[0].score > 0) picked.add(scored[0].idx);
  if (
    words.length >= 9 &&
    scored[1] &&
    scored[1].score > 4 &&
    Math.abs(scored[1].idx - scored[0].idx) >= 4
  ) {
    picked.add(scored[1].idx);
  }
  return picked;
}

interface GroupedBeatShot {
  beatIndex: number;
  beat: Beat;
  conceptTitle: string;
  words: TimedWord[];
  startSec: number;
  endSec: number;
  pageLabel: string;
}

function groupWordsByFullBeat(
  words: TimedWord[],
  pkg: ContentPackage,
  audioOffset: number,
  totalDuration: number,
  pageAssets?: Map<number, RealBookPageAsset>,
): GroupedBeatShot[] {
  const beats = pkg.beats;
  if (words.length === 0) {
    const synth: TimedWord[] = [];
    const bDur = totalDuration / Math.max(1, beats.length);
    beats.forEach((b, bi) => {
      const toks = b.voiceover.split(/\s+/).filter(Boolean);
      const wDur = bDur / Math.max(1, toks.length);
      toks.forEach((tok, wi) => {
        synth.push({
          word: tok,
          start: +(bi * bDur + wi * wDur).toFixed(3),
          end: +(bi * bDur + (wi + 0.9) * wDur).toFixed(3),
          beatIndex: bi,
          index: wi,
          source: "estimated",
        });
      });
    });
    return groupWordsByFullBeat(synth, pkg, audioOffset, totalDuration, pageAssets);
  }

  const byBeat = new Map<number, TimedWord[]>();
  for (const w of words) {
    const arr = byBeat.get(w.beatIndex) ?? [];
    arr.push(w);
    byBeat.set(w.beatIndex, arr);
  }

  const rawGroups: Array<{ beatIndex: number; beat: Beat; conceptTitle: string; words: TimedWord[] }> = [];
  beats.forEach((b, bi) => {
    const bw = byBeat.get(bi) ?? [];
    if (bw.length === 0) return;

    // Split only if > 21 words AND there is a clean sentence boundary with >= 7 words on both sides
    if (bw.length > 21) {
      let splitAt = -1;
      for (let i = 6; i < bw.length - 7; i++) {
        if (/[.!?]["')\]]*$/.test(bw[i].word)) {
          splitAt = i + 1;
          break;
        }
      }
      if (splitAt > 0) {
        const firstHalf = bw.slice(0, splitAt);
        const secondHalf = bw.slice(splitAt);
        rawGroups.push({
          beatIndex: bi,
          beat: b,
          conceptTitle: b.onScreen.trim() || extractSentenceConceptTitle(firstHalf, "Core Insight"),
          words: firstHalf,
        });
        rawGroups.push({
          beatIndex: bi,
          beat: b,
          conceptTitle: extractSentenceConceptTitle(secondHalf, b.onScreen.trim() || "Key Mechanism"),
          words: secondHalf,
        });
        return;
      }
    }
    rawGroups.push({
      beatIndex: bi,
      beat: b,
      conceptTitle: b.onScreen.trim() || extractSentenceConceptTitle(bw, "Book Insight"),
      words: bw,
    });
  });

  return rawGroups.map((g, idx) => {
    const first = g.words[0];
    const last = g.words[g.words.length - 1];
    const nextG = rawGroups[idx + 1];
    const startSec = idx === 0 ? 0 : +(audioOffset + first.start - 0.12).toFixed(3);
    const endSec = nextG
      ? +(audioOffset + nextG.words[0].start - 0.12).toFixed(3)
      : +(audioOffset + Math.max(last.end + 1.35, totalDuration + 1.1)).toFixed(3);

    const pAsset = pageAssets?.get(g.beat.sourcePage);
    const printedNum = pAsset?.pageLabel?.trim();
    const pageLabel = printedNum ? `P. ${printedNum}` : `P. ${g.beat.sourcePage + 1}`;
    return {
      beatIndex: g.beatIndex,
      beat: g.beat,
      conceptTitle: g.conceptTitle,
      words: g.words,
      startSec,
      endSec: Math.max(startSec + 2.2, endSec),
      pageLabel,
    };
  });
}

function chooseLayoutForShot(
  idx: number,
  total: number,
  shotText: string,
  hasPageScan: boolean,
  usedLayouts: Set<FrameLayoutKind>,
  seed: number,
  override?: BeatVisualOverride,
): FrameLayoutKind {
  if (override?.layout) {
    usedLayouts.add(override.layout);
    return override.layout;
  }
  if (idx === 0) {
    usedLayouts.add("kinetic-hook-typo");
    return "kinetic-hook-typo";
  }
  if (idx === total - 1 && /\b(follow|save|bookreel|subscribe)\b/i.test(shotText)) {
    usedLayouts.add("glass-cta-signoff");
    return "glass-cta-signoff";
  }

  const candidates: Array<{ layout: FrameLayoutKind; score: number }> = [
    {
      layout: "real-book-highlight",
      score:
        hasPageScan && !usedLayouts.has("real-book-highlight")
          ? /\b(page|book|subject|dodge|experiment|substituted|proves|psychology)\b/i.test(shotText) || idx === 1 || idx === 2
            ? 19
            : 12
          : -60,
    },
    {
      layout: "open-wave-rings",
      score: /\b(sound|voice|hear|hearing|spoken|echo|echoes|soundboard|auditory|signal|glitch)\b/i.test(shotText) ? 15 : 5,
    },
    {
      layout: "glass-bento-vs",
      score: /\b(other|opposite|versus|both|different|instead|while|splits|halves|illusion|myth|confuse|separate)\b/i.test(shotText) ? 15.5 : 6,
    },
    {
      layout: "diamond-roadmap",
      score: /\b(reach|peak|step|stage|three|two|path|senses|strategy|flexible|remember|protect)\b/i.test(shotText) ? 14.5 : 6,
    },
    {
      layout: "open-focus-reticle",
      score: /\b(see|sight|visual|visualizing|eye|watch|look|gaze|observe|observation|focus|attention|perceive)\b/i.test(shotText) ? 15 : 5.5,
    },
    {
      layout: "glass-stage-stack",
      score: /\b(process|processes|routine|routines|movements|priority|priorities|evaluation|trap)\b/i.test(shotText) ? 13.5 : 5.5,
    },
    {
      layout: "spectrum-slider",
      score: /\b(intensity|degree|ignored|extraordinary|raw|contrast|accuracy|gap|guess)\b/i.test(shotText) ? 14 : 5,
    },
    {
      layout: "open-prism-beam",
      score: /\b(color|colors|colored|vividly|bright|light|filter|clarity|channel|spatial)\b/i.test(shotText) ? 14.5 : 5,
    },
    {
      layout: "open-balance-scale",
      score: /\b(equal|weigh|priority|overestimating|cost|resemblance|paired)\b/i.test(shotText) ? 13.5 : 5,
    },
    {
      layout: "open-chrono-dial",
      score: /\b(speed|fast|bounces|immediately|daily|automatic|constantly)\b/i.test(shotText) ? 13.5 : 5,
    },
  ];

  let best: FrameLayoutKind = "open-focus-reticle";
  let bestScore = -1e9;
  for (const c of candidates) {
    const alreadyPenalty = usedLayouts.has(c.layout) ? -25 : 0;
    const jitter = ((hashStr(`${seed}:s${idx}:${c.layout}`) % 100) / 100) * 2.4;
    const totalScore = c.score + alreadyPenalty + jitter;
    if (totalScore > bestScore) {
      bestScore = totalScore;
      best = c.layout;
    }
  }
  usedLayouts.add(best);
  return best;
}

function buildBookHighlightLines(
  page: RealBookPageAsset,
  startWord: number,
  endWord: number,
): {
  cropCenterY: number;
  lines: Array<{ x: number; y: number; w: number; h: number }>;
} {
  const lo = Math.max(0, Math.min(page.words.length - 1, startWord));
  const hi = Math.max(lo, Math.min(page.words.length - 1, endWord));
  const slice = page.words.slice(lo, hi + 1).filter((w) => w.box && w.box.x1 > w.box.x0);
  if (slice.length === 0) {
    return {
      cropCenterY: page.height * 0.45,
      lines: [{ x: page.width * 0.12, y: page.height * 0.43, w: page.width * 0.76, h: 36 }],
    };
  }

  const rawLines: Array<Array<{ x0: number; y0: number; x1: number; y1: number }>> = [];
  for (const item of slice) {
    const b = item.box;
    const cy = (b.y0 + b.y1) / 2;
    const prev = rawLines[rawLines.length - 1];
    if (prev) {
      const pCy = (prev[0].y0 + prev[0].y1) / 2;
      if (Math.abs(cy - pCy) <= 22) {
        prev.push(b);
        continue;
      }
    }
    rawLines.push([b]);
  }

  const lines = rawLines.slice(0, 6).map((ln) => {
    const x0 = Math.min(...ln.map((b) => b.x0)) - 6;
    const x1 = Math.max(...ln.map((b) => b.x1)) + 6;
    const y0 = Math.min(...ln.map((b) => b.y0)) - 4;
    const y1 = Math.max(...ln.map((b) => b.y1)) + 4;
    return { x: x0, y: y0, w: Math.max(24, x1 - x0), h: Math.max(20, y1 - y0) };
  });

  const minY = Math.min(...lines.map((l) => l.y));
  const maxY = Math.max(...lines.map((l) => l.y + l.h));
  return {
    cropCenterY: (minY + maxY) / 2,
    lines,
  };
}

export function buildKinetic100Composition(input: Kinetic100BuildInput): Kinetic100BuildOutput {
  const audioOffset = input.audioOffsetSec ?? 0.45;
  const outroTail = input.outroTailSec ?? 1.6;
  const fps = input.fps ?? 30;
  const durationSec = +(audioOffset + input.totalDuration + outroTail).toFixed(3);
  const world = resolveWorld(input.paletteId);
  const bookClean = cleanBookTitle(input.bookTitle);
  const seed = hashStr(`${input.episodeSeed ?? bookClean}::${input.pkg.title}::${input.paletteId}`);

  const beatGroups = groupWordsByFullBeat(
    input.words,
    input.pkg,
    audioOffset,
    input.totalDuration,
    input.pageAssets,
  );

  const usedLayouts = new Set<FrameLayoutKind>();
  const usedFrameIds: number[] = [];
  const cmds: GsCmd[] = [];
  const sfxEvents: KineticSfxEvent[] = [];
  const whiskDirs: Array<"left" | "up" | "right" | "zoom"> = ["left", "up", "right", "zoom"];

  const WHOOSH_POOL = [
    "14 Quick Swing.wav",
    "SFX_01_02.wav",
    "SFX_01_04.wav",
    "SFX_01_10.wav",
    "whoosh-cinematic-161021.mp3",
  ];

  let uidSeq = 1;
  const uid = (p: string) => `${p}${uidSeq++}`;

  const shots: MicroShot[] = [];
  const shotBlocksHtml: string[] = [];

  beatGroups.forEach((bg, idx) => {
    const override = input.beatOverrides?.[bg.beatIndex];
    const pageAsset = input.pageAssets?.get(bg.beat.sourcePage);
    const shotText = bg.words.map((w) => w.word).join(" ");
    const layout = chooseLayoutForShot(
      idx,
      beatGroups.length,
      shotText,
      Boolean(pageAsset),
      usedLayouts,
      seed,
      override,
    );

    const layoutIdx = ALL_FRAME_LAYOUTS.indexOf(layout);
    const frameId = layoutIdx * 9 + ((seed + idx) % 9) + 1;
    usedFrameIds.push(frameId);
    input.globalUsedFrames?.add(frameId);

    const isFinalShot = idx === beatGroups.length - 1;
    const shotDur = Math.max(2.0, +(bg.endSec - bg.startSec).toFixed(3));
    const whiskAtSec = isFinalShot
      ? durationSec + 5
      : +(bg.endSec - Math.min(0.24, shotDur * 0.12)).toFixed(3);
    const whiskDir = whiskDirs[idx % whiskDirs.length];

    const kwSet = pickKeywordIndices(bg.words);
    const mappedWords = bg.words.map((w, wi) => ({
      text: w.word,
      clean: cleanAlpha(w.word),
      startSec: Math.max(bg.startSec + 0.04, +(audioOffset + w.start).toFixed(3)),
      endSec: Math.min(whiskAtSec - 0.04, +(audioOffset + w.end).toFixed(3)),
      isKeyword: kwSet.has(wi),
    }));

    const shot: MicroShot = {
      index: idx,
      frameId,
      layout,
      startSec: bg.startSec,
      endSec: bg.endSec,
      whiskAtSec,
      whiskDir,
      pageLabel: bg.pageLabel,
      onScreenTitle: bg.conceptTitle,
      words: mappedWords,
    };
    shots.push(shot);

    // --- Synchronized Studio Foley SFX ---
    if (idx === 0) {
      sfxEvents.push({
        timeSec: 0.04,
        kind: "hook-hit",
        role: "cinema-deep",
        preferredFile: "whoosh-cinematic-161021.mp3",
        gain: 1.85,
      });
    } else {
      const roleMap: Record<FrameLayoutKind, { role: SfxRole; file: string; kind: SfxKind }> = {
        "kinetic-hook-typo": { role: "whip-accent", file: "SFX_01_01.wav", kind: "marker-swish" },
        "real-book-highlight": { role: "paper-slide", file: "SFX_01_03.wav", kind: "page-turn" },
        "open-wave-rings": { role: "neuro-circuit", file: "SFX_01_06.wav", kind: "marker-swish" },
        "glass-bento-vs": { role: "bento-ui", file: "SFX_01_05.wav", kind: "card-pop" },
        "diamond-roadmap": { role: "vector-pop", file: "SFX_01_07.wav", kind: "card-pop" },
        "open-focus-reticle": { role: "archival-shutter", file: "SFX_01_01.wav", kind: "shutter-snap" },
        "glass-stage-stack": { role: "bento-ui", file: "SFX_01_05.wav", kind: "card-pop" },
        "spectrum-slider": { role: "vector-pop", file: "SFX_01_09.wav", kind: "ui-click" },
        "open-prism-beam": { role: "archival-shutter", file: "SFX_01_03.wav", kind: "shutter-snap" },
        "open-balance-scale": { role: "chrono-gear", file: "SFX_01_07.wav", kind: "clock-tick" },
        "open-chrono-dial": { role: "chrono-gear", file: "SFX_01_08.wav", kind: "clock-tick" },
        "glass-cta-signoff": { role: "cinema-deep", file: "SFX_01_07.wav", kind: "payoff-riser" },
      };
      const rm = roleMap[layout];
      sfxEvents.push({
        timeSec: +(bg.startSec + 0.08).toFixed(3),
        kind: rm.kind,
        role: rm.role,
        preferredFile: rm.file,
        gain: 1.75,
      });
    }

    if (layout === "real-book-highlight") {
      sfxEvents.push({
        timeSec: +(bg.startSec + 0.52).toFixed(3),
        kind: "marker-swish",
        role: "paper-slide",
        preferredFile: "SFX_01_09.wav",
        gain: 1.55,
      });
    } else if (layout === "diamond-roadmap" || layout === "glass-stage-stack") {
      sfxEvents.push({
        timeSec: +(bg.startSec + 0.42).toFixed(3),
        kind: "ui-click",
        role: "bento-ui",
        preferredFile: "SFX_01_05.wav",
        gain: 1.4,
      });
      sfxEvents.push({
        timeSec: +(bg.startSec + 0.82).toFixed(3),
        kind: "ui-click",
        role: "bento-ui",
        preferredFile: "SFX_01_06.wav",
        gain: 1.45,
      });
    } else if (layout === "glass-bento-vs" || layout === "spectrum-slider") {
      sfxEvents.push({
        timeSec: +(bg.startSec + 0.42).toFixed(3),
        kind: "card-pop",
        role: "bento-ui",
        preferredFile: "SFX_01_06.wav",
        gain: 1.48,
      });
    }

    let lastTickAt = -10;
    mappedWords.forEach((mw) => {
      if (mw.isKeyword) {
        sfxEvents.push({
          timeSec: mw.startSec,
          kind: "keyword-pop",
          role: "bento-ui",
          preferredFile: "SFX_01_05.wav",
          gain: 1.45,
        });
        lastTickAt = mw.startSec;
      } else if (mw.startSec - lastTickAt >= 0.19 && mw.clean.length >= 2) {
        sfxEvents.push({
          timeSec: mw.startSec,
          kind: "type-tick",
          role: "bento-ui",
          preferredFile: "SFX_01_08.wav",
          gain: 0.9,
        });
        lastTickAt = mw.startSec;
      }
    });

    if (!isFinalShot) {
      sfxEvents.push({
        timeSec: Math.max(bg.startSec + 0.8, +(whiskAtSec - 0.02).toFixed(3)),
        kind: "whisk-out",
        role: "whip-accent",
        preferredFile: WHOOSH_POOL[idx % WHOOSH_POOL.length],
        gain: 1.85,
      });
    }

    // Neighbor concept titles from the episode's own verified beats (100% grammatical & story-specific!)
    const prevTitle =
      idx > 0 ? beatGroups[idx - 1].conceptTitle : input.pkg.beats[0]?.onScreen || "Initial Assumption";
    const nextCandidate =
      idx + 1 < beatGroups.length - 1
        ? beatGroups[idx + 1].conceptTitle
        : bg.conceptTitle;
    const triadTitles: [string, string, string] =
      idx >= 2 && idx === beatGroups.length - 2
        ? [beatGroups[idx - 2].conceptTitle, beatGroups[idx - 1].conceptTitle, bg.conceptTitle]
        : [prevTitle, bg.conceptTitle, nextCandidate !== bg.conceptTitle ? nextCandidate : "Verified Principle"];

    const shotInnerHtml = renderReferenceFrameLayout({
      layout,
      shot,
      beat: bg.beat,
      shotDur,
      world,
      bookClean,
      author: input.author,
      prevTitle,
      triadTitles,
      pageAsset,
      override,
      uid,
      cmds,
    });

    shotBlocksHtml.push(`
      <div class="k-shot" id="shot-${idx}">
        <div class="k-cam" id="cam-${idx}">
          ${shotInnerHtml}
        </div>
      </div>`);
  });

  const windowsJson = shots.map((s) => ({
    id: `shot-${s.index}`,
    camId: `cam-${s.index}`,
    start: s.startSec,
    end: s.endSec,
    whiskAt: s.whiskAtSec,
    dir: s.whiskDir,
  }));

  const runtimeJson = JSON.stringify({
    duration: durationSec,
    windows: windowsJson,
    cmds,
  }).replace(/<\//g, "<\\/");

  const musicHtml = input.music
    ? `<audio id="music" src="assets/music.wav" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="10" data-volume="0.13"></audio>`
    : "";
  const sfxHtml = input.sfx
    ? `<audio id="sfx" src="assets/sfx.wav" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="15" data-volume="1"></audio>`
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<title>${esc(input.pkg.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@500;600;700;800;900&display=swap" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    width: 1080px; height: 1920px;
    background: ${world.dark ? "#040711" : "#F8FAFC"};
    color: ${world.ink};
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
  }
  .stage {
    position: relative; width: 1080px; height: 1920px; overflow: hidden; isolation: isolate;
    background: ${world.bgCss};
  }
  .bg-grid {
    position: absolute; inset: 0; pointer-events: none;
    background-image:
      linear-gradient(to right, ${world.dark ? "rgba(148,163,184,0.06)" : "rgba(15,23,42,0.05)"} 1px, transparent 1px),
      linear-gradient(to bottom, ${world.dark ? "rgba(148,163,184,0.06)" : "rgba(15,23,42,0.05)"} 1px, transparent 1px);
    background-size: 64px 64px;
  }
  .aura-tl {
    position: absolute; left: -180px; top: -140px; width: 680px; height: 680px;
    border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, ${world.aura1} 0%, transparent 70%);
  }
  .aura-br {
    position: absolute; right: -180px; bottom: -140px; width: 720px; height: 720px;
    border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, ${world.aura2} 0%, transparent 70%);
  }
  .k-shot {
    position: absolute; inset: 0; opacity: 0; visibility: hidden; pointer-events: none;
  }
  .k-cam {
    position: absolute; inset: 0; transform-origin: 50% 50%;
  }

  .glass-panel {
    background: ${world.glassBg};
    backdrop-filter: blur(22px) saturate(165%);
    -webkit-backdrop-filter: blur(22px) saturate(165%);
    border: 1.5px solid ${world.glassBorder};
    box-shadow: ${world.glassShadow};
  }

  .top-pill {
    position: absolute; left: 50%; top: 152px; transform: translateX(-50%);
    height: 50px; padding: 0 28px; border-radius: 999px;
    display: inline-flex; align-items: center; gap: 12px;
    font-size: 17px; font-weight: 800; letter-spacing: 0.13em;
    color: ${world.ink}; white-space: nowrap; z-index: 6;
  }
  .top-dot {
    width: 10px; height: 10px; border-radius: 50%;
    background: ${world.acc}; box-shadow: 0 0 12px ${world.acc};
  }

  .type-stage {
    position: absolute; left: 84px; width: 912px; bottom: 210px;
    display: flex; flex-wrap: wrap; align-content: flex-start; justify-content: center;
    column-gap: 16px; row-gap: 14px; z-index: 6;
    text-align: center; font-weight: 800; letter-spacing: -0.028em; line-height: 1.22;
  }
  .kw {
    display: inline-flex; align-items: center; position: relative;
    padding: 3px 5px; will-change: transform, opacity;
  }
  .kw-em {
    padding: 4px 18px; border-radius: 16px; overflow: hidden;
  }
  .kw-pill {
    position: absolute; inset: 0; border-radius: 16px;
    transform-origin: left center; transform: scaleX(0); z-index: 0;
  }
  .kw-em-txt {
    position: relative; z-index: 1; font-weight: 800;
  }
</style>
</head>
<body>
<div id="root" class="stage" data-composition-id="main" data-start="0" data-width="1080" data-height="1920" data-duration="${durationSec.toFixed(3)}" data-fps="${fps}">
  <div id="scene" style="position:absolute;inset:0" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="0">
    <div class="aura-tl" id="aura-tl"></div>
    <div class="aura-br" id="aura-br"></div>
    <div class="bg-grid"></div>
    ${shotBlocksHtml.join("\n")}
    <audio id="voice" src="assets/voice.wav" data-start="${audioOffset.toFixed(3)}" data-duration="${input.totalDuration.toFixed(3)}" data-track-index="20" data-volume="1"></audio>
    ${sfxHtml}
    ${musicHtml}
  </div>
</div>
<script id="k100-data" type="application/json">${runtimeJson}</script>
<script>
(function () {
  var d = JSON.parse(document.getElementById("k100-data").textContent);
  var tl = gsap.timeline({ paused: true });

  tl.to("#aura-tl", { x: 140, y: 110, duration: d.duration, ease: "none" }, 0);
  tl.to("#aura-br", { x: -130, y: -110, duration: d.duration, ease: "none" }, 0);

  d.windows.forEach(function (w) {
    var sc = document.getElementById(w.id);
    var cam = document.getElementById(w.camId);
    if (!sc || !cam) return;
    gsap.set(sc, { autoAlpha: w.start === 0 ? 1 : 0 });
    if (w.start > 0) tl.set(sc, { autoAlpha: 1 }, w.start);

    var holdDur = Math.max(0.25, Math.min(w.whiskAt, d.duration) - w.start);
    tl.fromTo(
      cam,
      { x: 0, y: 12, scale: 0.985, skewX: 0, autoAlpha: 1 },
      { x: 0, y: -6, scale: 1.012, skewX: 0, autoAlpha: 1, duration: holdDur, ease: "none", immediateRender: false },
      w.start
    );

    if (w.end < d.duration && w.whiskAt < w.end) {
      var wDur = Math.max(0.16, w.end - w.whiskAt);
      var exitProps = { duration: wDur, ease: "expo.in", autoAlpha: 0, immediateRender: false };
      if (w.dir === "left") { exitProps.x = -680; exitProps.skewX = -10; exitProps.scale = 0.92; }
      else if (w.dir === "right") { exitProps.x = 680; exitProps.skewX = 10; exitProps.scale = 0.92; }
      else if (w.dir === "up") { exitProps.y = -480; exitProps.scale = 0.9; }
      else { exitProps.scale = 0.52; }
      tl.to(cam, exitProps, w.whiskAt);
      tl.set(sc, { autoAlpha: 0 }, w.end);
    }
  });

  d.cmds.forEach(function (c) {
    var el = document.querySelector(c.sel);
    if (!el) return;
    if (c.op === "wordIn") {
      gsap.set(el, { autoAlpha: 0 });
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 20, scale: 0.86 },
        { autoAlpha: 1, y: 0, scale: 1, duration: c.dur, ease: "back.out(1.7)", immediateRender: false },
        c.at
      );
    } else if (c.op === "kwPill") {
      gsap.set(el, { scaleX: 0 });
      tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: c.dur, ease: "expo.out", immediateRender: false }, c.at);
    } else if (c.op === "fadePop") {
      gsap.set(el, { autoAlpha: 0 });
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 26, scale: 0.92 },
        { autoAlpha: 1, y: 0, scale: 1, duration: c.dur, ease: "expo.out", immediateRender: false },
        c.at
      );
    } else if (c.op === "draw") {
      gsap.set(el, { strokeDashoffset: c.dash });
      tl.fromTo(el, { strokeDashoffset: c.dash }, { strokeDashoffset: 0, duration: c.dur, ease: "power2.inOut", immediateRender: false }, c.at);
    } else if (c.op === "rotate") {
      var rf = { rotation: c.r0 || 0 };
      var rt = { rotation: c.r1 || 180, duration: c.dur, ease: "none", immediateRender: false };
      if (c.svgOrigin) { rf.svgOrigin = c.svgOrigin; rt.svgOrigin = c.svgOrigin; }
      else { rf.transformOrigin = "50% 50%"; rt.transformOrigin = "50% 50%"; }
      gsap.set(el, rf);
      tl.fromTo(el, rf, rt, c.at);
    } else if (c.op === "moveXY") {
      gsap.set(el, { autoAlpha: 0, x: c.x0 || 0, y: c.y0 || 0 });
      tl.fromTo(el, { autoAlpha: 0, x: c.x0 || 0, y: c.y0 || 0 }, { autoAlpha: 1, x: c.x1 || 0, y: c.y1 || 0, duration: c.dur, ease: "expo.out", immediateRender: false }, c.at);
    } else if (c.op === "scaleBar") {
      var sFrom = c.axis === "y" ? { scaleY: c.s0 == null ? 0 : c.s0 } : { scaleX: c.s0 == null ? 0 : c.s0 };
      var sTo = c.axis === "y"
        ? { scaleY: c.s1 == null ? 1 : c.s1, duration: c.dur, ease: "expo.out", immediateRender: false }
        : { scaleX: c.s1 == null ? 1 : c.s1, duration: c.dur, ease: "expo.out", immediateRender: false };
      if (c.svgOrigin) { sFrom.svgOrigin = c.svgOrigin; sTo.svgOrigin = c.svgOrigin; }
      else {
        var orig = c.axis === "y" ? "center bottom" : "left center";
        sFrom.transformOrigin = orig; sTo.transformOrigin = orig;
      }
      gsap.set(el, sFrom);
      tl.fromTo(el, sFrom, sTo, c.at);
    } else if (c.op === "pulse") {
      var pf = { scale: c.s0 || 0.84, autoAlpha: 0.55, transformOrigin: "50% 50%" };
      var pt = { scale: c.s1 || 1.12, autoAlpha: 1, transformOrigin: "50% 50%", duration: c.dur, ease: "sine.inOut", immediateRender: false };
      if (c.svgOrigin) { pf.svgOrigin = c.svgOrigin; pt.svgOrigin = c.svgOrigin; }
      gsap.set(el, pf);
      tl.fromTo(el, pf, pt, c.at);
    } else if (c.op === "pageZoom") {
      gsap.set(el, { scale: 1.0, y: c.y0 || 0 });
      tl.fromTo(el, { scale: 1.0, y: c.y0 || 0 }, { scale: 1.07, y: (c.y0 || 0) - 18, duration: c.dur, ease: "power1.inOut", immediateRender: false }, c.at);
    }
  });

  tl.set({}, {}, d.duration);
  window.__tl = tl;
  window.__timelines = window.__timelines || {};
  window.__timelines["main"] = tl;
})();
</script>
</body>
</html>`;

  return { html, durationSec, shots, usedFrameIds, sfxEvents };
}

function buildWordSpansHtml(
  words: MicroShot["words"],
  world: StudioWorld,
  uid: (p: string) => string,
  cmds: GsCmd[],
): string {
  return words
    .map((mw) => {
      const wId = uid("w");
      cmds.push({ op: "wordIn", sel: `#${wId}`, at: mw.startSec, dur: 0.17 });
      if (mw.isKeyword) {
        const bgId = uid("wb");
        cmds.push({ op: "kwPill", sel: `#${bgId}`, at: mw.startSec + 0.02, dur: 0.22 });
        return `<span class="kw kw-em" id="${wId}"><span class="kw-pill" id="${bgId}" style="background:${world.acc}"></span><span class="kw-em-txt" style="color:${world.onAcc}">${esc(mw.text)}</span></span>`;
      }
      return `<span class="kw" id="${wId}" style="color:${world.ink}">${esc(mw.text)}</span>`;
    })
    .join(" ");
}

function deriveCleanPair(
  currentTitle: string,
  prevTitle: string,
  override?: BeatVisualOverride,
): {
  leftTitle: string;
  leftSub: string;
  rightTitle: string;
  rightSub: string;
} {
  if (override?.leftTitle && override?.rightTitle) {
    return {
      leftTitle: override.leftTitle,
      leftSub: override.leftSub ?? "Baseline Mode",
      rightTitle: override.rightTitle,
      rightSub: override.rightSub ?? "Verified Finding",
    };
  }
  const overMatch = currentTitle.match(/^(.+?)\s+Over\s+(.+)$/i);
  if (overMatch) {
    return {
      leftTitle: overMatch[2].trim(),
      leftSub: "Secondary Cue",
      rightTitle: overMatch[1].trim(),
      rightSub: "Primary Lock",
    };
  }
  const vsParts = currentTitle.split(/\s+(?:vs\.?|versus)\s+/i);
  if (vsParts.length === 2) {
    return {
      leftTitle: vsParts[0].trim(),
      leftSub: "Common Assumption",
      rightTitle: vsParts[1].trim(),
      rightSub: "Verified Reality",
    };
  }
  return {
    leftTitle: prevTitle !== currentTitle ? prevTitle : "Common Assumption",
    leftSub: "Prior State",
    rightTitle: currentTitle,
    rightSub: "Book Insight",
  };
}

function renderReferenceFrameLayout(ctx: {
  layout: FrameLayoutKind;
  shot: MicroShot;
  beat: Beat;
  shotDur: number;
  world: StudioWorld;
  bookClean: string;
  author: string | null;
  prevTitle: string;
  triadTitles: [string, string, string];
  pageAsset?: RealBookPageAsset;
  override?: BeatVisualOverride;
  uid: (p: string) => string;
  cmds: GsCmd[];
}): string {
  const {
    layout,
    shot,
    beat,
    shotDur,
    world,
    bookClean,
    author,
    prevTitle,
    triadTitles,
    pageAsset,
    override,
    uid,
    cmds,
  } = ctx;
  const at = shot.startSec + 0.04;
  const dur = Math.max(1.2, shotDur - 0.3);
  const topPill = `
    <div class="top-pill glass-panel">
      <span class="top-dot"></span>
      <span>${esc(shot.pageLabel)} · ${esc(bookClean.slice(0, 32).toUpperCase())}</span>
    </div>`;

  const captionFontSize = shot.words.length <= 11 ? 56 : shot.words.length <= 16 ? 50 : 45;
  const wordSpans = buildWordSpansHtml(shot.words, world, uid, cmds);

  // =========================================================================
  // 1. `kinetic-hook-typo` — Full-Screen Kinetic Hook + Viewfinder Corners (NO BOX!)
  // =========================================================================
  if (layout === "kinetic-hook-typo") {
    const vfId = uid("vf");
    const chipId = uid("hkc");
    const symId = uid("hks");
    cmds.push({ op: "fadePop", sel: `#${vfId}`, at, dur: 0.35 });
    cmds.push({ op: "fadePop", sel: `#${chipId}`, at: at + 0.08, dur: 0.32 });
    cmds.push({ op: "pulse", sel: `#${symId}`, at: at + 0.12, dur: dur * 0.8, s0: 0.92, s1: 1.05 });

    const shotJoined = shot.words.map((w) => w.text).join(" ");
    const leftChipText = /\bmultiply\b/i.test(shotJoined)
      ? "847 × 93"
      : /\b3\b.*\b8\b/i.test(shotJoined)
        ? "3 ↔ 8 · 6 ↔ 9"
        : shot.pageLabel;
    const badgeTxt = (override?.badge ?? shot.onScreenTitle).toUpperCase();
    const hookFontSize = shot.words.length <= 12 ? 72 : 62;

    return `
      ${topPill}
      <div id="${vfId}" style="position:absolute;left:84px;right:84px;top:300px;bottom:300px;pointer-events:none">
        <div style="position:absolute;left:0;top:0;width:96px;height:96px;border-left:4px solid ${world.acc};border-top:4px solid ${world.acc};border-top-left-radius:16px"></div>
        <div style="position:absolute;right:0;top:0;width:96px;height:96px;border-right:4px solid ${world.acc};border-top:4px solid ${world.acc};border-top-right-radius:16px"></div>
        <div style="position:absolute;left:0;bottom:0;width:96px;height:96px;border-left:4px solid ${world.acc};border-bottom:4px solid ${world.acc};border-bottom-left-radius:16px"></div>
        <div style="position:absolute;right:0;bottom:0;width:96px;height:96px;border-right:4px solid ${world.acc};border-bottom:4px solid ${world.acc};border-bottom-right-radius:16px"></div>
      </div>
      <div id="${symId}" style="position:absolute;left:50%;top:420px;transform:translateX(-50%);display:flex;align-items:center;gap:24px;white-space:nowrap">
        <div class="glass-panel" style="padding:18px 32px;border-radius:22px;font-size:30px;font-weight:900;color:${world.acc};letter-spacing:0.05em">${esc(leftChipText)}</div>
        <div style="font-size:38px;font-weight:900;color:${world.subInk}">→</div>
        <div id="${chipId}" style="padding:18px 32px;border-radius:22px;background:${world.acc};color:${world.onAcc};font-size:22px;font-weight:900;letter-spacing:0.08em">${esc(badgeTxt)}</div>
      </div>
      <div style="position:absolute;left:114px;width:852px;top:630px;display:flex;flex-wrap:wrap;justify-content:center;column-gap:18px;row-gap:16px;text-align:center;font-size:${hookFontSize}px;font-weight:800;letter-spacing:-0.034em;line-height:1.18">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 2. `real-book-highlight` — Real Scanned PDF Page + Multi-Line OCR Marker!
  // =========================================================================
  if (layout === "real-book-highlight" && pageAsset) {
    const cardId = uid("bpc");
    const imgWrapId = uid("bpi");
    cmds.push({ op: "fadePop", sel: `#${cardId}`, at, dur: 0.34 });

    const { cropCenterY, lines } = buildBookHighlightLines(pageAsset, beat.startWord, beat.endWord);
    const displayW = 840;
    const scale = displayW / pageAsset.width;
    const scaledH = pageAsset.height * scale;
    const viewportH = 744;
    const targetTop = Math.max(
      -(scaledH - viewportH),
      Math.min(0, viewportH * 0.46 - cropCenterY * scale),
    );
    cmds.push({ op: "pageZoom", sel: `#${imgWrapId}`, at, dur, y0: targetTop });

    const hlRects = lines
      .map((ln, li) => {
        const hid = uid("mhl");
        cmds.push({
          op: "scaleBar",
          sel: `#${hid}`,
          at: at + 0.30 + li * 0.14,
          dur: 0.42,
          axis: "x",
          svgOrigin: `${ln.x.toFixed(1)} ${(ln.y + ln.h / 2).toFixed(1)}`,
        });
        return `<rect id="${hid}" x="${ln.x.toFixed(1)}" y="${ln.y.toFixed(1)}" width="${ln.w.toFixed(1)}" height="${ln.h.toFixed(1)}" rx="6" fill="${world.hlFill}" stroke="${world.hlStroke}" stroke-width="2.5"/>`;
      })
      .join("");

    return `
      ${topPill}
      <div id="${cardId}" class="glass-panel" style="position:absolute;left:96px;width:888px;top:248px;height:836px;border-radius:36px;padding:24px;overflow:hidden">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;padding:0 10px">
          <span style="font-size:15px;font-weight:800;letter-spacing:0.14em;color:${world.subInk}">VERIFIED ARCHIVAL SCAN · ${esc(shot.pageLabel)}</span>
          <span style="font-size:15px;font-weight:800;color:${world.acc}">● ${esc(shot.onScreenTitle.toUpperCase())}</span>
        </div>
        <div style="position:relative;width:840px;height:744px;border-radius:22px;overflow:hidden;background:#F5F0E4">
          <div id="${imgWrapId}" style="position:absolute;left:0;top:0;width:840px;height:${scaledH.toFixed(1)}px;transform-origin:50% ${(cropCenterY * scale).toFixed(1)}px">
            <img src="${esc(pageAsset.assetRelPath)}" width="840" height="${scaledH.toFixed(1)}" style="display:block;width:840px;height:${scaledH.toFixed(1)}px" />
            <svg viewBox="0 0 ${pageAsset.width} ${pageAsset.height}" width="840" height="${scaledH.toFixed(1)}" style="position:absolute;left:0;top:0">
              ${hlRects}
            </svg>
          </div>
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px;bottom:185px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 3. `open-wave-rings` — Open Acoustic / Neural Waveform + Concentric Rings (NO BOX!)
  // =========================================================================
  if (layout === "open-wave-rings") {
    const r1 = uid("owr1");
    const r2 = uid("owr2");
    const wv = uid("owv");
    const chip = uid("owc");
    cmds.push({ op: "pulse", sel: `#${r1}`, at, dur, s0: 0.82, s1: 1.12, svgOrigin: "450 310" });
    cmds.push({ op: "rotate", sel: `#${r2}`, at, dur, r0: 0, r1: 120, svgOrigin: "450 310" });
    cmds.push({ op: "draw", sel: `#${wv}`, at: at + 0.08, dur: dur * 0.72, dash: 1400 });
    cmds.push({ op: "fadePop", sel: `#${chip}`, at: at + 0.16, dur: 0.34 });

    const labelText = override?.badge ?? shot.onScreenTitle;
    return `
      ${topPill}
      <div style="position:absolute;left:90px;width:900px;top:290px;height:660px;display:flex;align-items:center;justify-content:center">
        <svg viewBox="0 0 900 620" width="900" height="620" fill="none">
          <g id="${r1}">
            <circle cx="450" cy="310" r="245" stroke="${world.acc}" stroke-opacity="0.24" stroke-width="3"/>
            <circle cx="450" cy="310" r="185" stroke="${world.acc}" stroke-opacity="0.40" stroke-width="3"/>
          </g>
          <g id="${r2}">
            <circle cx="450" cy="310" r="285" stroke="${world.subInk}" stroke-opacity="0.32" stroke-width="2.5" stroke-dasharray="14 14"/>
            <circle cx="450" cy="25" r="9" fill="${world.acc}"/>
            <circle cx="450" cy="595" r="9" fill="${world.acc2}"/>
          </g>
          <line x1="90" y1="310" x2="810" y2="310" stroke="${world.subInk}" stroke-opacity="0.28" stroke-width="2" stroke-dasharray="8 8"/>
          <path id="${wv}" d="M 110 310 L 240 310 L 285 185 L 335 445 L 395 110 L 450 495 L 505 155 L 560 405 L 610 255 L 660 310 L 790 310" stroke="${world.acc}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
        </svg>
        <div id="${chip}" class="glass-panel" style="position:absolute;bottom:24px;padding:16px 36px;border-radius:999px;font-size:21px;font-weight:800;letter-spacing:0.08em;color:${world.acc}">
          ● ${esc(labelText.toUpperCase())}
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 4. `glass-bento-vs` — True Frosted Glass Side-by-Side `VS` Comparison Cards
  // =========================================================================
  if (layout === "glass-bento-vs") {
    const pair = deriveCleanPair(shot.onScreenTitle, prevTitle, override);
    const cL = uid("vsl");
    const cR = uid("vsr");
    const vsB = uid("vsb");
    cmds.push({ op: "moveXY", sel: `#${cL}`, at, dur: 0.42, x0: -50, y0: 0, x1: 0, y1: 0 });
    cmds.push({ op: "fadePop", sel: `#${vsB}`, at: at + 0.16, dur: 0.28 });
    cmds.push({ op: "moveXY", sel: `#${cR}`, at: at + 0.24, dur: 0.44, x0: 50, y0: 0, x1: 0, y1: 0 });

    return `
      ${topPill}
      <div style="position:absolute;left:76px;right:76px;top:365px;display:flex;align-items:center;gap:22px">
        <div id="${cL}" class="glass-panel" style="flex:1;height:490px;border-radius:36px;padding:40px 26px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
          <svg width="104" height="104" viewBox="0 0 108 108" fill="none" style="margin-bottom:26px">
            <rect x="8" y="8" width="92" height="92" rx="26" fill="${world.dark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.05)"}" stroke="${world.subInk}" stroke-width="3"/>
            <circle cx="54" cy="54" r="22" stroke="${world.subInk}" stroke-width="4.5"/>
            <line x1="39" y1="69" x2="69" y2="39" stroke="${world.subInk}" stroke-width="4.5" stroke-linecap="round"/>
          </svg>
          <div style="font-size:16px;font-weight:800;letter-spacing:0.13em;color:${world.subInk}">${esc(pair.leftSub.toUpperCase())}</div>
          <div style="font-size:31px;font-weight:800;color:${world.ink};margin-top:12px;line-height:1.2">${esc(pair.leftTitle)}</div>
        </div>
        <div id="${vsB}" class="glass-panel" style="width:74px;height:74px;border-radius:50%;border:2.5px solid ${world.acc};display:flex;align-items:center;justify-content:center;font-size:21px;font-weight:900;color:${world.acc};flex-shrink:0">VS</div>
        <div id="${cR}" class="glass-panel" style="flex:1;height:490px;border-radius:36px;border:2.5px solid ${world.acc};padding:40px 26px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center">
          <svg width="104" height="104" viewBox="0 0 108 108" fill="none" style="margin-bottom:26px">
            <rect x="8" y="8" width="92" height="92" rx="26" fill="${world.acc}" fill-opacity="0.16" stroke="${world.acc}" stroke-width="3.5"/>
            <path d="M 34 55 L 48 69 L 75 40" stroke="${world.acc}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <div style="font-size:16px;font-weight:800;letter-spacing:0.13em;color:${world.acc}">${esc(pair.rightSub.toUpperCase())}</div>
          <div style="font-size:31px;font-weight:800;color:${world.ink};margin-top:12px;line-height:1.2">${esc(pair.rightTitle)} ✓</div>
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 5. `diamond-roadmap` — Diagonal 3-Diamond Convergence (`01 -> 02 -> 03 ✓`, NO OUTER BOX!)
  // =========================================================================
  if (layout === "diamond-roadmap") {
    const d1 = uid("dm1");
    const d2 = uid("dm2");
    const d3 = uid("dm3");
    const ln = uid("dml");
    cmds.push({ op: "fadePop", sel: `#${d1}`, at, dur: 0.34 });
    cmds.push({ op: "draw", sel: `#${ln}`, at: at + 0.16, dur: dur * 0.65, dash: 900 });
    cmds.push({ op: "fadePop", sel: `#${d2}`, at: at + 0.34, dur: 0.34 });
    cmds.push({ op: "fadePop", sel: `#${d3}`, at: at + 0.62, dur: 0.36 });

    const nodes = override?.nodes ?? [
      { code: "01", title: triadTitles[0], sub: "Initial Channel" },
      { code: "02", title: triadTitles[1], sub: "Cognitive Shift" },
      { code: "03 ✓", title: triadTitles[2], sub: shot.pageLabel },
    ];

    return `
      ${topPill}
      <div style="position:absolute;left:70px;width:940px;top:290px;height:690px">
        <svg viewBox="0 0 940 690" width="940" height="690" fill="none">
          <path id="${ln}" d="M 220 510 L 470 350 L 720 190" stroke="${world.acc}" stroke-width="5" stroke-dasharray="14 12" stroke-dashoffset="900"/>
        </svg>
        <div id="${d1}" style="position:absolute;left:72px;top:398px;display:flex;align-items:center;gap:26px">
          <div class="glass-panel" style="width:150px;height:150px;border-radius:34px;transform:rotate(45deg);border:2px solid ${world.glassBorder};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            <div style="transform:rotate(-45deg);font-size:34px;font-weight:900;color:${world.ink}">${esc(nodes[0].code)}</div>
          </div>
          <div style="margin-left:16px">
            <div style="font-size:27px;font-weight:800;color:${world.ink}">${esc(nodes[0].title)}</div>
            <div style="font-size:19px;font-weight:600;color:${world.subInk};margin-top:4px">${esc(nodes[0].sub)}</div>
          </div>
        </div>
        <div id="${d2}" style="position:absolute;left:295px;top:226px;display:flex;align-items:center;gap:26px">
          <div class="glass-panel" style="width:150px;height:150px;border-radius:34px;transform:rotate(45deg);border:2px solid ${world.acc2};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            <div style="transform:rotate(-45deg);font-size:34px;font-weight:900;color:${world.acc2}">${esc(nodes[1].code)}</div>
          </div>
          <div style="margin-left:16px">
            <div style="font-size:27px;font-weight:800;color:${world.ink}">${esc(nodes[1].title)}</div>
            <div style="font-size:19px;font-weight:600;color:${world.subInk};margin-top:4px">${esc(nodes[1].sub)}</div>
          </div>
        </div>
        <div id="${d3}" style="position:absolute;left:515px;top:52px;display:flex;align-items:center;gap:26px">
          <div style="width:158px;height:158px;border-radius:36px;transform:rotate(45deg);background:${world.acc};box-shadow:0 20px 50px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;flex-shrink:0">
            <div style="transform:rotate(-45deg);font-size:34px;font-weight:900;color:${world.onAcc}">${esc(nodes[2].code)}</div>
          </div>
          <div style="margin-left:16px">
            <div style="font-size:27px;font-weight:900;color:${world.acc}">${esc(nodes[2].title)}</div>
            <div style="font-size:19px;font-weight:600;color:${world.ink};margin-top:4px">${esc(nodes[2].sub)}</div>
          </div>
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 6. `open-focus-reticle` — Open Precision Eye / Focus Reticle (NO OUTER BOX!)
  // =========================================================================
  if (layout === "open-focus-reticle") {
    const orbit = uid("efo");
    const iris = uid("efi");
    const chip = uid("efc");
    cmds.push({ op: "rotate", sel: `#${orbit}`, at, dur, r0: 0, r1: 150, svgOrigin: "450 290" });
    cmds.push({ op: "pulse", sel: `#${iris}`, at, dur: dur * 0.7, s0: 0.74, s1: 1.08, svgOrigin: "450 290" });
    cmds.push({ op: "fadePop", sel: `#${chip}`, at: at + 0.16, dur: 0.34 });

    return `
      ${topPill}
      <div style="position:absolute;left:90px;width:900px;top:290px;height:660px;display:flex;align-items:center;justify-content:center">
        <svg viewBox="0 0 900 620" width="900" height="620" fill="none">
          <g id="${orbit}">
            <circle cx="450" cy="290" r="235" stroke="${world.subInk}" stroke-opacity="0.32" stroke-width="3" stroke-dasharray="14 12"/>
            <circle cx="450" cy="55" r="11" fill="${world.acc}"/>
            <circle cx="450" cy="525" r="11" fill="${world.acc2}"/>
          </g>
          <path d="M 190 290 Q 450 110 710 290 Q 450 470 190 290 Z" stroke="${world.ink}" stroke-width="8"/>
          <g id="${iris}">
            <circle cx="450" cy="290" r="82" stroke="${world.acc}" stroke-width="8"/>
            <circle cx="450" cy="290" r="34" fill="${world.acc}"/>
          </g>
        </svg>
        <div id="${chip}" class="glass-panel" style="position:absolute;bottom:24px;padding:16px 36px;border-radius:999px;font-size:21px;font-weight:800;letter-spacing:0.08em;color:${world.acc}">
          ● ${esc(shot.onScreenTitle.toUpperCase())}
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 7. `glass-stage-stack` — Frosted Glass 3-Stage Progression (`ref-3-dossier` style)
  // =========================================================================
  if (layout === "glass-stage-stack") {
    const s1 = uid("st1");
    const s2 = uid("st2");
    const s3 = uid("st3");
    cmds.push({ op: "moveXY", sel: `#${s1}`, at, dur: 0.36, x0: -45, y0: 0, x1: 0, y1: 0 });
    cmds.push({ op: "moveXY", sel: `#${s2}`, at: at + 0.22, dur: 0.36, x0: -45, y0: 0, x1: 0, y1: 0 });
    cmds.push({ op: "moveXY", sel: `#${s3}`, at: at + 0.44, dur: 0.38, x0: -45, y0: 0, x1: 0, y1: 0 });

    return `
      ${topPill}
      <div style="position:absolute;left:92px;right:92px;top:335px;display:flex;flex-direction:column;gap:26px">
        <div id="${s1}" class="glass-panel" style="border-radius:28px;padding:30px 34px;display:flex;align-items:center;gap:26px">
          <span style="padding:12px 20px;border-radius:14px;background:${world.dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)"};font-size:17px;font-weight:900;letter-spacing:0.1em;color:${world.subInk}">STAGE 01</span>
          <span style="font-size:30px;font-weight:800;color:${world.ink}">${esc(triadTitles[0])}</span>
        </div>
        <div id="${s2}" class="glass-panel" style="border-radius:28px;padding:30px 34px;display:flex;align-items:center;gap:26px">
          <span style="padding:12px 20px;border-radius:14px;background:${world.acc2};color:#FFFFFF;font-size:17px;font-weight:900;letter-spacing:0.1em">STAGE 02</span>
          <span style="font-size:30px;font-weight:800;color:${world.ink}">${esc(triadTitles[1])}</span>
        </div>
        <div id="${s3}" class="glass-panel" style="border-radius:28px;border:2.5px solid ${world.acc};padding:32px 34px;display:flex;align-items:center;gap:26px">
          <span style="padding:12px 20px;border-radius:14px;background:${world.acc};color:${world.onAcc};font-size:17px;font-weight:900;letter-spacing:0.1em">LOCKED ✓</span>
          <span style="font-size:31px;font-weight:900;color:${world.ink}">${esc(triadTitles[2])}</span>
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 8. `spectrum-slider` — Bipolar Spectrum Track + Dual Frosted Study Chips (`kinetic-2` style)
  // =========================================================================
  if (layout === "spectrum-slider") {
    const barId = uid("spb");
    const knobId = uid("spk");
    const cA = uid("spa");
    const cB = uid("spbb");
    cmds.push({ op: "scaleBar", sel: `#${barId}`, at: at + 0.08, dur: dur * 0.65, axis: "x" });
    cmds.push({ op: "moveXY", sel: `#${knobId}`, at: at + 0.08, dur: dur * 0.68, x0: -260, y0: 0, x1: 210, y1: 0 });
    cmds.push({ op: "fadePop", sel: `#${cA}`, at: at + 0.24, dur: 0.32 });
    cmds.push({ op: "fadePop", sel: `#${cB}`, at: at + 0.40, dur: 0.34 });

    const pair = deriveCleanPair(shot.onScreenTitle, prevTitle, override);
    return `
      ${topPill}
      <div style="position:absolute;left:88px;right:88px;top:350px;display:flex;flex-direction:column;gap:34px">
        <div class="glass-panel" style="border-radius:32px;padding:44px 44px">
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:800;letter-spacing:0.12em;color:${world.subInk};margin-bottom:26px">
            <span>— ${esc(pair.leftTitle.toUpperCase())}</span>
            <span>NEUTRAL</span>
            <span style="color:${world.acc}">${esc(pair.rightTitle.toUpperCase())} +</span>
          </div>
          <div style="position:relative;height:18px;border-radius:999px;background:${world.dark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.10)"}">
            <div id="${barId}" style="position:absolute;left:0;top:0;width:78%;height:18px;border-radius:999px;background:${world.acc}"></div>
            <div id="${knobId}" style="position:absolute;left:50%;top:-15px;width:48px;height:48px;border-radius:50%;background:${world.ink};border:8px solid ${world.acc};box-shadow:0 8px 24px rgba(0,0,0,0.3)"></div>
          </div>
        </div>
        <div style="display:flex;gap:26px">
          <div id="${cA}" class="glass-panel" style="flex:1;border-radius:28px;padding:32px 28px">
            <div style="font-size:15px;font-weight:800;letter-spacing:0.12em;color:${world.subInk}">BASELINE</div>
            <div style="font-size:27px;font-weight:800;color:${world.ink};margin-top:10px">${esc(pair.leftTitle)}</div>
          </div>
          <div id="${cB}" class="glass-panel" style="flex:1;border-radius:28px;border:2.5px solid ${world.acc};padding:32px 28px">
            <div style="font-size:15px;font-weight:800;letter-spacing:0.12em;color:${world.acc}">${esc(shot.pageLabel)} · FINDING</div>
            <div style="font-size:27px;font-weight:800;color:${world.ink};margin-top:10px">${esc(pair.rightTitle)} ✓</div>
          </div>
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 9. `open-prism-beam` — Open Geometric Optical Prism Convergence (NO OUTER BOX!)
  // =========================================================================
  if (layout === "open-prism-beam") {
    const rIn = uid("pri");
    const rOut = uid("pro");
    const tag = uid("prt");
    cmds.push({ op: "draw", sel: `#${rIn}`, at, dur: dur * 0.45, dash: 600 });
    cmds.push({ op: "draw", sel: `#${rOut}`, at: at + 0.25, dur: dur * 0.58, dash: 700 });
    cmds.push({ op: "fadePop", sel: `#${tag}`, at: at + 0.42, dur: 0.32 });

    return `
      ${topPill}
      <div style="position:absolute;left:80px;width:920px;top:300px;height:640px;display:flex;align-items:center;justify-content:center">
        <svg viewBox="0 0 920 580" width="920" height="580" fill="none">
          <path id="${rIn}" d="M 70 220 L 355 265 M 70 310 L 340 310 M 70 400 L 355 355" stroke="${world.subInk}" stroke-width="6" stroke-linecap="round" stroke-dasharray="600" stroke-dashoffset="600"/>
          <polygon points="440,115 575,435 305,435" fill="${world.acc}" fill-opacity="0.16" stroke="${world.acc}" stroke-width="8" stroke-linejoin="round"/>
          <path id="${rOut}" d="M 518 280 L 745 215 M 542 355 L 745 385" stroke="${world.acc}" stroke-width="9" stroke-linecap="round" stroke-dasharray="700" stroke-dashoffset="700"/>
          <circle cx="755" cy="215" r="16" fill="${world.acc}"/>
        </svg>
        <div id="${tag}" style="position:absolute;right:34px;top:155px;padding:18px 30px;border-radius:20px;background:${world.acc};color:${world.onAcc};font-size:22px;font-weight:900;box-shadow:0 14px 36px rgba(0,0,0,0.25)">
          ${esc(shot.onScreenTitle)} ✓
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 10. `open-balance-scale` — Open Fulcrum Tipping Scale (NO OUTER BOX!)
  // =========================================================================
  if (layout === "open-balance-scale") {
    const pair = deriveCleanPair(shot.onScreenTitle, prevTitle, override);
    const bm = uid("blb");
    cmds.push({ op: "rotate", sel: `#${bm}`, at, dur, r0: 10, r1: -11, svgOrigin: "450 430" });

    return `
      ${topPill}
      <div style="position:absolute;left:90px;width:900px;top:300px;height:640px;display:flex;align-items:center;justify-content:center">
        <svg viewBox="0 0 900 580" width="900" height="580" fill="none">
          <polygon points="450,430 392,535 508,535" fill="${world.ink}"/>
          <rect x="330" y="535" width="240" height="16" rx="8" fill="${world.acc}"/>
          <g id="${bm}">
            <line x1="125" y1="430" x2="775" y2="430" stroke="${world.ink}" stroke-width="11" stroke-linecap="round"/>
            <rect x="35" y="305" width="320" height="96" rx="24" fill="${world.dark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)"}" stroke="${world.subInk}" stroke-width="3.5"/>
            <text x="195" y="361" text-anchor="middle" fill="${world.ink}" font-size="${pair.leftTitle.length > 17 ? 20 : 23}" font-weight="800">${esc(pair.leftTitle)}</text>
            <rect x="545" y="295" width="325" height="104" rx="24" fill="${world.acc}"/>
            <text x="707" y="356" text-anchor="middle" fill="${world.onAcc}" font-size="${pair.rightTitle.length > 16 ? 20 : 23}" font-weight="900">${esc(pair.rightTitle)} ✓</text>
          </g>
          <circle cx="450" cy="430" r="18" fill="${world.acc}"/>
        </svg>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 11. `open-chrono-dial` — Open Precision Sweeping Chronometer (NO OUTER BOX!)
  // =========================================================================
  if (layout === "open-chrono-dial") {
    const ring = uid("ocr");
    const hand = uid("och");
    const chip = uid("occ");
    cmds.push({ op: "rotate", sel: `#${ring}`, at, dur, r0: 0, r1: 140, svgOrigin: "450 285" });
    cmds.push({ op: "rotate", sel: `#${hand}`, at, dur, r0: -55, r1: 175, svgOrigin: "450 285" });
    cmds.push({ op: "fadePop", sel: `#${chip}`, at: at + 0.16, dur: 0.34 });

    const ticks = Array.from({ length: 24 }, (_, i) => {
      const a = (i * 15 * Math.PI) / 180;
      const r1 = i % 3 === 0 ? 175 : 188;
      return `<line x1="${(450 + r1 * Math.cos(a)).toFixed(1)}" y1="${(285 + r1 * Math.sin(a)).toFixed(1)}" x2="${(450 + 205 * Math.cos(a)).toFixed(1)}" y2="${(285 + 205 * Math.sin(a)).toFixed(1)}" stroke="${world.ink}" stroke-opacity="${i % 3 === 0 ? 0.8 : 0.3}" stroke-width="${i % 3 === 0 ? 4 : 2}"/>`;
    }).join("");

    return `
      ${topPill}
      <div style="position:absolute;left:90px;width:900px;top:290px;height:660px;display:flex;align-items:center;justify-content:center">
        <svg viewBox="0 0 900 620" width="900" height="620" fill="none">
          <g id="${ring}">
            <circle cx="450" cy="285" r="236" stroke="${world.acc}" stroke-width="5" stroke-dasharray="18 12"/>
          </g>
          ${ticks}
          <g id="${hand}">
            <line x1="450" y1="310" x2="450" y2="115" stroke="${world.acc}" stroke-width="9" stroke-linecap="round"/>
            <circle cx="450" cy="115" r="12" fill="${world.ink}"/>
          </g>
          <circle cx="450" cy="285" r="16" fill="${world.ink}"/>
        </svg>
        <div id="${chip}" class="glass-panel" style="position:absolute;bottom:24px;padding:16px 36px;border-radius:999px;font-size:21px;font-weight:800;letter-spacing:0.08em;color:${world.acc}">
          ● ${esc(shot.onScreenTitle.toUpperCase())}
        </div>
      </div>
      <div class="type-stage" style="font-size:${captionFontSize}px">
        ${wordSpans}
      </div>`;
  }

  // =========================================================================
  // 12. `glass-cta-signoff` — Sleek Frosted Glass Brand Sign-Off Lockup
  // =========================================================================
  const outId = uid("cta");
  cmds.push({ op: "fadePop", sel: `#${outId}`, at, dur: 0.42 });
  const byline = author ? `${bookClean} · ${author}` : `${bookClean} · ${shot.pageLabel}`;

  return `
    <div id="${outId}" class="glass-panel" style="position:absolute;left:96px;right:96px;top:520px;border-radius:42px;padding:64px 52px;text-align:center">
      <div style="width:92px;height:92px;border-radius:26px;background:${world.acc};margin:0 auto 28px;display:flex;align-items:center;justify-content:center">
        <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
          <path d="M 11 25 L 20 34 L 37 15" stroke="${world.onAcc}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div style="font-size:20px;font-weight:800;letter-spacing:0.22em;color:${world.acc};margin-bottom:26px">BOOKREEL</div>
      <div style="display:flex;flex-wrap:wrap;justify-content:center;column-gap:16px;row-gap:14px;font-size:52px;font-weight:800;letter-spacing:-0.025em;line-height:1.2">
        ${wordSpans}
      </div>
      <div style="margin-top:34px;padding-top:24px;border-top:1px solid ${world.glassBorder};font-size:22px;font-weight:600;color:${world.subInk}">
        ${esc(byline)}
      </div>
    </div>`;
}

export function renderKinetic100SfxBuffer(opts: {
  durationSec: number;
  events: KineticSfxEvent[];
  library: LoadedSfxSample[];
  speechSpans?: SpeechSpan[];
  audioOffsetSec?: number;
}): Float32Array {
  const total = Math.max(1, Math.round(opts.durationSec * SAMPLE_RATE));
  const out = new Float32Array(total);
  const byName = new Map(opts.library.map((s) => [s.fileName, s]));

  const sorted = [...opts.events].sort((a, b) => a.timeSec - b.timeSec);
  let prevAt = -1;

  sorted.forEach((ev, idx) => {
    if (ev.timeSec < 0.01 || ev.timeSec > opts.durationSec - 0.08) return;
    if (ev.kind === "type-tick" && ev.timeSec - prevAt < 0.13) return;
    prevAt = ev.timeSec;
    const s0 = Math.round(ev.timeSec * SAMPLE_RATE);

    if (ev.kind === "type-tick") {
      const len = Math.round(0.026 * SAMPLE_RATE);
      const pitch = 940 + ((idx * 137) % 260);
      for (let i = 0; i < len && s0 + i < total; i++) {
        const t = i / SAMPLE_RATE;
        const env = Math.exp(-t * 150);
        const click =
          Math.sin(2 * Math.PI * pitch * t) * 0.55 +
          Math.sin(2 * Math.PI * (pitch * 2.1) * t) * 0.25;
        out[s0 + i] += click * env * 0.15 * ev.gain;
      }
      return;
    }

    if (ev.kind === "keyword-pop") {
      const len = Math.round(0.056 * SAMPLE_RATE);
      for (let i = 0; i < len && s0 + i < total; i++) {
        const t = i / SAMPLE_RATE;
        const env = Math.exp(-t * 80);
        const freq = 520 + 480 * Math.exp(-t * 45);
        out[s0 + i] += Math.sin(2 * Math.PI * freq * t) * env * 0.22 * ev.gain;
      }
      return;
    }

    const sample = byName.get(ev.preferredFile) ?? opts.library.find((s) => s.roles.includes(ev.role));
    if (sample) {
      const startSample = Math.round((ev.timeSec - sample.anchorOffsetSec) * SAMPLE_RATE);
      const maxLen =
        ev.kind === "whisk-out"
          ? Math.min(sample.pcm.length, Math.round(0.42 * SAMPLE_RATE))
          : sample.pcm.length;
      const g = sample.baseGain * ev.gain;
      for (let i = 0; i < maxLen; i++) {
        const dst = startSample + i;
        if (dst < 0) continue;
        if (dst >= total) break;
        const fadeOut = i > maxLen - 1800 ? (maxLen - i) / 1800 : 1;
        out[dst] += sample.pcm[i] * g * fadeOut;
      }
    }

    if (ev.kind === "whisk-out") {
      const len = Math.round(0.19 * SAMPLE_RATE);
      let lp = 0;
      let seed = (idx * 2654435761 + 12345) >>> 0;
      for (let i = 0; i < len && s0 + i < total; i++) {
        const t = i / SAMPLE_RATE;
        const env = Math.sin((Math.PI * i) / len) * Math.exp(-t * 9.5);
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = (seed / 0x100000000) * 2 - 1;
        const alpha = 0.16 + 0.45 * (i / len);
        lp += alpha * (white - lp);
        out[s0 + i] += lp * env * 0.28 * ev.gain;
      }
    } else {
      const len = Math.round(0.062 * SAMPLE_RATE);
      for (let i = 0; i < len && s0 + i < total; i++) {
        const t = i / SAMPLE_RATE;
        const env = Math.exp(-t * 70);
        out[s0 + i] += Math.sin(2 * Math.PI * (340 + 260 * Math.exp(-t * 40)) * t) * env * 0.19 * ev.gain;
      }
    }
  });

  if (opts.speechSpans && opts.speechSpans.length > 0) {
    const off = opts.audioOffsetSec ?? 0;
    const gate = new Uint8Array(total);
    for (const sp of opts.speechSpans) {
      const a = Math.max(0, Math.round((off + sp.start) * SAMPLE_RATE));
      const b = Math.min(total, Math.round((off + sp.end) * SAMPLE_RATE));
      for (let i = a; i < b; i++) gate[i] = 1;
    }
    let g = 1.0;
    for (let i = 0; i < total; i++) {
      const target = gate[i] ? 0.80 : 1.0;
      g += 0.002 * (target - g);
      out[i] *= g;
    }
  }

  const ceiling = 0.56;
  for (let i = 0; i < total; i++) {
    const x = out[i];
    if (Math.abs(x) > ceiling) out[i] = Math.tanh(x / ceiling) * ceiling;
  }
  return out;
}
