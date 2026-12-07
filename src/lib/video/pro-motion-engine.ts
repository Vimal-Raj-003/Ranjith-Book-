/**
 * Unified 5-Model Approved Kinetic Engine (`pro-motion-engine.ts`).
 *
 * Exclusively implements the 5 user-approved video models + the 3 user-attached
 * archival/stage/spectrum cards (100% free of unapproved collage/daylight/island/cutout styles):
 *
 *   1. `kinetic-emerald`  — `ref-white-kinetic-fast-decisions.mp4` (`#FFFFFF` + Neon Emerald `#18D422`)
 *   2. `kinetic-cobalt`   — `kinetic-1-doing-less-work.mp4`        (`#FFFFFF` + Electric Cobalt `#146EF5`)
 *   3. `kinetic-coral`    — `kinetic-2-pay-and-perks.mp4`          (`#FFFFFF` + Editorial Coral `#F04424`)
 *   4. `kinetic-violet`   — `kinetic-3-divided-attention.mp4`      (`#FFFFFF` + Royal Violet `#6D28D9`)
 *   5. `kinetic-obsidian` — `sample_02_inner_voice_obsidian.mp4`   (`#070B14` Dark Grid + Cyan `#22D3EE` & Violet `#A855F7`)
 *
 * Plus the 3 attached screenshot layouts integrated seamlessly across all 5 models:
 *   - Screenshot 1 (`archival-page-scan`): Real scanned PDF book page (`VERIFIED ARCHIVAL SCAN · P. ...`)
 *     with multi-line translucent OCR word highlighter boxes + top pill + live word-by-word Type-In
 *   - Screenshot 2 (`stage-3-stack`): 3-stage progression stack (`STAGE 01` -> `STAGE 02` -> `LOCKED ✓`)
 *     with top pill + live word-by-word Type-In
 *   - Screenshot 3 (`spectrum-slider-dual`): Bipolar spectrum slider + `BASELINE` & `FINDING ✓` dual cards
 *     with top pill + live word-by-word Type-In
 */
import type { Beat, ContentPackage } from "../content/schema";
import type { SfxRole } from "../media/sfx-library";
import type { SfxKind } from "../media/sfx-synth";
import type { BeatAudio } from "../media/tts";
import type { TimedWord } from "../media/word-timing";
import type { RealBookPageAsset } from "./kinetic-100-engine";
import type { ReelModelId } from "./reel-models";

export interface ProMotionBuildInput {
  model: ReelModelId;
  pkg: ContentPackage;
  beats: BeatAudio[];
  words: TimedWord[];
  totalDuration: number;
  audioOffsetSec?: number;
  outroTailSec?: number;
  fps?: number;
  bookTitle: string;
  author: string | null;
  bookLink: string | null;
  pageWords?: Map<number, string[]>;
  pageAssets?: Map<number, RealBookPageAsset>;
  episodeSeed?: string;
  music: boolean;
  sfx: boolean;
}

export interface ProMotionSfxMoment {
  timeSec: number;
  kind: SfxKind;
  role: SfxRole;
  preferredFile: string;
  sceneIndex: number;
  gainScale?: number;
  transientWeight?: number;
}

export interface ProMotionBuildOutput {
  html: string;
  durationSec: number;
  sfxMoments: ProMotionSfxMoment[];
  widgetSequence?: string[];
}

interface MappedBeatWord {
  text: string;
  clean: string;
  startSec: number;
  endSec: number;
  isKeyword: boolean;
}

interface ParsedBeatCopy {
  index: number;
  beat: Beat;
  startSec: number;
  endSec: number;
  midSec: number;
  voiceover: string;
  onScreen: string;
  lead: string;
  climax: string;
  microCaption: string;
  clauses: string[];
  metricText: string;
  metricTargetNum: number;
  hasRealNumber: boolean;
  pageLabel: string;
  quoteSnippet: string;
  words: MappedBeatWord[];
}

interface RuntimeCmd {
  op:
    | "blurIn"
    | "draw"
    | "scaleX"
    | "scaleY"
    | "slideX"
    | "rotate"
    | "panTrack"
    | "counter"
    | "wordIn"
    | "kwPill"
    | "keyTap"
    | "pageZoom";
  sel: string;
  at: number;
  dur: number;
  a?: number;
  b?: number;
  dash?: number;
  suffix?: string;
  prefix?: string;
  svgOrigin?: string;
}

type WidgetFamily =
  | "archival"
  | "stage"
  | "spectrum"
  | "chrono"
  | "radial"
  | "cards"
  | "contrast"
  | "diagram"
  | "list";

interface StoryWidgetSpec {
  id: string;
  family: WidgetFamily;
  keywords: RegExp;
  preferredModels: ReelModelId[];
  render: (b: ParsedBeatCopy, prevTitle: string, triadTitles: [string, string, string]) => string;
}

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "are", "was", "were",
  "from", "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
  "will", "would", "can", "could", "should", "into", "onto", "over", "under", "they",
  "them", "their", "there", "then", "than", "its", "it's", "just", "very", "more",
  "most", "some", "such", "only", "also", "even", "much", "many", "each", "every",
  "page", "passage", "book", "shows", "reveals", "notes", "states", "about", "how",
  "other", "others", "etc", "here", "both", "same", "next", "like", "make", "made",
  "been", "being", "does", "did", "done", "upon", "while", "instead", "completely",
  "entirely", "actually", "really", "simply", "often", "nearly", "almost", "another",
  "without", "ever", "using", "through", "inside", "his", "her", "our", "one", "two",
  "exclusively", "constantly", "immediately", "totally",
]);

const NON_CONCEPT_WORDS = new Set([
  "feels", "feel", "think", "holding", "hold", "keep", "keeps", "stop", "stops",
  "works", "work", "better", "worse", "adding", "creates", "create", "fuses", "fused",
  "struggles", "ignoring", "ignore", "imperfectly", "perceived", "substituted",
  "remember", "fills", "bore", "simple", "simpler", "single", "messy", "items",
  "things", "points", "fundamental", "distinct", "identical", "separate", "together",
  "helps", "looks", "look", "means", "wants", "want", "needs", "need",
]);

export function cleanBookTitle(raw: string): string {
  return raw
    .replace(/\s*;\s*\(?IA\s+[^)]+\)?/gi, "")
    .replace(/\s*[\[(](?:IA|OCLC|ISBN)\s+[^\])]+[\])]/gi, "")
    .replace(/[;:]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function hashSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function cleanAlpha(w: string): string {
  return w.replace(/[^\p{L}\p{N}-]/gu, "");
}

function titleCaseWord(w: string): string {
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : "";
}

/**
 * Word-boundary safe clipper — NEVER cuts mid-word.
 */
function clipWords(raw: string | undefined, fallback: string, maxChars: number): string {
  const clean = (raw ?? "").replace(/\s+/g, " ").trim();
  const base = clean.length > 0 ? clean : fallback;
  if (base.length <= maxChars) return base;
  const words = base.split(" ");
  let acc = "";
  for (const w of words) {
    const cand = acc ? `${acc} ${w}` : w;
    if (cand.length > maxChars) break;
    acc = cand;
  }
  return acc.length >= 3 ? acc.replace(/[,:;—–-]+$/, "") : words[0].slice(0, maxChars);
}

function deriveCleanConceptTitle(vo: string, onScreen: string, fallback: string): string {
  const trimmed = onScreen.replace(/\s+/g, " ").trim();
  if (trimmed.length >= 3) return clipWords(trimmed, fallback, 26);
  const nouns = vo
    .split(/\s+/)
    .map((w) => cleanAlpha(w))
    .filter(
      (w) =>
        w.length >= 4 &&
        !STOPWORDS.has(w.toLowerCase()) &&
        !NON_CONCEPT_WORDS.has(w.toLowerCase()),
    );
  if (nouns.length >= 2) {
    return `${titleCaseWord(nouns[0])} ${titleCaseWord(nouns[nouns.length - 1])}`;
  }
  if (nouns.length === 1) {
    return `${titleCaseWord(nouns[0])} Insight`;
  }
  return fallback;
}

function extractClauses(vo: string, onScreen: string): string[] {
  const rawParts = vo
    .split(/[,.;:—–!?]+|\b(?:and|but|while|yet|or|because|instead|through|whereas)\b/gi)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter((p) => p.length >= 4);

  const out: string[] = [];
  if (onScreen && onScreen.trim().length >= 3) {
    out.push(clipWords(onScreen, "Core insight", 28));
  }
  for (const part of rawParts) {
    const toks = part
      .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (toks.length >= 2) {
      const phrase = clipWords(toks.slice(0, 4).join(" "), "Key factor", 28);
      if (!out.some((x) => x.toLowerCase() === phrase.toLowerCase())) {
        out.push(phrase);
      }
    }
  }
  const fallbacks = [
    "Clear direction",
    "Zero friction",
    "Direct focus",
    "Real momentum",
    "True priority",
    "Lasting impact",
  ];
  let fi = 0;
  while (out.length < 6) {
    out.push(fallbacks[fi++ % fallbacks.length]);
  }
  return out;
}

function pickKeywordIndices(words: Array<{ clean: string }>): Set<number> {
  const scored = words.map((w, idx) => {
    const low = w.clean.toLowerCase();
    let score = low.length;
    if (STOPWORDS.has(low) || low.length < 4) score = -20;
    if (/^\d+$/.test(low) && low.length >= 1) score += 12;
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

function parseBeatCopy(
  beat: Beat,
  index: number,
  startSec: number,
  endSec: number,
  allWords: TimedWord[],
  audioOffset: number,
  pageWords?: Map<number, string[]>,
  pageAssets?: Map<number, RealBookPageAsset>,
): ParsedBeatCopy {
  const vo = beat.voiceover.replace(/\s+/g, " ").trim();
  const concept = deriveCleanConceptTitle(vo, beat.onScreen, `Insight ${index + 1}`);

  // Split voiceover cleanly into a crisp 3–5 word Sans lead + 2–4 word Italic Serif climax
  const cleanTokens = vo
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let lead = "What the page";
  let climax = concept;
  if (cleanTokens.length >= 6) {
    lead = clipWords(cleanTokens.slice(0, 4).join(" "), "Core principle", 28);
    const tail = cleanTokens.slice(-3).join(" ");
    climax = clipWords(beat.onScreen.trim() || tail, concept, 26);
  } else if (cleanTokens.length >= 3) {
    const mid = Math.max(1, Math.floor(cleanTokens.length / 2));
    lead = cleanTokens.slice(0, mid).join(" ");
    climax = cleanTokens.slice(mid).join(" ");
  }

  // Extract genuine numbers only when present in the text
  const numHit = /\b(\d+(?:\.\d+)?(?:%|×|x|\+)?)\b/i.exec(`${vo} ${beat.onScreen}`);
  const wordNumMap: Record<string, number> = {
    zero: 0, once: 1, twice: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, fifty: 50, hundred: 100,
  };
  let hasRealNumber = false;
  let metricTargetNum = 100;
  let metricText = "";
  if (numHit) {
    hasRealNumber = true;
    metricText = numHit[1];
    metricTargetNum = Math.max(1, Math.round(parseFloat(numHit[1].replace(/[^\d.]/g, "")) || 100));
  } else {
    for (const tok of cleanTokens) {
      const mapped = wordNumMap[tok.toLowerCase()];
      if (mapped !== undefined && mapped >= 3) {
        hasRealNumber = true;
        metricTargetNum = mapped;
        metricText = `${mapped}×`;
        break;
      }
    }
  }

  const pAsset = pageAssets?.get(beat.sourcePage);
  const printedLabel = pAsset?.pageLabel?.trim();
  const pageLabel = printedLabel ? `P. ${printedLabel}` : `P. ${beat.sourcePage + 1}`;
  if (!metricText) metricText = pageLabel;

  // Verbatim book quote snippet when available
  let quoteSnippet = vo;
  const pWords = pageWords?.get(beat.sourcePage);
  if (pWords && pWords.length > 0 && beat.endWord >= beat.startWord) {
    const lo = Math.max(0, Math.min(pWords.length - 1, beat.startWord));
    const hi = Math.max(lo, Math.min(pWords.length - 1, beat.endWord));
    const joined = pWords.slice(lo, Math.min(hi + 1, lo + 22)).join(" ").trim();
    if (joined.length >= 16) quoteSnippet = joined;
  } else if (pAsset && pAsset.words.length > 0 && beat.endWord >= beat.startWord) {
    const lo = Math.max(0, Math.min(pAsset.words.length - 1, beat.startWord));
    const hi = Math.max(lo, Math.min(pAsset.words.length - 1, beat.endWord));
    const joined = pAsset.words
      .slice(lo, Math.min(hi + 1, lo + 22))
      .map((w) => w.word)
      .join(" ")
      .trim();
    if (joined.length >= 16) quoteSnippet = joined;
  }

  // Word-level timing for live bottom Type-In stage
  const beatTimedWords = allWords.filter((w) => w.beatIndex === index);
  let rawWordSpans: Array<{ text: string; clean: string; startSec: number; endSec: number }> = [];
  if (beatTimedWords.length > 0) {
    rawWordSpans = beatTimedWords.map((w) => ({
      text: w.word,
      clean: cleanAlpha(w.word),
      startSec: Math.max(startSec + 0.04, +(audioOffset + w.start).toFixed(3)),
      endSec: Math.min(endSec - 0.06, +(audioOffset + w.end).toFixed(3)),
    }));
  } else {
    const toks = vo.split(/\s+/).filter(Boolean);
    const spanDur = Math.max(0.8, endSec - startSec - 0.35);
    const step = spanDur / Math.max(1, toks.length);
    rawWordSpans = toks.map((tok, wi) => ({
      text: tok,
      clean: cleanAlpha(tok),
      startSec: +(startSec + 0.06 + wi * step).toFixed(3),
      endSec: +(startSec + 0.06 + (wi + 0.9) * step).toFixed(3),
    }));
  }
  const kwSet = pickKeywordIndices(rawWordSpans);
  const mappedWords: MappedBeatWord[] = rawWordSpans.map((w, wi) => ({
    ...w,
    isKeyword: kwSet.has(wi),
  }));

  const midWordIdx = Math.floor(mappedWords.length * 0.52);
  const midSec =
    mappedWords[midWordIdx]?.startSec ?? +((startSec + endSec) / 2).toFixed(3);

  return {
    index,
    beat,
    startSec,
    endSec,
    midSec,
    voiceover: vo,
    onScreen: concept,
    lead,
    climax,
    microCaption: clipWords(vo, vo, 96),
    clauses: extractClauses(vo, concept),
    metricText,
    metricTargetNum,
    hasRealNumber,
    pageLabel,
    quoteSnippet: clipWords(quoteSnippet, vo, 118),
    words: mappedWords,
  };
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

interface ApprovedModelPalette {
  bg: string;
  ink: string;
  subInk: string;
  acc: string;
  acc2: string;
  accSoft: string;
  onAcc: string;
  dark: boolean;
}

const APPROVED_PALETTES: Readonly<Record<ReelModelId, ApprovedModelPalette>> = {
  "kinetic-emerald": {
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#374151",
    acc: "#18D422",
    acc2: "#059669",
    accSoft: "rgba(24, 212, 34, 0.16)",
    onAcc: "#FFFFFF",
    dark: false,
  },
  "kinetic-cobalt": {
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#334155",
    acc: "#146EF5",
    acc2: "#4F46E5",
    accSoft: "rgba(20, 110, 245, 0.16)",
    onAcc: "#FFFFFF",
    dark: false,
  },
  "kinetic-coral": {
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#374151",
    acc: "#F04424",
    acc2: "#DC2626",
    accSoft: "rgba(240, 68, 36, 0.15)",
    onAcc: "#FFFFFF",
    dark: false,
  },
  "kinetic-violet": {
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#4B5563",
    acc: "#6D28D9",
    acc2: "#7C3AED",
    accSoft: "rgba(109, 40, 217, 0.15)",
    onAcc: "#FFFFFF",
    dark: false,
  },
  "kinetic-obsidian": {
    bg: "#070B14",
    ink: "#F8FAFC",
    subInk: "#94A3B8",
    acc: "#22D3EE",
    acc2: "#A855F7",
    accSoft: "rgba(34, 211, 238, 0.18)",
    onAcc: "#041019",
    dark: true,
  },
};

const WHOOSH_FILES = [
  "14 Quick Swing.wav",
  "15 Quick A.wav",
  "SFX- Swoosh02.mp3",
  "whoosh-clothes-cape-243486.mp3",
  "fast-whoosh-118248.mp3",
];
const POP_FILES = [
  "SFX_01_01.wav",
  "15 Quick A.wav",
  "SFX- Swoosh02.mp3",
  "whoosh-clothes-cape-243486.mp3",
];
const SWISH_FILES = [
  "SFX_01_01.wav",
  "whoosh-clothes-cape-243486.mp3",
  "SFX- Swoosh02.mp3",
];

export function buildProMotionComposition(input: ProMotionBuildInput): ProMotionBuildOutput {
  const audioOffset = input.audioOffsetSec ?? 0.45;
  const outroTail = input.outroTailSec ?? 1.8;
  const fps = input.fps ?? 30;
  const durationSec = +(audioOffset + input.totalDuration + outroTail).toFixed(3);
  const pal = APPROVED_PALETTES[input.model] ?? APPROVED_PALETTES["kinetic-cobalt"];
  const bookClean = cleanBookTitle(input.bookTitle);
  const epSeed = hashSeed(
    `${input.episodeSeed ?? bookClean}::${input.pkg.ideaKey}::${input.pkg.title}::${input.model}`,
  );

  const rawBeats = input.pkg.beats;
  const beatCount = Math.max(1, rawBeats.length);
  const parsedBeats: ParsedBeatCopy[] = rawBeats.map((b, idx) => {
    const tBeat = input.beats[idx];
    const prevEnd =
      idx === 0
        ? 0
        : +(
            audioOffset +
            (input.beats[idx - 1]?.end ?? (idx * input.totalDuration) / beatCount)
          ).toFixed(3);
    const curEnd =
      idx === beatCount - 1
        ? +(audioOffset + input.totalDuration).toFixed(3)
        : +(
            audioOffset +
            (tBeat?.end ?? ((idx + 1) * input.totalDuration) / beatCount)
          ).toFixed(3);
    const safeEnd = Math.max(prevEnd + 1.2, curEnd);
    return parseBeatCopy(
      b,
      idx,
      prevEnd,
      safeEnd,
      input.words,
      audioOffset,
      input.pageWords,
      input.pageAssets,
    );
  });

  const cmds: RuntimeCmd[] = [];
  const sceneWindows: Array<{ id: string; start: number; end: number; camId: string; exitAt: number }> = [];
  const rawSfxQueue: ProMotionSfxMoment[] = [];
  let uidCounter = 1;
  let sfxRot = epSeed % 17;
  const uid = (prefix: string) => `${prefix}-${uidCounter++}`;

  const addMotionSfx = (
    timeSec: number,
    kind: SfxKind,
    role: SfxRole,
    preferredFile: string,
    sceneIndex: number,
    gainScale = 1.05,
    _transientWeight = 0,
  ) => {
    const safeFile =
      preferredFile === "SFX_01_08.wav" ||
      preferredFile === "SFX_01_09.wav" ||
      preferredFile === "SFX_01_05.wav" ||
      preferredFile === "SFX_01_03.wav"
        ? "SFX_01_01.wav"
        : preferredFile;
    const clamped = Math.max(0.02, Math.min(durationSec - 0.18, +timeSec.toFixed(3)));
    rawSfxQueue.push({
      timeSec: clamped,
      kind,
      role,
      preferredFile: safeFile,
      sceneIndex,
      gainScale: Math.min(1.15, gainScale * 0.58),
      transientWeight: 0,
    });
  };

  const nextWhooshFile = () => WHOOSH_FILES[sfxRot++ % WHOOSH_FILES.length];
  const nextPopFile = () => POP_FILES[sfxRot++ % POP_FILES.length];
  const nextSwishFile = () => SWISH_FILES[sfxRot++ % SWISH_FILES.length];

  // =========================================================================
  // SHARED CHROME HELPERS (Top Pill + Live Bottom Word-by-Word Type-In)
  // =========================================================================

  const renderTopBookPill = (pageLabel: string): string => {
    const shortBook = clipWords(bookClean, "BookReel", 34).toUpperCase();
    return `
      <div class="top-pill">
        <span class="top-dot"></span>
        <span>${esc(pageLabel.toUpperCase())} · ${esc(shortBook)}</span>
      </div>`;
  };

  const renderLiveTypeStage = (b: ParsedBeatCopy, _unusedWordTicks = false): string => {
    const totalChars = b.words.reduce((s, w) => s + w.text.length + 1, 0);
    const fontSize = totalChars > 105 ? 43 : totalChars > 76 ? 47 : 52;
    const spans = b.words
      .map((mw) => {
        const wId = uid("kw");
        cmds.push({ op: "wordIn", sel: `#${wId}`, at: mw.startSec, dur: 0.24 });
        if (mw.isKeyword) {
          const pId = uid("kp");
          cmds.push({ op: "kwPill", sel: `#${pId}`, at: mw.startSec, dur: 0.3 });
          return `<span class="kw kw-em" id="${wId}"><span class="kw-pill" id="${pId}"></span><span class="kw-em-txt">${esc(mw.text)}</span></span>`;
        }
        return `<span class="kw" id="${wId}">${esc(mw.text)}</span>`;
      })
      .join(" ");
    return `<div class="type-stage" style="font-size:${fontSize}px">${spans}</div>`;
  };

  // =========================================================================
  // THE 3 USER-ATTACHED SCREENSHOT LAYOUTS (SHARED ACROSS WHITE & OBSIDIAN!)
  // =========================================================================

  // Screenshot 1 (`media_1795945383745_d7a9bdcc.jpg`): Real Scanned Book Page + Multi-Line OCR Highlight
  const renderArchivalPageScan = (b: ParsedBeatCopy): string => {
    const pageAsset = input.pageAssets?.get(b.beat.sourcePage);
    const cardId = uid("aps");
    cmds.push({ op: "blurIn", sel: `#${cardId}`, at: b.startSec + 0.04, dur: 0.48, a: 28, b: 0.94 });
    addMotionSfx(b.startSec + 0.1, "page-turn", "paper-slide", "SFX_01_03.wav", b.index, 1.9, 0.95);
    addMotionSfx(b.startSec + 0.48, "marker-swish", "paper-slide", "SFX_01_01.wav", b.index, 1.75, 0.9);

    if (pageAsset && pageAsset.width > 0 && pageAsset.height > 0) {
      const hl = buildBookHighlightLines(pageAsset, b.beat.startWord, b.beat.endWord);
      const viewportW = 860;
      const viewportH = 740;
      const scale = viewportW / pageAsset.width;
      const scaledH = Math.round(pageAsset.height * scale);
      const targetTop = Math.max(
        Math.min(0, viewportH - scaledH),
        Math.min(0, Math.round(viewportH * 0.45 - hl.cropCenterY * scale)),
      );
      const zoomWrapId = uid("apz");
      cmds.push({
        op: "pageZoom",
        sel: `#${zoomWrapId}`,
        at: b.startSec + 0.08,
        dur: Math.max(1.2, b.endSec - b.startSec - 0.2),
      });

      const rectsSvg = hl.lines
        .map((ln, li) => {
          const rId = uid("hlr");
          cmds.push({
            op: "scaleX",
            sel: `#${rId}`,
            at: b.startSec + 0.34 + li * 0.14,
            dur: 0.42,
            svgOrigin: `${ln.x.toFixed(1)} ${(ln.y + ln.h / 2).toFixed(1)}`,
          });
          return `<rect id="${rId}" x="${ln.x.toFixed(1)}" y="${ln.y.toFixed(1)}" width="${ln.w.toFixed(1)}" height="${ln.h.toFixed(1)}" rx="6" fill="${pal.acc}" fill-opacity="0.28" stroke="${pal.acc}" stroke-width="2.5"/>`;
        })
        .join("");

      return `
        ${renderTopBookPill(b.pageLabel)}
        <div id="${cardId}" class="white-card" style="position:absolute;left:78px;width:924px;top:248px;padding:24px 32px 30px;border-radius:34px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;padding:0 6px">
            <span style="font-size:17px;font-weight:800;letter-spacing:0.12em;color:${pal.subInk}">VERIFIED ARCHIVAL SCAN · ${esc(b.pageLabel.toUpperCase())}</span>
            <span style="font-size:16px;font-weight:800;letter-spacing:0.1em;color:${pal.acc}">● ${esc(b.onScreen.toUpperCase())}</span>
          </div>
          <div style="position:relative;width:${viewportW}px;height:${viewportH}px;border-radius:22px;overflow:hidden;background:#F5EFE2;border:1.5px solid rgba(15,23,42,0.12)">
            <div id="${zoomWrapId}" style="position:absolute;left:0;top:${targetTop}px;width:${viewportW}px;height:${scaledH}px;transform-origin:50% ${Math.round(hl.cropCenterY * scale)}px">
              <img src="${esc(pageAsset.assetRelPath)}" width="${viewportW}" height="${scaledH}" style="display:block;width:${viewportW}px;height:${scaledH}px;filter:contrast(1.06)" />
              <svg viewBox="0 0 ${pageAsset.width} ${pageAsset.height}" width="${viewportW}" height="${scaledH}" style="position:absolute;left:0;top:0">
                ${rectsSvg}
              </svg>
            </div>
          </div>
        </div>
        ${renderLiveTypeStage(b, pal.dark)}`;
    }

    // Fallback clean editorial passage card if unit test omits pageAssets
    const barId = uid("apfb");
    cmds.push({ op: "scaleX", sel: `#${barId}`, at: b.startSec + 0.36, dur: 0.48 });
    return `
      ${renderTopBookPill(b.pageLabel)}
      <div id="${cardId}" class="white-card" style="position:absolute;left:84px;width:912px;top:290px;padding:44px 48px;border-radius:34px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
          <span style="font-size:18px;font-weight:800;letter-spacing:0.12em;color:${pal.subInk}">VERIFIED ARCHIVAL PASSAGE · ${esc(b.pageLabel.toUpperCase())}</span>
          <span style="font-size:17px;font-weight:800;color:${pal.acc}">● ${esc(b.onScreen.toUpperCase())}</span>
        </div>
        <div style="padding:36px 38px;border-radius:22px;background:${pal.dark ? "rgba(15,23,42,0.85)" : "#F8FAFC"};border:1.5px solid ${pal.dark ? "rgba(255,255,255,0.10)" : "#E2E8F0"}">
          <div class="serif-it" style="font-size:42px;line-height:1.38;color:${pal.ink}">“${esc(b.quoteSnippet)}”</div>
          <div id="${barId}" style="margin-top:24px;height:6px;width:62%;border-radius:999px;background:${pal.acc};transform-origin:left center;transform:scaleX(0)"></div>
        </div>
      </div>
      ${renderLiveTypeStage(b, pal.dark)}`;
  };

  // Screenshot 2 (`media_1795945410442_c5ff9a35.jpg`): 3-Stage Progression Stack (`STAGE 01` -> `STAGE 02` -> `LOCKED ✓`)
  const renderStage3Stack = (b: ParsedBeatCopy, triadTitles: [string, string, string]): string => {
    const s1 = uid("stg1");
    const s2 = uid("stg2");
    const s3 = uid("stg3");
    cmds.push({ op: "blurIn", sel: `#${s1}`, at: b.startSec + 0.05, dur: 0.42, a: 24, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${s2}`, at: b.startSec + 0.24, dur: 0.42, a: 24, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${s3}`, at: b.startSec + 0.44, dur: 0.45, a: 24, b: 0.94 });
    addMotionSfx(b.startSec + 0.08, "card-pop", "bento-ui", "SFX_01_05.wav", b.index, 1.8, 0.9);
    addMotionSfx(b.startSec + 0.44, "ui-click", "vector-pop", "SFX_01_09.wav", b.index, 1.85, 0.95);

    const stage1Bg = pal.dark ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.07)";
    return `
      ${renderTopBookPill(b.pageLabel)}
      <div style="position:absolute;left:92px;right:92px;top:335px;display:flex;flex-direction:column;gap:26px">
        <div id="${s1}" class="white-card" style="border-radius:28px;padding:30px 34px;display:flex;align-items:center;gap:26px">
          <span style="padding:12px 20px;border-radius:14px;background:${stage1Bg};font-size:17px;font-weight:800;letter-spacing:0.1em;color:${pal.subInk}">STAGE 01</span>
          <span style="font-size:31px;font-weight:800;color:${pal.ink}">${esc(triadTitles[0])}</span>
        </div>
        <div id="${s2}" class="white-card" style="border-radius:28px;padding:30px 34px;display:flex;align-items:center;gap:26px">
          <span style="padding:12px 20px;border-radius:14px;background:${pal.acc2};color:#FFFFFF;font-size:17px;font-weight:800;letter-spacing:0.1em">STAGE 02</span>
          <span style="font-size:31px;font-weight:800;color:${pal.ink}">${esc(triadTitles[1])}</span>
        </div>
        <div id="${s3}" class="white-card" style="border-radius:28px;border:2.5px solid ${pal.acc};padding:32px 34px;display:flex;align-items:center;gap:26px">
          <span style="padding:12px 20px;border-radius:14px;background:${pal.acc};color:${pal.onAcc};font-size:17px;font-weight:800;letter-spacing:0.1em">LOCKED ✓</span>
          <span style="font-size:32px;font-weight:800;color:${pal.ink}">${esc(triadTitles[2])}</span>
        </div>
      </div>
      ${renderLiveTypeStage(b, pal.dark)}`;
  };

  // Screenshot 3 (`media_1795945418328_8da423ea.jpg`): Spectrum Slider + Dual Baseline / Finding Cards
  const renderSpectrumSliderDual = (b: ParsedBeatCopy, prevTitle: string): string => {
    const topCard = uid("spc");
    const barId = uid("spb");
    const knobId = uid("spk");
    const cA = uid("spa");
    const cB = uid("spbb");
    const leftLabel = prevTitle.toLowerCase() !== b.onScreen.toLowerCase() ? prevTitle : "Common Assumption";
    const rightLabel = b.onScreen;

    cmds.push({ op: "blurIn", sel: `#${topCard}`, at: b.startSec + 0.04, dur: 0.44, a: 24, b: 0.94 });
    cmds.push({ op: "scaleX", sel: `#${barId}`, at: b.startSec + 0.16, dur: Math.max(0.65, (b.endSec - b.startSec) * 0.55) });
    cmds.push({
      op: "slideX",
      sel: `#${knobId}`,
      at: b.startSec + 0.16,
      dur: Math.max(0.68, (b.endSec - b.startSec) * 0.58),
      a: -260,
      b: 205,
    });
    cmds.push({ op: "blurIn", sel: `#${cA}`, at: b.startSec + 0.28, dur: 0.42, a: 22, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${cB}`, at: b.startSec + 0.44, dur: 0.44, a: 22, b: 0.94 });
    addMotionSfx(b.startSec + 0.16, "scene-whoosh", "whip-accent", "SFX_01_04.wav", b.index, 1.8, 0.9);
    addMotionSfx(b.startSec + 0.46, "ui-click", "vector-pop", "SFX_01_09.wav", b.index, 1.8, 0.9);

    return `
      ${renderTopBookPill(b.pageLabel)}
      <div style="position:absolute;left:88px;right:88px;top:350px;display:flex;flex-direction:column;gap:34px">
        <div id="${topCard}" class="white-card" style="border-radius:32px;padding:44px 44px">
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:800;letter-spacing:0.12em;color:${pal.subInk};margin-bottom:26px">
            <span>— ${esc(leftLabel.toUpperCase())}</span>
            <span>NEUTRAL</span>
            <span style="color:${pal.acc}">${esc(rightLabel.toUpperCase())} +</span>
          </div>
          <div style="position:relative;height:18px;border-radius:999px;background:${pal.dark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.10)"}">
            <div id="${barId}" style="position:absolute;left:0;top:0;width:78%;height:18px;border-radius:999px;background:${pal.acc};transform-origin:left center;transform:scaleX(0)"></div>
            <div id="${knobId}" style="position:absolute;left:50%;top:-15px;width:48px;height:48px;border-radius:50%;background:${pal.dark ? "#070B14" : "#0F172A"};border:8px solid ${pal.acc};box-shadow:0 8px 24px rgba(0,0,0,0.28)"></div>
          </div>
        </div>
        <div style="display:flex;gap:26px">
          <div id="${cA}" class="white-card" style="flex:1;border-radius:28px;padding:32px 28px">
            <div style="font-size:15px;font-weight:800;letter-spacing:0.12em;color:${pal.subInk}">BASELINE</div>
            <div style="font-size:27px;font-weight:800;color:${pal.ink};margin-top:10px">${esc(leftLabel)}</div>
          </div>
          <div id="${cB}" class="white-card" style="flex:1;border-radius:28px;border:2.5px solid ${pal.acc};padding:32px 28px">
            <div style="font-size:15px;font-weight:800;letter-spacing:0.12em;color:${pal.acc}">${esc(b.pageLabel.toUpperCase())} · FINDING</div>
            <div style="font-size:27px;font-weight:800;color:${pal.ink};margin-top:10px">${esc(rightLabel)} ✓</div>
          </div>
        </div>
      </div>
      ${renderLiveTypeStage(b, pal.dark)}`;
  };

  // =========================================================================
  // MODEL 5 (`kinetic-obsidian` — `sample_02_inner_voice_obsidian.mp4`)
  // =========================================================================

  if (input.model === "kinetic-obsidian") {
    type ObsidianLayoutId =
      | "obs-neural-network"
      | "obs-archival-page-scan"
      | "obs-dual-orbits"
      | "obs-rising-bars"
      | "obs-radar-viewfinder"
      | "obs-stage-3-stack"
      | "obs-spectrum-slider"
      | "obs-balance-scale"
      | "obs-venn-overlap"
      | "obs-pendulum-arc"
      | "obs-live-equalizer-cta";

    const renderObsidianScene = (
      layout: ObsidianLayoutId,
      b: ParsedBeatCopy,
      prevTitle: string,
      triadTitles: [string, string, string],
    ): string => {
      const cardStyle =
        "position:absolute;left:90px;width:900px;top:290px;height:620px;border-radius:32px;background:#0F172A;border:1.5px solid rgba(56,189,248,0.22);box-shadow:0 28px 64px rgba(0,0,0,0.55);display:flex;align-items:center;justify-content:center";
      const dur = Math.max(1.2, b.endSec - b.startSec - 0.2);

      if (layout === "obs-archival-page-scan") return renderArchivalPageScan(b);
      if (layout === "obs-stage-3-stack") return renderStage3Stack(b, triadTitles);
      if (layout === "obs-spectrum-slider") return renderSpectrumSliderDual(b, prevTitle);

      if (layout === "obs-neural-network") {
        const cId = uid("onn");
        const lnsId = uid("onl");
        cmds.push({ op: "blurIn", sel: `#${cId}`, at: b.startSec + 0.04, dur: 0.45, a: 24, b: 0.94 });
        cmds.push({ op: "draw", sel: `#${lnsId}`, at: b.startSec + 0.14, dur: dur * 0.65, dash: 1200 });
        addMotionSfx(b.startSec + 0.1, "card-pop", "neuro-circuit", "SFX_01_06.wav", b.index, 1.85, 0.9);
        const shortCore = clipWords(b.onScreen.split(" ")[0], "CORE", 9).toUpperCase();
        return `
          ${renderTopBookPill(b.pageLabel)}
          <div id="${cId}" style="${cardStyle}">
            <svg viewBox="0 0 820 540" width="820" height="540" fill="none">
              <path id="${lnsId}" d="M 410 270 L 230 165 M 410 270 L 560 130 M 410 270 L 605 280 M 410 270 L 575 415 M 410 270 L 340 420 M 410 270 L 210 315 M 230 165 L 560 130 L 605 280 L 575 415 L 340 420 L 210 315 Z" stroke="rgba(148,163,184,0.45)" stroke-width="3" stroke-dasharray="1200" stroke-dashoffset="1200"/>
              <circle cx="230" cy="165" r="24" stroke="#22D3EE" stroke-width="12" fill="#0F172A"/>
              <circle cx="560" cy="130" r="24" stroke="#22D3EE" stroke-width="12" fill="#0F172A"/>
              <circle cx="605" cy="280" r="24" stroke="#A855F7" stroke-width="12" fill="#0F172A"/>
              <circle cx="575" cy="415" r="24" stroke="#22D3EE" stroke-width="12" fill="#0F172A"/>
              <circle cx="340" cy="420" r="24" stroke="#A855F7" stroke-width="12" fill="#0F172A"/>
              <circle cx="210" cy="315" r="24" stroke="#22D3EE" stroke-width="12" fill="#0F172A"/>
              <circle cx="410" cy="270" r="68" fill="#22D3EE"/>
              <text x="410" y="278" text-anchor="middle" fill="#041019" font-size="22" font-weight="800" letter-spacing="0.06em">${esc(shortCore)}</text>
            </svg>
          </div>
          ${renderLiveTypeStage(b, true)}`;
      }

      if (layout === "obs-dual-orbits") {
        const cId = uid("odo");
        const r1 = uid("odr1");
        const r2 = uid("odr2");
        cmds.push({ op: "blurIn", sel: `#${cId}`, at: b.startSec + 0.04, dur: 0.45, a: 24, b: 0.94 });
        cmds.push({ op: "rotate", sel: `#${r1}`, at: b.startSec, dur, a: 0, b: 145, svgOrigin: "410 270" });
        cmds.push({ op: "rotate", sel: `#${r2}`, at: b.startSec, dur, a: 0, b: -120, svgOrigin: "410 270" });
        addMotionSfx(b.startSec + 0.1, "scene-whoosh", "neuro-circuit", "SFX_01_04.wav", b.index, 1.8, 0.9);
        const centerLbl = clipWords(b.onScreen.split(" ")[0], "MIND", 10).toUpperCase();
        return `
          ${renderTopBookPill(b.pageLabel)}
          <div id="${cId}" style="${cardStyle}">
            <svg viewBox="0 0 820 540" width="820" height="540" fill="none">
              <g id="${r1}">
                <circle cx="410" cy="270" r="215" stroke="rgba(34,211,238,0.35)" stroke-width="2.5"/>
                <circle cx="535" cy="95" r="20" fill="#22D3EE"/>
                <circle cx="245" cy="408" r="20" fill="#22D3EE"/>
              </g>
              <g id="${r2}">
                <circle cx="410" cy="270" r="148" stroke="rgba(168,85,247,0.45)" stroke-width="2.5"/>
                <circle cx="330" cy="146" r="17" fill="#A855F7"/>
              </g>
              <circle cx="410" cy="270" r="82" fill="#0891B2"/>
              <text x="410" y="278" text-anchor="middle" fill="#F8FAFC" font-size="20" font-weight="800" letter-spacing="0.06em">${esc(centerLbl)}</text>
            </svg>
          </div>
          ${renderLiveTypeStage(b, true)}`;
      }

      if (layout === "obs-rising-bars") {
        const b1 = uid("ob1");
        const b2 = uid("ob2");
        const b3 = uid("ob3");
        const b4 = uid("ob4");
        const tag = uid("obt");
        cmds.push({ op: "scaleY", sel: `#${b1}`, at: b.startSec + 0.06, dur: 0.42 });
        cmds.push({ op: "scaleY", sel: `#${b2}`, at: b.startSec + 0.18, dur: 0.44 });
        cmds.push({ op: "scaleY", sel: `#${b3}`, at: b.startSec + 0.30, dur: 0.46 });
        cmds.push({ op: "scaleY", sel: `#${b4}`, at: b.startSec + 0.46, dur: 0.56 });
        cmds.push({ op: "blurIn", sel: `#${tag}`, at: b.startSec + 0.2, dur: 0.4, a: -14, b: 0.95 });
        addMotionSfx(b.startSec + 0.46, "counter-tick", "vector-pop", "SFX_01_09.wav", b.index, 1.9, 0.95);
        return `
          ${renderTopBookPill(b.pageLabel)}
          <div id="${tag}" style="position:absolute;right:150px;top:375px;font-size:22px;font-weight:800;letter-spacing:0.08em;color:#22D3EE">${esc(b.onScreen.toUpperCase())}</div>
          <div style="position:absolute;left:160px;width:760px;top:430px;height:440px;border-bottom:4px solid #64748B;display:flex;align-items:flex-end;justify-content:center;gap:38px;padding:0 36px">
            <div id="${b1}" style="flex:1;height:140px;border-radius:16px 16px 0 0;background:#334155;transform-origin:bottom center;transform:scaleY(0.08)"></div>
            <div id="${b2}" style="flex:1;height:225px;border-radius:16px 16px 0 0;background:#334155;transform-origin:bottom center;transform:scaleY(0.08)"></div>
            <div id="${b3}" style="flex:1;height:310px;border-radius:16px 16px 0 0;background:#475569;transform-origin:bottom center;transform:scaleY(0.08)"></div>
            <div id="${b4}" style="flex:1;height:395px;border-radius:16px 16px 0 0;background:#22D3EE;box-shadow:0 0 38px rgba(34,211,238,0.35);transform-origin:bottom center;transform:scaleY(0.08)"></div>
          </div>
          ${renderLiveTypeStage(b, true)}`;
      }

      if (layout === "obs-radar-viewfinder") {
        const cId = uid("ord");
        const swp = uid("ors");
        cmds.push({ op: "blurIn", sel: `#${cId}`, at: b.startSec + 0.04, dur: 0.45, a: 24, b: 0.94 });
        cmds.push({ op: "rotate", sel: `#${swp}`, at: b.startSec, dur, a: -25, b: 195, svgOrigin: "410 270" });
        addMotionSfx(b.startSec + 0.12, "shutter-snap", "archival-shutter", "SFX_01_06.wav", b.index, 1.85, 0.9);
        return `
          ${renderTopBookPill(b.pageLabel)}
          <div id="${cId}" style="${cardStyle}">
            <svg viewBox="0 0 820 540" width="820" height="540" fill="none">
              <polyline points="150,145 150,85 210,85" stroke="#22D3EE" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
              <polyline points="610,85 670,85 670,145" stroke="#22D3EE" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
              <polyline points="150,395 150,455 210,455" stroke="#22D3EE" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
              <polyline points="610,455 670,455 670,395" stroke="#22D3EE" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
              <line x1="170" y1="270" x2="650" y2="270" stroke="rgba(148,163,184,0.22)" stroke-width="2"/>
              <line x1="410" y1="70" x2="410" y2="470" stroke="rgba(148,163,184,0.22)" stroke-width="2"/>
              <circle cx="410" cy="270" r="175" stroke="rgba(148,163,184,0.38)" stroke-width="2.5"/>
              <circle cx="410" cy="270" r="105" stroke="rgba(148,163,184,0.32)" stroke-width="2.5" stroke-dasharray="10 8"/>
              <g id="${swp}">
                <path d="M 410 270 L 468 105 A 175 175 0 0 1 560 178 Z" fill="rgba(34,211,238,0.24)"/>
                <line x1="410" y1="270" x2="468" y2="105" stroke="#22D3EE" stroke-width="5" stroke-linecap="round"/>
              </g>
              <circle cx="410" cy="270" r="18" stroke="#22D3EE" stroke-width="6" fill="#0F172A"/>
            </svg>
          </div>
          ${renderLiveTypeStage(b, true)}`;
      }

      if (layout === "obs-balance-scale") {
        const bm = uid("obsb");
        const leftLbl = prevTitle.toLowerCase() !== b.onScreen.toLowerCase() ? prevTitle : "Prior Channel";
        const rightLbl = b.onScreen;
        cmds.push({ op: "rotate", sel: `#${bm}`, at: b.startSec + 0.06, dur, a: 10, b: -10, svgOrigin: "450 430" });
        addMotionSfx(b.startSec + 0.14, "clock-tick", "chrono-gear", "SFX_01_07.wav", b.index, 1.85, 0.9);
        return `
          ${renderTopBookPill(b.pageLabel)}
          <div style="position:absolute;left:90px;width:900px;top:300px;height:620px;display:flex;align-items:center;justify-content:center">
            <svg viewBox="0 0 900 580" width="900" height="580" fill="none">
              <polygon points="450,430 392,535 508,535" fill="#F8FAFC"/>
              <rect x="330" y="535" width="240" height="16" rx="8" fill="#22D3EE"/>
              <g id="${bm}">
                <line x1="125" y1="430" x2="775" y2="430" stroke="#F8FAFC" stroke-width="9" stroke-linecap="round"/>
                <rect x="35" y="305" width="320" height="96" rx="22" fill="#1E293B" stroke="rgba(148,163,184,0.45)" stroke-width="3"/>
                <text x="195" y="361" text-anchor="middle" fill="#F8FAFC" font-size="${leftLbl.length > 17 ? 20 : 23}" font-weight="800">${esc(leftLbl)}</text>
                <rect x="545" y="295" width="325" height="104" rx="22" fill="#22D3EE"/>
                <text x="707" y="356" text-anchor="middle" fill="#041019" font-size="${rightLbl.length > 16 ? 20 : 23}" font-weight="900">${esc(rightLbl)} ✓</text>
              </g>
              <circle cx="450" cy="430" r="18" fill="#A855F7"/>
            </svg>
          </div>
          ${renderLiveTypeStage(b, true)}`;
      }

      if (layout === "obs-venn-overlap") {
        const cId = uid("ovn");
        const vL = uid("ovnl");
        const vR = uid("ovnr");
        const leftLbl = clipWords(prevTitle, "SIGNAL A", 16).toUpperCase();
        const rightLbl = clipWords(b.onScreen, "SIGNAL B", 16).toUpperCase();
        cmds.push({ op: "blurIn", sel: `#${cId}`, at: b.startSec + 0.04, dur: 0.45, a: 24, b: 0.94 });
        cmds.push({ op: "slideX", sel: `#${vL}`, at: b.startSec + 0.1, dur: dur * 0.7, a: -55, b: 18 });
        cmds.push({ op: "slideX", sel: `#${vR}`, at: b.startSec + 0.1, dur: dur * 0.7, a: 55, b: -18 });
        addMotionSfx(b.startSec + 0.14, "scene-whoosh", "neuro-circuit", "SFX_01_04.wav", b.index, 1.8, 0.9);
        return `
          ${renderTopBookPill(b.pageLabel)}
          <div id="${cId}" style="${cardStyle}">
            <svg viewBox="0 0 820 540" width="820" height="540" fill="none">
              <g id="${vL}">
                <circle cx="305" cy="270" r="165" fill="rgba(34,211,238,0.52)" stroke="#22D3EE" stroke-width="3"/>
                <text x="245" y="278" text-anchor="middle" fill="#F8FAFC" font-size="19" font-weight="800">${esc(leftLbl)}</text>
              </g>
              <g id="${vR}">
                <circle cx="515" cy="270" r="165" fill="rgba(168,85,247,0.52)" stroke="#A855F7" stroke-width="3"/>
                <text x="575" y="278" text-anchor="middle" fill="#F8FAFC" font-size="19" font-weight="800">${esc(rightLbl)}</text>
              </g>
            </svg>
          </div>
          ${renderLiveTypeStage(b, true)}`;
      }

      if (layout === "obs-pendulum-arc") {
        const arm = uid("opnd");
        cmds.push({ op: "rotate", sel: `#${arm}`, at: b.startSec + 0.04, dur, a: -28, b: 28, svgOrigin: "450 470" });
        addMotionSfx(b.startSec + 0.14, "scene-whoosh", "chrono-gear", "14 Quick Swing.wav", b.index, 1.85, 0.9);
        return `
          ${renderTopBookPill(b.pageLabel)}
          <div style="position:absolute;left:90px;width:900px;top:300px;height:620px;display:flex;align-items:center;justify-content:center">
            <svg viewBox="0 0 900 560" width="900" height="560" fill="none">
              <path d="M 140 165 Q 450 75 760 165" stroke="#22D3EE" stroke-width="5" stroke-dasharray="14 10"/>
              <line x1="250" y1="470" x2="650" y2="470" stroke="#F8FAFC" stroke-width="7" stroke-linecap="round"/>
              <g id="${arm}">
                <line x1="450" y1="470" x2="450" y2="170" stroke="#F8FAFC" stroke-width="8" stroke-linecap="round"/>
                <circle cx="450" cy="170" r="46" fill="#22D3EE"/>
                <circle cx="450" cy="170" r="16" fill="#070B14"/>
              </g>
              <circle cx="450" cy="470" r="15" fill="#A855F7"/>
            </svg>
          </div>
          ${renderLiveTypeStage(b, true)}`;
      }

      // `obs-live-equalizer-cta`
      const pillId = uid("olp");
      cmds.push({ op: "blurIn", sel: `#${pillId}`, at: b.startSec + 0.04, dur: 0.44, a: -18, b: 0.94 });
      const eqHeights = [46, 98, 128, 76, 136, 94, 58, 118, 66, 42];
      const eqBars = eqHeights
        .map((h, ei) => {
          const eId = uid("eqb");
          cmds.push({ op: "scaleY", sel: `#${eId}`, at: b.startSec + 0.1 + ei * 0.05, dur: 0.45 });
          const col = ei % 3 === 1 ? "#A855F7" : "#22D3EE";
          return `<div id="${eId}" style="width:22px;height:${h}px;border-radius:999px;background:${col};transform-origin:center center;transform:scaleY(0.15)"></div>`;
        })
        .join("");
      addMotionSfx(b.startSec + 0.1, "card-pop", "bento-ui", "SFX_01_05.wav", b.index, 1.85, 0.9);
      return `
        ${renderTopBookPill(b.pageLabel)}
        <div id="${pillId}" style="position:absolute;left:50%;top:420px;transform:translateX(-50%);width:620px;height:112px;border-radius:999px;background:#0F172A;border:2.5px solid #22D3EE;display:flex;align-items:center;justify-content:space-between;padding:0 42px;box-shadow:0 0 42px rgba(34,211,238,0.2)">
          <div style="display:flex;align-items:center;gap:22px">
            <span style="width:44px;height:44px;border-radius:50%;background:#22D3EE;display:inline-block"></span>
            <span style="font-size:28px;font-weight:800;letter-spacing:0.1em;color:#F8FAFC">BOOKREEL</span>
          </div>
          <span style="font-size:22px;font-weight:800;letter-spacing:0.12em;color:#22D3EE">LIVE</span>
        </div>
        <div style="position:absolute;left:50%;top:645px;transform:translateX(-50%);height:150px;display:flex;align-items:center;gap:18px">
          ${eqBars}
        </div>
        ${renderLiveTypeStage(b, true)}`;
    };

    const obsPool: ObsidianLayoutId[] = [
      "obs-neural-network",
      "obs-dual-orbits",
      "obs-rising-bars",
      "obs-radar-viewfinder",
      "obs-stage-3-stack",
      "obs-spectrum-slider",
      "obs-balance-scale",
      "obs-venn-overlap",
      "obs-pendulum-arc",
    ];
    const usedObs = new Set<ObsidianLayoutId>();
    const widgetSequence: string[] = [];
    const sceneBlocksHtml: string[] = [];
    let usedArchivalPage = false;

    parsedBeats.forEach((b, idx) => {
      const scId = `sc-${idx}`;
      const camId = `cam-${idx}`;
      const isFirst = idx === 0;
      const isLast = idx === parsedBeats.length - 1 && parsedBeats.length >= 2;
      const nextStart =
        idx < parsedBeats.length - 1
          ? parsedBeats[idx + 1].startSec
          : +(audioOffset + input.totalDuration + 0.35).toFixed(3);

      sceneWindows.push({
        id: scId,
        start: isFirst ? 0 : b.startSec,
        end: nextStart,
        camId,
        exitAt: Math.max(b.startSec + 0.5, nextStart - 0.24),
      });

      if (isFirst) {
        addMotionSfx(0.05, "hook-hit", "cinema-deep", "whoosh-cinematic-161021.mp3", 0, 2.05, 1.0);
      } else {
        addMotionSfx(Math.max(0.28, b.startSec - 0.04), "scene-whoosh", "whip-accent", nextWhooshFile(), idx, 1.85, 0.9);
      }

      let chosen: ObsidianLayoutId;
      if (isLast && /\b(follow|save|bookreel|subscribe)\b/i.test(b.voiceover)) {
        chosen = "obs-live-equalizer-cta";
      } else if (!isFirst && !usedArchivalPage && input.pageAssets?.has(b.beat.sourcePage)) {
        chosen = "obs-archival-page-scan";
        usedArchivalPage = true;
      } else if (isFirst) {
        chosen = epSeed % 2 === 0 ? "obs-neural-network" : "obs-radar-viewfinder";
      } else {
        const avail = obsPool.filter((k) => !usedObs.has(k));
        const active = avail.length > 0 ? avail : obsPool;
        chosen = active[(epSeed + idx * 5) % active.length];
      }
      usedObs.add(chosen);
      widgetSequence.push(chosen);

      const prevTitle = idx > 0 ? parsedBeats[idx - 1].onScreen : parsedBeats[0].onScreen;
      const nextCand =
        idx + 1 < parsedBeats.length - 1 ? parsedBeats[idx + 1].onScreen : "Verified Insight";
      const triadTitles: [string, string, string] =
        idx >= 2 && idx === parsedBeats.length - 2
          ? [parsedBeats[idx - 2].onScreen, parsedBeats[idx - 1].onScreen, b.onScreen]
          : [prevTitle, b.onScreen, nextCand !== b.onScreen ? nextCand : "Verified Insight"];

      const inner = renderObsidianScene(chosen, b, prevTitle, triadTitles);
      sceneBlocksHtml.push(`<div class="pm-scene" id="${scId}"><div class="pm-cam" id="${camId}">${inner}</div></div>`);
    });

    // Clean Obsidian Sign-Off (`OUTRO_TAIL`)
    const outroStart = Math.min(durationSec - 0.6, +(audioOffset + input.totalDuration + 0.35).toFixed(3));
    const outroLockId = uid("outlk");
    sceneWindows.push({
      id: "sc-outro",
      start: outroStart,
      end: durationSec,
      camId: "cam-outro",
      exitAt: durationSec + 5,
    });
    cmds.push({ op: "blurIn", sel: `#${outroLockId}`, at: outroStart, dur: 0.45, a: 20, b: 0.92 });
    addMotionSfx(outroStart, "payoff-riser", "cinema-deep", "SFX_01_07.wav", parsedBeats.length, 1.8, 0.9);

    sceneBlocksHtml.push(`
      <div class="pm-scene" id="sc-outro">
        <div class="pm-cam" id="cam-outro">
          <div id="${outroLockId}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:860px;text-align:center">
            <div style="width:92px;height:92px;border-radius:26px;background:#22D3EE;margin:0 auto 22px;display:flex;align-items:center;justify-content:center;box-shadow:0 0 38px rgba(34,211,238,0.35)">
              <svg width="52" height="52" viewBox="0 0 52 52" fill="none"><path d="M13 27 L22 36 L39 17" stroke="#041019" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
            <div style="font-size:48px;font-weight:800;letter-spacing:-0.03em;color:#F8FAFC">BookReel</div>
            <div style="font-size:24px;color:#94A3B8;margin-top:10px">${esc(clipWords(bookClean, "BookReel", 52))}</div>
            <div style="display:inline-block;margin-top:22px;padding:12px 30px;border-radius:999px;background:rgba(34,211,238,0.12);border:1.5px solid rgba(34,211,238,0.35);font-size:22px;font-weight:600;color:#22D3EE">${esc(clipWords(input.pkg.cta, "Follow BookReel for the next sharp idea.", 56))}</div>
          </div>
        </div>
      </div>`);

    return finalizeProMotionHtml({
      input,
      pal,
      durationSec,
      audioOffset,
      fps,
      sceneBlocksHtml,
      sceneWindows,
      cmds,
      rawSfxQueue,
      widgetSequence,
    });
  }

  // =========================================================================
  // MODELS 1–4: CLEAN WHITE KINETIC (`ref-white-kinetic` + `kinetic-1..3` + 3 SCREENSHOTS!)
  // =========================================================================

  const renderWatchArc = (b: ParsedBeatCopy): string => {
    const arcId = uid("warc");
    const handId = uid("whand");
    const copyId = uid("wcopy");
    const cx = 180;
    const cy = 1280;
    const rArc = 880;
    const ticks: string[] = [];
    for (let deg = -84; deg <= -12; deg += 3) {
      const rad = (deg * Math.PI) / 180;
      const major = deg % 15 === 0;
      const rIn = major ? 774 : 806;
      const rOut = major ? 838 : 834;
      ticks.push(
        `<line x1="${(cx + rIn * Math.cos(rad)).toFixed(1)}" y1="${(cy + rIn * Math.sin(rad)).toFixed(1)}" x2="${(cx + rOut * Math.cos(rad)).toFixed(1)}" y2="${(cy + rOut * Math.sin(rad)).toFixed(1)}" stroke="${major ? pal.ink : "#CBD5E1"}" stroke-width="${major ? "3" : "1.8"}" stroke-linecap="round"/>`,
      );
    }
    const a0 = (-88 * Math.PI) / 180;
    const a1 = (-8 * Math.PI) / 180;
    const dPath = `M ${(cx + rArc * Math.cos(a0)).toFixed(1)} ${(cy + rArc * Math.sin(a0)).toFixed(1)} A ${rArc} ${rArc} 0 0 1 ${(cx + rArc * Math.cos(a1)).toFixed(1)} ${(cy + rArc * Math.sin(a1)).toFixed(1)}`;
    cmds.push({ op: "draw", sel: `#${arcId}`, at: b.startSec + 0.08, dur: 1.05, dash: 1400 });
    cmds.push({ op: "rotate", sel: `#${handId}`, at: b.startSec, dur: Math.max(0.8, b.endSec - b.startSec), a: -24, b: 32, svgOrigin: "180 1280" });
    cmds.push({ op: "blurIn", sel: `#${copyId}`, at: b.startSec + 0.22, dur: 0.48, a: 28, b: 0.94 });
    addMotionSfx(b.startSec + 0.14, "clock-tick", "chrono-gear", "SFX_01_08.wav", b.index, 1.95, 1.0);
    return `
      <svg viewBox="0 0 1080 1920" width="1080" height="1920" fill="none" style="position:absolute;inset:0">
        ${ticks.join("")}
        <path id="${arcId}" d="${dPath}" stroke="${pal.acc}" stroke-width="8" stroke-linecap="round" stroke-dasharray="1400" stroke-dashoffset="1400"/>
        <g id="${handId}" style="filter:drop-shadow(16px 20px 16px rgba(0,0,0,0.14))">
          <circle cx="180" cy="1280" r="32" fill="${pal.ink}"/><circle cx="180" cy="1280" r="14" fill="${pal.acc}"/>
          <polygon points="163,1280 197,1280 190,680 170,680" fill="${pal.ink}"/>
          <rect x="156" y="664" width="48" height="22" rx="8" fill="${pal.acc}"/>
          <path d="M180 664 L222 560 L180 450 L138 560 Z" fill="${pal.ink}"/>
          <path d="M180 626 L200 562 L180 494 L160 562 Z" fill="#FFFFFF"/>
          <polygon points="174,454 186,454 180,312" fill="${pal.ink}"/>
        </g>
      </svg>
      <div id="${copyId}" style="position:absolute;left:50%;top:1310px;transform:translateX(-50%);width:820px;text-align:center">
        <div style="font-size:54px;font-weight:500;letter-spacing:-0.035em;color:${pal.ink}">${esc(b.lead)}</div>
        <div class="serif-it txt-acc" style="font-size:76px;line-height:1.05;margin-top:6px">${esc(b.climax)}</div>
        <div style="font-size:25px;color:${pal.subInk};margin-top:18px;line-height:1.38">${esc(b.microCaption)}</div>
      </div>`;
  };

  const renderViewfinderSilhouettes = (b: ParsedBeatCopy): string => {
    const hdrId = uid("vfh");
    const grpId = uid("vfg");
    const ftId = uid("vff");
    cmds.push({ op: "blurIn", sel: `#${hdrId}`, at: b.startSec + 0.06, dur: 0.46, a: -22, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${grpId}`, at: b.startSec + 0.24, dur: 0.5, a: 26, b: 0.9 });
    cmds.push({ op: "blurIn", sel: `#${ftId}`, at: b.startSec + 0.42, dur: 0.46, a: 18, b: 0.95 });
    addMotionSfx(b.startSec + 0.12, "shutter-snap", "archival-shutter", "SFX_01_06.wav", b.index, 1.95, 1.0);
    const bust = (fill: string) =>
      `<svg viewBox="0 0 120 132" width="100%" height="100%" fill="none"><circle cx="60" cy="38" r="24" fill="${fill}"/><path d="M14 124 C14 88, 34 74, 60 74 C86 74, 106 88, 106 124 Z" fill="${fill}"/></svg>`;
    return `
      <div style="position:absolute;left:110px;top:430px;width:860px;height:980px">
        <div style="position:absolute;left:0;top:0;width:160px;height:160px;border-left:4px solid ${pal.acc};border-top:4px solid ${pal.acc}"></div>
        <div style="position:absolute;right:0;top:0;width:160px;height:160px;border-right:4px solid ${pal.acc};border-top:4px solid ${pal.acc}"></div>
        <div style="position:absolute;left:0;bottom:0;width:160px;height:160px;border-left:4px solid ${pal.acc};border-bottom:4px solid ${pal.acc}"></div>
        <div style="position:absolute;right:0;bottom:0;width:160px;height:160px;border-right:4px solid ${pal.acc};border-bottom:4px solid ${pal.acc}"></div>
        <div id="${hdrId}" style="position:absolute;left:40px;right:40px;top:110px;text-align:center">
          <div style="font-size:62px;font-weight:500;letter-spacing:-0.035em;color:${pal.ink}">${esc(b.lead)}</div>
          <div class="serif-it txt-acc" style="font-size:74px;margin-top:4px">${esc(b.climax)}</div>
        </div>
        <div id="${grpId}" style="position:absolute;left:50%;top:435px;transform:translateX(-50%);width:780px;height:210px;display:flex;align-items:flex-end;justify-content:center;gap:22px">
          <div style="width:106px;height:118px;filter:blur(4px);opacity:0.8">${bust(pal.acc)}</div>
          <div style="width:136px;height:150px;filter:blur(2px);opacity:0.92">${bust(pal.acc)}</div>
          <div style="position:relative;width:182px;height:200px">
            <div style="position:absolute;left:-8px;top:-8px;width:28px;height:28px;border-left:3.5px solid ${pal.ink};border-top:3.5px solid ${pal.ink}"></div>
            <div style="position:absolute;right:-8px;top:-8px;width:28px;height:28px;border-right:3.5px solid ${pal.ink};border-top:3.5px solid ${pal.ink}"></div>
            <div style="position:absolute;left:-8px;bottom:-8px;width:28px;height:28px;border-left:3.5px solid ${pal.ink};border-bottom:3.5px solid ${pal.ink}"></div>
            <div style="position:absolute;right:-8px;bottom:-8px;width:28px;height:28px;border-right:3.5px solid ${pal.ink};border-bottom:3.5px solid ${pal.ink}"></div>
            ${bust(pal.ink)}
          </div>
          <div style="width:136px;height:150px;filter:blur(2px);opacity:0.92">${bust(pal.acc)}</div>
          <div style="width:106px;height:118px;filter:blur(4px);opacity:0.8">${bust(pal.acc)}</div>
        </div>
        <div id="${ftId}" style="position:absolute;left:70px;right:70px;top:736px;text-align:center;font-size:26px;line-height:1.38;color:${pal.subInk}">${esc(b.microCaption)}</div>
      </div>`;
  };

  const renderRingCounter = (b: ParsedBeatCopy): string => {
    const boxId = uid("rcbox");
    const arcId = uid("rcarc");
    const numId = uid("rcnum");
    const lblId = uid("rclbl");
    const dur = Math.max(0.6, b.endSec - b.startSec - 0.35);
    cmds.push({ op: "blurIn", sel: `#${boxId}`, at: b.startSec + 0.04, dur: 0.46, a: 24, b: 0.86 });
    cmds.push({ op: "draw", sel: `#${arcId}`, at: b.startSec + 0.1, dur, dash: 918 });
    if (b.hasRealNumber) {
      cmds.push({
        op: "counter",
        sel: `#${numId}`,
        at: b.startSec + 0.1,
        dur,
        a: Math.max(1, Math.round(b.metricTargetNum * 0.25)),
        b: b.metricTargetNum,
        suffix: b.metricText.endsWith("%") ? "%" : b.metricText.endsWith("×") ? "×" : "",
      });
    }
    cmds.push({ op: "blurIn", sel: `#${lblId}`, at: b.startSec + 0.26, dur: 0.46, a: 20, b: 0.94 });
    addMotionSfx(b.startSec + 0.12, "counter-tick", "chrono-gear", "SFX_01_08.wav", b.index, 1.9, 0.95);
    return `
      <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:860px;text-align:center">
        <div id="${boxId}" style="position:relative;width:356px;height:356px;margin:0 auto;filter:drop-shadow(0 0 36px ${pal.accSoft})">
          <svg viewBox="0 0 356 356" width="356" height="356" fill="none">
            <circle cx="178" cy="178" r="146" stroke="#E5E7EB" stroke-width="20"/>
            <circle id="${arcId}" cx="178" cy="178" r="146" stroke="${pal.acc}" stroke-width="20" stroke-linecap="round" transform="rotate(-90 178 178)" stroke-dasharray="918" stroke-dashoffset="918"/>
          </svg>
          <div id="${numId}" style="position:absolute;left:50%;top:48%;transform:translate(-50%,-50%);font-size:${b.hasRealNumber ? 90 : 68}px;font-weight:600;letter-spacing:-0.04em;color:${pal.ink}">${esc(b.metricText)}</div>
          <div style="position:absolute;left:50%;top:69%;transform:translateX(-50%);font-size:20px;font-weight:700;letter-spacing:0.08em;color:${pal.acc};text-transform:uppercase">VERIFIED</div>
        </div>
        <div id="${lblId}" style="margin-top:38px;font-size:52px;font-weight:500;letter-spacing:-0.03em;color:${pal.ink}">${esc(b.lead)} <span class="txt-acc">${esc(b.climax)}</span></div>
      </div>`;
  };

  const renderFloatingStudyCards = (b: ParsedBeatCopy): string => {
    const wmId = uid("fwm");
    const hlId = uid("fhl");
    const c1 = uid("fc1");
    const c2 = uid("fc2");
    cmds.push({ op: "blurIn", sel: `#${wmId}`, at: b.startSec, dur: 0.46, a: 16, b: 0.88 });
    cmds.push({ op: "blurIn", sel: `#${hlId}`, at: b.startSec + 0.08, dur: 0.48, a: 22, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${c1}`, at: b.startSec + 0.22, dur: 0.52, a: 32, b: 0.9 });
    cmds.push({ op: "blurIn", sel: `#${c2}`, at: b.startSec + 0.52, dur: 0.52, a: 32, b: 0.9 });
    addMotionSfx(b.startSec + 0.22, "card-pop", "bento-ui", nextPopFile(), b.index, 1.9, 0.95);
    addMotionSfx(b.startSec + 0.52, "card-pop", "paper-slide", nextPopFile(), b.index, 1.8, 0.9);
    return `
      <div id="${c1}" class="white-card" style="position:absolute;left:76px;top:330px;width:540px;padding:30px 32px;border-radius:28px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <span style="font-size:20px;font-weight:700;color:${pal.acc};text-transform:uppercase">BOOK EVIDENCE · ${esc(b.pageLabel)}</span>
          <span style="color:${pal.acc};font-size:19px;font-weight:700">★★★★★</span>
        </div>
        <div style="font-size:23px;line-height:1.42;color:${pal.ink}">“${esc(b.quoteSnippet)}”</div>
      </div>
      <div id="${c2}" class="white-card" style="position:absolute;right:76px;top:1190px;width:500px;padding:28px 30px;border-radius:28px">
        <div style="font-size:19px;font-weight:700;color:${pal.acc};margin-bottom:8px;text-transform:uppercase">KEY FINDING · VERIFIED</div>
        <div style="font-size:24px;font-weight:500;line-height:1.36;color:${pal.ink}">${esc(b.onScreen)} — ${esc(b.clauses[1])}</div>
      </div>
      <svg id="${wmId}" viewBox="0 0 800 320" width="800" height="320" fill="none" aria-hidden="true" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-54%);pointer-events:none">
        <text x="400" y="230" text-anchor="middle" font-size="210" font-weight="700" stroke="${pal.accSoft}" stroke-width="4" fill="none">???</text>
      </svg>
      <div id="${hlId}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:920px;text-align:center;font-size:66px;font-weight:500;letter-spacing:-0.035em;color:${pal.ink}">
        ${esc(b.lead)} <span class="txt-acc">${esc(b.climax)}</span>
      </div>`;
  };

  const renderHexagonTriad = (b: ParsedBeatCopy, triadTitles: [string, string, string]): string => {
    const h1 = uid("hx1");
    const h2 = uid("hx2");
    const h3 = uid("hx3");
    const l1 = uid("hl1");
    const l2 = uid("hl2");
    const l3 = uid("hl3");
    const step = Math.min(0.5, Math.max(0.34, (b.endSec - b.startSec) * 0.22));
    cmds.push({ op: "blurIn", sel: `#${h1}`, at: b.startSec + 0.06, dur: 0.45, a: 24, b: 0.78 });
    cmds.push({ op: "blurIn", sel: `#${l1}`, at: b.startSec + 0.18, dur: 0.38, a: 12, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${h2}`, at: b.startSec + step, dur: 0.45, a: 24, b: 0.78 });
    cmds.push({ op: "blurIn", sel: `#${l2}`, at: b.startSec + step + 0.14, dur: 0.38, a: 12, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${h3}`, at: b.startSec + step * 2, dur: 0.45, a: 24, b: 0.78 });
    cmds.push({ op: "blurIn", sel: `#${l3}`, at: b.startSec + step * 2 + 0.14, dur: 0.38, a: 12, b: 0.94 });
    addMotionSfx(b.startSec + 0.08, "card-pop", "vector-pop", "SFX_01_09.wav", b.index, 1.9, 0.95);
    addMotionSfx(b.startSec + step, "ui-click", "bento-ui", "SFX_01_05.wav", b.index, 1.75, 0.9);
    const hexSvg = (num: string) => `
      <svg viewBox="0 0 250 284" width="250" height="284" fill="none">
        <polygon points="125,10 238,75 238,209 125,274 12,209 12,75" fill="${pal.acc}"/>
        <polyline points="88,31 125,10 162,31" stroke="${pal.ink}" stroke-width="6" stroke-linecap="round"/>
        <polyline points="12,170 12,209 46,229" stroke="${pal.ink}" stroke-width="6" stroke-linecap="round"/>
        <polyline points="238,170 238,209 204,229" stroke="${pal.ink}" stroke-width="6" stroke-linecap="round"/>
        <circle cx="125" cy="142" r="56" stroke="#FFFFFF" stroke-width="3.5"/>
        <text x="125" y="158" text-anchor="middle" fill="#FFFFFF" font-size="44" font-weight="700">${num}</text>
      </svg>`;
    return `
      <svg viewBox="0 0 1080 1920" width="1080" height="1920" fill="none" style="position:absolute;inset:0">
        <polyline points="365,650 365,575 280,520" stroke="${pal.ink}" stroke-width="3"/>
        <polyline points="715,650 715,575 800,520" stroke="${pal.ink}" stroke-width="3"/>
        <polyline points="540,1235 540,1315 615,1365" stroke="${pal.ink}" stroke-width="3"/>
      </svg>
      <div id="${h1}" style="position:absolute;left:240px;top:640px">${hexSvg("01")}</div>
      <div id="${h2}" style="position:absolute;left:590px;top:640px">${hexSvg("02")}</div>
      <div id="${h3}" style="position:absolute;left:415px;top:952px">${hexSvg("03")}</div>
      <div id="${l1}" style="position:absolute;left:76px;top:464px;font-size:34px;font-weight:500;color:${pal.ink}">${esc(triadTitles[0])}</div>
      <div id="${l2}" style="position:absolute;right:76px;top:464px;font-size:34px;font-weight:500;color:${pal.ink}">${esc(triadTitles[1])}</div>
      <div id="${l3}" style="position:absolute;left:430px;top:1376px;font-size:34px;font-weight:600;color:${pal.acc}">${esc(triadTitles[2])} ✓</div>`;
  };

  const renderTodoStrikethrough = (b: ParsedBeatCopy): string => {
    const cardId = uid("tdc");
    const s1 = uid("tds1");
    const s2 = uid("tds2");
    const s3 = uid("tds3");
    const capId = uid("tdcap");
    cmds.push({ op: "blurIn", sel: `#${cardId}`, at: b.startSec + 0.04, dur: 0.48, a: 30, b: 0.92 });
    cmds.push({ op: "scaleX", sel: `#${s1}`, at: b.startSec + 0.34, dur: 0.34 });
    cmds.push({ op: "scaleX", sel: `#${s2}`, at: b.startSec + 0.62, dur: 0.34 });
    cmds.push({ op: "scaleX", sel: `#${s3}`, at: b.startSec + 0.90, dur: 0.34 });
    cmds.push({ op: "blurIn", sel: `#${capId}`, at: b.startSec + 0.24, dur: 0.46, a: 20, b: 0.95 });
    addMotionSfx(b.startSec + 0.34, "marker-swish", "paper-slide", "SFX_01_01.wav", b.index, 2.0, 1.0);
    addMotionSfx(b.startSec + 0.64, "marker-swish", "whip-accent", nextSwishFile(), b.index, 1.85, 0.9);
    return `
      <div class="white-card" id="${cardId}" style="position:absolute;left:90px;top:460px;width:900px;padding:42px 46px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:26px">
          <span style="font-size:28px;font-weight:600;color:${pal.ink}">Priority Filter · ${esc(b.pageLabel)}</span>
          <span style="background:${pal.accSoft};color:${pal.acc};padding:8px 20px;border-radius:999px;font-size:20px;font-weight:700">CUT NOISE</span>
        </div>
        <div style="position:relative;display:flex;align-items:center;gap:20px;padding:22px 12px;border-bottom:1.5px solid #F1F5F9;font-size:32px;color:#475569"><span style="width:36px;height:36px;border-radius:10px;border:2.5px solid #CBD5E1;flex-shrink:0"></span><span>${esc(clipWords(b.clauses[1], "Habitual assumption", 34))}</span><div id="${s1}" style="position:absolute;left:64px;right:24px;top:52%;height:5px;background:${pal.acc};border-radius:4px;transform-origin:left center;transform:scaleX(0)"></div></div>
        <div style="position:relative;display:flex;align-items:center;gap:20px;padding:22px 12px;border-bottom:1.5px solid #F1F5F9;font-size:32px;color:#475569"><span style="width:36px;height:36px;border-radius:10px;border:2.5px solid #CBD5E1;flex-shrink:0"></span><span>${esc(clipWords(b.clauses[2], "Scattered effort", 34))}</span><div id="${s2}" style="position:absolute;left:64px;right:24px;top:52%;height:5px;background:${pal.acc};border-radius:4px;transform-origin:left center;transform:scaleX(0)"></div></div>
        <div style="position:relative;display:flex;align-items:center;gap:20px;padding:22px 12px;border-bottom:1.5px solid #F1F5F9;font-size:32px;color:#475569"><span style="width:36px;height:36px;border-radius:10px;border:2.5px solid #CBD5E1;flex-shrink:0"></span><span>${esc(clipWords(b.clauses[3], "Passive repetition", 34))}</span><div id="${s3}" style="position:absolute;left:64px;right:24px;top:52%;height:5px;background:${pal.acc};border-radius:4px;transform-origin:left center;transform:scaleX(0)"></div></div>
        <div style="display:flex;align-items:center;gap:20px;padding:24px 12px;font-size:34px;font-weight:600;color:${pal.acc}"><span style="width:36px;height:36px;border-radius:10px;background:${pal.acc};color:#FFF;display:inline-flex;align-items:center;justify-content:center;font-size:21px;font-weight:700;flex-shrink:0">✓</span><span>${esc(b.onScreen)}</span></div>
      </div>
      <div id="${capId}" style="position:absolute;left:90px;right:90px;top:1310px;text-align:center;font-size:48px;font-weight:500;color:${pal.ink}">${esc(b.lead)} <span class="serif-it txt-acc" style="font-size:64px">${esc(b.climax)}</span></div>`;
  };

  const renderCascadingModals = (b: ParsedBeatCopy, triadTitles: [string, string, string]): string => {
    const m1 = uid("cm1");
    const m2 = uid("cm2");
    const m3 = uid("cm3");
    const ft = uid("cmf");
    cmds.push({ op: "blurIn", sel: `#${m1}`, at: b.startSec + 0.04, dur: 0.44, a: 28, b: 0.92 });
    cmds.push({ op: "blurIn", sel: `#${m2}`, at: b.startSec + 0.38, dur: 0.44, a: 32, b: 0.92 });
    cmds.push({ op: "blurIn", sel: `#${m3}`, at: b.startSec + 0.72, dur: 0.46, a: 36, b: 0.92 });
    cmds.push({ op: "blurIn", sel: `#${ft}`, at: b.startSec + 0.28, dur: 0.46, a: 20, b: 0.95 });
    addMotionSfx(b.startSec + 0.38, "card-pop", "bento-ui", "SFX_01_05.wav", b.index, 1.85, 0.9);
    addMotionSfx(b.startSec + 0.72, "card-pop", "bento-ui", "SFX_01_03.wav", b.index, 1.9, 0.95);
    const dots = (active: boolean) =>
      `<div style="display:flex;gap:10px;margin-bottom:16px"><span style="width:14px;height:14px;border-radius:50%;background:${active ? pal.acc : "#E2E8F0"}"></span><span style="width:14px;height:14px;border-radius:50%;background:#E2E8F0"></span><span style="width:14px;height:14px;border-radius:50%;background:#E2E8F0"></span></div>`;
    return `
      <div id="${m1}" class="white-card" style="position:absolute;left:110px;top:410px;width:740px;padding:32px 38px;opacity:0.86">
        ${dots(false)}
        <div style="font-size:21px;font-weight:700;color:${pal.acc};letter-spacing:0.06em">STEP 01 · TRIGGER</div>
        <div style="font-size:36px;font-weight:600;color:${pal.ink};margin-top:6px">${esc(triadTitles[0])}</div>
        <div style="font-size:23px;color:#64748B;margin-top:6px">${esc(b.clauses[1])}</div>
      </div>
      <div id="${m2}" class="white-card" style="position:absolute;left:170px;top:645px;width:740px;padding:32px 38px;opacity:0.93">
        ${dots(false)}
        <div style="font-size:21px;font-weight:700;color:${pal.acc};letter-spacing:0.06em">STEP 02 · CHAIN</div>
        <div style="font-size:36px;font-weight:600;color:${pal.ink};margin-top:6px">${esc(triadTitles[1])}</div>
        <div style="font-size:23px;color:#64748B;margin-top:6px">${esc(b.clauses[2])}</div>
      </div>
      <div id="${m3}" class="white-card" style="position:absolute;left:230px;top:880px;width:740px;padding:32px 38px;border:2.5px solid ${pal.acc}">
        ${dots(true)}
        <div style="font-size:21px;font-weight:700;color:${pal.acc};letter-spacing:0.06em">${esc(b.pageLabel.toUpperCase())} · OUTCOME</div>
        <div style="font-size:36px;font-weight:600;color:${pal.ink};margin-top:6px">${esc(triadTitles[2])} ✓</div>
        <div style="font-size:23px;color:#64748B;margin-top:6px">${esc(b.microCaption)}</div>
      </div>
      <div id="${ft}" style="position:absolute;left:90px;right:90px;top:1295px;text-align:center;font-size:50px;font-weight:500;color:${pal.ink}">${esc(b.lead)} <span class="txt-acc">${esc(b.climax)}</span></div>`;
  };

  const renderDualCapacityVessels = (b: ParsedBeatCopy, prevTitle: string): string => {
    const leftId = uid("vsl");
    const rightId = uid("vsr");
    const fillId = uid("vsf");
    const capId = uid("vscap");
    cmds.push({ op: "blurIn", sel: `#${leftId}`, at: b.startSec + 0.05, dur: 0.48, a: 28, b: 0.92 });
    cmds.push({ op: "blurIn", sel: `#${rightId}`, at: b.startSec + 0.34, dur: 0.5, a: 28, b: 0.92 });
    cmds.push({ op: "scaleY", sel: `#${fillId}`, at: b.startSec + 0.52, dur: 0.72 });
    cmds.push({ op: "blurIn", sel: `#${capId}`, at: b.startSec + 0.62, dur: 0.46, a: 20, b: 0.95 });
    addMotionSfx(b.startSec + 0.08, "card-pop", "bento-ui", nextPopFile(), b.index, 1.85, 0.9);
    addMotionSfx(b.startSec + 0.52, "counter-tick", "vector-pop", "SFX_01_09.wav", b.index, 1.9, 0.95);
    return `
      <div style="position:absolute;left:90px;top:420px;width:900px;height:750px;display:flex;align-items:flex-end;justify-content:center;gap:84px">
        <div id="${leftId}" style="width:310px;text-align:center">
          <div style="width:310px;height:520px;border-radius:36px;border:2.5px solid #E2E8F0;padding:18px;display:flex;flex-direction:column;justify-content:flex-end;gap:12px;background:#FFF">
            <div style="height:78px;border-radius:18px;background:#E2E8F0;display:flex;align-items:center;justify-content:center;font-size:22px;color:#475569">${esc(clipWords(b.clauses[1], "Noise", 18))}</div>
            <div style="height:78px;border-radius:18px;background:#E2E8F0;display:flex;align-items:center;justify-content:center;font-size:22px;color:#475569">${esc(clipWords(b.clauses[2], "Friction", 18))}</div>
            <div style="height:78px;border-radius:18px;background:#E2E8F0;display:flex;align-items:center;justify-content:center;font-size:22px;color:#475569">${esc(clipWords(b.clauses[3], "Zero margin", 18))}</div>
          </div>
          <div style="margin-top:22px;font-size:30px;color:#64748B">${esc(prevTitle)}</div>
        </div>
        <div id="${rightId}" style="width:310px;text-align:center">
          <div style="width:310px;height:520px;border-radius:36px;border:3px solid ${pal.acc};padding:18px;display:flex;flex-direction:column;justify-content:flex-end;background:#FFF;box-shadow:0 24px 60px ${pal.accSoft}">
            <div id="${fillId}" style="height:370px;border-radius:22px;background:${pal.acc};color:#FFFFFF;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px;transform-origin:bottom center;transform:scaleY(0.08)">
              <div style="font-size:58px;font-weight:700">${esc(b.metricText)}</div>
              <div style="font-size:25px;font-weight:600;margin-top:10px;text-align:center">${esc(b.onScreen)}</div>
            </div>
          </div>
          <div style="margin-top:22px;font-size:30px;font-weight:600;color:${pal.acc}">${esc(b.climax)} ✓</div>
        </div>
      </div>
      <div id="${capId}" class="serif-it" style="position:absolute;left:90px;right:90px;top:1285px;text-align:center;font-size:62px;color:${pal.ink}">${esc(b.lead)} <span class="txt-acc">${esc(b.climax)}</span></div>`;
  };

  const renderQuoteTactileKeycap = (b: ParsedBeatCopy): string => {
    const wmId = uid("kwm");
    const qId = uid("kqc");
    const kBox = uid("kkb");
    const kFace = uid("kkf");
    const cap = uid("kkc");
    cmds.push({ op: "blurIn", sel: `#${wmId}`, at: b.startSec, dur: 0.46, a: 16, b: 0.9 });
    cmds.push({ op: "blurIn", sel: `#${qId}`, at: b.startSec + 0.08, dur: 0.48, a: 26, b: 0.92 });
    cmds.push({ op: "blurIn", sel: `#${kBox}`, at: b.startSec + 0.34, dur: 0.48, a: 34, b: 0.88 });
    cmds.push({ op: "keyTap", sel: `#${kFace}`, at: b.startSec + 0.68, dur: 0.14 });
    cmds.push({ op: "blurIn", sel: `#${cap}`, at: b.startSec + 0.46, dur: 0.46, a: 20, b: 0.95 });
    addMotionSfx(b.startSec + 0.68, "ui-click", "archival-shutter", "SFX_01_07.wav", b.index, 1.95, 1.0);
    const shortAction = clipWords(b.onScreen, "Act Now", 18);
    return `
      <div id="${wmId}" style="position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);font-size:240px;font-weight:700;color:transparent;-webkit-text-stroke:3.5px ${pal.accSoft};pointer-events:none">${esc(b.pageLabel.replace(/\s+/g, ""))}</div>
      <div id="${qId}" class="white-card" style="position:absolute;left:130px;top:360px;width:820px;padding:34px 40px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <span style="font-size:21px;font-weight:700;color:${pal.acc}">${esc(clipWords(bookClean, "BOOK", 32).toUpperCase())} · ${esc(b.pageLabel.toUpperCase())}</span>
          <span style="color:${pal.acc};font-size:20px;font-weight:700">★★★★★</span>
        </div>
        <div style="font-size:26px;line-height:1.42;color:#1E293B">“${esc(b.quoteSnippet)}”</div>
      </div>
      <div id="${kBox}" style="position:absolute;left:50%;top:980px;transform:translate(-50%,-50%);width:460px;height:205px;border-radius:40px;background:#E2E8F0;padding-bottom:18px;box-shadow:0 30px 60px ${pal.accSoft}">
        <div id="${kFace}" style="width:100%;height:100%;border-radius:36px;background:#FFFFFF;border:3px solid ${pal.acc};display:flex;align-items:center;justify-content:center;gap:16px;font-size:44px;font-weight:600;letter-spacing:-0.025em;color:${pal.acc}">
          <span>${esc(shortAction)}</span><span>✓</span>
        </div>
      </div>
      <div id="${cap}" style="position:absolute;left:90px;right:90px;top:1225px;text-align:center;font-size:52px;font-weight:500;color:${pal.ink}">${esc(b.lead)} — <span class="txt-acc" style="font-weight:600">${esc(b.climax)}</span></div>`;
  };

  const renderXrayMythLens = (b: ParsedBeatCopy, prevTitle: string): string => {
    const mythId = uid("xrm");
    const lensId = uid("xrl");
    cmds.push({ op: "blurIn", sel: `#${mythId}`, at: b.startSec + 0.05, dur: 0.45, a: -20, b: 0.94 });
    cmds.push({ op: "blurIn", sel: `#${lensId}`, at: b.startSec + 0.36, dur: 0.54, a: 34, b: 0.88 });
    addMotionSfx(b.startSec + 0.36, "shutter-snap", "archival-shutter", "SFX_01_06.wav", b.index, 1.95, 1.0);
    return `
      <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:920px;text-align:center">
        <div id="${mythId}" style="display:inline-block;padding:18px 42px;border-radius:999px;border:2px dashed #CBD5E1;color:#64748B;font-size:33px;margin-bottom:36px">Common assumption: “${esc(prevTitle)}”</div>
        <div id="${lensId}" style="width:800px;margin:0 auto;padding:50px 46px;border:3px solid ${pal.acc};border-radius:40px;background:#FFFFFF;box-shadow:0 28px 64px ${pal.accSoft}">
          <div style="font-size:22px;font-weight:700;letter-spacing:0.1em;color:${pal.acc};text-transform:uppercase">BOOK FINDING · ${esc(b.pageLabel)}</div>
          <div style="font-size:66px;font-weight:600;letter-spacing:-0.035em;color:${pal.ink};margin-top:12px">${esc(b.onScreen)}</div>
          <div style="font-size:29px;color:#4B5563;margin-top:16px;line-height:1.38">${esc(b.microCaption)}</div>
        </div>
      </div>`;
  };

  const renderDiamond3Triad = (b: ParsedBeatCopy, triadTitles: [string, string, string]): string => {
    const d1 = uid("dm1");
    const d2 = uid("dm2");
    const d3 = uid("dm3");
    const l1 = uid("dl1");
    const l2 = uid("dl2");
    const l3 = uid("dl3");
    const ln1 = uid("dln1");
    const ln2 = uid("dln2");
    const ln3 = uid("dln3");
    const step = Math.min(0.52, Math.max(0.32, (b.endSec - b.startSec) * 0.22));
    cmds.push({ op: "blurIn", sel: `#${d1}`, at: b.startSec + 0.05, dur: 0.44, a: 20, b: 0.78 });
    cmds.push({ op: "draw", sel: `#${ln1}`, at: b.startSec + 0.2, dur: 0.34, dash: 220 });
    cmds.push({ op: "blurIn", sel: `#${l1}`, at: b.startSec + 0.26, dur: 0.36, a: 12, b: 0.95 });
    cmds.push({ op: "blurIn", sel: `#${d2}`, at: b.startSec + step, dur: 0.44, a: 20, b: 0.78 });
    cmds.push({ op: "draw", sel: `#${ln2}`, at: b.startSec + step + 0.16, dur: 0.34, dash: 220 });
    cmds.push({ op: "blurIn", sel: `#${l2}`, at: b.startSec + step + 0.22, dur: 0.36, a: 12, b: 0.95 });
    cmds.push({ op: "blurIn", sel: `#${d3}`, at: b.startSec + step * 2, dur: 0.44, a: 20, b: 0.78 });
    cmds.push({ op: "draw", sel: `#${ln3}`, at: b.startSec + step * 2 + 0.16, dur: 0.34, dash: 220 });
    cmds.push({ op: "blurIn", sel: `#${l3}`, at: b.startSec + step * 2 + 0.22, dur: 0.36, a: 12, b: 0.95 });
    addMotionSfx(b.startSec + 0.08, "ui-click", "vector-pop", "SFX_01_09.wav", b.index, 1.85, 0.95);
    addMotionSfx(b.startSec + step * 2, "card-pop", "vector-pop", "SFX_01_03.wav", b.index, 1.9, 0.95);

    const diaStyle = `position:absolute;width:194px;height:194px;background:${pal.acc};border-radius:36px;transform:rotate(45deg);box-shadow:0 22px 48px ${pal.accSoft};display:flex;align-items:center;justify-content:center`;
    return `
      <svg viewBox="0 0 1080 1920" width="1080" height="1920" fill="none" style="position:absolute;inset:0">
        <polyline id="${ln1}" points="288,1160 288,1255 370,1300" stroke="${pal.ink}" stroke-width="3.2" stroke-dasharray="220" stroke-dashoffset="220"/>
        <polyline id="${ln2}" points="540,700 540,610 450,560" stroke="${pal.ink}" stroke-width="3.2" stroke-dasharray="220" stroke-dashoffset="220"/>
        <polyline id="${ln3}" points="792,490 792,400 710,350" stroke="${pal.ink}" stroke-width="3.2" stroke-dasharray="220" stroke-dashoffset="220"/>
      </svg>
      <div id="${d1}" style="${diaStyle};left:190px;top:940px"><div style="transform:rotate(-45deg);color:#FFF;text-align:center"><div style="font-size:46px;font-weight:700">01</div><div style="font-size:19px;font-weight:600">STEP</div></div></div>
      <div id="${d2}" style="${diaStyle};left:442px;top:730px"><div style="transform:rotate(-45deg);color:#FFF;text-align:center"><div style="font-size:46px;font-weight:700">02</div><div style="font-size:19px;font-weight:600">SHIFT</div></div></div>
      <div id="${d3}" style="${diaStyle};left:694px;top:520px;border:4px solid ${pal.ink}"><div style="transform:rotate(-45deg);color:#FFF;text-align:center"><div style="font-size:46px;font-weight:700">03</div><div style="font-size:19px;font-weight:600">PEAK</div></div></div>
      <div id="${l1}" style="position:absolute;left:386px;top:1280px;font-size:35px;font-weight:500;color:${pal.ink}">${esc(triadTitles[0])}</div>
      <div id="${l2}" style="position:absolute;left:130px;top:522px;font-size:35px;font-weight:500;color:${pal.ink}">${esc(triadTitles[1])}</div>
      <div id="${l3}" style="position:absolute;left:420px;top:314px;font-size:35px;font-weight:600;color:${pal.ink}">${esc(triadTitles[2])} ✓</div>`;
  };

  const renderMind3RaySplitter = (b: ParsedBeatCopy, triadTitles: [string, string, string]): string => {
    const cardId = uid("msc");
    const ftId = uid("msf");
    cmds.push({ op: "blurIn", sel: `#${cardId}`, at: b.startSec + 0.05, dur: 0.48, a: 28, b: 0.92 });
    cmds.push({ op: "blurIn", sel: `#${ftId}`, at: b.startSec + 0.34, dur: 0.46, a: 20, b: 0.95 });
    addMotionSfx(b.startSec + 0.1, "card-pop", "bento-ui", nextPopFile(), b.index, 1.85, 0.9);
    return `
      <div id="${cardId}" class="white-card" style="position:absolute;left:80px;top:465px;width:920px;padding:44px">
        <div style="display:flex;justify-content:space-between;font-size:21px;font-weight:700;color:#64748B;margin-bottom:20px">
          <span>ATTENTION SPLIT · ${esc(b.pageLabel.toUpperCase())}</span><span style="color:${pal.acc}">${esc(b.onScreen.toUpperCase())}</span>
        </div>
        <svg viewBox="0 0 830 480" width="830" height="480" fill="none">
          <circle cx="92" cy="240" r="48" fill="${pal.ink}"/>
          <text x="92" y="248" text-anchor="middle" fill="#FFF" font-size="22" font-weight="700">MIND</text>
          <path d="M 140 226 C 280 180, 380 86, 518 86" stroke="#94A3B8" stroke-width="5" stroke-dasharray="14 12"/>
          <path d="M 140 240 L 518 240" stroke="#94A3B8" stroke-width="5" stroke-dasharray="14 12"/>
          <path d="M 140 254 C 280 300, 380 394, 518 394" stroke="${pal.acc}" stroke-width="5.5" stroke-dasharray="14 12"/>
          <rect x="528" y="52" width="288" height="68" rx="34" stroke="#CBD5E1" stroke-width="2.5"/>
          <text x="672" y="94" text-anchor="middle" fill="#64748B" font-size="${triadTitles[0].length > 19 ? 19 : 22}" font-weight="600">${esc(triadTitles[0])}</text>
          <rect x="528" y="206" width="288" height="68" rx="34" stroke="#CBD5E1" stroke-width="2.5"/>
          <text x="672" y="248" text-anchor="middle" fill="#64748B" font-size="${triadTitles[1].length > 19 ? 19 : 22}" font-weight="600">${esc(triadTitles[1])}</text>
          <rect x="528" y="360" width="288" height="68" rx="34" stroke="${pal.acc}" stroke-width="3"/>
          <text x="672" y="402" text-anchor="middle" fill="${pal.acc}" font-size="${triadTitles[2].length > 17 ? 19 : 22}" font-weight="700">${esc(triadTitles[2])} ✓</text>
        </svg>
      </div>
      <div id="${ftId}" style="position:absolute;left:90px;right:90px;top:1240px;text-align:center;font-size:52px;font-weight:500;color:${pal.ink}">${esc(b.lead)} <span class="txt-acc">${esc(b.climax)}</span></div>`;
  };

  const renderOpticalLaserLens = (b: ParsedBeatCopy): string => {
    const cardId = uid("lns");
    const rIn = uid("lri");
    const rOut = uid("lro");
    const ftId = uid("lnf");
    cmds.push({ op: "blurIn", sel: `#${cardId}`, at: b.startSec + 0.04, dur: 0.48, a: 28, b: 0.92 });
    cmds.push({ op: "draw", sel: `#${rIn}`, at: b.startSec + 0.18, dur: 0.62, dash: 1100 });
    cmds.push({ op: "draw", sel: `#${rOut}`, at: b.startSec + 0.52, dur: 0.68, dash: 1000 });
    cmds.push({ op: "blurIn", sel: `#${ftId}`, at: b.startSec + 0.35, dur: 0.48, a: 20, b: 0.95 });
    addMotionSfx(b.startSec + 0.18, "ui-click", "neuro-circuit", "SFX_01_05.wav", b.index, 1.8, 0.9);
    addMotionSfx(b.startSec + 0.54, "scene-whoosh", "neuro-circuit", "SFX_01_04.wav", b.index, 1.95, 1.0);
    return `
      <div class="white-card" id="${cardId}" style="position:absolute;left:80px;top:450px;width:920px;padding:44px;border:2.5px solid ${pal.acc}">
        <div style="display:flex;justify-content:space-between;font-size:22px;font-weight:700;color:${pal.acc};margin-bottom:20px">
          <span>CONVERGING FOCUS · ${esc(b.pageLabel)}</span><span>${esc(b.onScreen.toUpperCase())} ✓</span>
        </div>
        <svg viewBox="0 0 830 460" width="830" height="460" fill="none">
          <path id="${rIn}" d="M 36 116 L 380 116 M 36 230 L 380 230 M 36 344 L 380 344" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1100" stroke-dashoffset="1100"/>
          <path d="M 390 56 C 446 146, 446 314, 390 404 C 334 314, 334 146, 390 56 Z" fill="${pal.accSoft}" stroke="${pal.acc}" stroke-width="5"/>
          <path id="${rOut}" d="M 404 122 L 694 230 M 418 230 L 694 230 M 404 338 L 694 230" stroke="${pal.acc}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1000" stroke-dashoffset="1000"/>
          <circle cx="694" cy="230" r="32" fill="${pal.acc}"/><circle cx="694" cy="230" r="11" fill="#FFFFFF"/>
        </svg>
      </div>
      <div id="${ftId}" style="position:absolute;left:80px;right:80px;top:1230px;text-align:center;font-size:52px;font-weight:500;color:${pal.ink}">${esc(b.lead)} <span class="serif-it txt-acc" style="font-size:68px">${esc(b.climax)}</span></div>`;
  };

  const renderQuoteWavePills = (b: ParsedBeatCopy, triadTitles: [string, string, string]): string => {
    const cId = uid("qwc");
    const wvId = uid("qww");
    const p1 = uid("qwp1");
    const p2 = uid("qwp2");
    const p3 = uid("qwp3");
    const p4 = uid("qwp4");
    cmds.push({ op: "blurIn", sel: `#${cId}`, at: b.startSec + 0.04, dur: 0.48, a: 28, b: 0.92 });
    cmds.push({ op: "draw", sel: `#${wvId}`, at: b.startSec + 0.24, dur: 0.9, dash: 1000 });
    const span = Math.max(1.0, b.endSec - b.startSec - 0.65);
    [p1, p2, p3, p4].forEach((pid, pi) => {
      cmds.push({ op: "blurIn", sel: `#${pid}`, at: b.startSec + 0.34 + pi * (span / 4), dur: 0.42, a: 22, b: 0.88 });
    });
    addMotionSfx(b.startSec + 0.34, "card-pop", "bento-ui", "SFX_01_03.wav", b.index, 1.85, 0.9);
    addMotionSfx(b.startSec + 0.34 + span * 0.5, "ui-click", "bento-ui", "SFX_01_05.wav", b.index, 1.75, 0.88);
    return `
      <div id="${cId}" class="white-card" style="position:absolute;left:90px;top:340px;width:900px;padding:34px 40px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
          <span style="font-size:20px;font-weight:700;color:${pal.acc}">${esc(clipWords(bookClean, "BOOK", 32).toUpperCase())} · ${esc(b.pageLabel.toUpperCase())}</span>
          <span style="color:${pal.acc};font-size:20px;font-weight:700">★★★★★</span>
        </div>
        <div style="font-size:26px;line-height:1.42;color:#1E293B">“${esc(b.quoteSnippet)}”</div>
        <svg viewBox="0 0 800 96" width="800" height="96" fill="none" style="margin-top:18px">
          <path id="${wvId}" d="M 10 50 Q 90 46, 170 50 T 330 50 L 410 14 L 460 84 L 510 12 L 560 82 L 610 48 L 790 48" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1000" stroke-dashoffset="1000"/>
        </svg>
      </div>
      <div style="position:absolute;left:90px;top:880px;width:900px;display:flex;flex-direction:column;gap:24px">
        <div style="display:flex;gap:22px">
          <div class="k-pill k-pill-acc" id="${p1}">${esc(b.onScreen)}</div>
          <div class="k-pill k-pill-out" id="${p2}">${esc(triadTitles[0])}</div>
        </div>
        <div style="display:flex;gap:22px;justify-content:flex-end">
          <div class="k-pill k-pill-out" id="${p3}">${esc(triadTitles[1])}</div>
          <div class="k-pill k-pill-acc" id="${p4}">${esc(triadTitles[2])} ✓</div>
        </div>
      </div>`;
  };

  // =========================================================================
  // 4 AUTHENTIC WHITE KINETIC HOOK OPENERS (`ref-white-kinetic` + `kinetic-1..3`)
  // =========================================================================

  const renderWhiteKineticHook = (b: ParsedBeatCopy): { html: string; id: string } => {
    addMotionSfx(0.05, "hook-hit", "cinema-deep", "whoosh-cinematic-161021.mp3", 0, 2.05, 1.0);

    // Match the model's signature hook style with deterministic variety
    const modelDefaultHook: Record<ReelModelId, number> = {
      "kinetic-emerald": 0,
      "kinetic-cobalt": 1,
      "kinetic-coral": 2,
      "kinetic-violet": 3,
      "kinetic-obsidian": 0,
    };
    const hookVariant = (modelDefaultHook[input.model] + (epSeed % 2)) % 4;

    if (hookVariant === 1) {
      // `kinetic-1` Strikeout Hook + Crosshairs
      const ctl = uid("hctl");
      const cbr = uid("hcbr");
      const topId = uid("htop");
      const sbar = uid("hsbr");
      const subId = uid("hsub");
      cmds.push({ op: "blurIn", sel: `#${ctl}`, at: 0.04, dur: 0.45, a: -16, b: 0.88 });
      cmds.push({ op: "blurIn", sel: `#${cbr}`, at: 0.08, dur: 0.45, a: 16, b: 0.88 });
      cmds.push({ op: "blurIn", sel: `#${topId}`, at: 0.04, dur: 0.48, a: 22, b: 1.18 });
      cmds.push({ op: "scaleX", sel: `#${sbar}`, at: 0.56, dur: 0.4 });
      cmds.push({ op: "blurIn", sel: `#${subId}`, at: 0.38, dur: 0.48, a: 20, b: 0.94 });
      addMotionSfx(0.56, "marker-swish", "paper-slide", "SFX_01_01.wav", 0, 1.95, 1.0);
      return {
        id: "hook-strikeout",
        html: `
          <div id="${ctl}" style="position:absolute;left:86px;top:160px;width:90px;height:90px;border-left:3.5px solid ${pal.acc};border-top:3.5px solid ${pal.acc}"></div>
          <div id="${cbr}" style="position:absolute;right:86px;bottom:160px;width:90px;height:90px;border-right:3.5px solid ${pal.acc};border-bottom:3.5px solid ${pal.acc}"></div>
          <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:940px;text-align:center">
            <div id="${topId}" style="font-size:70px;font-weight:600;letter-spacing:-0.038em;line-height:1.1;color:${pal.ink}">
              <span style="position:relative;display:inline-block;padding:0 8px">${esc(b.lead)}<span id="${sbar}" style="position:absolute;left:0;top:54%;width:100%;height:8px;border-radius:6px;background:${pal.acc};transform-origin:left center;transform:scaleX(0)"></span></span>
            </div>
            <div id="${subId}" class="serif-it txt-acc" style="font-size:88px;margin-top:16px;line-height:1.05">${esc(b.climax)}</div>
            <div style="margin-top:28px;font-size:27px;color:${pal.subInk};line-height:1.4">${esc(b.microCaption)}</div>
          </div>`,
      };
    }

    if (hookVariant === 2) {
      // `kinetic-2` Pulse Counter / Page Badge + Flatline ECG Card
      const numId = uid("hnum");
      const cardId = uid("hecg");
      const waveId = uid("hwav");
      const ftId = uid("hft");
      cmds.push({ op: "blurIn", sel: `#${numId}`, at: 0.04, dur: 0.45, a: 22, b: 0.9 });
      cmds.push({ op: "blurIn", sel: `#${cardId}`, at: 0.22, dur: 0.48, a: 28, b: 0.92 });
      cmds.push({ op: "draw", sel: `#${waveId}`, at: 0.34, dur: 1.1, dash: 900 });
      cmds.push({ op: "blurIn", sel: `#${ftId}`, at: 0.42, dur: 0.48, a: 20, b: 0.95 });
      if (b.hasRealNumber) {
        cmds.push({
          op: "counter",
          sel: `#${numId}`,
          at: 0.1,
          dur: Math.max(0.8, b.endSec - b.startSec - 0.5),
          a: Math.max(1, Math.round(b.metricTargetNum * 0.3)),
          b: b.metricTargetNum,
          suffix: b.metricText.endsWith("%") ? "%" : b.metricText.endsWith("×") ? "×" : "",
        });
      }
      addMotionSfx(0.35, "counter-tick", "chrono-gear", "SFX_01_08.wav", 0, 1.9, 0.95);
      return {
        id: "hook-pulse-ecg",
        html: `
          <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:900px;text-align:center">
            <div id="${numId}" style="font-size:108px;font-weight:600;letter-spacing:-0.045em;color:${pal.ink}">${esc(b.metricText)}</div>
            <div style="font-size:26px;font-weight:600;letter-spacing:0.08em;color:#6B7280;margin-bottom:34px">${esc(b.onScreen.toUpperCase())}</div>
            <div id="${cardId}" class="white-card" style="width:820px;margin:0 auto;padding:32px 36px">
              <div style="display:flex;justify-content:space-between;font-size:21px;font-weight:700;margin-bottom:14px">
                <span>COGNITIVE SIGNAL</span><span style="color:${pal.acc}">${esc(b.pageLabel.toUpperCase())}</span>
              </div>
              <svg viewBox="0 0 740 120" width="740" height="120" fill="none">
                <path id="${waveId}" d="M 10 64 L 180 64 L 210 22 L 242 102 L 272 64 L 730 64" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="900" stroke-dashoffset="900"/>
              </svg>
            </div>
            <div id="${ftId}" style="margin-top:36px;font-size:54px;font-weight:500;letter-spacing:-0.03em;color:${pal.ink}">${esc(b.lead)} <span class="serif-it txt-acc" style="font-size:72px">${esc(b.climax)}</span></div>
          </div>`,
      };
    }

    if (hookVariant === 3) {
      // `kinetic-3` Ghost-Stamp Echo Hook
      const ghId = uid("hgh");
      const cpId = uid("hcp");
      cmds.push({ op: "blurIn", sel: `#${ghId}`, at: 0.04, dur: 0.5, a: -24, b: 1.26 });
      cmds.push({ op: "blurIn", sel: `#${cpId}`, at: 0.34, dur: 0.5, a: 24, b: 0.94 });
      addMotionSfx(0.14, "card-pop", "dossier-stamp", "SFX_01_02.wav", 0, 1.9, 0.95);
      const stampTxt = b.hasRealNumber ? b.metricText : b.pageLabel;
      return {
        id: "hook-ghost-echo",
        html: `
          <div id="${ghId}" style="position:absolute;left:50%;top:36%;transform:translate(-50%,-50%);width:820px;height:250px">
            <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin-left:-68px;margin-top:-24px;font-size:168px;font-weight:700;letter-spacing:-0.05em;color:${pal.accSoft};filter:blur(4px);white-space:nowrap">${esc(stampTxt)}</div>
            <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin-left:68px;margin-top:22px;font-size:168px;font-weight:700;letter-spacing:-0.05em;color:${pal.accSoft};filter:blur(2px);white-space:nowrap">${esc(stampTxt)}</div>
            <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:168px;font-weight:700;letter-spacing:-0.05em;color:${pal.ink};white-space:nowrap">${esc(stampTxt)}</div>
          </div>
          <div id="${cpId}" style="position:absolute;left:50%;top:58%;transform:translateX(-50%);width:900px;text-align:center">
            <div style="font-size:58px;font-weight:500;letter-spacing:-0.035em;color:${pal.ink}">${esc(b.lead)}</div>
            <div class="serif-it txt-acc" style="font-size:86px;margin-top:8px">${esc(b.climax)}</div>
            <div style="margin-top:24px;font-size:26px;color:${pal.subInk};line-height:1.38">${esc(b.microCaption)}</div>
          </div>`,
      };
    }

    // `ref-white-kinetic` Scene 1: Scale-Down Sans + Italic Serif Hook + Corner Rings
    const hBox = uid("hk");
    const hSub = uid("hks");
    cmds.push({ op: "blurIn", sel: `#${hBox}`, at: 0.04, dur: 0.5, a: 24, b: 1.24 });
    cmds.push({ op: "blurIn", sel: `#${hSub}`, at: 0.38, dur: 0.5, a: 22, b: 0.94 });
    addMotionSfx(0.38, "ui-click", "bento-ui", "SFX_01_05.wav", 0, 1.85, 0.95);
    return {
      id: "hook-scale-serif",
      html: `
        <div style="position:absolute;left:-160px;top:-150px;width:430px;height:430px;border-radius:50%;border:2.2px solid ${pal.acc};opacity:0.5"></div>
        <div style="position:absolute;left:820px;top:1620px;width:420px;height:420px;border-radius:50%;border:2.2px solid ${pal.acc};opacity:0.5"></div>
        <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:920px;text-align:center">
          <div id="${hBox}" style="font-size:76px;font-weight:600;letter-spacing:-0.04em;line-height:1.08;color:${pal.ink}">${esc(b.lead)}</div>
          <div id="${hSub}" class="serif-it txt-acc" style="font-size:90px;line-height:1.04;margin-top:16px">${esc(b.climax)}</div>
          <div style="margin-top:30px;font-size:26px;color:${pal.subInk};line-height:1.4">${esc(b.microCaption)}</div>
        </div>`,
    };
  };

  const renderHorizontalPanClimax = (
    b: ParsedBeatCopy,
    highlightShape: "oval" | "underline" | "box",
  ): string => {
    const trackId = uid("ptrk");
    const leadId = uid("pld");
    const focId = uid("pfoc");
    const strokeId = uid("pstr");
    const panAt = b.midSec;
    cmds.push({ op: "blurIn", sel: `#${leadId}`, at: b.startSec + 0.04, dur: 0.42, a: 18, b: 0.95 });
    cmds.push({ op: "panTrack", sel: `#${trackId}`, at: panAt, dur: 0.62, a: 250, b: -225 });
    cmds.push({ op: "blurIn", sel: `#${focId}`, at: panAt + 0.08, dur: 0.46, a: 0, b: 0.94 });
    cmds.push({ op: "draw", sel: `#${strokeId}`, at: panAt + 0.2, dur: 0.72, dash: 1860 });
    addMotionSfx(panAt, "scene-whoosh", "cinema-deep", "14 Quick Swing.wav", b.index, 2.0, 1.0);
    addMotionSfx(panAt + 0.24, "marker-swish", "paper-slide", "SFX_01_01.wav", b.index, 1.9, 0.95);

    const svgHighlight =
      highlightShape === "underline"
        ? `<svg viewBox="0 0 620 44" width="620" height="44" fill="none" style="position:absolute;left:16px;bottom:-8px;overflow:visible"><path id="${strokeId}" d="M 8 24 C 170 8, 420 10, 604 22 C 440 34, 210 36, 64 34" stroke="${pal.acc}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1860" stroke-dashoffset="1860"/></svg>`
        : highlightShape === "box"
          ? `<svg viewBox="0 0 700 170" width="700" height="170" fill="none" style="position:absolute;left:-16px;top:-12px;width:calc(100% + 32px);height:calc(100% + 24px);overflow:visible"><path id="${strokeId}" d="M 20 22 L 680 18 L 684 150 L 16 152 L 20 22" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1860" stroke-dashoffset="1860"/></svg>`
          : `<svg viewBox="0 0 820 184" width="820" height="184" fill="none" style="position:absolute;left:-18px;top:-16px;width:calc(100% + 36px);height:calc(100% + 32px);overflow:visible"><path id="${strokeId}" d="M 34 94 C 30 28, 224 12, 414 14 C 618 16, 792 38, 788 94 C 784 150, 598 170, 402 168 C 198 166, 26 140, 52 78" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1860" stroke-dashoffset="1860"/></svg>`;

    return `
      <div id="${trackId}" style="position:absolute;left:540px;top:960px;display:flex;align-items:center;gap:28px;white-space:nowrap">
        <span id="${leadId}" style="font-size:52px;font-weight:500;letter-spacing:-0.03em;color:#6B7280">${esc(b.lead)}</span>
        <span id="${focId}" style="position:relative;display:inline-flex;align-items:center;padding:22px 58px">
          <span style="font-size:72px;font-weight:600;letter-spacing:-0.038em;color:${pal.ink}">${esc(clipWords(b.climax, "Act today.", 24))}</span>
          ${svgHighlight}
        </span>
      </div>`;
  };

  // =========================================================================
  // PURE APPROVED STORY WIDGET POOL (ONLY 4 WHITE KINETIC VIDEOS + 3 SCREENSHOTS!)
  // =========================================================================

  const STORY_WIDGETS: StoryWidgetSpec[] = [
    {
      id: "archival-page-scan",
      family: "archival",
      keywords: /\b(page|passage|book|subject|dodge|experiment|substituted|proves|psychology|found|observed)\b/i,
      preferredModels: ["kinetic-cobalt", "kinetic-emerald", "kinetic-coral", "kinetic-violet"],
      render: (b) => renderArchivalPageScan(b),
    },
    {
      id: "stage-3-stack",
      family: "stage",
      keywords: /\b(trap|process|processes|routine|stage|step|three|sequence|priority|accuracy|information)\b/i,
      preferredModels: ["kinetic-cobalt", "kinetic-emerald", "kinetic-violet"],
      render: (b, _p, triad) => renderStage3Stack(b, triad),
    },
    {
      id: "spectrum-slider-dual",
      family: "spectrum",
      keywords: /\b(contrast|intensity|degree|neutral|raw|balance|scale|versus|more|less|lock|accuracy|perks)\b/i,
      preferredModels: ["kinetic-cobalt", "kinetic-coral", "kinetic-emerald"],
      render: (b, prev) => renderSpectrumSliderDual(b, prev),
    },
    {
      id: "watch-arc",
      family: "chrono",
      keywords: /\b(time|hour|minute|second|day|fast|slow|speed|delay|wait|schedule|clock|moment|immediately)\b/i,
      preferredModels: ["kinetic-emerald"],
      render: (b) => renderWatchArc(b),
    },
    {
      id: "viewfinder-silhouettes",
      family: "diagram",
      keywords: /\b(people|person|man|woman|crowd|student|child|children|observers|genius|watch|who)\b/i,
      preferredModels: ["kinetic-emerald", "kinetic-violet"],
      render: (b) => renderViewfinderSilhouettes(b),
    },
    {
      id: "ring-counter",
      family: "radial",
      keywords: /\b(\d+|percent|span|multiply|half|double|score|rate|swiftness|count)\b/i,
      preferredModels: ["kinetic-emerald", "kinetic-coral"],
      render: (b) => renderRingCounter(b),
    },
    {
      id: "floating-study-cards",
      family: "cards",
      keywords: /\b(study|trial|doubt|hesitation|evidence|tested|research|quote)\b/i,
      preferredModels: ["kinetic-emerald", "kinetic-coral"],
      render: (b) => renderFloatingStudyCards(b),
    },
    {
      id: "hexagon-triad",
      family: "diagram",
      keywords: /\b(triad|types|senses|parts|pillars|rules|group|combine|motive|force)\b/i,
      preferredModels: ["kinetic-emerald"],
      render: (b, _p, triad) => renderHexagonTriad(b, triad),
    },
    {
      id: "todo-strikethrough",
      family: "list",
      keywords: /\b(stop|fail|wrong|mistake|cannot|can't|never|waste|cut|remove|list|noise)\b/i,
      preferredModels: ["kinetic-cobalt"],
      render: (b) => renderTodoStrikethrough(b),
    },
    {
      id: "cascading-modals",
      family: "cards",
      keywords: /\b(meeting|calendar|spawn|breed|another|repeat|chain|bounce|switch)\b/i,
      preferredModels: ["kinetic-cobalt"],
      render: (b, _p, triad) => renderCascadingModals(b, triad),
    },
    {
      id: "dual-capacity-vessels",
      family: "contrast",
      keywords: /\b(capacity|space|pack|gap|instead|compare|difference|halves|split|equal)\b/i,
      preferredModels: ["kinetic-cobalt", "kinetic-coral"],
      render: (b, prev) => renderDualCapacityVessels(b, prev),
    },
    {
      id: "quote-tactile-keycap",
      family: "cards",
      keywords: /\b(delete|act|action|concrete|today|habitual|obligation|principle|protect)\b/i,
      preferredModels: ["kinetic-cobalt"],
      render: (b) => renderQuoteTactileKeycap(b),
    },
    {
      id: "xray-myth-lens",
      family: "contrast",
      keywords: /\b(myth|illusion|dissatisfier|actually|real|truth|hidden|secret|believes)\b/i,
      preferredModels: ["kinetic-coral"],
      render: (b, prev) => renderXrayMythLens(b, prev),
    },
    {
      id: "diamond-3-triad",
      family: "diagram",
      keywords: /\b(growth|challenge|achievement|win|peak|reach|climb|pivot|strategy)\b/i,
      preferredModels: ["kinetic-coral"],
      render: (b, _p, triad) => renderDiamond3Triad(b, triad),
    },
    {
      id: "mind-3-ray-splitter",
      family: "diagram",
      keywords: /\b(divided|distract|pulled|scatter|confuse|fuse|similar|interference|glitch)\b/i,
      preferredModels: ["kinetic-violet"],
      render: (b, _p, triad) => renderMind3RaySplitter(b, triad),
    },
    {
      id: "optical-laser-lens",
      family: "diagram",
      keywords: /\b(focus|attention|concentrat|visual|eye|see|sight|gaze|color|clarity|sharp|unwavering)\b/i,
      preferredModels: ["kinetic-violet", "kinetic-cobalt"],
      render: (b) => renderOpticalLaserLens(b),
    },
    {
      id: "quote-wave-pills",
      family: "list",
      keywords: /\b(memory|impression|voice|sound|echo|deep|reproduce|remember|story)\b/i,
      preferredModels: ["kinetic-violet", "kinetic-emerald"],
      render: (b, _p, triad) => renderQuoteWavePills(b, triad),
    },
  ];

  const usedWidgetIds = new Set<string>();
  const widgetSequence: string[] = [];
  let prevFamily: WidgetFamily | null = null;
  const sceneBlocksHtml: string[] = [];

  parsedBeats.forEach((b, idx) => {
    const scId = `sc-${idx}`;
    const camId = `cam-${idx}`;
    const isFirst = idx === 0;
    const isLast = idx === parsedBeats.length - 1 && parsedBeats.length >= 3;
    const nextStart =
      idx < parsedBeats.length - 1
        ? parsedBeats[idx + 1].startSec
        : +(audioOffset + input.totalDuration + 0.35).toFixed(3);

    sceneWindows.push({
      id: scId,
      start: isFirst ? 0 : b.startSec,
      end: nextStart,
      camId,
      exitAt: Math.max(b.startSec + 0.5, nextStart - 0.26),
    });

    if (!isFirst) {
      addMotionSfx(
        Math.max(0.28, b.startSec - 0.05),
        "scene-whoosh",
        "whip-accent",
        nextWhooshFile(),
        idx,
        1.85,
        0.9,
      );
    }

    const prevTitle = idx > 0 ? parsedBeats[idx - 1].onScreen : parsedBeats[0].onScreen;
    const nextCand =
      idx + 1 < parsedBeats.length - 1 ? parsedBeats[idx + 1].onScreen : "Verified Principle";
    const triadTitles: [string, string, string] =
      idx >= 2 && idx === parsedBeats.length - 2
        ? [parsedBeats[idx - 2].onScreen, parsedBeats[idx - 1].onScreen, b.onScreen]
        : [prevTitle, b.onScreen, nextCand !== b.onScreen ? nextCand : "Verified Principle"];

    let inner = "";
    if (isFirst) {
      const hk = renderWhiteKineticHook(b);
      inner = hk.html;
      widgetSequence.push(hk.id);
    } else if (isLast) {
      const shapeMap: Record<ReelModelId, "oval" | "underline" | "box"> = {
        "kinetic-emerald": "oval",
        "kinetic-cobalt": "underline",
        "kinetic-coral": "box",
        "kinetic-violet": "oval",
        "kinetic-obsidian": "oval",
      };
      const shape = shapeMap[input.model];
      inner = renderHorizontalPanClimax(b, shape);
      widgetSequence.push(`climax-pan-${shape}`);
    } else {
      // Guarantee Screenshot 1 (`archival-page-scan`) once per episode when real page scan exists!
      const hasRealScan = Boolean(input.pageAssets?.has(b.beat.sourcePage));
      if (idx === 1 && hasRealScan && !usedWidgetIds.has("archival-page-scan")) {
        usedWidgetIds.add("archival-page-scan");
        prevFamily = "archival";
        widgetSequence.push("archival-page-scan");
        inner = renderArchivalPageScan(b);
      } else {
        const beatText = `${b.voiceover} ${b.onScreen} ${b.clauses.join(" ")}`;
        const available = STORY_WIDGETS.filter(
          (w) =>
            !usedWidgetIds.has(w.id) &&
            (w.id !== "archival-page-scan" || hasRealScan),
        );
        const pool = available.length > 0 ? available : STORY_WIDGETS;

        let bestWidget = pool[0];
        let bestScore = -999;

        for (const w of pool) {
          let score = 0;
          const matches = beatText.match(new RegExp(w.keywords.source, "gi"));
          if (matches && matches.length > 0) {
            score += 4.5 + Math.min(4.0, (matches.length - 1) * 1.5);
          }
          if (w.preferredModels.includes(input.model)) {
            score += 2.2;
          }
          // Boost the user's attached screenshot cards (`stage-3-stack`, `spectrum-slider-dual`)
          if (w.id === "stage-3-stack" || w.id === "spectrum-slider-dual") {
            score += 2.0;
          }
          if (prevFamily && w.family === prevFamily) {
            score -= 5.0;
          }
          const jitter = (hashSeed(`${epSeed}::beat-${idx}::${w.id}`) % 1000) / 1000;
          score += jitter * 2.2;

          if (score > bestScore) {
            bestScore = score;
            bestWidget = w;
          }
        }

        usedWidgetIds.add(bestWidget.id);
        prevFamily = bestWidget.family;
        widgetSequence.push(bestWidget.id);
        inner = bestWidget.render(b, prevTitle, triadTitles);
      }
    }

    sceneBlocksHtml.push(`<div class="pm-scene" id="${scId}"><div class="pm-cam" id="${camId}">${inner}</div></div>`);
  });

  // Minimalist White Studio Sign-Off (`OUTRO_TAIL` — matches `ref-white-kinetic` & `kinetic-1..3`)
  const outroStart = Math.min(durationSec - 0.6, +(audioOffset + input.totalDuration + 0.35).toFixed(3));
  const outroLockId = uid("outlk");
  sceneWindows.push({
    id: "sc-outro",
    start: outroStart,
    end: durationSec,
    camId: "cam-outro",
    exitAt: durationSec + 5,
  });
  cmds.push({ op: "blurIn", sel: `#${outroLockId}`, at: outroStart, dur: 0.48, a: 20, b: 0.9 });
  addMotionSfx(outroStart, "payoff-riser", "cinema-deep", "SFX_01_07.wav", parsedBeats.length, 1.8, 0.9);

  const bylineCite = input.author ? `${bookClean} · ${input.author}` : bookClean;
  const lastPage = parsedBeats[parsedBeats.length - 1]?.pageLabel.toLowerCase() ?? "p. 1";

  sceneBlocksHtml.push(`
    <div class="pm-scene" id="sc-outro">
      <div class="pm-cam" id="cam-outro">
        <div id="${outroLockId}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:860px;text-align:center">
          <svg width="108" height="108" viewBox="0 0 120 120" fill="none" style="margin:0 auto 16px">
            <rect x="20" y="20" width="80" height="80" rx="22" stroke="${pal.ink}" stroke-width="8"/>
            <path d="M42 62 L56 76 L82 44" stroke="${pal.acc}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          <div style="font-size:44px;font-weight:600;letter-spacing:-0.03em;color:${pal.ink}">BookReel</div>
          <div style="font-size:22px;color:#6B7280;margin-top:8px">${esc(clipWords(bylineCite, "BookReel", 52))} · ${esc(lastPage)}</div>
        </div>
      </div>
    </div>`);

  return finalizeProMotionHtml({
    input,
    pal,
    durationSec,
    audioOffset,
    fps,
    sceneBlocksHtml,
    sceneWindows,
    cmds,
    rawSfxQueue,
    widgetSequence,
  });
}

function finalizeProMotionHtml(opts: {
  input: ProMotionBuildInput;
  pal: ApprovedModelPalette;
  durationSec: number;
  audioOffset: number;
  fps: number;
  sceneBlocksHtml: string[];
  sceneWindows: Array<{ id: string; start: number; end: number; camId: string; exitAt: number }>;
  cmds: RuntimeCmd[];
  rawSfxQueue: ProMotionSfxMoment[];
  widgetSequence: string[];
}): ProMotionBuildOutput {
  const { input, pal, durationSec, audioOffset, fps, sceneBlocksHtml, sceneWindows, cmds, rawSfxQueue, widgetSequence } =
    opts;

  rawSfxQueue.sort((a, b) => a.timeSec - b.timeSec);
  const sfxMoments: ProMotionSfxMoment[] = [];
  for (const cand of rawSfxQueue) {
    if (cand.timeSec > durationSec - 0.16) continue;
    const prev = sfxMoments[sfxMoments.length - 1];
    if (prev && cand.timeSec - prev.timeSec < 2.6) continue;
    sfxMoments.push(cand);
  }

  const musicHtml = input.music
    ? `<audio id="music" src="assets/music.wav" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="10" data-volume="0.15"></audio>`
    : "";
  const sfxHtml = input.sfx
    ? `<audio id="sfx" src="assets/sfx.wav" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="15" data-volume="1"></audio>`
    : "";

  const backdropHtml = pal.dark
    ? `
      <div style="position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(to right, rgba(148,163,184,0.07) 1px, transparent 1px),linear-gradient(to bottom, rgba(148,163,184,0.07) 1px, transparent 1px);background-size:64px 64px"></div>
      <div id="bokeh-tl" style="position:absolute;left:-180px;top:-150px;width:680px;height:680px;border-radius:50%;pointer-events:none;background:radial-gradient(circle, rgba(34,211,238,0.18) 0%, transparent 70%)"></div>
      <div id="bokeh-br" style="position:absolute;right:-180px;bottom:-150px;width:700px;height:700px;border-radius:50%;pointer-events:none;background:radial-gradient(circle, rgba(34,211,238,0.15) 0%, transparent 70%)"></div>`
    : `
      <div style="position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(to right, rgba(15,23,42,0.036) 1px, transparent 1px),linear-gradient(to bottom, rgba(15,23,42,0.036) 1px, transparent 1px);background-size:64px 64px"></div>
      <div class="bokeh-layer">
        <div class="bokeh-ring bokeh-tl" id="bokeh-tl"></div>
        <div class="bokeh-ring bokeh-br" id="bokeh-br"></div>
      </div>`;

  const runtimeDataJson = JSON.stringify({
    duration: durationSec,
    windows: sceneWindows,
    cmds,
  }).replace(/<\//g, "<\\/");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<title>${esc(input.pkg.title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    width: 1080px; height: 1920px;
    background: ${pal.bg};
    color: ${pal.ink};
    font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    -webkit-font-smoothing: antialiased;
    overflow: hidden;
  }
  .stage { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${pal.bg}; }
  .clip { position: absolute; inset: 0; }
  .pm-scene { position: absolute; inset: 0; opacity: 0; visibility: hidden; pointer-events: none; }
  .pm-cam { position: absolute; inset: 0; transform-origin: 50% 50%; }
  .serif-it { font-family: "Instrument Serif", Georgia, "Times New Roman", serif; font-style: italic; font-weight: 400; }
  .txt-acc { color: ${pal.acc}; }
  .white-card {
    background: ${pal.dark ? "#0F172A" : "#FFFFFF"};
    border: 1.5px solid ${pal.dark ? "rgba(56,189,248,0.22)" : "#E5E7EB"};
    border-radius: 30px;
    box-shadow: ${pal.dark ? "0 28px 64px rgba(0,0,0,0.55)" : "0 24px 56px rgba(11,13,14,0.07), 0 4px 14px rgba(11,13,14,0.03)"};
  }
  .k-pill {
    display: inline-flex; align-items: center; justify-content: center;
    height: 94px; padding: 0 42px; border-radius: 999px;
    font-size: 35px; font-weight: 500; letter-spacing: -0.025em; white-space: nowrap;
  }
  .k-pill-acc { background: ${pal.acc}; color: ${pal.onAcc}; font-weight: 600; box-shadow: 0 14px 34px ${pal.accSoft}; }
  .k-pill-out { background: ${pal.dark ? "rgba(255,255,255,0.06)" : "#FFFFFF"}; color: ${pal.ink}; border: 2.5px solid ${pal.ink}; }

  .bokeh-layer { position: absolute; inset: 0; pointer-events: none; }
  .bokeh-ring { position: absolute; border-radius: 50%; border: 46px solid ${pal.accSoft}; filter: blur(28px); }
  .bokeh-tl { width: 540px; height: 540px; left: -170px; top: -130px; }
  .bokeh-br { width: 500px; height: 500px; left: 730px; top: 1500px; }

  .top-pill {
    position: absolute; left: 50%; top: 148px; transform: translateX(-50%);
    height: 50px; padding: 0 28px; border-radius: 999px;
    background: ${pal.dark ? "rgba(15,23,42,0.92)" : "#FFFFFF"};
    border: 1.5px solid ${pal.dark ? "rgba(56,189,248,0.28)" : "#E5E7EB"};
    box-shadow: ${pal.dark ? "0 14px 34px rgba(0,0,0,0.45)" : "0 12px 30px rgba(15,23,42,0.06)"};
    display: inline-flex; align-items: center; gap: 12px;
    font-size: 17px; font-weight: 800; letter-spacing: 0.12em;
    color: ${pal.ink}; white-space: nowrap; z-index: 6;
  }
  .top-dot {
    width: 10px; height: 10px; border-radius: 50%;
    background: ${pal.acc}; box-shadow: 0 0 12px ${pal.acc};
  }

  .type-stage {
    position: absolute; left: 84px; width: 912px; bottom: 210px;
    display: flex; flex-wrap: wrap; align-content: flex-start; justify-content: center;
    column-gap: 15px; row-gap: 14px; z-index: 6;
    text-align: center; font-weight: 800; letter-spacing: -0.028em; line-height: 1.22;
    color: ${pal.ink};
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
    background: ${pal.acc};
    transform-origin: left center; transform: scaleX(0); z-index: 0;
  }
  .kw-em-txt {
    position: relative; z-index: 1; font-weight: 800; color: ${pal.onAcc};
  }
</style>
</head>
<body>
<div id="root" class="stage stage-${esc(input.model)}" data-composition-id="main" data-start="0" data-width="1080" data-height="1920" data-duration="${durationSec.toFixed(3)}" data-fps="${fps}">
  <div class="clip" id="scene" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="0">
    ${backdropHtml}
    ${sceneBlocksHtml.join("\n")}
    <audio id="voice" src="assets/voice.wav" data-start="${audioOffset.toFixed(3)}" data-duration="${input.totalDuration.toFixed(3)}" data-track-index="20" data-volume="1"></audio>
    ${sfxHtml}
    ${musicHtml}
  </div>
</div>
<script id="pm-data" type="application/json">${runtimeDataJson}</script>
<script>
(function () {
  var d = JSON.parse(document.getElementById("pm-data").textContent);
  var tl = gsap.timeline({ paused: true });

  var btl = document.getElementById("bokeh-tl");
  var bbr = document.getElementById("bokeh-br");
  if (btl) tl.to(btl, { x: 80, y: 60, duration: d.duration, ease: "none" }, 0);
  if (bbr) tl.to(bbr, { x: -80, y: -60, duration: d.duration, ease: "none" }, 0);

  d.windows.forEach(function (w) {
    var sc = document.getElementById(w.id);
    if (!sc) return;
    gsap.set(sc, { autoAlpha: w.start === 0 ? 1 : 0 });
    if (w.start > 0) tl.set(sc, { autoAlpha: 1 }, w.start);
    if (w.end < d.duration) {
      tl.set(sc, { autoAlpha: 0 }, w.end);
      var cam = document.getElementById(w.camId);
      if (cam && w.exitAt < d.duration) {
        tl.to(cam, { autoAlpha: 0, scale: 0.94, filter: "blur(10px)", duration: Math.max(0.18, w.end - w.exitAt), ease: "power2.in" }, w.exitAt);
      }
    }
  });

  d.cmds.forEach(function (c) {
    var el = document.querySelector(c.sel);
    if (!el) return;
    if (c.op === "blurIn") {
      gsap.set(el, { autoAlpha: 0 });
      tl.fromTo(
        el,
        { autoAlpha: 0, y: c.a == null ? 24 : c.a, scale: c.b == null ? 0.94 : c.b, filter: "blur(12px)" },
        { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px)", duration: c.dur, ease: "expo.out", immediateRender: false },
        c.at
      );
    } else if (c.op === "wordIn") {
      gsap.set(el, { autoAlpha: 0, y: 18, scale: 0.9 });
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 18, scale: 0.9 },
        { autoAlpha: 1, y: 0, scale: 1, duration: c.dur, ease: "back.out(1.5)", immediateRender: false },
        c.at
      );
    } else if (c.op === "kwPill") {
      gsap.set(el, { scaleX: 0, transformOrigin: "left center" });
      tl.fromTo(
        el,
        { scaleX: 0 },
        { scaleX: 1, duration: c.dur, ease: "expo.out", immediateRender: false },
        c.at
      );
    } else if (c.op === "draw") {
      gsap.set(el, { strokeDashoffset: c.dash });
      tl.fromTo(el, { strokeDashoffset: c.dash }, { strokeDashoffset: 0, duration: c.dur, ease: "power3.out", immediateRender: false }, c.at);
    } else if (c.op === "scaleX") {
      var sxInit = { scaleX: 0 };
      if (c.svgOrigin) sxInit.svgOrigin = c.svgOrigin;
      else sxInit.transformOrigin = "left center";
      gsap.set(el, sxInit);
      tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: c.dur, ease: "expo.out", immediateRender: false }, c.at);
    } else if (c.op === "scaleY") {
      gsap.set(el, { scaleY: 0.08 });
      tl.fromTo(el, { scaleY: 0.08 }, { scaleY: 1, duration: c.dur, ease: "expo.out", immediateRender: false }, c.at);
    } else if (c.op === "rotate") {
      var rInit = { rotation: c.a || 0 };
      if (c.svgOrigin) rInit.svgOrigin = c.svgOrigin;
      gsap.set(el, rInit);
      tl.fromTo(el, { rotation: c.a || 0 }, { rotation: c.b || 45, duration: c.dur, ease: "power1.inOut", immediateRender: false }, c.at);
    } else if (c.op === "slideX") {
      gsap.set(el, { x: c.a || -240 });
      tl.fromTo(el, { x: c.a || -240 }, { x: c.b || 240, duration: c.dur, ease: "power2.inOut", immediateRender: false }, c.at);
    } else if (c.op === "panTrack") {
      gsap.set(el, { xPercent: -50, yPercent: -50, x: c.a || 240 });
      tl.fromTo(el, { xPercent: -50, yPercent: -50, x: c.a || 240 }, { xPercent: -50, yPercent: -50, x: c.b || -220, duration: c.dur, ease: "expo.inOut", immediateRender: false }, c.at);
    } else if (c.op === "keyTap") {
      tl.fromTo(el, { y: 0 }, { y: 14, duration: c.dur, yoyo: true, repeat: 1, ease: "power2.inOut", immediateRender: false }, c.at);
    } else if (c.op === "pageZoom") {
      tl.fromTo(el, { scale: 1 }, { scale: 1.045, duration: c.dur, ease: "sine.inOut", immediateRender: false }, c.at);
    } else if (c.op === "counter") {
      var startVal = c.a || 0;
      var endVal = c.b || 100;
      var sfx = c.suffix || "";
      var pfx = c.prefix || "";
      tl.fromTo({}, {}, {
        duration: c.dur,
        ease: "none",
        immediateRender: false,
        onUpdate: function () {
          var p = Math.max(0, Math.min(1, (tl.time() - c.at) / c.dur));
          var v = Math.round(startVal + (endVal - startVal) * (1 - Math.pow(1 - p, 3)));
          el.textContent = pfx + v + sfx;
        }
      }, c.at);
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

  return { html, durationSec, sfxMoments, widgetSequence };
}
