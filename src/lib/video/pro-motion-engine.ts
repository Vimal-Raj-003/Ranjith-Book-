/**
 * Unified `@between_pages` Clean Kinetic + 3D Book Zoom + Bespoke Reference Compositor (`pro-motion-engine.ts`).
 *
 * Unites:
 *   1. Approved Clean Studio Kinetic & V4 Frosted Glass Aesthetic (`#FFFFFF` Clean Emerald/Cobalt/Coral/Violet,
 *      `#070D1F` Obsidian Frosted Glass, plus all 11 BookReel Theme Worlds, soft bokeh aura, box-free kinetic hooks
 *      with viewfinder corners & strikeout/accent choreography, horizontal camera-pan + hand-drawn brush climax).
 *   2. Approved 4 Cinematic 3D ShotCraft Book-Reference Zoom Effects on COMPULSORY 2–3 non-adjacent center beats:
 *      - `book-3d-lifted-cutout`  (3D lifted paragraph cutout off darkened tilted page + live word highlighter)
 *      - `book-3d-optical-loupe`  (3D stacked floating book + focus reading band + paper light sheen)
 *      - `book-3d-dolly-rack`     (ShotCraft 3D rack-focus blur-to-sharp camera dolly + glowing margin reading cursor)
 *      - `book-3d-evidence-spread`(Investigative full-page minimap + live-drawn leader callout line + zoomed live highlight)
 *   3. `bespoke-scene-director.ts` — 100% Bespoke Per-Beat Generative SVG + Kinetic UI + GSAP Reference Animations
 *      built specifically for each spoken sentence (ZERO V1 wireframe 3D heads, ZERO repeated 10-template shuffling!).
 *   4. Signature `@between_pages` Book Intro Masthead & Follow Sign-Off + Multi-Layer Studio Foley SFX.
 */
import type { Beat, ContentPackage } from "../content/schema";
import type { SfxRole } from "../media/sfx-library";
import type { SfxKind } from "../media/sfx-synth";
import type { BeatAudio } from "../media/tts";
import type { TimedWord } from "../media/word-timing";
import type { BespokeBeatScene } from "./bespoke-scene-director";
import type { FourStyleBeatAsset } from "./four-style-visual-engine";
import {
  buildDeterministicBeatSpec,
  renderHighTechPureCodeScene,
  selectSemanticModuleForBeat,
  type HighTechBeatSpec,
  type HighTechModuleKind,
} from "./hightech-scene-engine";
import type { RealBookPageAsset } from "./kinetic-100-engine";
import type { ReelModelId } from "./reel-models";
import type { Scene, SceneIcon } from "./scenes/types";
import type { SweepStep } from "./sweep";
import type { EnrichedBeatVisual } from "./word-visuals";

export interface ProMotionBuildInput {
  model: ReelModelId;
  theme?: string | null;
  scenes?: Scene[];
  sweeps?: SweepStep[][];
  enrichedVisuals?: Map<number, EnrichedBeatVisual>;
  bespokeScenes?: Map<number, BespokeBeatScene>;
  fourStyleVisuals?: Map<number, FourStyleBeatAsset>;
  highTechScenes?: Map<number, HighTechBeatSpec>;
  excludeThemes?: string[];
  channelHandle?: string | null;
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
  resolvedTheme?: string;
  bookBeatIndices?: number[];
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

type MotionProfile = "spring" | "slide" | "editorial" | "optical" | "cyber";

interface RuntimeCmd {
  op:
    | "blurIn"
    | "draw"
    | "drawSvgPaths"
    | "drawAuto"
    | "scaleX"
    | "scaleY"
    | "slideX"
    | "moveXY"
    | "whipX"
    | "rotate"
    | "fadeDim"
    | "pop"
    | "keyTap"
    | "panTrack"
    | "counter"
    | "wordIn"
    | "kwPill"
    | "subChunk"
    | "wordFocus"
    | "kwTxtFlip"
    | "book3dTilt"
    | "rackFocus"
    | "liftCutout"
    | "sheenSweep"
    | "pageCam"
    | "kenBurns"
    | "cutoutSlap";
  sel: string;
  at: number;
  dur: number;
  a?: number;
  b?: number;
  c?: number;
  d?: number;
  dash?: number;
  suffix?: string;
  prefix?: string;
  svgOrigin?: string;
}

export interface ThemeWorldPalette {
  id: string;
  bg: string;
  bgCss: string;
  patternKind: "ruled-paper" | "editorial-columns" | "blueprint-grid" | "spotlight-cone" | "cyber-grid" | "clean-dots";
  ink: string;
  subInk: string;
  mutedInk: string;
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  surface2: string;
  border2: string;
  acc: string;
  acc2: string;
  accSoft: string;
  onAcc: string;
  hlFill: string;
  hlStroke: string;
  dark: boolean;
}

const THEME_WORLDS: Readonly<Record<string, ThemeWorldPalette>> = {
  marginalia: {
    id: "marginalia",
    bg: "#F5EEE0",
    bgCss: "radial-gradient(circle at 50% 38%, #FBF7EE 0%, #F3EAD8 62%, #E8DCC4 100%)",
    patternKind: "ruled-paper",
    ink: "#1C1714",
    subInk: "#574C43",
    mutedInk: "#7C6F64",
    cardBg: "rgba(255, 252, 245, 0.94)",
    cardBorder: "rgba(120, 83, 42, 0.24)",
    cardShadow: "0 26px 60px rgba(44, 29, 14, 0.12), 0 4px 14px rgba(44, 29, 14, 0.05)",
    surface2: "#EFE5D2",
    border2: "rgba(120, 83, 42, 0.22)",
    acc: "#C25E00",
    acc2: "#991B1B",
    accSoft: "rgba(194, 94, 0, 0.16)",
    onAcc: "#FFFFFF",
    hlFill: "#F59E0B",
    hlStroke: "#B45309",
    dark: false,
  },
  editorial: {
    id: "editorial",
    bg: "#FAF6F0",
    bgCss: "linear-gradient(180deg, #FCF9F5 0%, #F6EFE6 58%, #EFE5D8 100%)",
    patternKind: "editorial-columns",
    ink: "#111827",
    subInk: "#3F3F46",
    mutedInk: "#71717A",
    cardBg: "#FFFFFF",
    cardBorder: "rgba(17, 24, 39, 0.14)",
    cardShadow: "0 26px 58px rgba(17, 24, 39, 0.10), 0 4px 12px rgba(17, 24, 39, 0.04)",
    surface2: "#F3EDE4",
    border2: "rgba(17, 24, 39, 0.14)",
    acc: "#E03E24",
    acc2: "#1E293B",
    accSoft: "rgba(224, 62, 36, 0.15)",
    onAcc: "#FFFFFF",
    hlFill: "#FB7185",
    hlStroke: "#E11D48",
    dark: false,
  },
  academia: {
    id: "academia",
    bg: "#071914",
    bgCss: "radial-gradient(circle at 50% 32%, #0F3328 0%, #071B15 58%, #040F0B 100%)",
    patternKind: "editorial-columns",
    ink: "#F2FBF7",
    subInk: "#A7C4B8",
    mutedInk: "#6E9485",
    cardBg: "rgba(13, 38, 30, 0.90)",
    cardBorder: "rgba(234, 179, 8, 0.32)",
    cardShadow: "0 28px 66px rgba(0, 0, 0, 0.56)",
    surface2: "rgba(20, 56, 44, 0.85)",
    border2: "rgba(167, 196, 184, 0.22)",
    acc: "#EAB308",
    acc2: "#10B981",
    accSoft: "rgba(234, 179, 8, 0.18)",
    onAcc: "#071914",
    hlFill: "#FACC15",
    hlStroke: "#CA8A04",
    dark: true,
  },
  spotlight: {
    id: "spotlight",
    bg: "#120A06",
    bgCss: "radial-gradient(ellipse 78% 55% at 50% 14%, rgba(217, 119, 6, 0.30) 0%, #160C07 55%, #090503 100%)",
    patternKind: "spotlight-cone",
    ink: "#FFF8EB",
    subInk: "#D6C3B0",
    mutedInk: "#9C8773",
    cardBg: "rgba(32, 18, 11, 0.90)",
    cardBorder: "rgba(245, 158, 11, 0.34)",
    cardShadow: "0 30px 70px rgba(0, 0, 0, 0.62)",
    surface2: "rgba(50, 28, 17, 0.85)",
    border2: "rgba(245, 158, 11, 0.24)",
    acc: "#F59E0B",
    acc2: "#EA580C",
    accSoft: "rgba(245, 158, 11, 0.20)",
    onAcc: "#180B04",
    hlFill: "#FBBF24",
    hlStroke: "#D97706",
    dark: true,
  },
  blueprint: {
    id: "blueprint",
    bg: "#07162C",
    bgCss: "radial-gradient(circle at 50% 40%, #0E2952 0%, #081832 58%, #040C1B 100%)",
    patternKind: "blueprint-grid",
    ink: "#F0F7FF",
    subInk: "#93B4D8",
    mutedInk: "#6488B0",
    cardBg: "rgba(12, 32, 64, 0.88)",
    cardBorder: "rgba(56, 189, 248, 0.34)",
    cardShadow: "0 28px 66px rgba(0, 0, 0, 0.56)",
    surface2: "rgba(18, 46, 88, 0.85)",
    border2: "rgba(56, 189, 248, 0.24)",
    acc: "#38BDF8",
    acc2: "#3B82F6",
    accSoft: "rgba(56, 189, 248, 0.18)",
    onAcc: "#041226",
    hlFill: "#38BDF8",
    hlStroke: "#0284C7",
    dark: true,
  },
  dossier: {
    id: "dossier",
    bg: "#10131A",
    bgCss: "radial-gradient(circle at 50% 38%, #1C2230 0%, #11151E 60%, #090B10 100%)",
    patternKind: "blueprint-grid",
    ink: "#F8FAFC",
    subInk: "#CBD5E1",
    mutedInk: "#94A3B8",
    cardBg: "rgba(24, 30, 42, 0.92)",
    cardBorder: "rgba(250, 204, 21, 0.32)",
    cardShadow: "0 28px 66px rgba(0, 0, 0, 0.58)",
    surface2: "rgba(36, 44, 60, 0.88)",
    border2: "rgba(148, 163, 184, 0.24)",
    acc: "#FACC15",
    acc2: "#38BDF8",
    accSoft: "rgba(250, 204, 21, 0.18)",
    onAcc: "#111318",
    hlFill: "#FDE047",
    hlStroke: "#CA8A04",
    dark: true,
  },
  storybook: {
    id: "storybook",
    bg: "#ECF4EE",
    bgCss: "radial-gradient(circle at 50% 42%, #F8FCF9 0%, #EAF3EC 65%, #DCEADF 100%)",
    patternKind: "clean-dots",
    ink: "#0F2419",
    subInk: "#365343",
    mutedInk: "#5C7A69",
    cardBg: "#FFFFFF",
    cardBorder: "rgba(5, 150, 105, 0.22)",
    cardShadow: "0 24px 56px rgba(15, 36, 25, 0.08), 0 4px 12px rgba(15, 36, 25, 0.04)",
    surface2: "#E2EFE5",
    border2: "rgba(5, 150, 105, 0.20)",
    acc: "#059669",
    acc2: "#0D9488",
    accSoft: "rgba(5, 150, 105, 0.16)",
    onAcc: "#FFFFFF",
    hlFill: "#34D399",
    hlStroke: "#059669",
    dark: false,
  },
  atelier: {
    id: "atelier",
    bg: "#F4ECE3",
    bgCss: "radial-gradient(circle at 50% 40%, #FCF8F3 0%, #F2E7DB 64%, #E6D6C5 100%)",
    patternKind: "editorial-columns",
    ink: "#23140C",
    subInk: "#5C4033",
    mutedInk: "#856555",
    cardBg: "rgba(255, 251, 247, 0.95)",
    cardBorder: "rgba(194, 65, 12, 0.22)",
    cardShadow: "0 24px 56px rgba(35, 20, 12, 0.09)",
    surface2: "#EADCCF",
    border2: "rgba(194, 65, 12, 0.18)",
    acc: "#C2410C",
    acc2: "#B45309",
    accSoft: "rgba(194, 65, 12, 0.15)",
    onAcc: "#FFFFFF",
    hlFill: "#FB923C",
    hlStroke: "#C2410C",
    dark: false,
  },
  neon: {
    id: "neon",
    bg: "#0E0720",
    bgCss: "radial-gradient(circle at 50% 38%, #25124A 0%, #120926 58%, #070312 100%)",
    patternKind: "cyber-grid",
    ink: "#FAF5FF",
    subInk: "#C4B5FD",
    mutedInk: "#8B7BB8",
    cardBg: "rgba(24, 13, 48, 0.90)",
    cardBorder: "rgba(168, 85, 247, 0.36)",
    cardShadow: "0 28px 66px rgba(0, 0, 0, 0.60)",
    surface2: "rgba(38, 20, 74, 0.85)",
    border2: "rgba(168, 85, 247, 0.25)",
    acc: "#A855F7",
    acc2: "#22D3EE",
    accSoft: "rgba(168, 85, 247, 0.20)",
    onAcc: "#FFFFFF",
    hlFill: "#C084FC",
    hlStroke: "#9333EA",
    dark: true,
  },
  terminal: {
    id: "terminal",
    bg: "#070B14",
    bgCss: "radial-gradient(circle at 50% 40%, #0F1D36 0%, #080E1C 58%, #04070E 100%)",
    patternKind: "cyber-grid",
    ink: "#F8FAFC",
    subInk: "#94A3B8",
    mutedInk: "#64748B",
    cardBg: "#0F172A",
    cardBorder: "rgba(34, 211, 238, 0.30)",
    cardShadow: "0 28px 64px rgba(0, 0, 0, 0.58)",
    surface2: "#1E293B",
    border2: "rgba(148, 163, 184, 0.24)",
    acc: "#22D3EE",
    acc2: "#A855F7",
    accSoft: "rgba(34, 211, 238, 0.18)",
    onAcc: "#041019",
    hlFill: "#38BDF8",
    hlStroke: "#0284C7",
    dark: true,
  },
  quiet: {
    id: "quiet",
    bg: "#FFFFFF",
    bgCss: "radial-gradient(92% 74% at 50% 48%, #FFFFFF 0%, #F7FAFF 100%)",
    patternKind: "clean-dots",
    ink: "#0B0D0E",
    subInk: "#475569",
    mutedInk: "#94A3B8",
    cardBg: "#FFFFFF",
    cardBorder: "#E2E8F0",
    cardShadow: "0 24px 56px rgba(11, 13, 14, 0.07), 0 4px 14px rgba(11, 13, 14, 0.03)",
    surface2: "#F1F5F9",
    border2: "#E2E8F0",
    acc: "#146EF5",
    acc2: "#3B82F6",
    accSoft: "rgba(20, 110, 245, 0.15)",
    onAcc: "#FFFFFF",
    hlFill: "#60A5FA",
    hlStroke: "#146EF5",
    dark: false,
  },
  "clean-emerald": {
    id: "clean-emerald",
    bg: "#FFFFFF",
    bgCss: "radial-gradient(92% 74% at 50% 48%, #FFFFFF 0%, #F6FEF9 100%)",
    patternKind: "clean-dots",
    ink: "#0B0D0E",
    subInk: "#475569",
    mutedInk: "#94A3B8",
    cardBg: "#FFFFFF",
    cardBorder: "#E2E8F0",
    cardShadow: "0 24px 56px rgba(11, 13, 14, 0.07), 0 4px 14px rgba(11, 13, 14, 0.03)",
    surface2: "#ECFDF5",
    border2: "#D1FAE5",
    acc: "#10B981",
    acc2: "#059669",
    accSoft: "rgba(16, 185, 129, 0.16)",
    onAcc: "#FFFFFF",
    hlFill: "#34D399",
    hlStroke: "#059669",
    dark: false,
  },
  "clean-coral": {
    id: "clean-coral",
    bg: "#FFFFFF",
    bgCss: "radial-gradient(92% 74% at 50% 48%, #FFFFFF 0%, #FFF9F7 100%)",
    patternKind: "clean-dots",
    ink: "#0B0D0E",
    subInk: "#475569",
    mutedInk: "#94A3B8",
    cardBg: "#FFFFFF",
    cardBorder: "#E5E7EB",
    cardShadow: "0 24px 56px rgba(11, 13, 14, 0.07), 0 4px 14px rgba(11, 13, 14, 0.03)",
    surface2: "#FFF1EE",
    border2: "#FED7D0",
    acc: "#F04424",
    acc2: "#EA580C",
    accSoft: "rgba(240, 68, 36, 0.15)",
    onAcc: "#FFFFFF",
    hlFill: "#FB923C",
    hlStroke: "#EA580C",
    dark: false,
  },
  "clean-violet": {
    id: "clean-violet",
    bg: "#FFFFFF",
    bgCss: "radial-gradient(92% 74% at 50% 48%, #FFFFFF 0%, #FAF8FF 100%)",
    patternKind: "clean-dots",
    ink: "#0B0D0E",
    subInk: "#475569",
    mutedInk: "#94A3B8",
    cardBg: "#FFFFFF",
    cardBorder: "#E5E7EB",
    cardShadow: "0 24px 56px rgba(11, 13, 14, 0.07), 0 4px 14px rgba(11, 13, 14, 0.03)",
    surface2: "#F5F3FF",
    border2: "#DDD6FE",
    acc: "#6D28D9",
    acc2: "#7C3AED",
    accSoft: "rgba(109, 40, 217, 0.15)",
    onAcc: "#FFFFFF",
    hlFill: "#C4B5FD",
    hlStroke: "#6D28D9",
    dark: false,
  },
  "obsidian-glass": {
    id: "obsidian-glass",
    bg: "#060B19",
    bgCss: "radial-gradient(circle at 50% 42%, #0E1E45 0%, #070D1F 54%, #040711 100%)",
    patternKind: "cyber-grid",
    ink: "#F8FAFC",
    subInk: "#94A3B8",
    mutedInk: "#64748B",
    cardBg: "rgba(15, 27, 56, 0.78)",
    cardBorder: "rgba(56, 189, 248, 0.38)",
    cardShadow: "0 28px 70px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.18)",
    surface2: "rgba(24, 42, 84, 0.72)",
    border2: "rgba(96, 165, 250, 0.26)",
    acc: "#38BDF8",
    acc2: "#A855F7",
    accSoft: "rgba(56, 189, 248, 0.18)",
    onAcc: "#041024",
    hlFill: "#38BDF8",
    hlStroke: "#0284C7",
    dark: true,
  },
};

const THEME_CONTENT_KEYWORDS: ReadonlyArray<{ id: string; re: RegExp }> = [
  { id: "obsidian-glass", re: /\b(brain|neural|pathway|signal|voice|inner|mind|circuit|digital|system|future)\b/i },
  { id: "clean-emerald", re: /\b(habit|action|growth|decision|fast|replace|counter|momentum|win|daily)\b/i },
  { id: "blueprint", re: /\b(math|calculate|structure|logic|method|process|number|digit|architect|rule|spatial)\b/i },
  { id: "clean-coral", re: /\b(trap|mistake|fail|wrong|stop|urgent|excuse|color|bright|warning|cost)\b/i },
  { id: "clean-violet", re: /\b(focus|attention|memory|study|recall|recite|deep|concentrat|mental)\b/i },
  { id: "spotlight", re: /\b(story|stage|emotion|fear|drama|unpleasant|interrupt|intimidat|confidence)\b/i },
  { id: "editorial", re: /\b(truth|myth|cramming|practice|intention|versus|standard|compare)\b/i },
  { id: "dossier", re: /\b(question|evidence|witness|fake|detective|proof|trial|experiment)\b/i },
  { id: "terminal", re: /\b(glitch|multitask|overload|information|data|speed|addiction|code)\b/i },
  { id: "academia", re: /\b(exam|test|student|learn|school|university|research|professor|theory)\b/i },
  { id: "marginalia", re: /\b(note|journal|classic|archive|history|philosoph)\b/i },
  { id: "neon", re: /\b(dream|imagine|imagery|creative|artist|illusion)\b/i },
  { id: "atelier", re: /\b(art|object|physical|concrete|craft|room|design)\b/i },
  { id: "quiet", re: /\b(calm|clarity|simple|minimal|peace|pause|quiet|less)\b/i },
];

const MODEL_DEFAULT_THEMES: Readonly<Record<ReelModelId, string[]>> = {
  "kinetic-emerald": ["clean-emerald", "academia", "storybook", "editorial"],
  "kinetic-cobalt": ["quiet", "blueprint", "dossier", "terminal"],
  "kinetic-coral": ["clean-coral", "editorial", "atelier", "spotlight"],
  "kinetic-violet": ["clean-violet", "neon", "marginalia", "obsidian-glass"],
  "kinetic-obsidian": ["obsidian-glass", "terminal", "spotlight", "blueprint"],
};

const MODEL_MOTION_PROFILE: Readonly<Record<ReelModelId, MotionProfile>> = {
  "kinetic-emerald": "spring",
  "kinetic-cobalt": "slide",
  "kinetic-coral": "editorial",
  "kinetic-violet": "optical",
  "kinetic-obsidian": "cyber",
};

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
]);

const NON_CONCEPT_WORDS = new Set([
  "feels", "feel", "think", "holding", "hold", "keep", "keeps", "stop", "stops",
  "works", "work", "better", "worse", "adding", "creates", "create", "fuses", "fused",
  "struggles", "ignoring", "ignore", "imperfectly", "perceived", "substituted",
  "remember", "fills", "bore", "simple", "simpler", "single", "messy", "items",
  "things", "points", "fundamental", "distinct", "identical", "separate", "together",
]);

export function cleanBookTitle(raw: string): string {
  return raw
    .replace(/\s*;\s*\(?IA\s+[^)]+\)?/gi, "")
    .replace(/\s*[\[(](?:IA|OCLC|ISBN)\s+[^\])]+[\])]/gi, "")
    .replace(/[;:]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeHandle(raw?: string | null): string {
  const trimmed = (raw ?? process.env.BOOKREEL_INSTAGRAM_HANDLE ?? "@between_pages").trim();
  if (!trimmed) return "@between_pages";
  return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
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

function resolveThemeWorld(
  requestedTheme: string | null | undefined,
  model: ReelModelId,
  epSeed: number,
  contentText: string,
  excludeThemes?: string[],
): ThemeWorldPalette {
  if (requestedTheme && requestedTheme !== "auto" && THEME_WORLDS[requestedTheme]) {
    return THEME_WORLDS[requestedTheme];
  }
  const excluded = new Set((excludeThemes ?? []).filter(Boolean));
  const candidates = MODEL_DEFAULT_THEMES[model];
  const freshModelCandidates = candidates.filter((c) => !excluded.has(c));
  const activeModelCandidates = freshModelCandidates.length > 0 ? freshModelCandidates : candidates;

  let bestId = activeModelCandidates[epSeed % activeModelCandidates.length];
  let bestScore = -1;
  const activeKeywordPool = THEME_CONTENT_KEYWORDS.filter((e) => !excluded.has(e.id));
  const pool = activeKeywordPool.length > 0 ? activeKeywordPool : THEME_CONTENT_KEYWORDS;

  for (const entry of pool) {
    const hits = contentText.match(new RegExp(entry.re.source, "gi"));
    const hitCount = Math.min(4, hits ? hits.length : 0);
    const primaryBonus = entry.id === activeModelCandidates[0] ? 3.8 : activeModelCandidates.includes(entry.id) ? 2.4 : 0;
    const jitter = ((hashSeed(`${epSeed}::${entry.id}`) % 100) / 100) * 1.85;
    const score = hitCount * 0.95 + primaryBonus + jitter;
    if (score > bestScore) {
      bestScore = score;
      bestId = entry.id;
    }
  }
  return THEME_WORLDS[bestId] ?? THEME_WORLDS["obsidian-glass"];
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
  if (onScreen && onScreen.trim().length >= 3 && !out.some((x) => x.toLowerCase() === onScreen.trim().toLowerCase())) {
    out.push(clipWords(onScreen, "Core insight", 28));
  }
  while (out.length < 4) {
    out.push(clipWords(onScreen || vo, "Core Principle", 24));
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

function resolvePageAssetForBeat(
  sourcePage: number,
  pageAssets?: Map<number, RealBookPageAsset>,
): RealBookPageAsset | undefined {
  if (!pageAssets || pageAssets.size === 0) return undefined;
  const exact = pageAssets.get(sourcePage);
  if (exact && exact.width > 0 && exact.height > 0) return exact;
  let nearest: RealBookPageAsset | undefined;
  let bestDist = Infinity;
  for (const [idx, asset] of pageAssets.entries()) {
    if (asset.width <= 0 || asset.height <= 0) continue;
    const dist = Math.abs(idx - sourcePage);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = asset;
    }
  }
  return nearest;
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
  const rawVo = beat.voiceover.replace(/\s+/g, " ").trim();
  const vo = rawVo.replace(/\bBookReel\b/gi, "@between_pages");
  const rawOnScreen = beat.onScreen.replace(/\bBookReel\b/gi, "@between_pages");
  const concept = deriveCleanConceptTitle(vo, rawOnScreen, `Insight ${index + 1}`);

  const cleanTokens = vo
    .replace(/[^\p{L}\p{N}@_\s'-]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let lead = "What the book";
  let climax = concept;
  if (cleanTokens.length >= 6) {
    const splitAt = Math.min(5, Math.max(3, Math.floor(cleanTokens.length * 0.45)));
    lead = clipWords(cleanTokens.slice(0, splitAt).join(" "), "Core principle", 30);
    const restPhrase = clipWords(cleanTokens.slice(splitAt, splitAt + 5).join(" "), concept, 28);
    const leadWordsLow = new Set(lead.toLowerCase().split(/\s+/));
    const conceptOverlaps = concept
      .toLowerCase()
      .split(/\s+/)
      .some((w) => w.length >= 4 && leadWordsLow.has(w));
    climax = conceptOverlaps ? restPhrase : clipWords(rawOnScreen.trim() || restPhrase, concept, 26);
  } else if (cleanTokens.length >= 3) {
    const mid = Math.max(1, Math.floor(cleanTokens.length / 2));
    lead = cleanTokens.slice(0, mid).join(" ");
    climax = cleanTokens.slice(mid).join(" ");
  }

  const numHit = /\b(\d+(?:\.\d+)?(?:%|×|x|\+)?)\b/i.exec(`${vo} ${rawOnScreen}`);
  const wordNumMap: Record<string, number> = {
    zero: 0, once: 1, twice: 2, two: 2, three: 3, four: 4, five: 5,
    six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, fifty: 50, hundred: 100, thousand: 1000,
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
      if (mapped !== undefined && mapped >= 2) {
        hasRealNumber = true;
        metricTargetNum = mapped;
        metricText = mapped >= 100 ? `${mapped}+` : `${mapped}`;
        break;
      }
    }
  }

  const pAsset = resolvePageAssetForBeat(beat.sourcePage, pageAssets);
  const printedLabel = pAsset?.pageLabel?.trim();
  const pageLabel = printedLabel ? `P. ${printedLabel}` : `P. ${beat.sourcePage + 1}`;
  if (!metricText) metricText = pageLabel;

  let quoteSnippet = vo;
  const pWords = pageWords?.get(beat.sourcePage);
  if (pWords && pWords.length > 0 && beat.endWord >= beat.startWord) {
    const lo = Math.max(0, Math.min(pWords.length - 1, beat.startWord));
    const hi = Math.max(lo, Math.min(pWords.length - 1, beat.endWord));
    const joined = pWords.slice(lo, Math.min(hi + 1, lo + 24)).join(" ").trim();
    if (joined.length >= 14) quoteSnippet = joined;
  } else if (pAsset && pAsset.words.length > 0 && beat.endWord >= beat.startWord) {
    const lo = Math.max(0, Math.min(pAsset.words.length - 1, beat.startWord));
    const hi = Math.max(lo, Math.min(pAsset.words.length - 1, beat.endWord));
    const joined = pAsset.words
      .slice(lo, Math.min(hi + 1, lo + 24))
      .map((w) => w.word)
      .join(" ")
      .trim()
      .replace(/-\s+/g, "");
    if (joined.length >= 14) quoteSnippet = joined;
  }

  const beatTimedWords = allWords.filter((w) => w.beatIndex === index);
  let rawWordSpans: Array<{ text: string; clean: string; startSec: number; endSec: number }> = [];
  if (beatTimedWords.length > 0) {
    rawWordSpans = beatTimedWords.map((w) => ({
      text: w.word.replace(/\bBookReel\b/gi, "@between_pages"),
      clean: cleanAlpha(w.word),
      startSec: Math.max(startSec + 0.04, +(audioOffset + w.start).toFixed(3)),
      endSec: Math.min(endSec - 0.05, +(audioOffset + w.end).toFixed(3)),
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
  const midSec = mappedWords[midWordIdx]?.startSec ?? +((startSec + endSec) / 2).toFixed(3);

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
    quoteSnippet: clipWords(quoteSnippet, vo, 124),
    words: mappedWords,
  };
}

interface LiveWordHighlightStroke {
  x: number;
  y: number;
  w: number;
  h: number;
  atSec: number;
  durSec: number;
  lineIndex: number;
}

function buildLiveBookWordHighlights(
  page: RealBookPageAsset,
  b: ParsedBeatCopy,
  beatSweeps?: SweepStep[],
  audioOffset = 0.45,
): {
  cropCenterY: number;
  focusTopY: number;
  focusBottomY: number;
  strokes: LiveWordHighlightStroke[];
} {
  const speechStart = b.words[0]?.startSec ?? b.startSec + 0.14;
  const speechEnd = Math.max(
    speechStart + 0.8,
    b.words[b.words.length - 1]?.endSec ?? b.endSec - 0.18,
  );
  const speechSpan = Math.max(0.8, speechEnd - speechStart);

  const lo = Math.max(0, Math.min(Math.max(0, page.words.length - 1), b.beat.startWord));
  const hi = Math.max(lo, Math.min(Math.max(0, page.words.length - 1), Math.max(b.beat.endWord, lo + 18)));
  const citedWords = page.words
    .slice(lo, Math.min(page.words.length, Math.min(hi + 1, lo + 46)))
    .filter((w) => w.box && w.box.x1 > w.box.x0 && w.box.y1 > w.box.y0);

  if (citedWords.length > 0) {
    const lines: Array<Array<{ word: string; box: { x0: number; y0: number; x1: number; y1: number } }>> = [];
    for (const item of citedWords) {
      const cy = (item.box.y0 + item.box.y1) / 2;
      const prev = lines[lines.length - 1];
      if (prev) {
        const pCy = (prev[0].box.y0 + prev[0].box.y1) / 2;
        if (Math.abs(cy - pCy) <= 24 && item.box.x0 >= prev[prev.length - 1].box.x0 - 20) {
          prev.push(item);
          continue;
        }
      }
      lines.push([item]);
    }

    const activeLines = lines.slice(0, 7);
    const rawClusters: Array<{
      x: number;
      y: number;
      w: number;
      h: number;
      wordCount: number;
      lineIndex: number;
    }> = [];

    activeLines.forEach((ln, lineIdx) => {
      const chunkSize = ln.length <= 4 ? ln.length : ln.length <= 8 ? Math.ceil(ln.length / 2) : 3;
      for (let i = 0; i < ln.length; i += chunkSize) {
        const chunk = ln.slice(i, i + chunkSize);
        const x0 = Math.max(0, Math.min(...chunk.map((c) => c.box.x0)) - 4);
        const x1 = Math.min(page.width, Math.max(...chunk.map((c) => c.box.x1)) + 4);
        const y0 = Math.max(0, Math.min(...chunk.map((c) => c.box.y0)) - 3);
        const y1 = Math.min(page.height, Math.max(...chunk.map((c) => c.box.y1)) + 3);
        rawClusters.push({
          x: x0,
          y: y0,
          w: Math.max(18, x1 - x0),
          h: Math.max(18, y1 - y0),
          wordCount: chunk.length,
          lineIndex: lineIdx,
        });
      }
    });

    const totalWords = Math.max(1, rawClusters.reduce((s, c) => s + c.wordCount, 0));
    let cursorWords = 0;
    const strokes: LiveWordHighlightStroke[] = rawClusters.map((c) => {
      const fracStart = cursorWords / totalWords;
      const fracDur = c.wordCount / totalWords;
      cursorWords += c.wordCount;
      const atSec = +(speechStart + fracStart * speechSpan * 0.88).toFixed(3);
      const durSec = +Math.max(0.24, Math.min(0.85, fracDur * speechSpan * 1.05)).toFixed(3);
      return {
        x: c.x,
        y: c.y,
        w: c.w,
        h: c.h,
        atSec,
        durSec,
        lineIndex: c.lineIndex,
      };
    });

    const minY = Math.min(...strokes.map((s) => s.y));
    const maxY = Math.max(...strokes.map((s) => s.y + s.h));
    return {
      cropCenterY: (minY + maxY) / 2,
      focusTopY: Math.max(0, minY - 22),
      focusBottomY: Math.min(page.height, maxY + 22),
      strokes,
    };
  }

  if (beatSweeps && beatSweeps.length > 0) {
    const strokes: LiveWordHighlightStroke[] = beatSweeps.slice(0, 10).map((st, idx) => ({
      x: st.box.x0,
      y: st.box.y0,
      w: Math.max(24, st.box.x1 - st.box.x0),
      h: Math.max(20, st.box.y1 - st.box.y0),
      atSec: Math.max(b.startSec + 0.1, +(audioOffset + st.start).toFixed(3)),
      durSec: Math.max(0.28, Math.min(0.95, +(st.end - st.start).toFixed(3))),
      lineIndex: idx,
    }));
    const minY = Math.min(...strokes.map((s) => s.y));
    const maxY = Math.max(...strokes.map((s) => s.y + s.h));
    return {
      cropCenterY: (minY + maxY) / 2,
      focusTopY: Math.max(0, minY - 22),
      focusBottomY: Math.min(page.height, maxY + 22),
      strokes,
    };
  }

  const cy = page.height * 0.45;
  return {
    cropCenterY: cy,
    focusTopY: cy - 50,
    focusBottomY: cy + 50,
    strokes: [
      {
        x: page.width * 0.12,
        y: cy - 20,
        w: page.width * 0.76,
        h: 36,
        atSec: speechStart,
        durSec: Math.min(1.1, speechSpan * 0.6),
        lineIndex: 0,
      },
    ],
  };
}

function selectCompulsoryBookBeats(
  parsedBeats: ParsedBeatCopy[],
  pageAssets: Map<number, RealBookPageAsset> | undefined,
  scenes: Scene[] | undefined,
  epSeed: number,
): Set<number> {
  const picked = new Set<number>();
  if (!pageAssets || pageAssets.size === 0 || parsedBeats.length < 3) return picked;

  const centerIndices: number[] = [];
  for (let i = 1; i <= parsedBeats.length - 2; i++) {
    if (resolvePageAssetForBeat(parsedBeats[i].beat.sourcePage, pageAssets)) {
      centerIndices.push(i);
    }
  }
  if (centerIndices.length === 0) return picked;

  const targetCount =
    centerIndices.length >= 6 ? 3 : centerIndices.length >= 2 ? 2 : 1;

  const scored = centerIndices.map((idx) => {
    const b = parsedBeats[idx];
    let score = 0;
    const wordSpan = Math.max(0, b.beat.endWord - b.beat.startWord);
    score += Math.min(4.0, wordSpan * 0.12);
    const matchingScenes = (scenes ?? []).filter((s) => s.beatIndex === idx);
    if (matchingScenes.some((s) => s.kind === "book-page" || s.kind === "book-crop" || s.kind === "quote")) {
      score += 5.0;
    }
    if (
      /\b(book|page|wrote|author|experiment|study|tested|found|measured|observed|proves|subject|quoted|passage|psycholog)\b/i.test(
        b.voiceover,
      )
    ) {
      score += 3.2;
    }
    if (b.hasRealNumber) score += 1.4;
    score += ((hashSeed(`${epSeed}::book-slot-${idx}`) % 1000) / 1000) * 2.6;
    return { idx, score };
  });

  const scoreMap = new Map(scored.map((s) => [s.idx, s.score]));
  const sortedCenters = [...centerIndices].sort((a, b) => a - b);

  let bestNonAdj: number[] = [];
  let bestNonAdjSum = -Infinity;
  const search = (pos: number, current: number[], sum: number) => {
    if (current.length === targetCount) {
      if (sum > bestNonAdjSum) {
        bestNonAdjSum = sum;
        bestNonAdj = [...current];
      }
      return;
    }
    if (pos >= sortedCenters.length) return;
    if (sortedCenters.length - pos < targetCount - current.length) return;
    const candIdx = sortedCenters[pos];
    if (current.length === 0 || candIdx - current[current.length - 1] >= 2) {
      current.push(candIdx);
      search(pos + 1, current, sum + (scoreMap.get(candIdx) ?? 0));
      current.pop();
    }
    search(pos + 1, current, sum);
  };
  search(0, [], 0);

  if (bestNonAdj.length === targetCount) {
    for (const idx of bestNonAdj) picked.add(idx);
    return picked;
  }
  for (const cand of scored) {
    if (picked.size >= targetCount) break;
    picked.add(cand.idx);
  }
  return picked;
}

/** Wraps Tabler outline SVG paths with `pathLength="100"` so GSAP self-draws every stroke cleanly! */
function drawableIconSvg(icon: SceneIcon | null, sizePx: number, strokeColor: string, svgId: string): string {
  const fallbackPaths = `<path d="M12 3l2.4 5.2L20 9.3l-4 4.1.9 5.6L12 16.4 7.1 19l.9-5.6-4-4.1 5.6-1.1z"/>`;
  const rawPaths = icon?.paths ?? fallbackPaths;
  const prepped = rawPaths.replace(
    /<(path|circle|rect|line|polyline|polygon|ellipse)\b/g,
    `<$1 class="drw-s" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"`,
  );
  return `<svg id="${svgId}" viewBox="0 0 24 24" width="${sizePx}" height="${sizePx}" fill="none" stroke="${strokeColor}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" style="overflow:visible">${prepped}</svg>`;
}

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

function isClosingActionCtaBeat(voiceover: string, isLast: boolean): boolean {
  if (!isLast) return false;
  return /\b(follow|subscribe|@between_pages|bookreel|save this|share this|bookmark|send this|next sharp idea|next excuse)\b/i.test(
    voiceover,
  );
}

export function planEpisodeBeatRoles(opts: {
  pkg: ContentPackage;
  beats: BeatAudio[];
  words: TimedWord[];
  totalDuration: number;
  model: ReelModelId;
  pageWords?: Map<number, string[]>;
  pageAssets?: Map<number, RealBookPageAsset>;
  scenes?: Scene[];
  episodeSeed?: string;
  bookTitle: string;
  audioOffsetSec?: number;
}): { bookBeatIndices: number[]; bespokeTargetBeatIndices: number[] } {
  const audioOffset = opts.audioOffsetSec ?? 0.45;
  const bookClean = cleanBookTitle(opts.bookTitle) || "Featured Book";
  const epSeed = hashSeed(
    `${opts.episodeSeed ?? bookClean}::${opts.pkg.ideaKey}::${opts.pkg.title}::${opts.model}`,
  );
  const beatCount = Math.max(1, opts.pkg.beats.length);
  const parsedBeats: ParsedBeatCopy[] = opts.pkg.beats.map((b, idx) => {
    const tBeat = opts.beats[idx];
    const prevEnd =
      idx === 0
        ? 0
        : +(audioOffset + (opts.beats[idx - 1]?.end ?? (idx * opts.totalDuration) / beatCount)).toFixed(3);
    const curEnd =
      idx === beatCount - 1
        ? +(audioOffset + opts.totalDuration).toFixed(3)
        : +(audioOffset + (tBeat?.end ?? ((idx + 1) * opts.totalDuration) / beatCount)).toFixed(3);
    return parseBeatCopy(
      b,
      idx,
      prevEnd,
      Math.max(prevEnd + 1.2, curEnd),
      opts.words,
      audioOffset,
      opts.pageWords,
      opts.pageAssets,
    );
  });
  const bookSet = selectCompulsoryBookBeats(parsedBeats, opts.pageAssets, opts.scenes, epSeed);
  const bookBeatIndices = [...bookSet].sort((a, b) => a - b);
  const bespokeTargetBeatIndices: number[] = [];
  for (let i = 1; i < parsedBeats.length; i++) {
    const isLastPureCta = isClosingActionCtaBeat(
      parsedBeats[i].voiceover,
      i === parsedBeats.length - 1,
    );
    if (!bookSet.has(i) && !isLastPureCta) bespokeTargetBeatIndices.push(i);
  }
  return { bookBeatIndices, bespokeTargetBeatIndices };
}

export function buildProMotionComposition(input: ProMotionBuildInput): ProMotionBuildOutput {
  const audioOffset = input.audioOffsetSec ?? 0.45;
  const outroTail = input.outroTailSec ?? 1.8;
  const fps = input.fps ?? 30;
  const durationSec = +(audioOffset + input.totalDuration + outroTail).toFixed(3);
  const bookClean = cleanBookTitle(input.bookTitle) || "Featured Book";
  const channelHandle = normalizeHandle(input.channelHandle);
  const epSeed = hashSeed(
    `${input.episodeSeed ?? bookClean}::${input.pkg.ideaKey}::${input.pkg.title}::${input.model}`,
  );

  const fullContentText = `${bookClean} ${input.pkg.title} ${input.pkg.hook} ${input.pkg.beats.map((b) => b.voiceover).join(" ")}`;
  const pal = resolveThemeWorld(input.theme, input.model, epSeed, fullContentText, input.excludeThemes);
  const motionProfile = MODEL_MOTION_PROFILE[input.model] ?? "optical";

  const rawBeats = input.pkg.beats;
  const beatCount = Math.max(1, rawBeats.length);
  const parsedBeats: ParsedBeatCopy[] = rawBeats.map((b, idx) => {
    const tBeat = input.beats[idx];
    const prevEnd =
      idx === 0
        ? 0
        : +(audioOffset + (input.beats[idx - 1]?.end ?? (idx * input.totalDuration) / beatCount)).toFixed(3);
    const curEnd =
      idx === beatCount - 1
        ? +(audioOffset + input.totalDuration).toFixed(3)
        : +(audioOffset + (tBeat?.end ?? ((idx + 1) * input.totalDuration) / beatCount)).toFixed(3);
    const safeEnd = Math.max(prevEnd + 1.2, curEnd);
    return parseBeatCopy(b, idx, prevEnd, safeEnd, input.words, audioOffset, input.pageWords, input.pageAssets);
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

  const openBookIconSvg = (strokeColor: string, accentColor: string, size = 24): string => `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" style="flex-shrink:0">
      <path d="M2 5.5C2 4.4 2.9 3.5 4 3.5H9.5C11 3.5 12 4.5 12 6V20C12 18.9 11 18 9.5 18H4C2.9 18 2 17.1 2 16V5.5Z" stroke="${strokeColor}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M22 5.5C22 4.4 21.1 3.5 20 3.5H14.5C13 3.5 12 4.5 12 6V20C12 18.9 13 18 14.5 18H20C21.1 18 22 17.1 22 16V5.5Z" stroke="${accentColor}" stroke-width="2.1" stroke-linejoin="round"/>
    </svg>`;

  const renderTopBookPill = (pageLabel: string, isBookHighlight = false): string => {
    const shortBook = clipWords(bookClean, "Book Proof", 30).toUpperCase();
    const badgeTag = isBookHighlight ? `BOOK PROOF · ${pageLabel.toUpperCase()}` : pageLabel.toUpperCase();
    return `
      <div class="top-pill">
        ${openBookIconSvg(pal.ink, pal.acc, 22)}
        <span style="color:${pal.acc};font-weight:900;letter-spacing:0.04em">${esc(channelHandle)}</span>
        <span style="opacity:0.35">·</span>
        <span>${esc(shortBook)}</span>
        <span style="padding:4px 12px;border-radius:999px;background:${pal.accSoft};color:${pal.acc};font-size:15px;font-weight:900">${esc(badgeTag)}</span>
      </div>`;
  };

  const chunkBeatWordsForSubtitles = (words: MappedBeatWord[]): MappedBeatWord[][] => {
    if (words.length === 0) return [];
    const sentenceChunks: MappedBeatWord[][] = [];
    let curSentence: MappedBeatWord[] = [];

    for (const w of words) {
      curSentence.push(w);
      if (/[.!?]["')\]]*$/.test(w.text) || /[;:—–]$/.test(w.text)) {
        sentenceChunks.push(curSentence);
        curSentence = [];
      }
    }
    if (curSentence.length > 0) sentenceChunks.push(curSentence);

    const finalChunks: MappedBeatWord[][] = [];
    for (const sent of sentenceChunks) {
      let i = 0;
      while (i < sent.length) {
        const remaining = sent.length - i;
        if (remaining <= 6) {
          const remChars = sent.slice(i).reduce((s, x) => s + x.text.length + 1, 0);
          if (remChars <= 42 || remaining <= 4) {
            finalChunks.push(sent.slice(i));
            break;
          }
        }
        // Avoid leaving a 1-2 word orphan tail by splitting 7..8 words into two balanced halves (e.g. 4 + 3)
        let take = remaining === 7 ? 4 : remaining === 8 ? 4 : Math.min(5, remaining);
        let accChars = 0;
        for (let k = 0; k < take; k++) {
          const wText = sent[i + k].text;
          accChars += wText.length + 1;
          if (k >= 2 && /[,]$/.test(wText)) {
            take = k + 1;
            break;
          }
          if (k >= 2 && accChars > 38) {
            take = k + 1;
            break;
          }
        }
        if (sent.length - (i + take) === 1 && take >= 4) {
          take -= 1;
        }
        finalChunks.push(sent.slice(i, i + take));
        i += take;
      }
    }
    return finalChunks;
  };

  const renderLiveTypeStage = (
    b: ParsedBeatCopy,
    override?: { ink: string; pillBg: string; pillFg: string; shadow?: string },
  ): string => {
    const chunks = chunkBeatWordsForSubtitles(b.words);
    if (chunks.length === 0) return "";

    const activeInk = override?.ink ?? pal.ink;
    const activePillBg = override?.pillBg ?? pal.acc;
    const activePillFg = override?.pillFg ?? pal.onAcc;
    const textShadowCss =
      override?.shadow ??
      (pal.dark ? "0 6px 26px rgba(0,0,0,0.72)" : "0 2px 14px rgba(15,23,42,0.06)");
    const pillGlowCss = pal.dark
      ? `0 0 42px ${activePillBg}88, 0 10px 28px rgba(0,0,0,0.55)`
      : `0 12px 32px ${activePillBg}55, 0 3px 10px ${activePillBg}33`;

    const chunkHtmlList = chunks.map((chunk, ci) => {
      const chId = uid("schk");
      const chunkStart = ci === 0 ? Math.max(b.startSec, chunk[0].startSec - 0.08) : chunk[0].startSec;
      const nextChunkStart = ci < chunks.length - 1 ? chunks[ci + 1][0].startSec : -1;
      const chunkChars = chunk.reduce((s, w) => s + w.text.length + 1, 0);
      const fontSize = chunkChars > 36 ? 50 : 56;

      // Pick 1 best hero keyword in this 3-6 word phrase chunk (like option_4 & option_3!)
      let heroIdx = chunk.findIndex((w) => w.isKeyword);
      if (heroIdx < 0) {
        let bestLen = 0;
        chunk.forEach((w, wi) => {
          const cl = w.clean.toLowerCase();
          if (cl.length >= 4 && !STOPWORDS.has(cl) && cl.length > bestLen) {
            bestLen = cl.length;
            heroIdx = wi;
          }
        });
      }

      cmds.push({
        op: "subChunk",
        sel: `#${chId}`,
        at: +chunkStart.toFixed(3),
        dur: 0.22,
        a: nextChunkStart > 0 ? +nextChunkStart.toFixed(3) : -1,
      });

      const wordSpans = chunk
        .map((mw, wi) => {
          const wId = uid("kw");
          if (wi === heroIdx) {
            const pId = uid("kp");
            const tId = uid("kt");
            cmds.push({ op: "kwPill", sel: `#${pId}`, at: mw.startSec, dur: 0.28 });
            cmds.push({
              op: "kwTxtFlip",
              sel: `#${tId}`,
              at: mw.startSec,
              dur: 0.16,
              prefix: activeInk,
              suffix: activePillFg,
            });
            return `<span class="kw kw-em" id="${wId}"><span class="kw-pill" id="${pId}" style="background:${activePillBg};box-shadow:${pillGlowCss}"></span><span class="kw-em-txt" id="${tId}" style="color:${activeInk}">${esc(mw.text)}</span></span>`;
          }
          cmds.push({ op: "wordFocus", sel: `#${wId}`, at: mw.startSec, dur: 0.22 });
          return `<span class="kw" id="${wId}" style="color:${activeInk};text-shadow:${textShadowCss}">${esc(mw.text)}</span>`;
        })
        .join(" ");

      return `<div class="sub-chunk" id="${chId}" style="font-size:${fontSize}px">${wordSpans}</div>`;
    });

    return `<div class="type-stage">${chunkHtmlList.join("")}</div>`;
  };

  // =========================================================================
  // 4 CINEMATIC 3D SHOTCRAFT BOOK-REFERENCE EFFECTS (ZERO FLAT 2D BOXES!)
  // =========================================================================

  type Book3dEffectKind =
    | "book-3d-lifted-cutout"
    | "book-3d-optical-loupe"
    | "book-3d-dolly-rack"
    | "book-3d-evidence-spread";

  const renderCinematic3dBookScene = (b: ParsedBeatCopy, effect: Book3dEffectKind): string => {
    const pageAsset = resolvePageAssetForBeat(b.beat.sourcePage, input.pageAssets);
    addMotionSfx(b.startSec + 0.08, "page-turn", "paper-slide", "SFX_01_01.wav", b.index, 1.85);
    addMotionSfx(b.startSec + 0.45, "marker-swish", "paper-slide", "SFX_01_01.wav", b.index, 1.7);

    if (!pageAsset || pageAsset.width <= 0 || pageAsset.height <= 0) {
      const fbId = uid("bkfb");
      const barId = uid("bkfbr");
      cmds.push({ op: "blurIn", sel: `#${fbId}`, at: b.startSec + 0.05, dur: 0.48, a: 28, b: 0.94 });
      cmds.push({ op: "scaleX", sel: `#${barId}`, at: b.startSec + 0.32, dur: 0.55 });
      return `
        ${renderTopBookPill(b.pageLabel, true)}
        <div id="${fbId}" class="theme-card" style="position:absolute;left:84px;width:912px;top:300px;padding:44px 48px;border-radius:34px">
          <div style="font-size:18px;font-weight:800;letter-spacing:0.12em;color:${pal.acc};margin-bottom:20px">BOOK PASSAGE · ${esc(b.pageLabel.toUpperCase())}</div>
          <div class="serif-it" style="font-size:42px;line-height:1.38;color:${pal.ink}">“${esc(b.quoteSnippet)}”</div>
          <div id="${barId}" style="margin-top:24px;height:6px;width:66%;border-radius:999px;background:${pal.acc};transform-origin:left center;transform:scaleX(0)"></div>
        </div>
        ${renderLiveTypeStage(b)}`;
    }

    const liveHl = buildLiveBookWordHighlights(pageAsset, b, input.sweeps?.[b.index], audioOffset);
    const beatDur = Math.max(1.3, b.endSec - b.startSec - 0.12);

    // Helper generating live word-cluster highlighter SVG strokes + animated glowing pen nib
    const buildHighlightSvgLayers = (idSuffix: string) =>
      liveHl.strokes
        .map((st) => {
          const fillId = uid(`hlf${idSuffix}`);
          const lineId = uid(`hlu${idSuffix}`);
          const origin = `${st.x.toFixed(1)} ${(st.y + st.h / 2).toFixed(1)}`;
          cmds.push({ op: "scaleX", sel: `#${fillId}`, at: st.atSec, dur: st.durSec, svgOrigin: origin });
          cmds.push({
            op: "scaleX",
            sel: `#${lineId}`,
            at: +(st.atSec + 0.03).toFixed(3),
            dur: st.durSec,
            svgOrigin: `${st.x.toFixed(1)} ${(st.y + st.h).toFixed(1)}`,
          });
          return `
            <rect id="${fillId}" x="${st.x.toFixed(1)}" y="${st.y.toFixed(1)}" width="${st.w.toFixed(1)}" height="${st.h.toFixed(1)}" rx="6" fill="${pal.hlFill}" fill-opacity="0.38" style="mix-blend-mode:multiply"/>
            <rect id="${lineId}" x="${st.x.toFixed(1)}" y="${(st.y + st.h - 3.8).toFixed(1)}" width="${st.w.toFixed(1)}" height="4.4" rx="2.2" fill="${pal.hlStroke}" fill-opacity="0.96"/>`;
        })
        .join("");

    // -------------------------------------------------------------------------
    // EFFECT 1: `book-3d-lifted-cutout` (Vox / Johnny Harris 3D Pop-Out Cutout!)
    // Full darkened 3D tilted book page behind + physically lifted crisp 3D cutout
    // of the exact cited lines popping out toward the camera with live word sweep!
    // -------------------------------------------------------------------------
    if (effect === "book-3d-lifted-cutout") {
      const stage3dId = uid("bk3d");
      const cutoutId = uid("bkcut");
      const sheenId = uid("bkshn");
      const bgW = 840;
      const bgH = 760;
      const bgScale = bgW / pageAsset.width;
      const bgScaledH = Math.round(pageAsset.height * bgScale);
      const bgTop = Math.max(Math.min(0, bgH - bgScaledH), Math.min(0, Math.round(bgH * 0.45 - liveHl.cropCenterY * bgScale)));

      // Lifted cutout window around exact cited lines (`focusTopY .. focusBottomY`)
      const cutW = 916;
      const cutScale = cutW / pageAsset.width;
      const cutScaledH = Math.round(pageAsset.height * cutScale);
      const passagePxH = Math.max(195, Math.min(370, Math.round((liveHl.focusBottomY - liveHl.focusTopY + 56) * cutScale)));
      const cutImgTop = -Math.max(0, Math.round(liveHl.focusTopY * cutScale - 24));

      cmds.push({ op: "book3dTilt", sel: `#${stage3dId}`, at: b.startSec + 0.02, dur: beatDur, a: 9, b: -5, c: 3, d: -1.5 });
      cmds.push({ op: "liftCutout", sel: `#${cutoutId}`, at: b.startSec + 0.22, dur: 0.62 });
      cmds.push({ op: "sheenSweep", sel: `#${sheenId}`, at: b.startSec + 0.35, dur: 1.35 });

      const strokesSvg = buildHighlightSvgLayers("c");

      return `
        ${renderTopBookPill(b.pageLabel, true)}
        <div style="position:absolute;left:0;right:0;top:224px;height:860px;perspective:1450px;display:flex;align-items:center;justify-content:center">
          <div id="${stage3dId}" style="position:relative;width:${bgW}px;height:${bgH}px;transform-style:preserve-3d">
            <div style="position:absolute;inset:10px -12px -12px 12px;border-radius:24px;background:#D6CCB8;border:1.5px solid rgba(15,23,42,0.22)"></div>
            <div style="position:absolute;inset:5px -6px -6px 6px;border-radius:24px;background:#E8DFCE;border:1.5px solid rgba(15,23,42,0.18)"></div>
            <div style="position:relative;width:${bgW}px;height:${bgH}px;border-radius:22px;overflow:hidden;background:#F4ECD8;box-shadow:0 36px 80px rgba(0,0,0,0.46);border:2px solid ${pal.border2}">
              <img src="${esc(pageAsset.assetRelPath)}" width="${bgW}" height="${bgScaledH}" style="position:absolute;left:0;top:${bgTop}px;width:${bgW}px;height:${bgScaledH}px;filter:brightness(0.52) contrast(1.06) blur(1.4px)" />
              <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 48%, rgba(0,0,0,0.08) 0%, rgba(0,0,0,0.52) 100%)"></div>
              <div style="position:absolute;left:24px;top:18px;padding:6px 16px;border-radius:999px;background:rgba(15,23,42,0.78);color:#F8FAFC;font-size:14px;font-weight:800;letter-spacing:0.12em">ARCHIVAL BOOK · ${esc(b.pageLabel.toUpperCase())}</div>
            </div>
          </div>

          <div id="${cutoutId}" style="position:absolute;left:82px;width:${cutW}px;top:${Math.round(390 - passagePxH / 2)}px;border-radius:26px;background:#FAF5EA;border:3px solid ${pal.acc};box-shadow:0 44px 96px rgba(0,0,0,0.62), 0 0 0 8px ${pal.accSoft};overflow:hidden">
            <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 22px;background:${pal.cardBg};border-bottom:1.5px solid ${pal.border2}">
              <span style="font-size:15px;font-weight:900;letter-spacing:0.12em;color:${pal.acc}">● EXTRACTED PASSAGE · ${esc(b.pageLabel.toUpperCase())}</span>
              <span style="font-size:15px;font-weight:800;color:${pal.subInk}">${esc(b.onScreen.toUpperCase())}</span>
            </div>
            <div style="position:relative;width:${cutW}px;height:${passagePxH}px;overflow:hidden;background:#FAF4E6">
              <div style="position:absolute;left:0;top:${cutImgTop}px;width:${cutW}px;height:${cutScaledH}px">
                <img src="${esc(pageAsset.assetRelPath)}" width="${cutW}" height="${cutScaledH}" style="display:block;width:${cutW}px;height:${cutScaledH}px;filter:contrast(1.12) sepia(0.05)" />
                <svg viewBox="0 0 ${pageAsset.width} ${pageAsset.height}" width="${cutW}" height="${cutScaledH}" style="position:absolute;left:0;top:0">
                  ${strokesSvg}
                </svg>
              </div>
              <div id="${sheenId}" style="position:absolute;top:0;bottom:0;left:-45%;width:38%;background:linear-gradient(105deg,transparent 0%,rgba(255,255,255,0.55) 50%,transparent 100%);pointer-events:none"></div>
            </div>
          </div>
        </div>
        ${renderLiveTypeStage(b)}`;
    }

    // -------------------------------------------------------------------------
    // EFFECT 2: `book-3d-optical-loupe` (3D Stacked Book + Focus Band, ZERO Oval Ring!)
    // -------------------------------------------------------------------------
    if (effect === "book-3d-optical-loupe") {
      const stage3dId = uid("bklp3d");
      const camId = uid("bklpcam");
      const sheenId = uid("bklpshn");
      const vpW = 876;
      const vpH = 770;
      const scale = vpW / pageAsset.width;
      const scaledH = Math.round(pageAsset.height * scale);
      const startY = liveHl.strokes[0]?.y ?? liveHl.cropCenterY;
      const endY = liveHl.strokes[liveHl.strokes.length - 1]?.y ?? liveHl.cropCenterY;
      const clampTop = (fy: number) =>
        Math.max(Math.min(0, vpH - scaledH), Math.min(0, Math.round(vpH * 0.44 - fy * scale)));
      const topStart = clampTop(startY);
      const topEnd = clampTop(endY);

      cmds.push({ op: "book3dTilt", sel: `#${stage3dId}`, at: b.startSec + 0.02, dur: beatDur, a: 7, b: 5, c: 1.5, d: -1.5 });
      cmds.push({ op: "pageCam", sel: `#${camId}`, at: b.startSec + 0.06, dur: beatDur, a: topStart, b: topEnd, c: 0, d: 1.05 });
      cmds.push({ op: "sheenSweep", sel: `#${sheenId}`, at: b.startSec + 0.25, dur: 1.5 });

      const strokesSvg = buildHighlightSvgLayers("l");
      const topMaskH = Math.max(0, liveHl.focusTopY);
      const botMaskY = Math.min(pageAsset.height, liveHl.focusBottomY);
      const botMaskH = Math.max(0, pageAsset.height - botMaskY);

      return `
        ${renderTopBookPill(b.pageLabel, true)}
        <div style="position:absolute;left:0;right:0;top:228px;height:845px;perspective:1500px;display:flex;align-items:center;justify-content:center">
          <div id="${stage3dId}" style="position:relative;width:${vpW + 44}px;padding:20px 22px 24px;border-radius:32px;background:${pal.cardBg};border:2px solid ${pal.cardBorder};box-shadow:0 42px 92px rgba(0,0,0,0.42)">
            <div style="position:absolute;right:-11px;top:18px;bottom:14px;width:11px;border-radius:0 12px 12px 0;background:repeating-linear-gradient(to bottom,#EDE4D2 0px,#EDE4D2 3px,#C8BDA8 4px)"></div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding:0 6px">
              <span style="font-size:15px;font-weight:900;letter-spacing:0.12em;color:${pal.subInk}">3D ARCHIVAL BOOK · ${esc(b.pageLabel.toUpperCase())}</span>
              <span style="font-size:15px;font-weight:900;letter-spacing:0.08em;color:${pal.acc}">● LIVE WORD HIGHLIGHT</span>
            </div>
            <div style="position:relative;width:${vpW}px;height:${vpH}px;border-radius:20px;overflow:hidden;background:#F7F1E3;border:1.5px solid ${pal.border2};box-shadow:inset 24px 0 36px rgba(15,23,42,0.16)">
              <div id="${camId}" style="position:absolute;left:0;top:${topStart}px;width:${vpW}px;height:${scaledH}px;transform-origin:50% ${Math.round(liveHl.cropCenterY * scale)}px">
                <img src="${esc(pageAsset.assetRelPath)}" width="${vpW}" height="${scaledH}" style="display:block;width:${vpW}px;height:${scaledH}px;filter:contrast(1.09) sepia(0.05)" />
                <svg viewBox="0 0 ${pageAsset.width} ${pageAsset.height}" width="${vpW}" height="${scaledH}" style="position:absolute;left:0;top:0">
                  ${topMaskH > 8 ? `<rect x="0" y="0" width="${pageAsset.width}" height="${topMaskH.toFixed(1)}" fill="#0F172A" fill-opacity="0.22"/>` : ""}
                  ${botMaskH > 8 ? `<rect x="0" y="${botMaskY.toFixed(1)}" width="${pageAsset.width}" height="${botMaskH.toFixed(1)}" fill="#0F172A" fill-opacity="0.22"/>` : ""}
                  ${strokesSvg}
                </svg>
              </div>
              <div id="${sheenId}" style="position:absolute;top:0;bottom:0;left:-45%;width:36%;background:linear-gradient(105deg,transparent 0%,rgba(255,255,255,0.42) 50%,transparent 100%);pointer-events:none"></div>
            </div>
          </div>
        </div>
        ${renderLiveTypeStage(b)}`;
    }

    // -------------------------------------------------------------------------
    // EFFECT 3: `book-3d-evidence-spread` (Investigative Full-Page Minimap +
    // Live-Drawn Callout Wire + Zoomed High-Res Live Word Highlight!)
    // -------------------------------------------------------------------------
    if (effect === "book-3d-evidence-spread") {
      const wrapId = uid("bksp");
      const wireId = uid("bkwir");
      const camId = uid("bkspcam");

      const miniW = 224;
      const miniH = Math.min(340, Math.round((pageAsset.height / pageAsset.width) * miniW));
      const miniScaleY = miniH / pageAsset.height;
      const boxTopMini = Math.max(4, Math.round(liveHl.focusTopY * miniScaleY));
      const boxHMini = Math.max(22, Math.min(miniH - boxTopMini - 4, Math.round((liveHl.focusBottomY - liveHl.focusTopY) * miniScaleY)));

      const mainW = 656;
      const mainH = 740;
      const mainScale = mainW / pageAsset.width;
      const mainScaledH = Math.round(pageAsset.height * mainScale);
      const topStart = Math.max(
        Math.min(0, mainH - mainScaledH),
        Math.min(0, Math.round(mainH * 0.42 - liveHl.cropCenterY * mainScale)),
      );

      cmds.push({ op: "blurIn", sel: `#${wrapId}`, at: b.startSec + 0.04, dur: 0.48, a: 26, b: 0.94 });
      cmds.push({ op: "draw", sel: `#${wireId}`, at: b.startSec + 0.22, dur: 0.65, dash: 420 });
      cmds.push({ op: "pageCam", sel: `#${camId}`, at: b.startSec + 0.08, dur: beatDur, a: topStart, b: topStart - 16, c: 0, d: 1.045 });

      const strokesSvg = buildHighlightSvgLayers("s");

      return `
        ${renderTopBookPill(b.pageLabel, true)}
        <div id="${wrapId}" style="position:absolute;left:56px;right:56px;top:244px;height:810px;display:flex;align-items:center;gap:28px">
          <div class="theme-card" style="width:252px;padding:16px 14px 20px;border-radius:24px;flex-shrink:0;transform:perspective(900px) rotateY(8deg)">
            <div style="font-size:13px;font-weight:900;letter-spacing:0.12em;color:${pal.acc};margin-bottom:10px;text-align:center">FULL PAGE · ${esc(b.pageLabel.toUpperCase())}</div>
            <div style="position:relative;width:${miniW}px;height:${miniH}px;margin:0 auto;border-radius:12px;overflow:hidden;background:#F5EFE0;border:1.5px solid ${pal.border2}">
              <img src="${esc(pageAsset.assetRelPath)}" width="${miniW}" height="${miniH}" style="display:block;width:100%;height:100%;object-fit:cover;filter:contrast(1.05)" />
              <div style="position:absolute;left:8px;right:8px;top:${boxTopMini}px;height:${boxHMini}px;border:3px solid ${pal.acc};border-radius:6px;background:${pal.accSoft};box-shadow:0 0 18px ${pal.acc}"></div>
            </div>
            <div style="margin-top:12px;font-size:14px;font-weight:800;color:${pal.subInk};text-align:center">${esc(clipWords(b.onScreen, "Cited Proof", 20))}</div>
          </div>

          <svg viewBox="0 0 56 260" width="56" height="260" fill="none" style="position:absolute;left:294px;top:275px;z-index:5;overflow:visible;pointer-events:none">
            <path id="${wireId}" d="M 0 130 C 28 130, 28 130, 56 130" stroke="${pal.acc}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="420" stroke-dashoffset="420"/>
            <circle cx="56" cy="130" r="7" fill="${pal.acc}"/>
          </svg>

          <div class="theme-card" style="flex:1;padding:18px 20px 22px;border-radius:28px;border:2.5px solid ${pal.acc}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <span style="font-size:15px;font-weight:900;letter-spacing:0.1em;color:${pal.acc}">● MAGNIFIED EVIDENCE · ${esc(b.pageLabel.toUpperCase())}</span>
              <span style="font-size:14px;font-weight:800;color:${pal.subInk}">${esc(channelHandle)}</span>
            </div>
            <div style="position:relative;width:${mainW}px;height:${mainH}px;border-radius:18px;overflow:hidden;background:#F7F1E3;border:1.5px solid ${pal.border2}">
              <div id="${camId}" style="position:absolute;left:0;top:${topStart}px;width:${mainW}px;height:${mainScaledH}px;transform-origin:50% ${Math.round(liveHl.cropCenterY * mainScale)}px">
                <img src="${esc(pageAsset.assetRelPath)}" width="${mainW}" height="${mainScaledH}" style="display:block;width:${mainW}px;height:${mainScaledH}px;filter:contrast(1.1) sepia(0.05)" />
                <svg viewBox="0 0 ${pageAsset.width} ${pageAsset.height}" width="${mainW}" height="${mainScaledH}" style="position:absolute;left:0;top:0">
                  ${strokesSvg}
                </svg>
              </div>
            </div>
          </div>
        </div>
        ${renderLiveTypeStage(b)}`;
    }

    // -------------------------------------------------------------------------
    // EFFECT 4: `book-3d-dolly-rack` (ShotCraft Rack-Focus Blur->Sharp + 3D Dolly!)
    // -------------------------------------------------------------------------
    const rackId = uid("bkrck");
    const camId = uid("bkrcam");
    const sheenId = uid("bkrshn");
    const vpW = 884;
    const vpH = 768;

    const allBoxes = pageAsset.words.filter((w) => w.box && w.box.x1 > w.box.x0);
    const minTextX = allBoxes.length > 0 ? Math.min(...allBoxes.map((w) => w.box.x0)) : 0;
    const maxTextX = allBoxes.length > 0 ? Math.max(...allBoxes.map((w) => w.box.x1)) : pageAsset.width;
    const safeSpanW = Math.max(pageAsset.width * 0.74, maxTextX - minTextX + 44);
    const zoomFactor = Math.max(1.02, Math.min(1.18, pageAsset.width / safeSpanW));
    const renderW = Math.round(vpW * zoomFactor);
    const scale = renderW / pageAsset.width;
    const scaledH = Math.round(pageAsset.height * scale);
    const textCenterPx = ((minTextX + maxTextX) / 2) * scale;
    const leftOffset = Math.max(vpW - renderW, Math.min(0, Math.round(vpW / 2 - textCenterPx)));

    const startY = liveHl.strokes[0]?.y ?? liveHl.cropCenterY;
    const endY = liveHl.strokes[liveHl.strokes.length - 1]?.y ?? liveHl.cropCenterY;
    const clampTop = (fy: number) =>
      Math.max(Math.min(0, vpH - scaledH), Math.min(0, Math.round(vpH * 0.43 - fy * scale)));
    const topStart = clampTop(startY);
    const topEnd = clampTop(endY);

    cmds.push({ op: "rackFocus", sel: `#${rackId}`, at: b.startSec + 0.02, dur: 0.62 });
    cmds.push({ op: "pageCam", sel: `#${camId}`, at: b.startSec + 0.06, dur: beatDur, a: topStart, b: topEnd, c: -1.1, d: 1.06 });
    cmds.push({ op: "sheenSweep", sel: `#${sheenId}`, at: b.startSec + 0.3, dur: 1.4 });

    const strokesSvg = buildHighlightSvgLayers("r");
    const bracketTop = Math.round(liveHl.focusTopY);
    const bracketH = Math.max(28, Math.round(liveHl.focusBottomY - liveHl.focusTopY));

    return `
      ${renderTopBookPill(b.pageLabel, true)}
      <div style="position:absolute;left:0;right:0;top:228px;height:845px;perspective:1450px;display:flex;align-items:center;justify-content:center">
        <div id="${rackId}" class="theme-card" style="width:${vpW + 44}px;padding:20px 22px 24px;border-radius:32px;border:2px solid ${pal.acc};box-shadow:0 40px 88px rgba(0,0,0,0.45)">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;padding:0 4px">
            <span style="font-size:15px;font-weight:900;letter-spacing:0.12em;color:${pal.acc}">● MACRO FOCUS RACK · ${esc(b.pageLabel.toUpperCase())}</span>
            <span style="font-size:15px;font-weight:800;color:${pal.subInk}">${esc(b.onScreen.toUpperCase())}</span>
          </div>
          <div style="position:relative;width:${vpW}px;height:${vpH}px;border-radius:20px;overflow:hidden;background:#F7F1E3;border:1.5px solid ${pal.border2}">
            <div id="${camId}" style="position:absolute;left:${leftOffset}px;top:${topStart}px;width:${renderW}px;height:${scaledH}px;transform-origin:50% ${Math.round(liveHl.cropCenterY * scale)}px">
              <img src="${esc(pageAsset.assetRelPath)}" width="${renderW}" height="${scaledH}" style="display:block;width:${renderW}px;height:${scaledH}px;filter:contrast(1.1) sepia(0.05)" />
              <svg viewBox="0 0 ${pageAsset.width} ${pageAsset.height}" width="${renderW}" height="${scaledH}" style="position:absolute;left:0;top:0">
                <rect x="${Math.max(8, minTextX - 18).toFixed(1)}" y="${bracketTop}" width="8" height="${bracketH}" rx="4" fill="${pal.acc}"/>
                ${strokesSvg}
              </svg>
            </div>
            <div id="${sheenId}" style="position:absolute;top:0;bottom:0;left:-45%;width:36%;background:linear-gradient(105deg,transparent 0%,rgba(255,255,255,0.45) 50%,transparent 100%);pointer-events:none"></div>
          </div>
        </div>
      </div>
      ${renderLiveTypeStage(b)}`;
  };

  // =========================================================================
  // `@between_pages` CLEAN KINETIC V4 + BOOK PEEK SIGNATURE HOOK INTRO (BEAT 0)
  // (Fuses Box-Free Full-Screen Kinetic Typography + Viewfinder Corners + Strikeout/Accent
  //  from Approved-5 & V4 Master WITH `@between_pages` Masthead + 3D Book Page Peek — ZERO V1 3D Head!)
  // =========================================================================

  const renderCleanKineticBetweenPagesHook = (
    b: ParsedBeatCopy,
    ev?: EnrichedBeatVisual,
  ): { html: string; id: string } => {
    addMotionSfx(0.05, "hook-hit", "cinema-deep", "whoosh-cinematic-161021.mp3", 0, 2.0);

    const cleanTitleText = (input.pkg.title || b.onScreen)
      .replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
    const titleWords = cleanTitleText.split(/\s+/).filter(Boolean);
    const titleSplit = Math.max(2, Math.ceil(titleWords.length * 0.48));
    const hookLine1 =
      titleWords.length >= 4 ? titleWords.slice(0, titleSplit).join(" ") : b.lead;
    const hookLine2 =
      titleWords.length >= 4 ? titleWords.slice(titleSplit).join(" ") : b.climax;
    const firstHookSentence = (b.voiceover.match(/^[^.!?]+[.!?]?/)?.[0] ?? b.voiceover).trim();
    const hookSubtitle = clipWords(firstHookSentence, b.microCaption, 132);
    const authorPart = input.author ? ` · ${clipWords(input.author, "", 22)}` : "";

    const mastId = uid("hmst");
    const headId = uid("hhd");
    const subId = uid("hsb");
    const capId = uid("hcap");
    const lineId = uid("hln");

    cmds.push({ op: "blurIn", sel: `#${mastId}`, at: 0.02, dur: 0.42, a: -18, b: 0.95 });
    cmds.push({ op: "blurIn", sel: `#${headId}`, at: 0.10, dur: 0.48, a: 28, b: 1.08 });
    cmds.push({ op: "blurIn", sel: `#${subId}`, at: 0.28, dur: 0.50, a: 22, b: 0.94 });
    cmds.push({ op: "draw", sel: `#${lineId}`, at: 0.46, dur: 0.72, dash: 680 });
    cmds.push({ op: "blurIn", sel: `#${capId}`, at: 0.52, dur: 0.46, a: 18, b: 0.96 });

    const hookIcon = ev?.phrases[0]?.icon ?? null;
    const hookIconSvgId = uid("hkico");
    if (hookIcon) {
      cmds.push({ op: "drawSvgPaths", sel: `#${hookIconSvgId}`, at: 0.14, dur: 0.82 });
    }

    const hookPage = resolvePageAssetForBeat(b.beat.sourcePage, input.pageAssets);
    let bookPeekHtml = "";
    if (hookPage) {
      const pkId = uid("hpk");
      cmds.push({ op: "blurIn", sel: `#${pkId}`, at: 0.34, dur: 0.52, a: 42, b: 0.94 });
      bookPeekHtml = `
        <div id="${pkId}" class="theme-card" style="position:absolute;left:50%;bottom:132px;transform:translateX(-50%) perspective(920px) rotateX(5deg) rotateZ(-1.1deg);width:820px;height:216px;border-radius:28px;padding:16px 24px;border:2px solid ${pal.acc};display:flex;align-items:center;gap:24px;overflow:hidden;z-index:7;backdrop-filter:blur(22px);-webkit-backdrop-filter:blur(22px)">
          <div style="width:142px;height:182px;border-radius:14px;overflow:hidden;border:1.5px solid ${pal.border2};flex-shrink:0;background:#F6F0E2;box-shadow:4px 8px 18px rgba(0,0,0,0.18)">
            <img src="${esc(hookPage.assetRelPath)}" style="width:100%;height:auto;display:block;filter:contrast(1.08)" />
          </div>
          <div style="flex:1;min-width:0;text-align:left">
            <div style="font-size:14px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">INSIDE THIS BOOK · ${esc(b.pageLabel.toUpperCase())}</div>
            <div style="font-size:25px;font-weight:800;color:${pal.ink};margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(clipWords(bookClean, "Original Book", 38))}</div>
            <div class="serif-it" style="font-size:24px;color:${pal.subInk};margin-top:6px;line-height:1.26">“${esc(clipWords(b.quoteSnippet, b.microCaption, 82))}”</div>
          </div>
        </div>`;
    }

    return {
      id: "kinetic-book-hook",
      html: `
        <div id="${mastId}" style="position:absolute;left:72px;right:72px;top:116px;display:flex;flex-direction:column;align-items:center;gap:10px;z-index:8">
          <div style="display:inline-flex;align-items:center;gap:12px;padding:10px 26px;border-radius:999px;background:${pal.cardBg};border:2px solid ${pal.acc};box-shadow:${pal.cardShadow}">
            ${openBookIconSvg(pal.ink, pal.acc, 24)}
            <span style="font-size:20px;font-weight:900;letter-spacing:0.04em;color:${pal.acc}">${esc(channelHandle)}</span>
            <span style="opacity:0.35;color:${pal.subInk}">|</span>
            <span style="font-size:17px;font-weight:800;letter-spacing:0.08em;color:${pal.ink}">BETWEEN PAGES</span>
          </div>
          <div style="font-size:19px;font-weight:700;color:${pal.subInk};letter-spacing:0.03em;text-align:center">
            📖 ${esc(clipWords(bookClean, "Book Insight", 44))}${esc(authorPart)} · <span style="color:${pal.acc};font-weight:800">${esc(b.pageLabel)}</span>
          </div>
        </div>
        <div style="position:absolute;left:84px;right:84px;top:410px;z-index:7;text-align:center">
          ${
            hookIcon
              ? `<div style="width:108px;height:108px;border-radius:30px;background:${pal.accSoft};border:2.5px solid ${pal.acc};margin:0 auto 28px;display:flex;align-items:center;justify-content:center;box-shadow:0 18px 44px ${pal.accSoft}">${drawableIconSvg(hookIcon, 58, pal.acc, hookIconSvgId)}</div>`
              : ""
          }
          <div id="${headId}" style="font-size:70px;font-weight:800;letter-spacing:-0.038em;line-height:1.08;color:${pal.ink}">${esc(hookLine1)}</div>
          <div style="position:relative;display:inline-block;margin-top:12px;padding-bottom:14px">
            <div id="${subId}" class="serif-it txt-acc" style="font-size:90px;line-height:1.04;text-shadow:0 0 42px ${pal.accSoft}">${esc(hookLine2)}</div>
            <svg viewBox="0 0 640 28" width="540" height="24" fill="none" style="position:absolute;left:50%;bottom:-4px;transform:translateX(-50%);overflow:visible">
              <path id="${lineId}" d="M 14 18 C 180 6, 460 8, 626 17" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-dasharray="680" stroke-dashoffset="680"/>
            </svg>
          </div>
          <div id="${capId}" style="margin:34px auto 0;max-width:820px;font-size:31px;color:${pal.subInk};line-height:1.36;font-weight:600;letter-spacing:-0.015em">${esc(hookSubtitle)}</div>
        </div>
        ${bookPeekHtml}`,
    };
  };

  // =========================================================================
  // ALL 4 USER-APPROVED VISUAL REFERENCE STYLES (MULTI-LAYER ANIMATED!)
  //   1. `cinema-broll`       — Option 1: Real HD 35mm Cinema B-Roll + Depth Dolly & Light Leaks
  //   2. `illustrated-motion` — Option 2: Rich 2.5D/3D Studio Illustration + Sweeping Spotlight & HUD Arc
  //   3. `vox-cutout-collage` — Option 3: Vox Dual Torn-Paper Photo Cutouts + Masking Tape + Live Marker Arrows
  //   4. `apple-glass-ui`     — Option 4: Apple VisionOS 3D Floating Frosted-Glass Panels + Cyan Hologram & Radar
  // =========================================================================

  const renderFourStyleAnimatedScene = (b: ParsedBeatCopy, asset: FourStyleBeatAsset): string => {
    const beatDur = Math.max(1.4, b.endSec - b.startSec);
    const dirSign = b.index % 2 === 0 ? 1 : -1;
    const helperText = asset.storyHelperCaption || asset.secondaryTag;

    // -------------------------------------------------------------------------
    // OPTION 1: Real HD Cinema B-Roll + Depth Dolly, Light Sweep & Story Context Chip
    // -------------------------------------------------------------------------
    if (asset.style === "cinema-broll") {
      const imgId = uid("cbr");
      const leakId = uid("cblk");
      const pillId = uid("cbpl");
      const capId = uid("cbcp");
      cmds.push({
        op: "kenBurns",
        sel: `#${imgId}`,
        at: b.startSec,
        dur: beatDur,
        a: 1.03,
        b: 1.13,
        c: dirSign * 18,
        d: -14,
      });
      cmds.push({ op: "sheenSweep", sel: `#${leakId}`, at: b.startSec + 0.12, dur: Math.min(2.6, beatDur) });
      cmds.push({ op: "blurIn", sel: `#${pillId}`, at: b.startSec + 0.05, dur: 0.4, a: -14, b: 0.95 });
      cmds.push({ op: "blurIn", sel: `#${capId}`, at: b.startSec + 0.22, dur: 0.44, a: 16, b: 0.96 });

      return `
        <div style="position:absolute;inset:0;overflow:hidden;background:#0F0C0A">
          <img id="${imgId}" src="${esc(asset.primaryRelPath)}" style="position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover;filter:contrast(1.05) saturate(1.08)" />
          <div id="${leakId}" style="position:absolute;left:-420px;top:-120px;width:520px;height:2200px;background:linear-gradient(90deg, transparent 0%, rgba(255,196,132,0.16) 48%, transparent 100%);transform:skewX(-18deg);pointer-events:none"></div>
          <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(10,10,12,0.50) 0%, rgba(10,10,12,0.03) 24%, rgba(10,10,12,0.12) 62%, rgba(8,8,10,0.88) 100%);pointer-events:none"></div>
        </div>
        <div style="position:absolute;left:0;right:0;top:134px;display:flex;justify-content:center;z-index:8;pointer-events:none">
          <div id="${pillId}" style="padding:13px 32px;border-radius:999px;background:rgba(24,20,18,0.66);border:1.5px solid rgba(255,255,255,0.28);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#FFFFFF;font-size:21px;font-weight:700;letter-spacing:0.03em;box-shadow:0 16px 40px rgba(0,0,0,0.35);white-space:nowrap">
            ${esc(channelHandle)} <span style="opacity:0.55">·</span> ${esc(b.pageLabel)}
          </div>
        </div>
        <div style="position:absolute;left:72px;right:72px;top:1335px;display:flex;justify-content:center;z-index:8;pointer-events:none">
          <div id="${capId}" style="padding:14px 28px;border-radius:22px;background:rgba(15,12,10,0.76);border:1.5px solid rgba(249,115,22,0.55);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 16px 36px rgba(0,0,0,0.45);text-align:center;max-width:900px">
            <div style="font-size:13px;font-weight:900;letter-spacing:0.14em;color:#FDBA74">${esc(asset.subjectTag.toUpperCase())}</div>
            <div style="font-size:22px;font-weight:700;color:#FFF7ED;margin-top:4px;line-height:1.25">${esc(helperText)}</div>
          </div>
        </div>
        ${renderLiveTypeStage(b, {
          ink: "#FFFFFF",
          pillBg: "#F97316",
          pillFg: "#FFFFFF",
          shadow: "0 4px 24px rgba(0,0,0,0.75)",
        })}`;
    }

    // -------------------------------------------------------------------------
    // OPTION 2: Rich 2.5D / 3D Studio Illustrated Diorama (Zero Unrelated HUD Arcs!)
    // -------------------------------------------------------------------------
    if (asset.style === "illustrated-motion") {
      const imgId = uid("ilm");
      const beamId = uid("ilbm");
      const pillId = uid("ilpl");
      const capId = uid("ilcp");

      cmds.push({
        op: "kenBurns",
        sel: `#${imgId}`,
        at: b.startSec,
        dur: beatDur,
        a: 1.01,
        b: 1.1,
        c: -dirSign * 14,
        d: -12,
      });
      cmds.push({ op: "rotate", sel: `#${beamId}`, at: b.startSec, dur: beatDur, a: -3, b: 3, svgOrigin: "540 320" });
      cmds.push({ op: "blurIn", sel: `#${pillId}`, at: b.startSec + 0.05, dur: 0.4, a: -14, b: 0.95 });
      cmds.push({ op: "blurIn", sel: `#${capId}`, at: b.startSec + 0.2, dur: 0.44, a: 16, b: 0.96 });

      return `
        <div style="position:absolute;inset:0;overflow:hidden;background:#0D1026">
          <img id="${imgId}" src="${esc(asset.primaryRelPath)}" style="position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover;filter:saturate(1.12) contrast(1.05)" />
          <svg viewBox="0 0 1080 1920" width="1080" height="1920" fill="none" style="position:absolute;inset:0;pointer-events:none">
            <defs>
              <radialGradient id="ilglow-${b.index}" cx="50%" cy="38%" r="52%">
                <stop offset="0%" stop-color="#FBBF24" stop-opacity="0.18"/>
                <stop offset="100%" stop-color="#FBBF24" stop-opacity="0"/>
              </radialGradient>
            </defs>
            <g id="${beamId}">
              <polygon points="540,240 180,1260 900,1260" fill="url(#ilglow-${b.index})"/>
            </g>
          </svg>
          <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(10,12,28,0.50) 0%, rgba(10,12,28,0) 24%, rgba(10,12,28,0.14) 64%, rgba(8,10,24,0.90) 100%);pointer-events:none"></div>
        </div>
        <div style="position:absolute;left:0;right:0;top:134px;display:flex;justify-content:center;z-index:8;pointer-events:none">
          <div id="${pillId}" style="padding:13px 32px;border-radius:999px;background:rgba(24,28,58,0.74);border:1.5px solid rgba(255,255,255,0.26);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#FFFFFF;font-size:21px;font-weight:700;white-space:nowrap">
            ${esc(channelHandle)} <span style="opacity:0.55">·</span> ${esc(b.pageLabel)}
          </div>
        </div>
        <div style="position:absolute;left:72px;right:72px;top:1335px;display:flex;justify-content:center;z-index:8;pointer-events:none">
          <div id="${capId}" style="padding:14px 28px;border-radius:22px;background:rgba(13,16,38,0.80);border:1.5px solid rgba(251,191,36,0.58);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 16px 36px rgba(0,0,0,0.5);text-align:center;max-width:900px">
            <div style="font-size:13px;font-weight:900;letter-spacing:0.14em;color:#FDE047">✦ ${esc(asset.subjectTag.toUpperCase())}</div>
            <div style="font-size:22px;font-weight:700;color:#F8FAFC;margin-top:4px;line-height:1.25">${esc(helperText)}</div>
          </div>
        </div>
        ${renderLiveTypeStage(b, {
          ink: "#FFFFFF",
          pillBg: "#FBBF24",
          pillFg: "#111827",
          shadow: "0 4px 24px rgba(0,0,0,0.8)",
        })}`;
    }

    // -------------------------------------------------------------------------
    // OPTION 3: Vox Full-Color Two-Photo Story Comparison + Single Clean Directional Arrow
    // -------------------------------------------------------------------------
    if (asset.style === "vox-cutout-collage") {
      const cutAId = uid("vxa");
      const cutBId = uid("vxb");
      const arrId = uid("vxar");
      const capId = uid("vxcp");
      const pillId = uid("vxpl");

      cmds.push({ op: "blurIn", sel: `#${pillId}`, at: b.startSec + 0.03, dur: 0.4, a: -14, b: 0.95 });
      cmds.push({ op: "cutoutSlap", sel: `#${cutAId}`, at: b.startSec + 0.06, dur: 0.5, a: -6, b: -2.0 });
      cmds.push({ op: "cutoutSlap", sel: `#${cutBId}`, at: b.startSec + 0.34, dur: 0.52, a: 7, b: 2.2 });
      cmds.push({ op: "draw", sel: `#${arrId}`, at: b.startSec + 0.56, dur: 0.68, dash: 560 });
      cmds.push({ op: "blurIn", sel: `#${capId}`, at: b.startSec + 0.64, dur: 0.42, a: 14, b: 0.96 });
      addMotionSfx(b.startSec + 0.08, "page-turn", "paper-slide", "SFX_01_01.wav", b.index, 1.45);
      addMotionSfx(b.startSec + 0.36, "card-pop", "vector-pop", "SFX_01_01.wav", b.index, 1.35);

      const secondImg = asset.secondaryRelPath ?? asset.primaryRelPath;

      return `
        <div style="position:absolute;inset:0;background:#F6F1E7;background-image:linear-gradient(to right, rgba(120,104,82,0.13) 1.5px, transparent 1.5px),linear-gradient(to bottom, rgba(120,104,82,0.13) 1.5px, transparent 1.5px);background-size:62px 62px">
          <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, transparent 58%, rgba(168,146,114,0.18) 100%);pointer-events:none"></div>
        </div>
        <div style="position:absolute;left:0;right:0;top:134px;display:flex;justify-content:center;z-index:8;pointer-events:none">
          <div id="${pillId}" style="padding:13px 34px;border-radius:999px;background:#FDFBF7;border:2px solid #292524;box-shadow:0 10px 26px rgba(41,37,36,0.10);color:#1C1917;font-size:21px;font-weight:700;white-space:nowrap">
            ${esc(channelHandle)} <span style="opacity:0.45">·</span> ${esc(b.pageLabel)}
          </div>
        </div>

        <!-- Photo Card A (Full-Color Editorial Photo — Before / Ignored Contrast) -->
        <div id="${cutAId}" style="position:absolute;left:68px;top:276px;width:584px;height:424px;padding:16px 16px 20px;background:#FFFFFF;border-radius:10px;box-shadow:0 22px 46px rgba(28,25,23,0.18), 0 4px 10px rgba(28,25,23,0.08);z-index:5">
          <div style="width:100%;height:100%;overflow:hidden;border-radius:6px;background:#E7E5E4">
            <img src="${esc(asset.primaryRelPath)}" style="width:100%;height:100%;object-fit:cover;object-position:center 50%;filter:contrast(1.04) saturate(1.06)" />
          </div>
          <div style="position:absolute;left:50%;top:-18px;transform:translateX(-50%) rotate(-3deg);width:164px;height:38px;background:rgba(236,204,108,0.76);box-shadow:0 3px 8px rgba(0,0,0,0.08)"></div>
          <div style="position:absolute;left:28px;top:28px;padding:7px 16px;border-radius:8px;background:rgba(28,25,23,0.86);color:#FEF3C7;font-size:14px;font-weight:900;letter-spacing:0.10em;box-shadow:0 6px 16px rgba(0,0,0,0.22)">${esc(asset.subjectTag.toUpperCase())}</div>
        </div>

        <!-- Photo Card B (Full-Color Editorial Photo — Target / Active Focus) -->
        <div id="${cutBId}" style="position:absolute;right:68px;top:764px;width:584px;height:434px;padding:16px 16px 20px;background:#FFFFFF;border-radius:10px;border:2.5px solid #D97706;box-shadow:0 26px 54px rgba(28,25,23,0.24), 0 4px 12px rgba(28,25,23,0.12);z-index:6">
          <div style="width:100%;height:100%;overflow:hidden;border-radius:6px;background:#E7E5E4">
            <img src="${esc(secondImg)}" style="width:100%;height:100%;object-fit:cover;object-position:center 50%;filter:contrast(1.05) saturate(1.08)" />
          </div>
          <div style="position:absolute;left:50%;top:-18px;transform:translateX(-50%) rotate(3deg);width:170px;height:38px;background:rgba(236,204,108,0.80);box-shadow:0 3px 8px rgba(0,0,0,0.08)"></div>
          <div style="position:absolute;left:28px;bottom:28px;padding:8px 18px;border-radius:8px;background:#D97706;color:#FFFFFF;font-size:14px;font-weight:900;letter-spacing:0.10em;box-shadow:0 8px 18px rgba(217,119,6,0.38)">✓ ${esc(asset.secondaryTag.toUpperCase())}</div>
        </div>

        <!-- Single Clean Curved Marker Arrow Connecting Card A -> Card B -->
        <svg viewBox="0 0 1080 1920" width="1080" height="1920" fill="none" style="position:absolute;inset:0;pointer-events:none;z-index:7">
          <g id="${arrId}" stroke-dasharray="560" stroke-dashoffset="560">
            <path d="M 676 490 C 808 504, 852 608, 796 736" stroke="rgba(250,204,21,0.55)" stroke-width="18" stroke-linecap="round"/>
            <path d="M 676 490 C 808 504, 852 608, 796 736" stroke="#C2410C" stroke-width="6" stroke-linecap="round"/>
            <path d="M 774 708 L 795 740 L 824 716" stroke="#C2410C" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
          </g>
        </svg>

        <!-- Plain-English Story Takeaway Strip -->
        <div style="position:absolute;left:72px;right:72px;top:1254px;display:flex;justify-content:center;z-index:8;pointer-events:none">
          <div id="${capId}" style="padding:14px 28px;border-radius:18px;background:#FFFFFF;border:2px solid #292524;box-shadow:0 12px 26px rgba(28,25,23,0.10);color:#1C1917;font-size:22px;font-weight:800;text-align:center;max-width:900px">
            ${esc(helperText)}
          </div>
        </div>

        ${renderLiveTypeStage(b, {
          ink: "#1C1917",
          pillBg: "#F59E0B",
          pillFg: "#1C1917",
        })}`;
    }

    // -------------------------------------------------------------------------
    // OPTION 4: Apple VisionOS 3D Frosted-Glass Story Card (Zero Earth Globe / Zero Fake Telemetry!)
    // -------------------------------------------------------------------------
    const holoId = uid("agh");
    const card1Id = uid("agc1");
    const card2Id = uid("agc2");
    const sheenId = uid("agsh");
    const scrubId = uid("agsc");
    const pillId = uid("agpl");

    cmds.push({ op: "blurIn", sel: `#${pillId}`, at: b.startSec + 0.04, dur: 0.4, a: -14, b: 0.95 });
    cmds.push({
      op: "kenBurns",
      sel: `#${holoId}`,
      at: b.startSec,
      dur: beatDur,
      a: 1.0,
      b: 1.1,
      c: 12,
      d: -10,
    });
    cmds.push({ op: "book3dTilt", sel: `#${card1Id}`, at: b.startSec + 0.1, dur: beatDur, a: 7, b: 9, c: 3, d: 5 });
    cmds.push({ op: "blurIn", sel: `#${card2Id}`, at: b.startSec + 0.24, dur: 0.44, a: 18, b: 0.95 });
    cmds.push({ op: "sheenSweep", sel: `#${sheenId}`, at: b.startSec + 0.32, dur: 1.45 });
    cmds.push({ op: "scaleX", sel: `#${scrubId}`, at: b.startSec + 0.28, dur: Math.max(0.8, beatDur * 0.72) });

    return `
      <div style="position:absolute;inset:0;overflow:hidden;background:radial-gradient(circle at 54% 34%, #0D253A 0%, #061220 56%, #030811 100%)">
        <div style="position:absolute;right:-160px;top:-200px;width:900px;height:1400px;background:linear-gradient(215deg, rgba(56,189,248,0.20) 0%, rgba(56,189,248,0.04) 48%, transparent 75%);transform:rotate(-12deg);pointer-events:none"></div>
        <img id="${holoId}" src="${esc(asset.primaryRelPath)}" style="position:absolute;inset:0;width:1080px;height:1920px;object-fit:cover;opacity:0.26;filter:blur(18px) saturate(1.25)" />
        <div style="position:absolute;inset:0;background:linear-gradient(180deg, rgba(3,8,17,0.46) 0%, transparent 25%, rgba(3,8,17,0.24) 64%, rgba(3,8,17,0.90) 100%);pointer-events:none"></div>
      </div>

      <!-- Frosted Cyan-Dot Top Pill -->
      <div style="position:absolute;left:0;right:0;top:134px;display:flex;justify-content:center;z-index:8;pointer-events:none">
        <div id="${pillId}" style="padding:13px 34px;border-radius:999px;background:rgba(15,32,52,0.68);border:1.5px solid rgba(125,211,252,0.34);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);color:#F0F9FF;font-size:21px;font-weight:700;display:inline-flex;align-items:center;gap:12px;box-shadow:0 16px 40px rgba(0,0,0,0.45);white-space:nowrap">
          <span style="width:11px;height:11px;border-radius:50%;background:#38BDF8;box-shadow:0 0 14px #38BDF8"></span>
          <span>${esc(channelHandle)} <span style="opacity:0.5">·</span> ${esc(b.pageLabel)}</span>
        </div>
      </div>

      <!-- 3D VisionOS Floating Frosted-Glass Story Window -->
      <div style="position:absolute;inset:0;perspective:1350px;z-index:6;pointer-events:none">
        <div id="${card1Id}" style="position:absolute;left:84px;top:290px;width:912px;border-radius:40px;padding:26px;overflow:hidden;background:linear-gradient(150deg, rgba(200,235,255,0.20) 0%, rgba(15,34,58,0.68) 100%);border:2px solid rgba(186,230,253,0.48);backdrop-filter:blur(26px) saturate(165%);-webkit-backdrop-filter:blur(26px) saturate(165%);box-shadow:0 40px 90px rgba(0,0,0,0.62), inset 0 2px 0 rgba(255,255,255,0.42)">
          <div style="position:relative;width:100%;height:540px;border-radius:26px;overflow:hidden;border:1.5px solid rgba(125,211,252,0.34);background:#040D1A">
            <img src="${esc(asset.primaryRelPath)}" style="width:100%;height:100%;object-fit:cover;object-position:center 50%;filter:saturate(1.16) contrast(1.08)" />
            <div style="position:absolute;left:22px;top:20px;padding:8px 18px;border-radius:999px;background:rgba(4,13,26,0.78);border:1.5px solid rgba(56,189,248,0.62);color:#7DD3FC;font-size:14px;font-weight:900;letter-spacing:0.12em">✦ ${esc(asset.subjectTag.toUpperCase())}</div>
          </div>
          <div style="margin-top:22px;padding:4px 8px">
            <div style="font-size:25px;font-weight:800;color:#F0F9FF;line-height:1.28">${esc(helperText)}</div>
            <div style="margin-top:18px;height:9px;border-radius:999px;background:rgba(255,255,255,0.14);overflow:hidden">
              <div id="${scrubId}" style="width:100%;height:100%;border-radius:999px;background:linear-gradient(90deg, #38BDF8, #A5F3FC);transform-origin:left center"></div>
            </div>
          </div>
          <div id="${sheenId}" style="position:absolute;top:0;left:-260px;width:220px;height:100%;background:linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.24) 50%, transparent 100%);transform:skewX(-20deg);pointer-events:none"></div>
        </div>
      </div>

      <!-- Secondary Frosted Takeaway Badge -->
      <div style="position:absolute;left:84px;right:84px;top:1058px;display:flex;justify-content:center;z-index:7;pointer-events:none">
        <div id="${card2Id}" style="padding:14px 32px;border-radius:999px;background:rgba(14,34,58,0.72);border:1.5px solid rgba(56,189,248,0.52);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);color:#BAE6FD;font-size:18px;font-weight:800;letter-spacing:0.08em;box-shadow:0 18px 40px rgba(0,0,0,0.45)">
          ✓ ${esc(asset.secondaryTag.toUpperCase())}
        </div>
      </div>

      ${renderLiveTypeStage(b, {
        ink: "#FFFFFF",
        pillBg: "#38BDF8",
        pillFg: "#04101D",
        shadow: "0 4px 24px rgba(0,0,0,0.8)",
      })}`;
  };

  // =========================================================================
  // BESPOKE PER-BEAT GENERATIVE REFERENCE ANIMATIONS (`bespoke-scene-director.ts`)
  // (100% unique custom SVG + Kinetic UI + GSAP choreography built specifically
  //  for each spoken beat — ZERO repeated 10-template shuffling!)
  // =========================================================================

  const renderBespokeReferenceScene = (b: ParsedBeatCopy, scene: BespokeBeatScene): string => {
    for (const an of scene.anims) {
      const sel = `#${an.scopedId}`;
      const at = Math.max(b.startSec + 0.02, Math.min(b.endSec - 0.2, +(b.startSec + an.atOffset).toFixed(3)));
      const dur = an.dur;

      if (an.op === "blurIn") {
        cmds.push({ op: "blurIn", sel, at, dur, a: an.dy ?? 24, b: an.scaleFrom ?? 0.94 });
      } else if (an.op === "draw") {
        cmds.push({ op: "drawAuto", sel, at, dur });
        addMotionSfx(at + 0.04, "card-pop", "vector-pop", "SFX_01_01.wav", b.index, 0.88);
      } else if (an.op === "strikeX") {
        cmds.push({ op: "scaleX", sel, at, dur });
        addMotionSfx(at, "scene-whoosh", "whip-accent", nextWhooshFile(), b.index, 1.35);
      } else if (an.op === "growY") {
        cmds.push({ op: "scaleY", sel, at, dur });
      } else if (an.op === "move") {
        cmds.push({
          op: "moveXY",
          sel,
          at,
          dur,
          a: an.fromX ?? -90,
          b: an.fromY ?? 0,
          c: an.toX ?? 90,
          d: an.toY ?? 0,
        });
      } else if (an.op === "rotate") {
        cmds.push({
          op: "rotate",
          sel,
          at,
          dur,
          a: an.fromDeg ?? -24,
          b: an.toDeg ?? 20,
          svgOrigin: an.origin,
        });
      } else if (an.op === "fadeDim") {
        cmds.push({ op: "fadeDim", sel, at, dur, a: an.toOpacity ?? 0.18 });
      } else if (an.op === "pop") {
        cmds.push({ op: "pop", sel, at, dur });
        addMotionSfx(at, "card-pop", "vector-pop", nextPopFile(), b.index, 1.45);
      } else if (an.op === "keyTap") {
        cmds.push({ op: "keyTap", sel, at, dur });
        addMotionSfx(at + 0.06, "card-pop", "vector-pop", "SFX_01_01.wav", b.index, 1.55);
      } else if (an.op === "counter") {
        cmds.push({
          op: "counter",
          sel,
          at,
          dur,
          a: an.fromNum ?? 0,
          b: an.toNum ?? 100,
          prefix: an.prefix ?? "",
          suffix: an.suffix ?? "",
        });
      }
    }

    return `
      ${renderTopBookPill(b.pageLabel)}
      <div class="bespoke-stage" style="position:absolute;left:70px;top:226px;width:940px;height:1020px;display:flex;align-items:center;justify-content:center;z-index:6">
        ${scene.markup}
      </div>
      ${renderLiveTypeStage(b)}`;
  };

  // Synchronous unit-test fallback (box-free Clean Kinetic Editorial Typography + Self-Drawing SVG Icon)
  const renderCleanKineticFallbackScene = (b: ParsedBeatCopy, ev?: EnrichedBeatVisual): string => {
    const leadId = uid("kfld");
    const climId = uid("kfcl");
    const lineId = uid("kfln");
    const icon = ev?.phrases[0]?.icon ?? null;
    const icoId = uid("kfico");

    cmds.push({ op: "blurIn", sel: `#${leadId}`, at: b.startSec + 0.06, dur: 0.45, a: 24, b: 0.96 });
    cmds.push({ op: "blurIn", sel: `#${climId}`, at: b.startSec + 0.24, dur: 0.48, a: 20, b: 0.94 });
    cmds.push({ op: "draw", sel: `#${lineId}`, at: b.startSec + 0.42, dur: 0.72, dash: 560 });
    if (icon) {
      cmds.push({ op: "drawSvgPaths", sel: `#${icoId}`, at: b.startSec + 0.12, dur: 0.78 });
    }

    return `
      ${renderTopBookPill(b.pageLabel)}
      <div style="position:absolute;left:88px;right:88px;top:460px;text-align:center">
        ${
          icon
            ? `<div style="width:128px;height:128px;border-radius:36px;background:${pal.accSoft};border:2.5px solid ${pal.acc};margin:0 auto 30px;display:flex;align-items:center;justify-content:center">${drawableIconSvg(icon, 68, pal.acc, icoId)}</div>`
            : ""
        }
        <div id="${leadId}" style="font-size:60px;font-weight:800;letter-spacing:-0.035em;line-height:1.12;color:${pal.ink}">${esc(b.lead)}</div>
        <div style="position:relative;display:inline-block;margin-top:14px;padding-bottom:14px">
          <div id="${climId}" class="serif-it txt-acc" style="font-size:84px;line-height:1.05">${esc(b.climax)}</div>
          <svg viewBox="0 0 520 26" width="460" height="22" fill="none" style="position:absolute;left:50%;bottom:-4px;transform:translateX(-50%);overflow:visible">
            <path id="${lineId}" d="M 12 16 C 150 6, 370 8, 508 15" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-dasharray="560" stroke-dashoffset="560"/>
          </svg>
        </div>
      </div>
      ${renderLiveTypeStage(b)}`;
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
    addMotionSfx(panAt, "scene-whoosh", "cinema-deep", "14 Quick Swing.wav", b.index, 1.9);

    const svgHighlight =
      highlightShape === "underline"
        ? `<svg viewBox="0 0 620 44" width="620" height="44" fill="none" style="position:absolute;left:16px;bottom:-8px;overflow:visible"><path id="${strokeId}" d="M 8 24 C 170 8, 420 10, 604 22 C 440 34, 210 36, 64 34" stroke="${pal.acc}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1860" stroke-dashoffset="1860"/></svg>`
        : highlightShape === "box"
          ? `<svg viewBox="0 0 700 170" width="700" height="170" fill="none" style="position:absolute;left:-16px;top:-12px;width:calc(100% + 32px);height:calc(100% + 24px);overflow:visible"><path id="${strokeId}" d="M 20 22 L 680 18 L 684 150 L 16 152 L 20 22" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1860" stroke-dashoffset="1860"/></svg>`
          : `<svg viewBox="0 0 820 184" width="820" height="184" fill="none" style="position:absolute;left:-18px;top:-16px;width:calc(100% + 36px);height:calc(100% + 32px);overflow:visible"><path id="${strokeId}" d="M 34 94 C 30 28, 224 12, 414 14 C 618 16, 792 38, 788 94 C 784 150, 598 170, 402 168 C 198 166, 26 140, 52 78" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1860" stroke-dashoffset="1860"/></svg>`;

    return `
      ${renderTopBookPill(b.pageLabel)}
      <div id="${trackId}" style="position:absolute;left:540px;top:830px;display:flex;align-items:center;gap:28px;white-space:nowrap">
        <span id="${leadId}" style="font-size:50px;font-weight:600;letter-spacing:-0.03em;color:${pal.subInk}">${esc(b.lead)}</span>
        <span id="${focId}" style="position:relative;display:inline-flex;align-items:center;padding:22px 58px">
          <span style="font-size:70px;font-weight:800;letter-spacing:-0.038em;color:${pal.ink}">${esc(clipWords(b.climax, "Remember this.", 24))}</span>
          ${svgHighlight}
        </span>
      </div>
      ${renderLiveTypeStage(b)}`;
  };

  // =========================================================================
  // ASSEMBLE FULL EPISODE BEAT BY BEAT
  // =========================================================================

  const compulsoryBookBeats = selectCompulsoryBookBeats(parsedBeats, input.pageAssets, input.scenes, epSeed);
  const book3dEffects: Book3dEffectKind[] = [
    "book-3d-lifted-cutout",
    "book-3d-optical-loupe",
    "book-3d-evidence-spread",
    "book-3d-dolly-rack",
  ];
  let bookAppearanceCount = 0;

  const widgetSequence: string[] = [];
  const sceneBlocksHtml: string[] = [];
  const usedHighTechModules = new Set<HighTechModuleKind>();
  if (input.highTechScenes) {
    for (const s of input.highTechScenes.values()) usedHighTechModules.add(s.module);
  }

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
      addMotionSfx(Math.max(0.28, b.startSec - 0.05), "scene-whoosh", "whip-accent", nextWhooshFile(), idx, 1.8);
    }

    const ev = input.enrichedVisuals?.get(idx);
    const bespoke = input.bespokeScenes?.get(idx);
    const fourStyle = input.fourStyleVisuals?.get(idx);
    const preplannedHighTech = input.highTechScenes?.get(idx);
    let inner = "";

    if (isFirst) {
      const hk = renderCleanKineticBetweenPagesHook(b, ev);
      inner = hk.html;
      widgetSequence.push(hk.id);
    } else if (compulsoryBookBeats.has(idx)) {
      const effect = book3dEffects[(bookAppearanceCount + (epSeed % book3dEffects.length)) % book3dEffects.length];
      bookAppearanceCount++;
      widgetSequence.push(effect);
      inner = renderCinematic3dBookScene(b, effect);
    } else if (isClosingActionCtaBeat(b.voiceover, isLast)) {
      const ctaCardId = uid("ctac");
      const isSaveAction = /\b(save|bookmark)\b/i.test(b.voiceover);
      cmds.push({ op: "blurIn", sel: `#${ctaCardId}`, at: b.startSec + 0.04, dur: 0.46, a: 24, b: 0.94 });
      const actionBadge = isSaveAction ? "SAVE THIS IDEA FOR LATER" : "NEXT PAGE DAILY";
      const actionHeading = isSaveAction ? "Bookmark Before You Scroll" : channelHandle;
      const actionIconHtml = isSaveAction
        ? `<svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="${pal.onAcc}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`
        : openBookIconSvg(pal.onAcc, pal.onAcc, 48);
      inner = `
        ${renderTopBookPill(b.pageLabel)}
        <div id="${ctaCardId}" class="theme-card" style="position:absolute;left:84px;width:912px;top:370px;padding:52px 44px;border-radius:36px;border:2.5px solid ${pal.acc};text-align:center">
          <div style="width:96px;height:96px;border-radius:28px;background:${pal.acc};margin:0 auto 22px;display:flex;align-items:center;justify-content:center;box-shadow:0 16px 40px ${pal.accSoft}">
            ${actionIconHtml}
          </div>
          <div style="font-size:18px;font-weight:900;letter-spacing:0.16em;color:${pal.acc}">${actionBadge}</div>
          <div style="font-size:48px;font-weight:900;color:${pal.ink};margin-top:10px;line-height:1.15">${esc(actionHeading)}</div>
          <div style="font-size:25px;color:${pal.subInk};margin-top:18px;font-weight:600">📖 ${esc(clipWords(bookClean, "Featured Book", 46))} · ${esc(b.pageLabel)}</div>
        </div>
        ${renderLiveTypeStage(b)}`;
      widgetSequence.push("between-pages-cta-beat");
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
    } else if (preplannedHighTech) {
      inner = renderHighTechPureCodeScene({
        spec: preplannedHighTech,
        pal,
        startSec: b.startSec,
        endSec: b.endSec,
        midSec: b.midSec,
        topPillHtml: renderTopBookPill(b.pageLabel),
        bottomLiveTypeHtml: renderLiveTypeStage(b),
        uid,
        pushCmd: (c) => cmds.push(c),
        onMotionSfx: (at, kind) => {
          if (kind === "whoosh") addMotionSfx(at, "scene-whoosh", "whip-accent", nextWhooshFile(), idx, 1.4);
          else addMotionSfx(at, "card-pop", "vector-pop", nextPopFile(), idx, 1.45);
        },
      });
      widgetSequence.push(`hightech:${preplannedHighTech.module}`);
    } else if (fourStyle) {
      inner = renderFourStyleAnimatedScene(b, fourStyle);
      widgetSequence.push(`style4:${fourStyle.style}`);
    } else if (bespoke) {
      inner = renderBespokeReferenceScene(b, bespoke);
      widgetSequence.push(`bespoke:${bespoke.metaphorId}`);
    } else {
      const autoMod = selectSemanticModuleForBeat(b.voiceover, usedHighTechModules, (epSeed + idx * 3) % 12);
      const autoSpec = buildDeterministicBeatSpec(idx, b.voiceover, b.onScreen, autoMod, ev);
      inner = renderHighTechPureCodeScene({
        spec: autoSpec,
        pal,
        startSec: b.startSec,
        endSec: b.endSec,
        midSec: b.midSec,
        topPillHtml: renderTopBookPill(b.pageLabel),
        bottomLiveTypeHtml: renderLiveTypeStage(b),
        uid,
        pushCmd: (c) => cmds.push(c),
        onMotionSfx: (at, kind) => {
          if (kind === "whoosh") addMotionSfx(at, "scene-whoosh", "whip-accent", nextWhooshFile(), idx, 1.4);
          else addMotionSfx(at, "card-pop", "vector-pop", nextPopFile(), idx, 1.45);
        },
      });
      widgetSequence.push(`hightech:${autoSpec.module}`);
    }

    sceneBlocksHtml.push(`<div class="pm-scene" id="${scId}"><div class="pm-cam" id="${camId}">${inner}</div></div>`);
  });

  // =========================================================================
  // `@between_pages` SIGNATURE ENDING CARD (`sc-outro`)
  // =========================================================================

  const outroStart = Math.min(durationSec - 0.65, +(audioOffset + input.totalDuration + 0.25).toFixed(3));
  const outroLockId = uid("outlk");
  sceneWindows.push({
    id: "sc-outro",
    start: outroStart,
    end: durationSec,
    camId: "cam-outro",
    exitAt: durationSec + 5,
  });
  cmds.push({ op: "blurIn", sel: `#${outroLockId}`, at: outroStart, dur: 0.45, a: 22, b: 0.92 });
  addMotionSfx(outroStart, "payoff-riser", "cinema-deep", "SFX_01_07.wav", parsedBeats.length, 1.8);

  const bylineCite = input.author ? `${bookClean} · ${input.author}` : bookClean;
  const firstPage = parsedBeats[0]?.pageLabel ?? "P. 1";
  const lastPage = parsedBeats[parsedBeats.length - 1]?.pageLabel ?? firstPage;
  const pageSpanLabel = firstPage === lastPage ? firstPage : `${firstPage} – ${lastPage}`;
  const rawCtaTail = input.pkg.cta
    .replace(/\bBookReel\b/gi, channelHandle)
    .replace(new RegExp(`^follow\\s+${channelHandle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*(?:for\\s+)?`, "i"), "")
    .replace(/^follow\s+for\s+/i, "")
    .replace(/[.!]+$/, "")
    .trim();
  const outroSubCta = rawCtaTail.length >= 4 ? clipWords(rawCtaTail, "Next page daily", 36) : "Next page daily";

  sceneBlocksHtml.push(`
    <div class="pm-scene" id="sc-outro">
      <div class="pm-cam" id="cam-outro">
        <div id="${outroLockId}" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:880px;text-align:center">
          <div style="width:118px;height:118px;border-radius:32px;background:${pal.acc};margin:0 auto 24px;display:flex;align-items:center;justify-content:center;box-shadow:0 20px 50px ${pal.accSoft}">
            ${openBookIconSvg(pal.onAcc, pal.onAcc, 62)}
          </div>
          <div style="font-size:22px;font-weight:900;letter-spacing:0.18em;color:${pal.acc}">BETWEEN PAGES</div>
          <div style="font-size:56px;font-weight:900;letter-spacing:-0.03em;color:${pal.ink};margin-top:6px">${esc(channelHandle)}</div>
          <div class="theme-card" style="margin:28px auto 0;padding:24px 34px;border-radius:26px;max-width:780px">
            <div style="font-size:15px;font-weight:900;letter-spacing:0.12em;color:${pal.subInk}">REFERENCED BOOK · ${esc(pageSpanLabel.toUpperCase())}</div>
            <div style="font-size:27px;font-weight:800;color:${pal.ink};margin-top:8px">📖 ${esc(clipWords(bylineCite, "Featured Book", 56))}</div>
          </div>
          <div style="display:inline-flex;align-items:center;gap:14px;margin-top:28px;padding:18px 40px;border-radius:999px;background:${pal.acc};color:${pal.onAcc};font-size:25px;font-weight:800;box-shadow:0 16px 40px ${pal.accSoft}">
            <span>Follow ${esc(channelHandle)}</span>
            <span>·</span>
            <span style="font-weight:600;font-size:22px">${esc(outroSubCta)}</span>
          </div>
        </div>
      </div>
    </div>`);

  return finalizeProMotionHtml({
    input,
    pal,
    motionProfile,
    durationSec,
    audioOffset,
    fps,
    sceneBlocksHtml,
    sceneWindows,
    cmds,
    rawSfxQueue,
    widgetSequence,
    bookBeatIndices: [...compulsoryBookBeats].sort((a, b) => a - b),
  });
}

function renderThemeBackdropHtml(pal: ThemeWorldPalette): string {
  const softBokeh = `
    <div id="bokeh-tl" style="position:absolute;left:-170px;top:-140px;width:580px;height:580px;border-radius:50%;pointer-events:none;border:48px solid ${pal.accSoft};filter:blur(28px)"></div>
    <div id="bokeh-br" style="position:absolute;right:-170px;bottom:-140px;width:540px;height:540px;border-radius:50%;pointer-events:none;border:46px solid ${pal.accSoft};filter:blur(28px)"></div>`;
  if (pal.patternKind === "ruled-paper") {
    return `
      <div style="position:absolute;inset:0;pointer-events:none;background-image:repeating-linear-gradient(to bottom, transparent 0px, transparent 55px, rgba(120,83,42,0.08) 56px)"></div>
      <div style="position:absolute;left:76px;top:0;bottom:0;width:2px;background:rgba(185,28,28,0.16);pointer-events:none"></div>
      ${softBokeh}`;
  }
  if (pal.patternKind === "editorial-columns") {
    return `<div style="position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(to right, ${pal.border2} 1px, transparent 1px);background-size:270px 100%;opacity:0.45"></div>${softBokeh}`;
  }
  if (pal.patternKind === "blueprint-grid") {
    return `<div style="position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(to right, rgba(56,189,248,0.09) 1px, transparent 1px),linear-gradient(to bottom, rgba(56,189,248,0.09) 1px, transparent 1px);background-size:56px 56px"></div>${softBokeh}`;
  }
  if (pal.patternKind === "spotlight-cone") {
    return `<div style="position:absolute;left:50%;top:-220px;transform:translateX(-50%);width:1200px;height:1200px;border-radius:50%;pointer-events:none;background:radial-gradient(circle, ${pal.accSoft} 0%, transparent 68%)"></div>${softBokeh}`;
  }
  if (pal.patternKind === "cyber-grid") {
    return `
      <div style="position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(to right, rgba(148,163,184,0.08) 1px, transparent 1px),linear-gradient(to bottom, rgba(148,163,184,0.08) 1px, transparent 1px);background-size:64px 64px"></div>
      <div id="bokeh-tl" style="position:absolute;left:-180px;top:-150px;width:680px;height:680px;border-radius:50%;pointer-events:none;background:radial-gradient(circle, ${pal.accSoft} 0%, transparent 70%)"></div>
      <div id="bokeh-br" style="position:absolute;right:-180px;bottom:-150px;width:700px;height:700px;border-radius:50%;pointer-events:none;background:radial-gradient(circle, ${pal.accSoft} 0%, transparent 70%)"></div>`;
  }
  return `${softBokeh}`;
}

function finalizeProMotionHtml(opts: {
  input: ProMotionBuildInput;
  pal: ThemeWorldPalette;
  motionProfile: MotionProfile;
  durationSec: number;
  audioOffset: number;
  fps: number;
  sceneBlocksHtml: string[];
  sceneWindows: Array<{ id: string; start: number; end: number; camId: string; exitAt: number }>;
  cmds: RuntimeCmd[];
  rawSfxQueue: ProMotionSfxMoment[];
  widgetSequence: string[];
  bookBeatIndices: number[];
}): ProMotionBuildOutput {
  const {
    input,
    pal,
    motionProfile,
    durationSec,
    audioOffset,
    fps,
    sceneBlocksHtml,
    sceneWindows,
    cmds,
    rawSfxQueue,
    widgetSequence,
    bookBeatIndices,
  } = opts;

  rawSfxQueue.sort((a, b) => a.timeSec - b.timeSec);
  const sfxMoments: ProMotionSfxMoment[] = [];
  for (const cand of rawSfxQueue) {
    if (cand.timeSec > durationSec - 0.16) continue;
    const prev = sfxMoments[sfxMoments.length - 1];
    if (prev && cand.timeSec - prev.timeSec < 2.2) continue;
    sfxMoments.push(cand);
  }

  const musicHtml = input.music
    ? `<audio id="music" src="assets/music.wav" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="10" data-volume="0.15"></audio>`
    : "";
  const sfxHtml = input.sfx
    ? `<audio id="sfx" src="assets/sfx.wav" data-start="0" data-duration="${durationSec.toFixed(3)}" data-track-index="15" data-volume="1"></audio>`
    : "";

  const backdropHtml = renderThemeBackdropHtml(pal);

  const runtimeDataJson = JSON.stringify({
    duration: durationSec,
    motion: motionProfile,
    accent: pal.acc,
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
  :root {
    --ink: ${pal.ink};
    --sub-ink: ${pal.subInk};
    --muted-ink: ${pal.mutedInk};
    --acc: ${pal.acc};
    --acc-2: ${pal.acc2};
    --acc-soft: ${pal.accSoft};
    --on-acc: ${pal.onAcc};
    --card-bg: ${pal.cardBg};
    --card-border: ${pal.cardBorder};
    --surface-2: ${pal.surface2};
    --border-2: ${pal.border2};
  }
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
  .stage { position: relative; width: 1080px; height: 1920px; overflow: hidden; background: ${pal.bgCss}; }
  .clip { position: absolute; inset: 0; }
  .pm-scene { position: absolute; inset: 0; opacity: 0; visibility: hidden; pointer-events: none; }
  .pm-cam { position: absolute; inset: 0; transform-origin: 50% 50%; }
  .serif-it { font-family: "Instrument Serif", Georgia, "Times New Roman", serif; font-style: italic; font-weight: 400; }
  .txt-acc { color: ${pal.acc}; }
  .theme-card, .white-card {
    background: ${pal.cardBg};
    border: 1.5px solid ${pal.cardBorder};
    border-radius: 30px;
    box-shadow: ${pal.cardShadow};
  }
  .bespoke-stage svg { display: block; width: 100%; height: 100%; overflow: visible; }
  .k-pill {
    display: inline-flex; align-items: center; justify-content: center;
    height: 90px; padding: 0 40px; border-radius: 999px;
    font-size: 33px; font-weight: 700; letter-spacing: -0.025em; white-space: nowrap;
  }
  .k-pill-acc { background: ${pal.acc}; color: ${pal.onAcc}; box-shadow: 0 14px 34px ${pal.accSoft}; }
  .k-pill-out { background: ${pal.cardBg}; color: ${pal.ink}; border: 2.5px solid ${pal.acc}; }

  .top-pill {
    position: absolute; left: 50%; top: 132px; transform: translateX(-50%);
    height: 54px; padding: 0 24px; border-radius: 999px;
    background: ${pal.cardBg};
    border: 1.5px solid ${pal.cardBorder};
    box-shadow: ${pal.cardShadow};
    display: inline-flex; align-items: center; gap: 11px;
    font-size: 16px; font-weight: 800; letter-spacing: 0.08em;
    color: ${pal.ink}; white-space: nowrap; z-index: 8;
    max-width: 960px;
  }

  .type-stage {
    position: absolute; left: 64px; right: 64px; bottom: 162px; height: 200px;
    display: flex; align-items: center; justify-content: center;
    z-index: 8; pointer-events: none;
  }
  .sub-chunk {
    position: absolute; left: 0; right: 0;
    display: flex; flex-wrap: wrap; align-items: center; justify-content: center;
    column-gap: 15px; row-gap: 12px;
    text-align: center; font-weight: 850; letter-spacing: -0.032em; line-height: 1.24;
    color: ${pal.ink}; opacity: 0; visibility: hidden;
  }
  .kw {
    display: inline-flex; align-items: center; position: relative;
    padding: 3px 4px; will-change: transform, opacity;
  }
  .kw-em { padding: 5px 22px; border-radius: 20px; overflow: visible; margin: 0 3px; }
  .kw-pill {
    position: absolute; inset: 0; border-radius: 20px;
    background: ${pal.acc};
    transform-origin: center center; opacity: 0; transform: scale(0.76); z-index: 0;
  }
  .kw-em-txt { position: relative; z-index: 1; font-weight: 900; text-shadow: none; }
</style>
</head>
<body>
<div id="root" class="stage stage-${esc(input.model)} theme-${esc(pal.id)}" data-composition-id="main" data-theme="${esc(pal.id)}" data-model="${esc(input.model)}" data-book-beats="${esc(bookBeatIndices.join(","))}" data-start="0" data-width="1080" data-height="1920" data-duration="${durationSec.toFixed(3)}" data-fps="${fps}">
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
  var m = d.motion || "optical";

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
        var exitProps =
          m === "slide"
            ? { autoAlpha: 0, x: -75, duration: Math.max(0.18, w.end - w.exitAt), ease: "power2.in" }
            : m === "spring"
              ? { autoAlpha: 0, scale: 1.05, duration: Math.max(0.18, w.end - w.exitAt), ease: "power2.in" }
              : m === "editorial"
                ? { autoAlpha: 0, y: -36, duration: Math.max(0.18, w.end - w.exitAt), ease: "power2.in" }
                : { autoAlpha: 0, scale: 0.94, filter: "blur(8px)", duration: Math.max(0.18, w.end - w.exitAt), ease: "power2.in" };
        tl.to(cam, exitProps, w.exitAt);
      }
    }
  });

  d.cmds.forEach(function (c) {
    if (c.op === "drawSvgPaths") {
      var strokes = document.querySelectorAll(c.sel + " .drw-s");
      if (!strokes.length) return;
      strokes.forEach(function (st, si) {
        gsap.set(st, { strokeDashoffset: 100 });
        tl.fromTo(
          st,
          { strokeDashoffset: 100 },
          { strokeDashoffset: 0, duration: Math.max(0.28, c.dur * 0.72), ease: "power2.out", immediateRender: false },
          c.at + si * 0.08
        );
      });
      return;
    }

    if (c.op === "drawAuto") {
      var target = document.querySelector(c.sel);
      if (!target) return;
      var childStrokes = target.querySelectorAll(".drw-s");
      if (childStrokes.length > 0) {
        childStrokes.forEach(function (st, si) {
          gsap.set(st, { strokeDashoffset: 100 });
          tl.fromTo(
            st,
            { strokeDashoffset: 100 },
            { strokeDashoffset: 0, duration: Math.max(0.25, c.dur * 0.78), ease: "power2.out", immediateRender: false },
            c.at + si * 0.06
          );
        });
      } else {
        gsap.set(target, { strokeDashoffset: 100 });
        tl.fromTo(
          target,
          { strokeDashoffset: 100 },
          { strokeDashoffset: 0, duration: c.dur, ease: "power2.out", immediateRender: false },
          c.at
        );
      }
      return;
    }

    var el = document.querySelector(c.sel);
    if (!el) return;
    if (el.namespaceURI === "http://www.w3.org/2000/svg" && el.hasAttribute("transform") && el.parentNode) {
      var wrapG = document.createElementNS("http://www.w3.org/2000/svg", "g");
      wrapG.setAttribute("transform", el.getAttribute("transform"));
      el.removeAttribute("transform");
      el.parentNode.insertBefore(wrapG, el);
      wrapG.appendChild(el);
    }

    if (c.op === "blurIn") {
      gsap.set(el, { autoAlpha: 0 });
      var fromVars =
        m === "slide"
          ? { autoAlpha: 0, x: 54, y: 0, scale: 0.98 }
          : m === "spring"
            ? { autoAlpha: 0, y: c.a == null ? 28 : c.a, scale: 0.88 }
            : m === "editorial"
              ? { autoAlpha: 0, y: c.a == null ? 36 : c.a, scale: 0.97 }
              : { autoAlpha: 0, y: c.a == null ? 24 : c.a, scale: c.b == null ? 0.94 : c.b, filter: "blur(10px)" };
      var toEase = m === "spring" ? "back.out(1.35)" : m === "slide" ? "power3.out" : "expo.out";
      tl.fromTo(
        el,
        fromVars,
        { autoAlpha: 1, x: 0, y: 0, scale: 1, filter: "blur(0px)", duration: c.dur, ease: toEase, immediateRender: false },
        c.at
      );
    } else if (c.op === "whipX") {
      gsap.set(el, { autoAlpha: 0, x: c.a || -56, scale: 0.94, filter: "blur(6px)" });
      tl.fromTo(
        el,
        { autoAlpha: 0, x: c.a || -56, scale: 0.94, filter: "blur(6px)" },
        { autoAlpha: 1, x: 0, scale: 1, filter: "blur(0px)", duration: c.dur, ease: "expo.out", immediateRender: false },
        c.at
      );
    } else if (c.op === "book3dTilt") {
      gsap.set(el, { rotationX: c.a || 8, rotationY: c.b || -5, scale: 0.94 });
      tl.fromTo(
        el,
        { rotationX: c.a || 8, rotationY: c.b || -5, scale: 0.94 },
        { rotationX: c.c || 2, rotationY: c.d || -1, scale: 1.0, duration: c.dur, ease: "sine.inOut", immediateRender: false },
        c.at
      );
    } else if (c.op === "liftCutout") {
      gsap.set(el, { autoAlpha: 0, y: 42, scale: 0.86, rotationX: 10 });
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 42, scale: 0.86, rotationX: 10 },
        { autoAlpha: 1, y: 0, scale: 1.02, rotationX: 0, duration: c.dur, ease: "back.out(1.45)", immediateRender: false },
        c.at
      );
    } else if (c.op === "rackFocus") {
      gsap.set(el, { autoAlpha: 0, scale: 0.90, rotationX: 8, rotationZ: -1.8, filter: "blur(9px)" });
      tl.fromTo(
        el,
        { autoAlpha: 0, scale: 0.90, rotationX: 8, rotationZ: -1.8, filter: "blur(9px)" },
        { autoAlpha: 1, scale: 1, rotationX: 1.5, rotationZ: 0, filter: "blur(0px)", duration: c.dur, ease: "power3.out", immediateRender: false },
        c.at
      );
    } else if (c.op === "sheenSweep") {
      gsap.set(el, { xPercent: 0 });
      tl.fromTo(
        el,
        { xPercent: 0 },
        { xPercent: 420, duration: c.dur, ease: "power2.inOut", immediateRender: false },
        c.at
      );
    } else if (c.op === "subChunk") {
      gsap.set(el, { autoAlpha: 0, y: 14, scale: 0.96 });
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 14, scale: 0.96 },
        { autoAlpha: 1, y: 0, scale: 1, duration: c.dur, ease: "power3.out", immediateRender: false },
        c.at
      );
      if (c.a && c.a > 0) {
        var fadeAt = Math.max(c.at + c.dur + 0.04, c.a - 0.11);
        tl.to(el, { autoAlpha: 0, y: -8, scale: 0.98, duration: Math.max(0.08, c.a - fadeAt), ease: "power2.in", immediateRender: false }, fadeAt);
        tl.set(el, { autoAlpha: 0 }, c.a);
      }
    } else if (c.op === "wordFocus") {
      gsap.set(el, { opacity: 0.72, scale: 1 });
      tl.fromTo(
        el,
        { opacity: 0.72, scale: 0.98 },
        { opacity: 1, scale: 1.04, duration: 0.14, ease: "power2.out", immediateRender: false },
        c.at
      );
      tl.to(el, { scale: 1, duration: 0.14, ease: "sine.out", immediateRender: false }, c.at + 0.14);
    } else if (c.op === "kwTxtFlip") {
      gsap.set(el, { color: c.prefix || "#FFFFFF", scale: 1 });
      tl.fromTo(
        el,
        { color: c.prefix || "#FFFFFF", scale: 0.95 },
        { color: c.suffix || "#04101D", scale: 1.03, duration: c.dur, ease: "back.out(1.7)", immediateRender: false },
        c.at
      );
      tl.to(el, { scale: 1, duration: 0.14, ease: "sine.out", immediateRender: false }, c.at + c.dur);
    } else if (c.op === "wordIn") {
      gsap.set(el, { autoAlpha: 0, y: 16, scale: 0.92 });
      tl.fromTo(
        el,
        { autoAlpha: 0, y: 16, scale: 0.92 },
        { autoAlpha: 1, y: 0, scale: 1, duration: c.dur, ease: "back.out(1.5)", immediateRender: false },
        c.at
      );
    } else if (c.op === "kwPill") {
      gsap.set(el, { autoAlpha: 0, scale: 0.74, transformOrigin: "center center" });
      tl.fromTo(
        el,
        { autoAlpha: 0, scale: 0.74 },
        { autoAlpha: 1, scale: 1, duration: c.dur, ease: "back.out(1.75)", immediateRender: false },
        c.at
      );
    } else if (c.op === "draw") {
      gsap.set(el, { strokeDashoffset: c.dash });
      tl.fromTo(el, { strokeDashoffset: c.dash }, { strokeDashoffset: 0, duration: c.dur, ease: "power3.out", immediateRender: false }, c.at);
    } else if (c.op === "scaleX") {
      var sxInit = { scaleX: 0, transformBox: "fill-box" };
      if (c.svgOrigin) sxInit.svgOrigin = c.svgOrigin;
      else sxInit.transformOrigin = "left center";
      gsap.set(el, sxInit);
      tl.fromTo(el, { scaleX: 0 }, { scaleX: 1, duration: c.dur, ease: "power2.out", immediateRender: false }, c.at);
    } else if (c.op === "scaleY") {
      gsap.set(el, { scaleY: 0.05, transformBox: "fill-box", transformOrigin: "center bottom" });
      tl.fromTo(el, { scaleY: 0.05 }, { scaleY: 1, duration: c.dur, ease: "expo.out", immediateRender: false }, c.at);
    } else if (c.op === "moveXY") {
      gsap.set(el, { x: c.a || 0, y: c.b || 0 });
      tl.fromTo(
        el,
        { x: c.a || 0, y: c.b || 0 },
        { x: c.c || 0, y: c.d || 0, duration: c.dur, ease: "power3.inOut", immediateRender: false },
        c.at
      );
    } else if (c.op === "fadeDim") {
      tl.to(el, { opacity: c.a == null ? 0.18 : c.a, duration: c.dur, ease: "power2.out" }, c.at);
    } else if (c.op === "pop") {
      gsap.set(el, { autoAlpha: 0, scale: 0.55, transformBox: "fill-box", transformOrigin: "center center" });
      tl.fromTo(
        el,
        { autoAlpha: 0, scale: 0.55 },
        { autoAlpha: 1, scale: 1, duration: c.dur, ease: "back.out(2.1)", immediateRender: false },
        c.at
      );
    } else if (c.op === "keyTap") {
      gsap.set(el, { transformBox: "fill-box", transformOrigin: "center center" });
      tl.to(el, { y: 12, scale: 0.94, duration: Math.max(0.1, c.dur * 0.4), ease: "power2.in" }, c.at);
      tl.to(el, { y: 0, scale: 1, duration: Math.max(0.14, c.dur * 0.6), ease: "back.out(2.2)" }, c.at + Math.max(0.1, c.dur * 0.4));
    } else if (c.op === "rotate") {
      var rInit = { rotation: c.a || 0, transformBox: "fill-box", transformOrigin: c.svgOrigin || "50% 50%" };
      gsap.set(el, rInit);
      tl.fromTo(el, { rotation: c.a || 0 }, { rotation: c.b || 45, duration: c.dur, ease: "power2.inOut", immediateRender: false }, c.at);
    } else if (c.op === "slideX") {
      gsap.set(el, { x: c.a || -240 });
      tl.fromTo(el, { x: c.a || -240 }, { x: c.b || 240, duration: c.dur, ease: "power2.inOut", immediateRender: false }, c.at);
    } else if (c.op === "panTrack") {
      gsap.set(el, { xPercent: -50, yPercent: -50, x: c.a || 240 });
      tl.fromTo(el, { xPercent: -50, yPercent: -50, x: c.a || 240 }, { xPercent: -50, yPercent: -50, x: c.b || -220, duration: c.dur, ease: "expo.inOut", immediateRender: false }, c.at);
    } else if (c.op === "kenBurns") {
      gsap.set(el, { scale: c.a || 1.02, x: 0, y: 0, filter: "blur(5px)" });
      tl.to(el, { filter: "blur(0px)", duration: 0.38, ease: "power2.out" }, c.at);
      tl.fromTo(
        el,
        { scale: c.a || 1.02, x: 0, y: 0 },
        { scale: c.b || 1.13, x: c.c || 18, y: c.d || -14, duration: c.dur, ease: "sine.inOut", immediateRender: false },
        c.at
      );
    } else if (c.op === "cutoutSlap") {
      gsap.set(el, { autoAlpha: 0, scale: 1.16, y: -38, rotation: c.a || -8 });
      tl.fromTo(
        el,
        { autoAlpha: 0, scale: 1.16, y: -38, rotation: c.a || -8 },
        { autoAlpha: 1, scale: 1, y: 0, rotation: c.b || -2.5, duration: c.dur, ease: "back.out(1.55)", immediateRender: false },
        c.at
      );
    } else if (c.op === "pageCam") {
      var yDelta = (c.b || 0) - (c.a || 0);
      var rotStart = c.c || 0;
      var zEnd = c.d || 1.045;
      gsap.set(el, { y: 0, scale: 1, rotation: rotStart });
      tl.fromTo(
        el,
        { y: 0, scale: 1, rotation: rotStart },
        { y: yDelta, scale: zEnd, rotation: 0, duration: c.dur, ease: "sine.inOut", immediateRender: false },
        c.at
      );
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

  return {
    html,
    durationSec,
    sfxMoments,
    widgetSequence,
    resolvedTheme: pal.id,
    bookBeatIndices,
  };
}
