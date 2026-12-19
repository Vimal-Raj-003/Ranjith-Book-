/**
 * High-Tech Pure-Code Scene-Matched Visual Reference Engine (`hightech-scene-engine.ts`).
 *
 * Core Philosophy ("Visually Act Out What the Scene Says — 100% Pure Code, 4K Crisp, Zero GPU"):
 *   Replaces blurry/random AI stock images and flat repetitive boxes with 12 distinct,
 *   Apple VisionOS / Linear / Vox-grade pure-code HTML5 + CSS3D + Vector SVG + GSAP 60fps
 *   motion-graphic modules that run identically on CPU-only cloud hosts (InstaBox) and local PCs.
 *
 *   Every non-book beat's spoken dialogue is analyzed semantically (with optional LLM storyboard
 *   refinement + instant deterministic semantic extraction) so the chosen module, labels, icons,
 *   cause->effect arrows, toggles, waveforms, and 3D glass panels literally depict what the
 *   narrator is explaining at that exact second — never random globes or unrelated decorations.
 */
import { extractJson, resolveProvider, runCli } from "../content/cli";
import type { ContentPackage } from "../content/schema";
import { getSetting } from "../db";
import type { ThemeWorldPalette } from "./pro-motion-engine";
import { findIcons, iconPaths } from "./scenes/icons";
import type { SceneIcon } from "./scenes/types";
import type { EnrichedBeatVisual } from "./word-visuals";

export type HighTechModuleKind =
  | "visionos-dual-glass"
  | "vox-editorial-cutout"
  | "neural-pathway-reroute"
  | "hightech-split-versus"
  | "interactive-mode-toggle"
  | "spotlight-xray-scanner"
  | "isometric-step-cascade"
  | "live-waveform-console"
  | "telemetry-benchmark-bars"
  | "momentum-spline-curve"
  | "habit-loop-rings"
  | "kinetic-command-spotlight";

export const ALL_HIGHTECH_MODULES: readonly HighTechModuleKind[] = [
  "visionos-dual-glass",
  "vox-editorial-cutout",
  "neural-pathway-reroute",
  "hightech-split-versus",
  "interactive-mode-toggle",
  "spotlight-xray-scanner",
  "isometric-step-cascade",
  "live-waveform-console",
  "telemetry-benchmark-bars",
  "momentum-spline-curve",
  "habit-loop-rings",
  "kinetic-command-spotlight",
] as const;

export interface HighTechBeatSpec {
  beatIndex: number;
  module: HighTechModuleKind;
  /** Short 2–4 word plain-English header chip naming the visual concept (e.g. "NEURAL PATHWAY LOCK"). */
  kickerTag: string;
  /** Left / Before / Trigger / Baseline state (2–5 words from the scene). */
  stateALabel: string;
  /** Short 4–7 word plain-English detail for State A. */
  stateASub: string;
  /** Right / After / Counter-Action / Target state (2–5 words from the scene). */
  stateBLabel: string;
  /** Short 4–7 word plain-English detail for State B. */
  stateBSub: string;
  /** Optional 3rd step/node label for 3-stage modules (`isometric-step-cascade`, `habit-loop-rings`, `spotlight-xray-scanner`). */
  stateCLabel: string;
  /** One clear 6–11 word takeaway strip directly summarizing what the visual shows. */
  helperCaption: string;
  /** Matched crisp outline vector icons for A, B, and C. */
  iconA: SceneIcon | null;
  iconB: SceneIcon | null;
  iconC: SceneIcon | null;
  /** Real numeric value if and only if the spoken sentence states an explicit number; otherwise null (never invent stats!). */
  explicitNumber: number | null;
  explicitUnit: string;
}

export interface HighTechRuntimeCmd {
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
    | "book3dTilt"
    | "sheenSweep"
    | "cutoutSlap"
    | "counter";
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

interface LlmSceneBriefItem {
  beatIndex: number;
  module: HighTechModuleKind;
  kickerTag: string;
  stateALabel: string;
  stateASub: string;
  stateBLabel: string;
  stateBSub: string;
  stateCLabel?: string;
  helperCaption: string;
  iconQueryA: string;
  iconQueryB: string;
  iconQueryC?: string;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function clipText(raw: string, fallback: string, maxChars: number): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim();
  if (!clean) return fallback;
  if (clean.length <= maxChars) return clean;
  const words = clean.split(" ");
  let out = "";
  for (const w of words) {
    const cand = out ? `${out} ${w}` : w;
    if (cand.length > maxChars) break;
    out = cand;
  }
  return (out || words[0].slice(0, maxChars)).replace(/[,:;.\s-]+$/, "");
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const STOP = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "are", "was", "were", "from",
  "have", "has", "had", "not", "but", "what", "when", "where", "which", "who", "will", "would",
  "can", "could", "should", "into", "onto", "over", "under", "they", "them", "their", "there",
  "then", "than", "just", "very", "more", "most", "some", "such", "only", "also", "even", "much",
  "many", "each", "every", "page", "book", "about", "because", "instead", "simply", "actually",
  "really", "often", "always", "never", "while", "without", "through", "between", "before", "after",
  "here", "almost", "everyone", "misses", "left", "itself", "one", "two", "make", "made", "does",
]);

function extractKeyPhrasesFromSentence(sentence: string): string[] {
  const clean = sentence.replace(/[“”"()[\]]/g, "").replace(/\s+/g, " ").trim();
  const clauses = clean
    .split(/(?:,|;|:|—|--|\b(?:instead|because|while|but|yet|rather than|whereas|until|so that)\b)/i)
    .map((c) => c.trim())
    .filter((c) => c.length >= 5);

  const out: string[] = [];
  for (const cl of clauses) {
    const words = cl
      .replace(/[^\p{L}\p{N}\s'-]/gu, "")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP.has(w.toLowerCase()));
    if (words.length >= 2) {
      const phrase = words
        .slice(0, 3)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
      if (!out.includes(phrase)) out.push(phrase);
    }
  }
  if (out.length === 0) {
    const fallbackWords = clean
      .replace(/[^\p{L}\p{N}\s'-]/gu, "")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP.has(w.toLowerCase()));
    if (fallbackWords.length > 0) {
      out.push(
        fallbackWords
          .slice(0, 3)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(" "),
      );
    }
  }
  return out;
}

/**
 * Picks the most semantically natural High-Tech Pure-Code module for a spoken sentence,
 * strictly avoiding any module already used in the same episode so every beat looks fresh.
 */
export function selectSemanticModuleForBeat(
  voiceover: string,
  usedModules: Set<HighTechModuleKind>,
  seedOffset = 0,
): HighTechModuleKind {
  const vo = voiceover.toLowerCase();
  const candidates: HighTechModuleKind[] = [];

  if (/\b(neural|pathway|brain|circuit|wire|wiring|route|outlet|channel|replace|counter habit|substitution)\b/.test(vo)) {
    candidates.push("neural-pathway-reroute", "hightech-split-versus", "habit-loop-rings");
  }
  if (/\b(voice|hear|listen|speak|spoken|sound|aloud|recite|recitation|silent|auditor|echo|tone)\b/.test(vo)) {
    candidates.push("live-waveform-console", "interactive-mode-toggle", "visionos-dual-glass");
  }
  if (/\b(instead|rather than|versus|not\b.*\bbut|stop|quit|erase|break|wrong|mistake|fail|shift)\b/.test(vo)) {
    candidates.push("hightech-split-versus", "vox-editorial-cutout", "interactive-mode-toggle");
  }
  if (/\b(spatial|room|layout|arrangement|ignore|priority|attention|focus|notice|spot|filter|distract|urgent)\b/.test(vo)) {
    candidates.push("visionos-dual-glass", "spotlight-xray-scanner", "vox-editorial-cutout");
  }
  if (/\b(loop|cycle|repeat|routine|cue|reward|habit|pattern|automatic|trigger)\b/.test(vo)) {
    candidates.push("habit-loop-rings", "neural-pathway-reroute", "isometric-step-cascade");
  }
  if (/\b(first|second|third|step|stage|begin|next|finally|process|sequence|combine)\b/.test(vo)) {
    candidates.push("isometric-step-cascade", "vox-editorial-cutout", "kinetic-command-spotlight");
  }
  if (/\b(more|less|drop|rise|grow|increase|decrease|confidence|standard|energy|exhaust|effort|level|rate)\b/.test(vo)) {
    candidates.push("telemetry-benchmark-bars", "momentum-spline-curve", "visionos-dual-glass");
  }
  if (/\b(trap|secret|hidden|truth|rule|reason|why|question|command|key)\b/.test(vo)) {
    candidates.push("kinetic-command-spotlight", "spotlight-xray-scanner", "visionos-dual-glass");
  }

  for (const c of candidates) {
    if (!usedModules.has(c)) {
      usedModules.add(c);
      return c;
    }
  }

  // Deterministic offset walk across non-audio modules (reserve `live-waveform-console` strictly for actual voice/sound sentences!)
  const generalPool = ALL_HIGHTECH_MODULES.filter((m) => m !== "live-waveform-console");
  for (let i = 0; i < generalPool.length; i++) {
    const pick = generalPool[(seedOffset + i) % generalPool.length];
    if (!usedModules.has(pick)) {
      usedModules.add(pick);
      return pick;
    }
  }

  return generalPool[seedOffset % generalPool.length];
}

async function resolveIconByQuery(query: string, usedIconNames: Set<string>): Promise<SceneIcon | null> {
  if (!query.trim()) return null;
  const hits = await findIcons(query, 6, { exclude: usedIconNames, minScore: 0.16 }).catch(() => []);
  for (const h of hits) {
    const paths = await iconPaths(h.name).catch(() => null);
    if (paths) {
      usedIconNames.add(h.name);
      return { name: h.name, paths, query, score: h.score };
    }
  }
  return null;
}

export function buildDeterministicBeatSpec(
  beatIndex: number,
  voiceover: string,
  onScreen: string,
  module: HighTechModuleKind,
  ev?: EnrichedBeatVisual,
): HighTechBeatSpec {
  const phrases = extractKeyPhrasesFromSentence(voiceover);
  const evLabels = (ev?.phrases ?? []).map((p) => p.label).filter(Boolean);

  const pA = ev?.contrast?.leftLabel || phrases[0] || evLabels[0] || clipText(onScreen, "Initial Pattern", 24);
  const pB =
    ev?.contrast?.rightLabel ||
    phrases[1] ||
    evLabels[1] ||
    (phrases[0] && onScreen && onScreen.toLowerCase() !== phrases[0].toLowerCase()
      ? clipText(onScreen, "Active Mechanism", 24)
      : "Active Response");
  const pC = phrases[2] || evLabels[2] || clipText(onScreen, "Locked Outcome", 24);

  const clauses = voiceover
    .replace(/\s+/g, " ")
    .split(/(?:,|;|:|—|--|\.\s+)/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);

  const subA = clipText(clauses[0] || pA, "What happens first in the scene", 44);
  const subB = clipText(clauses[1] || clauses[0] || pB, "How the mechanism actually responds", 44);
  const helper = clipText(voiceover.replace(/[.!?]+$/, ""), onScreen || "Visual breakdown of this insight", 68);

  const numMatch = voiceover.match(/\b(\d{1,3})(?:\s*(%|percent|seconds?|minutes?|hours?|days?|times?|x))?\b/i);
  const explicitNumber = numMatch ? Number(numMatch[1]) : null;
  const explicitUnit = numMatch?.[2] ? (numMatch[2].toLowerCase().startsWith("percent") ? "%" : numMatch[2]) : "";

  return {
    beatIndex,
    module,
    kickerTag: clipText(onScreen || pA, "SCENE BREAKDOWN", 26).toUpperCase(),
    stateALabel: clipText(pA, "Old Pattern", 24),
    stateASub: subA,
    stateBLabel: clipText(pB, "Active Shift", 24),
    stateBSub: subB,
    stateCLabel: clipText(pC, "Key Result", 24),
    helperCaption: helper,
    iconA: ev?.contrast?.leftIcon ?? ev?.phrases[0]?.icon ?? null,
    iconB: ev?.contrast?.rightIcon ?? ev?.phrases[1]?.icon ?? ev?.phrases[0]?.icon ?? null,
    iconC: ev?.phrases[2]?.icon ?? ev?.phrases[1]?.icon ?? null,
    explicitNumber: Number.isFinite(explicitNumber) ? explicitNumber : null,
    explicitUnit,
  };
}

const HIGHTECH_DIRECTOR_PROMPT = `You are an Apple Keynote / Linear / Vox Visual Storyboard Director for @between_pages short-form book reels.
For each requested beatIndex, translate the spoken dialogue sentence into ONE crystal-clear, literal High-Tech UI/Motion Reference Card so a viewer understands the sentence in 0.5 seconds — even on mute.

AVAILABLE HIGH-TECH PURE-CODE MODULES (pick a DIFFERENT module for every beat, matching the sentence's meaning):
- "visionos-dual-glass": Two 3D tilted Apple VisionOS frosted-glass floating windows (Window A = primary setup/concept diagram + slider; Window B = secondary focus detail). Best for spatial priority, mental models, perception, structure.
- "vox-editorial-cutout": Two crisp editorial polaroid/grid cutout cards connected by a single curved marker arrow (Card A -> Card B). Best for concrete cause->effect, shift from state A to state B, everyday examples.
- "neural-pathway-reroute": Live circuit routing diagram where an old pathway is blocked/dimmed and a glowing pulse reroutes into a new counter-pathway. Best for habits, brain wiring, replacing behaviors, thoughts.
- "hightech-split-versus": Side-by-side 3D Bento Duel (Left card = Mistake/Myth struck out; Right card = True Mechanism/Solution glowing). Best for "not X, instead Y" contrasts.
- "interactive-mode-toggle": Apple Control Center interactive switch sliding OFF (passive/wrong mode) -> ON (active/right mode) with live signal bars. Best for switching modes, passive vs active.
- "spotlight-xray-scanner": High-tech laser scanner dimming distractors and locking a glowing target frame onto what actually matters. Best for attention, hidden traps, priorities, filtering noise.
- "isometric-step-cascade": 3-layer 3D angled glass stack (01 -> 02 -> 03) lighting up in sequence. Best for 3-part sequences, step-by-step actions, progression.
- "live-waveform-console": Floating studio soundwave & mind-voice console with pulsing equalizer bars. Best for inner voice, speaking aloud, recitation, dialogue, listening.
- "telemetry-benchmark-bars": Clean dual-track comparison meter comparing low-impact vs high-impact approach (NO fake numbers!). Best for effort, confidence, standards, retention, energy.
- "momentum-spline-curve": Animated glowing bezier trajectory curve rising/shifting across a high-tech grid. Best for compounding, momentum, thresholds, fatigue curves, long-term change.
- "habit-loop-rings": Concentric 3-arc orbital cycle (Trigger -> Action -> Outcome). Best for loops, routines, automatic cycles, feedback systems.
- "kinetic-command-spotlight": Floating Spotlight search/insight palette dismissing false assumptions and highlighting the core rule with an animated Enter keycap. Best for counterintuitive rules or "why this happens".

STRICT CLARITY RULES:
1. 100% LITERAL SCENE & EPISODE CONTEXT MATCH:
   - Every visual card MUST directly depict the SPECIFIC concrete subject of THAT beat and episode.
   - CRITICAL FOR SHORT PIVOT LINES (like "Here is the trap almost everyone misses" or "Look closely at what happens next"): NEVER write generic filler like "Obvious Clues" or "Hidden Filter"! Read the surrounding episode beats and name the EXACT concrete objects/behaviors of this episode (e.g. in a Bright Colors vs Room Layout episode: stateALabel="Flashy Bright Color", stateBLabel="Useful Room Layout"; in a Tooth-Brushing Routine episode: stateALabel="Skip Tonight Once", stateBLabel="Tomorrow Excuse Trap").
   - NEVER invent fake statistics or robot jargon ("Live Telemetry", "Quantum Sync").
2. SHORT CRISP VISUAL TAGS (keep text brief so the visual icons & diagrams dominate):
   - \`kickerTag\`: 2–3 words uppercase naming the specific topic (e.g. "COUNTER-HABIT ROUTE", "ROOM OVER COLOR", "ROUTINE SKIP TRAP").
   - \`stateALabel\` & \`stateBLabel\`: 2–4 concrete words each (e.g. "Erase Old Habit" -> "Form Counter Habit", "Loud Bright Color" -> "Room Spatial Map").
   - \`stateASub\` & \`stateBSub\`: 4–6 plain words explaining A and B visually.
   - \`stateCLabel\`: 2–4 concrete words (a 2nd concrete distractor for "spotlight-xray-scanner", or 3rd outcome step for "isometric-step-cascade" / "habit-loop-rings").
   - \`helperCaption\`: 6–10 plain words summarizing what the scene shows.
   - \`iconQueryA\`, \`iconQueryB\`, \`iconQueryC\`: 2–3 concrete physical English nouns for vector icon lookup (e.g. "palette sparkles", "home layout", "coffee mug", "brain lock", "git branch bolt", "microphone wave").

Return ONLY valid JSON:
{
  "scenes": [
    {
      "beatIndex": 1,
      "module": "neural-pathway-reroute",
      "kickerTag": "NEURAL PATHWAY SHIFT",
      "stateALabel": "Erase Old Habit",
      "stateASub": "Pathway stays wired in brain",
      "stateBLabel": "Form Counter Habit",
      "stateBSub": "Redirects energy into new outlet",
      "stateCLabel": "Equal Advantage",
      "helperCaption": "Old neural wiring never vanishes—redirect it into a counter-habit",
      "iconQueryA": "ban circle",
      "iconQueryB": "git branch bolt",
      "iconQueryC": "shield check"
    }
  ]
}`;

/**
 * Plans High-Tech Pure-Code Scene-Matched specs for all non-book beats in an episode.
 * Uses 1 fast structured LLM call when available, and seamlessly merges/falls back to
 * deterministic semantic extraction + neural Tabler vector icons (`5,166` icons) in <10ms.
 */
export async function planHighTechEpisodeScenes(opts: {
  episodeId: string;
  pkg: ContentPackage;
  targetBeatIndices: number[];
  enrichedVisuals?: Map<number, EnrichedBeatVisual>;
  episodeSeed?: string;
  /** Set true in offline showcase scripts or unit tests to skip CLI subprocesses. */
  skipLlm?: boolean;
}): Promise<{ scenes: Map<number, HighTechBeatSpec>; notes: string[] }> {
  const scenes = new Map<number, HighTechBeatSpec>();
  const notes: string[] = [];
  if (opts.targetBeatIndices.length === 0) return { scenes, notes };

  const seedNum = hashStr(opts.episodeSeed ?? opts.episodeId);
  const usedModules = new Set<HighTechModuleKind>();
  const usedIcons = new Set<string>();

  let llmItems: LlmSceneBriefItem[] = [];
  if (!opts.skipLlm && process.env.BOOKREEL_SKIP_HIGHTECH_LLM !== "1") {
    try {
      const provider = resolveProvider(await getSetting("cliProvider").catch(() => null));
      const userPrompt = [
        `EPISODE TITLE: "${opts.pkg.title}"`,
        `FULL EPISODE BEATS:`,
        ...opts.pkg.beats.map((b, idx) => `  Beat ${idx}: "${b.voiceover}" (onScreen: "${b.onScreen ?? ""}")`),
        ``,
        `DESIGN HIGH-TECH SCENE CARDS FOR THESE TARGET BEAT INDICES ONLY: [${opts.targetBeatIndices.join(", ")}]`,
        `Start module variety with offset #${seedNum % ALL_HIGHTECH_MODULES.length} and NEVER repeat a module within this episode.`,
      ].join("\n");

      const raw = await runCli(provider, HIGHTECH_DIRECTOR_PROMPT, userPrompt);
      const parsed = extractJson<{ scenes?: LlmSceneBriefItem[] }>(raw);
      if (Array.isArray(parsed?.scenes)) {
        llmItems = parsed.scenes;
      }
    } catch {
      // Deterministic semantic engine below handles 100% of beats cleanly.
    }
  }

  for (let pos = 0; pos < opts.targetBeatIndices.length; pos++) {
    const bIdx = opts.targetBeatIndices[pos];
    const beat = opts.pkg.beats[bIdx];
    if (!beat) continue;

    const ev = opts.enrichedVisuals?.get(bIdx);
    const llm = llmItems.find((x) => x && x.beatIndex === bIdx);
    const validLlmModule =
      llm && (ALL_HIGHTECH_MODULES as readonly string[]).includes(llm.module) && !usedModules.has(llm.module)
        ? llm.module
        : null;

    const chosenModule =
      validLlmModule ?? selectSemanticModuleForBeat(beat.voiceover, usedModules, (seedNum + pos * 3) % ALL_HIGHTECH_MODULES.length);
    usedModules.add(chosenModule);

    const det = buildDeterministicBeatSpec(bIdx, beat.voiceover, beat.onScreen ?? "", chosenModule, ev);

    if (llm) {
      const [icoA, icoB, icoC] = await Promise.all([
        resolveIconByQuery(llm.iconQueryA || llm.stateALabel || "", usedIcons),
        resolveIconByQuery(llm.iconQueryB || llm.stateBLabel || "", usedIcons),
        resolveIconByQuery(llm.iconQueryC || llm.stateCLabel || "", usedIcons),
      ]);

      scenes.set(bIdx, {
        beatIndex: bIdx,
        module: chosenModule,
        kickerTag: clipText(llm.kickerTag, det.kickerTag, 28).toUpperCase(),
        stateALabel: clipText(llm.stateALabel, det.stateALabel, 26),
        stateASub: clipText(llm.stateASub, det.stateASub, 46),
        stateBLabel: clipText(llm.stateBLabel, det.stateBLabel, 26),
        stateBSub: clipText(llm.stateBSub, det.stateBSub, 46),
        stateCLabel: clipText(llm.stateCLabel ?? "", det.stateCLabel, 26),
        helperCaption: clipText(llm.helperCaption, det.helperCaption, 72),
        iconA: icoA ?? det.iconA,
        iconB: icoB ?? det.iconB,
        iconC: icoC ?? det.iconC,
        explicitNumber: det.explicitNumber,
        explicitUnit: det.explicitUnit,
      });
    } else {
      const [icoA, icoB, icoC] = await Promise.all([
        det.iconA ? Promise.resolve(det.iconA) : resolveIconByQuery(det.stateALabel, usedIcons),
        det.iconB ? Promise.resolve(det.iconB) : resolveIconByQuery(det.stateBLabel, usedIcons),
        det.iconC ? Promise.resolve(det.iconC) : resolveIconByQuery(det.stateCLabel, usedIcons),
      ]);
      scenes.set(bIdx, {
        ...det,
        iconA: icoA,
        iconB: icoB,
        iconC: icoC,
      });
    }
  }

  notes.push(
    `High-Tech Pure-Code Scene Engine: synthesized ${scenes.size} zero-GPU 4K vector scenes [${[...scenes.values()].map((s) => `b${s.beatIndex}:${s.module}`).join(", ")}].`,
  );
  return { scenes, notes };
}

function renderDrawableIcon(icon: SceneIcon | null, size: number, color: string, id: string, fallbackGlyph = "✦"): string {
  if (!icon?.paths) {
    return `<span style="font-size:${Math.round(size * 0.68)}px;font-weight:900;color:${color};line-height:1">${fallbackGlyph}</span>`;
  }
  const prepped = icon.paths.replace(
    /<(path|circle|rect|line|polyline|polygon|ellipse)\b/g,
    `<$1 class="drw-s" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"`,
  );
  return `<svg id="${id}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">${prepped}</svg>`;
}

/**
 * Renders any of the 12 High-Tech Pure-Code Visual Reference Modules into crisp
 * 1080×1920 composition HTML + seek-safe GSAP timeline commands.
 */
export function renderHighTechPureCodeScene(opts: {
  spec: HighTechBeatSpec;
  pal: ThemeWorldPalette;
  startSec: number;
  endSec: number;
  midSec: number;
  topPillHtml: string;
  bottomLiveTypeHtml: string;
  uid: (prefix: string) => string;
  pushCmd: (cmd: HighTechRuntimeCmd) => void;
  onMotionSfx?: (atSec: number, kind: "whoosh" | "pop" | "tap") => void;
}): string {
  const { spec, pal, startSec, endSec, midSec, topPillHtml, bottomLiveTypeHtml, uid, pushCmd, onMotionSfx } = opts;
  const beatDur = Math.max(1.5, endSec - startSec);
  const pivotAt = Math.min(endSec - 0.45, Math.max(startSec + 0.42, midSec - 0.12));

  const glassBg = pal.dark
    ? "linear-gradient(150deg, rgba(255,255,255,0.12) 0%, rgba(15,25,48,0.76) 100%)"
    : "linear-gradient(150deg, rgba(255,255,255,0.96) 0%, rgba(244,247,252,0.92) 100%)";
  const glassBorder = pal.dark ? "rgba(255,255,255,0.22)" : pal.cardBorder;
  const glassShadow = pal.dark
    ? "0 34px 80px rgba(0,0,0,0.58), inset 0 1.5px 0 rgba(255,255,255,0.32)"
    : "0 28px 64px rgba(15,23,42,0.11), 0 4px 16px rgba(15,23,42,0.05), inset 0 1.5px 0 #FFFFFF";
  const mutedCardBg = pal.dark ? "rgba(15, 23, 42, 0.58)" : "#F8FAFC";
  const dangerTint = pal.dark ? "#FB7185" : "#E11D48";
  const dangerBg = pal.dark ? "rgba(244, 63, 94, 0.14)" : "rgba(225, 29, 72, 0.08)";

  // Clean visual stage without redundant takeaway text duplicating the bottom live caption
  const renderTakeawayStrip = (_id: string, _at: number): string => "";

  // ===========================================================================
  // 1. `visionos-dual-glass` — Inspired directly by `option_4_apple_glass_kinetic`!
  //    Two 3D-tilted translucent VisionOS frosted-glass panels + volumetric light
  //    beam + self-drawing architectural blueprint vector + live scrubbing slider!
  // ===========================================================================
  if (spec.module === "visionos-dual-glass") {
    const backCardId = uid("vdgb");
    const frontCardId = uid("vdgf");
    const icoAId = uid("vdgia");
    const icoBId = uid("vdgib");
    const arcId = uid("vdgar");
    const scrubId = uid("vdgsc");
    const sheenId = uid("vdgsh");
    const capId = uid("vdgcp");

    pushCmd({ op: "blurIn", sel: `#${backCardId}`, at: startSec + 0.06, dur: 0.5, a: 26, b: 0.92 });
    pushCmd({ op: "book3dTilt", sel: `#${frontCardId}`, at: startSec + 0.1, dur: beatDur, a: 8, b: -11, c: 3, d: -5 });
    pushCmd({ op: "blurIn", sel: `#${frontCardId}`, at: startSec + 0.08, dur: 0.48, a: 22, b: 0.93 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoAId}`, at: startSec + 0.18, dur: 0.78 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoBId}`, at: pivotAt, dur: 0.75 });
    pushCmd({ op: "draw", sel: `#${arcId}`, at: startSec + 0.24, dur: 0.95, dash: 780 });
    pushCmd({ op: "scaleX", sel: `#${scrubId}`, at: startSec + 0.26, dur: Math.max(0.85, beatDur * 0.7) });
    pushCmd({ op: "sheenSweep", sel: `#${sheenId}`, at: startSec + 0.34, dur: 1.45 });
    onMotionSfx?.(startSec + 0.1, "pop");

    return `
      <div style="position:absolute;right:-140px;top:-160px;width:820px;height:1260px;background:linear-gradient(215deg, ${pal.accSoft} 0%, transparent 72%);transform:rotate(-14deg);pointer-events:none"></div>
      ${topPillHtml}
      <div style="position:absolute;left:56px;right:56px;top:310px;height:900px;perspective:1380px;z-index:6">
        <!-- Orbital Vector Ring Behind Glass Panels (Scene-Matched Connection Arc, Zero Earth Globe!) -->
        <svg viewBox="0 0 968 900" width="968" height="900" fill="none" style="position:absolute;inset:0;pointer-events:none">
          <ellipse cx="520" cy="445" rx="405" ry="250" stroke="${pal.acc}" stroke-opacity="0.22" stroke-width="2" stroke-dasharray="8 8" transform="rotate(-11 520 445)"/>
          <path id="${arcId}" d="M 135 565 C 225 215, 735 165, 845 465" stroke="${pal.acc}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="780" stroke-dashoffset="780"/>
          <circle cx="845" cy="465" r="9" fill="${pal.acc}"/>
          <circle cx="135" cy="565" r="7" fill="${pal.acc2}"/>
        </svg>

        <!-- Back Secondary VisionOS Glass Window -->
        <div id="${backCardId}" style="position:absolute;right:18px;top:430px;width:645px;border-radius:38px;padding:30px 32px;background:${glassBg};border:2px solid ${glassBorder};box-shadow:${glassShadow};backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px);transform:rotateX(7deg) rotateY(-13deg) rotateZ(2deg)">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px">
            <span style="padding:7px 16px;border-radius:999px;background:${pal.accSoft};color:${pal.acc};font-size:13.5px;font-weight:900;letter-spacing:0.12em">02 · ${esc(spec.stateBLabel.toUpperCase())}</span>
            <div style="display:flex;gap:8px">
              <span style="width:11px;height:11px;border-radius:50%;background:${pal.acc}"></span>
              <span style="width:11px;height:11px;border-radius:50%;background:${pal.border2}"></span>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:24px;padding:24px;border-radius:26px;background:${pal.surface2};border:1.6px solid ${pal.border2}">
            <div style="width:104px;height:104px;border-radius:28px;background:${pal.accSoft};border:2.2px solid ${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0">
              ${renderDrawableIcon(spec.iconB, 58, pal.acc, icoBId, "⚡")}
            </div>
            <div style="min-width:0">
              <div style="font-size:29px;font-weight:850;color:${pal.ink};line-height:1.18">${esc(spec.stateBLabel)}</div>
              <div style="font-size:19.5px;font-weight:600;color:${pal.subInk};margin-top:7px;line-height:1.3">${esc(spec.stateBSub)}</div>
            </div>
          </div>
        </div>

        <!-- Front Primary 3D VisionOS Glass Window (Large 3D Blueprint Visual Stage like option_4!) -->
        <div id="${frontCardId}" style="position:absolute;left:14px;top:24px;width:676px;border-radius:40px;padding:30px;overflow:hidden;background:${glassBg};border:2.5px solid ${pal.acc};box-shadow:${glassShadow};backdrop-filter:blur(32px) saturate(170%);-webkit-backdrop-filter:blur(32px) saturate(170%)">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px">
            <span style="font-size:14px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">● 01 · ${esc(spec.kickerTag)}</span>
            <span style="width:28px;height:28px;border-radius:50%;border:1.8px solid ${glassBorder};display:inline-flex;align-items:center;justify-content:center;font-size:13px;color:${pal.acc}">✦</span>
          </div>

          <!-- Large Isometric Blueprint Wireframe Diagram Stage Inside Glass Window -->
          <div style="position:relative;height:278px;border-radius:28px;padding:24px 26px;background:${pal.dark ? "rgba(4,12,26,0.78)" : "rgba(241,245,249,0.92)"};border:1.6px solid ${pal.border2};overflow:hidden;display:flex;align-items:center;gap:26px">
            <svg viewBox="0 0 620 278" width="100%" height="100%" fill="none" style="position:absolute;inset:0;pointer-events:none;opacity:0.42">
              <path d="M 0 215 L 620 140 M 0 155 L 620 80 M 110 0 L 45 278 M 250 0 L 205 278 M 395 0 L 385 278 M 530 0 L 560 278" stroke="${pal.acc}" stroke-opacity="0.28" stroke-width="1.3"/>
              <polygon points="88,66 196,42 254,84 254,198 146,222 88,178" stroke="${pal.acc}" stroke-opacity="0.38" stroke-width="1.8" fill="${pal.accSoft}"/>
            </svg>
            <div style="position:relative;z-index:2;width:138px;height:138px;border-radius:36px;background:${pal.accSoft};border:2.5px solid ${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 20px 46px ${pal.accSoft}">
              ${renderDrawableIcon(spec.iconA, 78, pal.acc, icoAId)}
            </div>
            <div style="position:relative;z-index:2;flex:1;min-width:0">
              <div style="font-size:33px;font-weight:900;letter-spacing:-0.02em;color:${pal.ink};line-height:1.15">${esc(spec.stateALabel)}</div>
              <div style="font-size:20.5px;font-weight:650;color:${pal.subInk};margin-top:9px;line-height:1.32">${esc(spec.stateASub)}</div>
            </div>
          </div>

          <!-- Interactive VisionOS Scrubber Bar -->
          <div style="margin-top:22px;display:flex;align-items:center;gap:16px">
            <div style="width:40px;height:40px;border-radius:13px;background:${pal.accSoft};border:1.6px solid ${pal.acc};display:flex;align-items:center;justify-content:center;color:${pal.acc};font-weight:900;font-size:16px">▶</div>
            <div style="flex:1;height:12px;border-radius:999px;background:${pal.surface2};overflow:hidden;border:1px solid ${pal.border2}">
              <div id="${scrubId}" style="width:100%;height:100%;border-radius:999px;background:linear-gradient(90deg, ${pal.acc}, ${pal.acc2});transform-origin:left center"></div>
            </div>
            <div style="padding:8px 20px;border-radius:999px;background:${pal.acc};color:${pal.onAcc};font-size:13.5px;font-weight:900;letter-spacing:0.1em">PRIORITY</div>
          </div>

          <div id="${sheenId}" style="position:absolute;top:0;left:-260px;width:210px;height:100%;background:linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%);transform:skewX(-20deg);pointer-events:none"></div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.14)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 2. `vox-editorial-cutout` — Inspired directly by `option_3_vox_collage_cutout`!
  //    Architectural grid + 2 crisp polaroid cutout cards with masking tape &
  //    single clean curved marker arrow acting out Card A -> Card B!
  // ===========================================================================
  if (spec.module === "vox-editorial-cutout") {
    const cardAId = uid("vxca");
    const cardBId = uid("vxcb");
    const arrId = uid("vxar");
    const icoAId = uid("vxia");
    const icoBId = uid("vxib");
    const capId = uid("vxcp");

    pushCmd({ op: "cutoutSlap", sel: `#${cardAId}`, at: startSec + 0.06, dur: 0.48, a: -7, b: -2.2 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoAId}`, at: startSec + 0.16, dur: 0.72 });
    pushCmd({ op: "cutoutSlap", sel: `#${cardBId}`, at: pivotAt - 0.05, dur: 0.5, a: 7, b: 2.1 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoBId}`, at: pivotAt + 0.08, dur: 0.72 });
    pushCmd({ op: "draw", sel: `#${arrId}`, at: pivotAt + 0.14, dur: 0.65, dash: 520 });
    onMotionSfx?.(startSec + 0.08, "pop");
    onMotionSfx?.(pivotAt, "pop");

    const tapeColor = pal.dark ? "rgba(250, 204, 21, 0.34)" : "rgba(236, 204, 108, 0.78)";

    return `
      <div style="position:absolute;inset:0;pointer-events:none;background-image:linear-gradient(to right, ${pal.border2} 1.4px, transparent 1.4px),linear-gradient(to bottom, ${pal.border2} 1.4px, transparent 1.4px);background-size:58px 58px;opacity:0.55"></div>
      ${topPillHtml}

      <!-- Cutout Card A (Top-Left) -->
      <div id="${cardAId}" style="position:absolute;left:64px;top:296px;width:608px;padding:24px 26px 28px;background:${pal.cardBg};border-radius:22px;border:2px solid ${pal.border2};box-shadow:${glassShadow};z-index:5">
        <div style="position:absolute;left:50%;top:-16px;transform:translateX(-50%) rotate(-3deg);width:158px;height:34px;background:${tapeColor};border-radius:4px"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
          <span style="padding:6px 14px;border-radius:8px;background:${pal.surface2};color:${pal.subInk};font-size:13px;font-weight:900;letter-spacing:0.12em">01 · ${esc(spec.stateALabel.toUpperCase())}</span>
          <span style="font-size:13px;font-weight:800;color:${pal.mutedInk}">${esc(spec.kickerTag)}</span>
        </div>
        <div style="display:flex;align-items:center;gap:24px;padding:24px;border-radius:18px;background:${pal.surface2};border:1.6px dashed ${pal.border2}">
          <div style="width:114px;height:114px;border-radius:28px;background:${pal.cardBg};border:2px solid ${pal.border2};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconA, 64, pal.subInk, icoAId)}
          </div>
          <div style="min-width:0">
            <div style="font-size:30px;font-weight:850;color:${pal.ink};line-height:1.15">${esc(spec.stateALabel)}</div>
            <div style="font-size:19.5px;font-weight:600;color:${pal.subInk};margin-top:8px;line-height:1.3">${esc(spec.stateASub)}</div>
          </div>
        </div>
      </div>

      <!-- Cutout Card B (Bottom-Right Highlighted) -->
      <div id="${cardBId}" style="position:absolute;right:64px;top:752px;width:624px;padding:24px 26px 28px;background:${pal.cardBg};border-radius:22px;border:2.8px solid ${pal.acc};box-shadow:${glassShadow};z-index:6">
        <div style="position:absolute;left:50%;top:-16px;transform:translateX(-50%) rotate(2.8deg);width:162px;height:34px;background:${tapeColor};border-radius:4px"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
          <span style="padding:6px 16px;border-radius:8px;background:${pal.acc};color:${pal.onAcc};font-size:13px;font-weight:900;letter-spacing:0.12em">✓ 02 · ${esc(spec.stateBLabel.toUpperCase())}</span>
        </div>
        <div style="display:flex;align-items:center;gap:24px;padding:24px;border-radius:18px;background:${pal.accSoft};border:1.8px solid ${pal.acc}">
          <div style="width:116px;height:116px;border-radius:28px;background:${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 14px 32px ${pal.accSoft}">
            ${renderDrawableIcon(spec.iconB, 66, pal.onAcc, icoBId, "✓")}
          </div>
          <div style="min-width:0">
            <div style="font-size:31px;font-weight:900;color:${pal.ink};line-height:1.15">${esc(spec.stateBLabel)}</div>
            <div style="font-size:20px;font-weight:700;color:${pal.subInk};margin-top:8px;line-height:1.3">${esc(spec.stateBSub)}</div>
          </div>
        </div>
      </div>

      <!-- Single Clean Curved Callout Arrow Connecting Card A -> Card B -->
      <svg viewBox="0 0 1080 1920" width="1080" height="1920" fill="none" style="position:absolute;inset:0;pointer-events:none;z-index:7">
        <g id="${arrId}" stroke-dasharray="520" stroke-dashoffset="520">
          <path d="M 696 476 C 832 494, 868 608, 808 724" stroke="${pal.accSoft}" stroke-width="18" stroke-linecap="round"/>
          <path d="M 696 476 C 832 494, 868 608, 808 724" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round"/>
          <path d="M 786 696 L 807 728 L 836 704" stroke="${pal.acc}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        </g>
      </svg>

      ${renderTakeawayStrip(capId, pivotAt + 0.22)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 3. `neural-pathway-reroute` — Live Circuit Routing Board
  //    Trigger Node -> Old Pathway [BLOCKED / DIMMED] vs Counter-Pathway [ACTIVE ⚡]
  // ===========================================================================
  if (spec.module === "neural-pathway-reroute") {
    const boardId = uid("nprb");
    const oldRowId = uid("npro");
    const strikeId = uid("nprs");
    const wireId = uid("nprw");
    const newRowId = uid("nprn");
    const icoAId = uid("npria");
    const icoBId = uid("nprib");
    const capId = uid("nprcp");

    pushCmd({ op: "blurIn", sel: `#${boardId}`, at: startSec + 0.05, dur: 0.45, a: 22, b: 0.95 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoAId}`, at: startSec + 0.16, dur: 0.65 });
    pushCmd({ op: "scaleX", sel: `#${strikeId}`, at: pivotAt - 0.08, dur: 0.38 });
    pushCmd({ op: "fadeDim", sel: `#${oldRowId}`, at: pivotAt - 0.02, dur: 0.38, a: 0.42 });
    pushCmd({ op: "draw", sel: `#${wireId}`, at: pivotAt, dur: 0.68, dash: 640 });
    pushCmd({ op: "pop", sel: `#${newRowId}`, at: pivotAt + 0.14, dur: 0.48 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoBId}`, at: pivotAt + 0.22, dur: 0.72 });
    onMotionSfx?.(pivotAt, "whoosh");
    onMotionSfx?.(pivotAt + 0.16, "pop");

    return `
      ${topPillHtml}
      <div id="${boardId}" style="position:absolute;left:64px;right:64px;top:315px;padding:36px 34px;border-radius:38px;background:${glassBg};border:2px solid ${glassBorder};box-shadow:${glassShadow};backdrop-filter:blur(26px);-webkit-backdrop-filter:blur(26px);z-index:6">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:24px">
          <span style="font-size:14px;font-weight:900;letter-spacing:0.15em;color:${pal.acc}">⚡ PATHWAY ROUTING · ${esc(spec.kickerTag)}</span>
          <span style="padding:6px 16px;border-radius:999px;background:${pal.accSoft};color:${pal.acc};font-size:13px;font-weight:900">REROUTED ✓</span>
        </div>

        <!-- Upper Branch: Old Pathway (Blocked / Cannot Simply Erase) -->
        <div id="${oldRowId}" style="position:relative;display:flex;align-items:center;gap:20px;padding:22px 24px;border-radius:26px;background:${dangerBg};border:1.8px solid ${dangerTint}">
          <div style="width:78px;height:78px;border-radius:22px;background:${pal.cardBg};border:1.8px solid ${dangerTint};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconA, 42, dangerTint, icoAId, "✕")}
          </div>
          <div style="flex:1;min-width:0">
            <div style="position:relative;display:inline-block">
              <span style="font-size:27px;font-weight:850;color:${pal.ink}">${esc(spec.stateALabel)}</span>
              <span id="${strikeId}" style="position:absolute;left:-4px;right:-4px;top:52%;height:4.5px;border-radius:4px;background:${dangerTint};transform-origin:left center"></span>
            </div>
            <div style="font-size:18.5px;font-weight:650;color:${pal.subInk};margin-top:5px">${esc(spec.stateASub)}</div>
          </div>
          <span style="padding:7px 14px;border-radius:10px;background:${dangerTint};color:#FFFFFF;font-size:12.5px;font-weight:900;letter-spacing:0.1em">BLOCKED</span>
        </div>

        <!-- Animated Circuit Reroute Conduit SVG -->
        <svg viewBox="0 0 880 156" width="100%" height="156" fill="none" style="display:block;overflow:visible">
          <path d="M 82 6 L 82 78 C 82 118, 120 132, 180 132 L 760 132" stroke="${pal.border2}" stroke-width="5" stroke-dasharray="10 10" stroke-linecap="round"/>
          <path id="${wireId}" d="M 82 6 L 82 78 C 82 118, 120 132, 180 132 L 760 132" stroke="${pal.acc}" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="640" stroke-dashoffset="640"/>
          <circle cx="82" cy="6" r="9" fill="${dangerTint}"/>
          <circle cx="760" cy="132" r="11" fill="${pal.acc}"/>
          <rect x="295" y="108" width="270" height="44" rx="22" fill="${pal.cardBg}" stroke="${pal.acc}" stroke-width="2"/>
          <text x="430" y="136" text-anchor="middle" fill="${pal.acc}" font-size="15" font-weight="900" font-family="Inter, sans-serif" letter-spacing="1.4">REDIRECT SIGNAL →</text>
        </svg>

        <!-- Lower Branch: Active Counter-Habit Outlet -->
        <div id="${newRowId}" style="display:flex;align-items:center;gap:22px;padding:24px 26px;border-radius:28px;background:${pal.accSoft};border:2.5px solid ${pal.acc};box-shadow:0 18px 44px ${pal.accSoft}">
          <div style="width:88px;height:88px;border-radius:24px;background:${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconB, 48, pal.onAcc, icoBId, "⚡")}
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:30px;font-weight:900;color:${pal.ink};line-height:1.15">${esc(spec.stateBLabel)}</div>
            <div style="font-size:19.5px;font-weight:700;color:${pal.subInk};margin-top:6px">${esc(spec.stateBSub)}</div>
          </div>
          <span style="padding:8px 16px;border-radius:12px;background:${pal.acc};color:${pal.onAcc};font-size:13px;font-weight:900;letter-spacing:0.1em">ACTIVE ✓</span>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.25)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 4. `hightech-split-versus` — 3D Bento Split Duel (`Wrong Assumption` vs `True Rule`)
  // ===========================================================================
  if (spec.module === "hightech-split-versus") {
    const leftId = uid("hsvl");
    const rightId = uid("hsvr");
    const strikeId = uid("hsvs");
    const icoAId = uid("hsvia");
    const icoBId = uid("hsvib");
    const sheenId = uid("hsvsh");
    const capId = uid("hsvcp");

    pushCmd({ op: "whipX", sel: `#${leftId}`, at: startSec + 0.05, dur: 0.46, a: -64 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoAId}`, at: startSec + 0.14, dur: 0.68 });
    pushCmd({ op: "scaleX", sel: `#${strikeId}`, at: pivotAt - 0.06, dur: 0.36 });
    pushCmd({ op: "fadeDim", sel: `#${leftId}`, at: pivotAt, dur: 0.38, a: 0.46 });
    pushCmd({ op: "whipX", sel: `#${rightId}`, at: pivotAt - 0.04, dur: 0.5, a: 64 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoBId}`, at: pivotAt + 0.12, dur: 0.75 });
    pushCmd({ op: "sheenSweep", sel: `#${sheenId}`, at: pivotAt + 0.25, dur: 1.3 });
    onMotionSfx?.(startSec + 0.06, "whoosh");
    onMotionSfx?.(pivotAt, "pop");

    return `
      ${topPillHtml}
      <div style="position:absolute;left:54px;right:54px;top:325px;display:grid;grid-template-columns:1fr 1fr;gap:24px;height:810px;align-items:stretch;z-index:6">
        <!-- Left Mistake / Old Assumption Card -->
        <div id="${leftId}" style="border-radius:34px;padding:30px 26px;background:${mutedCardBg};border:2px solid ${dangerTint};display:flex;flex-direction:column;justify-content:space-between;box-shadow:${glassShadow}">
          <div>
            <span style="display:inline-block;padding:7px 16px;border-radius:999px;background:${dangerBg};color:${dangerTint};font-size:13px;font-weight:900;letter-spacing:0.12em">✕ FAILS</span>
            <div style="width:108px;height:108px;border-radius:30px;background:${dangerBg};border:2px solid ${dangerTint};margin:34px auto 26px;display:flex;align-items:center;justify-content:center">
              ${renderDrawableIcon(spec.iconA, 56, dangerTint, icoAId, "✕")}
            </div>
            <div style="text-align:center">
              <div style="position:relative;display:inline-block">
                <span style="font-size:31px;font-weight:850;color:${pal.ink};line-height:1.18">${esc(spec.stateALabel)}</span>
                <span id="${strikeId}" style="position:absolute;left:-6px;right:-6px;top:52%;height:5px;background:${dangerTint};border-radius:4px;transform-origin:left center"></span>
              </div>
              <div style="font-size:20px;font-weight:600;color:${pal.subInk};margin-top:14px;line-height:1.35">${esc(spec.stateASub)}</div>
            </div>
          </div>
          <div style="padding:14px;border-radius:18px;background:${dangerBg};text-align:center;font-size:14px;font-weight:850;color:${dangerTint};letter-spacing:0.08em">WRONG APPROACH</div>
        </div>

        <!-- Right Winning High-Tech Card -->
        <div id="${rightId}" style="position:relative;overflow:hidden;border-radius:34px;padding:30px 26px;background:${glassBg};border:2.8px solid ${pal.acc};display:flex;flex-direction:column;justify-content:space-between;box-shadow:${glassShadow}">
          <div>
            <span style="display:inline-block;padding:7px 16px;border-radius:999px;background:${pal.acc};color:${pal.onAcc};font-size:13px;font-weight:900;letter-spacing:0.12em">✓ WORKS</span>
            <div style="width:116px;height:116px;border-radius:32px;background:${pal.accSoft};border:2.5px solid ${pal.acc};margin:30px auto 24px;display:flex;align-items:center;justify-content:center;box-shadow:0 18px 40px ${pal.accSoft}">
              ${renderDrawableIcon(spec.iconB, 60, pal.acc, icoBId, "✓")}
            </div>
            <div style="text-align:center">
              <div style="font-size:32px;font-weight:900;color:${pal.ink};line-height:1.16">${esc(spec.stateBLabel)}</div>
              <div style="font-size:20.5px;font-weight:700;color:${pal.subInk};margin-top:14px;line-height:1.35">${esc(spec.stateBSub)}</div>
            </div>
          </div>
          <div style="padding:14px;border-radius:18px;background:${pal.acc};text-align:center;font-size:14px;font-weight:900;color:${pal.onAcc};letter-spacing:0.1em">PROVEN MECHANISM ✓</div>
          <div id="${sheenId}" style="position:absolute;top:0;left:-240px;width:190px;height:100%;background:linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%);transform:skewX(-20deg);pointer-events:none"></div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.2)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 5. `interactive-mode-toggle` — Apple VisionOS Control Center Switcher
  // ===========================================================================
  if (spec.module === "interactive-mode-toggle") {
    const winId = uid("imtw");
    const knobId = uid("imtk");
    const cardBId = uid("imtb");
    const icoBId = uid("imtib");
    const bar1 = uid("imtb1");
    const bar2 = uid("imtb2");
    const bar3 = uid("imtb3");
    const capId = uid("imtcp");

    pushCmd({ op: "blurIn", sel: `#${winId}`, at: startSec + 0.05, dur: 0.46, a: 24, b: 0.94 });
    pushCmd({ op: "slideX", sel: `#${knobId}`, at: pivotAt - 0.08, dur: 0.46, a: 0, b: 146 });
    pushCmd({ op: "pop", sel: `#${cardBId}`, at: pivotAt + 0.08, dur: 0.46 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoBId}`, at: pivotAt + 0.14, dur: 0.72 });
    pushCmd({ op: "scaleX", sel: `#${bar1}`, at: pivotAt + 0.18, dur: 0.55 });
    pushCmd({ op: "scaleX", sel: `#${bar2}`, at: pivotAt + 0.28, dur: 0.55 });
    pushCmd({ op: "scaleX", sel: `#${bar3}`, at: pivotAt + 0.38, dur: 0.55 });
    onMotionSfx?.(pivotAt, "tap");

    return `
      ${topPillHtml}
      <div id="${winId}" style="position:absolute;left:68px;right:68px;top:320px;padding:38px 36px;border-radius:40px;background:${glassBg};border:2.2px solid ${pal.acc};box-shadow:${glassShadow};backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px);z-index:6">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:28px">
          <span style="font-size:14px;font-weight:900;letter-spacing:0.15em;color:${pal.acc}">● MODE SWITCH · ${esc(spec.kickerTag)}</span>
          <span style="font-size:13.5px;font-weight:800;color:${pal.subInk}">LIVE CONTROL</span>
        </div>

        <!-- Giant Interactive VisionOS Pill Switch -->
        <div style="display:flex;align-items:center;justify-content:space-between;gap:22px;padding:24px 28px;border-radius:30px;background:${pal.surface2};border:1.8px solid ${pal.border2}">
          <div style="flex:1;text-align:left">
            <div style="font-size:13px;font-weight:900;color:${pal.mutedInk};letter-spacing:0.1em">DEFAULT HABIT</div>
            <div style="font-size:24px;font-weight:800;color:${pal.subInk};margin-top:4px">${esc(spec.stateALabel)}</div>
          </div>

          <div style="position:relative;width:254px;height:108px;border-radius:999px;background:${pal.accSoft};border:2.5px solid ${pal.acc};padding:10px;flex-shrink:0;box-shadow:inset 0 4px 14px rgba(0,0,0,0.12)">
            <div id="${knobId}" style="width:84px;height:84px;border-radius:50%;background:${pal.acc};box-shadow:0 10px 24px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;color:${pal.onAcc};font-size:28px;font-weight:900">✓</div>
          </div>

          <div style="flex:1;text-align:right">
            <div style="font-size:13px;font-weight:900;color:${pal.acc};letter-spacing:0.1em">SWITCHED ON</div>
            <div style="font-size:25px;font-weight:900;color:${pal.ink};margin-top:4px">${esc(spec.stateBLabel)}</div>
          </div>
        </div>

        <!-- Activated Output Panel -->
        <div id="${cardBId}" style="margin-top:28px;padding:28px;border-radius:30px;background:${pal.accSoft};border:2px solid ${pal.acc};display:flex;align-items:center;gap:24px">
          <div style="width:96px;height:96px;border-radius:26px;background:${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconB, 52, pal.onAcc, icoBId, "⚡")}
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:28px;font-weight:900;color:${pal.ink}">${esc(spec.stateBLabel)}</div>
            <div style="font-size:19.5px;font-weight:650;color:${pal.subInk};margin-top:6px">${esc(spec.stateBSub)}</div>
            <div style="margin-top:16px;display:flex;flex-direction:column;gap:8px">
              <div style="height:8px;border-radius:99px;background:${pal.surface2};overflow:hidden"><div id="${bar1}" style="width:94%;height:100%;background:${pal.acc};transform-origin:left center"></div></div>
              <div style="height:8px;border-radius:99px;background:${pal.surface2};overflow:hidden"><div id="${bar2}" style="width:82%;height:100%;background:${pal.acc2};transform-origin:left center"></div></div>
              <div style="height:8px;border-radius:99px;background:${pal.surface2};overflow:hidden"><div id="${bar3}" style="width:89%;height:100%;background:${pal.acc};transform-origin:left center"></div></div>
            </div>
          </div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.24)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 6. `spotlight-xray-scanner` — Laser Priority Scanner (Filters Noise -> Locks Target)
  // ===========================================================================
  if (spec.module === "spotlight-xray-scanner") {
    const stageId = uid("sxst");
    const row1Id = uid("sxr1");
    const row2Id = uid("sxr2");
    const row3Id = uid("sxr3");
    const beamId = uid("sxbm");
    const icoBId = uid("sxib");
    const capId = uid("sxcp");

    pushCmd({ op: "blurIn", sel: `#${stageId}`, at: startSec + 0.05, dur: 0.44, a: 20, b: 0.95 });
    pushCmd({ op: "moveXY", sel: `#${beamId}`, at: startSec + 0.14, dur: Math.min(1.5, beatDur * 0.62), a: 0, b: 0, c: 0, d: 460 });
    pushCmd({ op: "fadeDim", sel: `#${row1Id}`, at: startSec + 0.36, dur: 0.35, a: 0.34 });
    pushCmd({ op: "fadeDim", sel: `#${row2Id}`, at: startSec + 0.56, dur: 0.35, a: 0.34 });
    pushCmd({ op: "pop", sel: `#${row3Id}`, at: pivotAt, dur: 0.48 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoBId}`, at: pivotAt + 0.1, dur: 0.72 });
    onMotionSfx?.(startSec + 0.16, "whoosh");
    onMotionSfx?.(pivotAt + 0.04, "pop");

    return `
      ${topPillHtml}
      <div id="${stageId}" style="position:absolute;left:68px;right:68px;top:315px;padding:36px 34px;border-radius:38px;background:${glassBg};border:2px solid ${glassBorder};box-shadow:${glassShadow};overflow:hidden;z-index:6">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:22px">
          <span style="font-size:14px;font-weight:900;letter-spacing:0.15em;color:${pal.acc}">◎ ATTENTION SCANNER · ${esc(spec.kickerTag)}</span>
          <span style="padding:6px 14px;border-radius:999px;background:${pal.accSoft};color:${pal.acc};font-size:12.5px;font-weight:900">LOCKED ON TARGET</span>
        </div>

        <!-- Sweeping Horizontal X-Ray Laser Line -->
        <div id="${beamId}" style="position:absolute;left:0;right:0;top:95px;height:6px;background:linear-gradient(90deg, transparent 0%, ${pal.acc} 20%, ${pal.acc2} 80%, transparent 100%);box-shadow:0 0 28px 6px ${pal.acc};z-index:9;pointer-events:none"></div>

        <div style="display:flex;flex-direction:column;gap:20px">
          <!-- Filtered Noise Row 1 (Scene-Specific Ignored Item A) -->
          <div id="${row1Id}" style="display:flex;align-items:center;justify-content:space-between;padding:22px 26px;border-radius:24px;background:${mutedCardBg};border:1.5px solid ${pal.border2}">
            <div style="display:flex;align-items:center;gap:18px">
              <div style="width:58px;height:58px;border-radius:16px;background:${pal.surface2};display:flex;align-items:center;justify-content:center;flex-shrink:0">
                ${renderDrawableIcon(spec.iconA, 32, pal.subInk, uid("sxia"), "✕")}
              </div>
              <div>
                <div style="font-size:25px;font-weight:800;color:${pal.ink}">${esc(spec.stateALabel)}</div>
                <div style="font-size:18px;font-weight:600;color:${pal.subInk};margin-top:3px">${esc(spec.stateASub)}</div>
              </div>
            </div>
            <span style="padding:6px 14px;border-radius:10px;background:${pal.surface2};color:${pal.mutedInk};font-size:13px;font-weight:900">BYPASSED</span>
          </div>

          <!-- Filtered Noise Row 2 (Scene-Specific Secondary Item C) -->
          <div id="${row2Id}" style="display:flex;align-items:center;justify-content:space-between;padding:22px 26px;border-radius:24px;background:${mutedCardBg};border:1.5px solid ${pal.border2}">
            <div style="display:flex;align-items:center;gap:18px">
              <div style="width:58px;height:58px;border-radius:16px;background:${pal.surface2};display:flex;align-items:center;justify-content:center;flex-shrink:0">
                ${renderDrawableIcon(spec.iconC, 32, pal.subInk, uid("sxic"), "·")}
              </div>
              <div>
                <div style="font-size:25px;font-weight:800;color:${pal.ink}">${esc(spec.stateCLabel)}</div>
                <div style="font-size:18px;font-weight:600;color:${pal.subInk};margin-top:3px">Secondary detail filtered out</div>
              </div>
            </div>
            <span style="padding:6px 14px;border-radius:10px;background:${pal.surface2};color:${pal.mutedInk};font-size:13px;font-weight:900">FILTERED</span>
          </div>

          <!-- Locked True Priority Row 3 -->
          <div id="${row3Id}" style="display:flex;align-items:center;gap:22px;padding:26px 28px;border-radius:28px;background:${pal.accSoft};border:2.8px solid ${pal.acc};box-shadow:0 18px 46px ${pal.accSoft}">
            <div style="width:94px;height:94px;border-radius:26px;background:${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0">
              ${renderDrawableIcon(spec.iconB, 52, pal.onAcc, icoBId, "◎")}
            </div>
            <div style="flex:1;min-width:0">
              <div style="font-size:13px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">● TRUE PRIORITY DETECTED</div>
              <div style="font-size:31px;font-weight:900;color:${pal.ink};margin-top:4px">${esc(spec.stateBLabel)}</div>
              <div style="font-size:20px;font-weight:700;color:${pal.subInk};margin-top:5px">${esc(spec.stateBSub)}</div>
            </div>
          </div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.22)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 7. `isometric-step-cascade` — 3D Layered Glass Step Pipeline (`01 -> 02 -> 03`)
  // ===========================================================================
  if (spec.module === "isometric-step-cascade") {
    const s1Id = uid("isc1");
    const s2Id = uid("isc2");
    const s3Id = uid("isc3");
    const i1Id = uid("isci1");
    const i2Id = uid("isci2");
    const i3Id = uid("isci3");
    const capId = uid("isccp");

    const t2 = startSec + beatDur * 0.3;
    const t3 = startSec + beatDur * 0.56;

    pushCmd({ op: "blurIn", sel: `#${s1Id}`, at: startSec + 0.05, dur: 0.44, a: 26, b: 0.94 });
    pushCmd({ op: "drawSvgPaths", sel: `#${i1Id}`, at: startSec + 0.14, dur: 0.65 });
    pushCmd({ op: "blurIn", sel: `#${s2Id}`, at: t2, dur: 0.46, a: 26, b: 0.94 });
    pushCmd({ op: "drawSvgPaths", sel: `#${i2Id}`, at: t2 + 0.1, dur: 0.65 });
    pushCmd({ op: "pop", sel: `#${s3Id}`, at: t3, dur: 0.48 });
    pushCmd({ op: "drawSvgPaths", sel: `#${i3Id}`, at: t3 + 0.1, dur: 0.68 });
    onMotionSfx?.(startSec + 0.06, "pop");
    onMotionSfx?.(t2, "pop");
    onMotionSfx?.(t3, "pop");

    return `
      ${topPillHtml}
      <div style="position:absolute;left:68px;right:68px;top:335px;perspective:1300px;display:flex;flex-direction:column;gap:26px;z-index:6">
        <!-- Layer 01 -->
        <div id="${s1Id}" style="display:flex;align-items:center;gap:22px;padding:24px 28px;border-radius:30px;background:${glassBg};border:1.8px solid ${glassBorder};box-shadow:${glassShadow};transform:rotateX(4deg) translateX(-14px)">
          <div style="width:76px;height:76px;border-radius:22px;background:${pal.surface2};border:2px solid ${pal.border2};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconA, 40, pal.acc, i1Id, "01")}
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:12.5px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">STEP 01 · TRIGGER</div>
            <div style="font-size:27px;font-weight:850;color:${pal.ink};margin-top:3px">${esc(spec.stateALabel)}</div>
            <div style="font-size:18.5px;font-weight:600;color:${pal.subInk};margin-top:4px">${esc(spec.stateASub)}</div>
          </div>
        </div>

        <!-- Layer 02 -->
        <div id="${s2Id}" style="display:flex;align-items:center;gap:22px;padding:24px 28px;border-radius:30px;background:${glassBg};border:2px solid ${pal.acc};box-shadow:${glassShadow};transform:rotateX(4deg)">
          <div style="width:76px;height:76px;border-radius:22px;background:${pal.accSoft};border:2px solid ${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconB, 40, pal.acc, i2Id, "02")}
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:12.5px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">STEP 02 · MECHANISM</div>
            <div style="font-size:27px;font-weight:850;color:${pal.ink};margin-top:3px">${esc(spec.stateBLabel)}</div>
            <div style="font-size:18.5px;font-weight:600;color:${pal.subInk};margin-top:4px">${esc(spec.stateBSub)}</div>
          </div>
        </div>

        <!-- Layer 03 (Locked Peak) -->
        <div id="${s3Id}" style="display:flex;align-items:center;gap:22px;padding:26px 28px;border-radius:30px;background:${pal.accSoft};border:2.8px solid ${pal.acc};box-shadow:0 22px 52px ${pal.accSoft};transform:rotateX(4deg) translateX(14px)">
          <div style="width:82px;height:82px;border-radius:24px;background:${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconC, 44, pal.onAcc, i3Id, "✓")}
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:12.5px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">STEP 03 · OUTCOME LOCKED ✓</div>
            <div style="font-size:29px;font-weight:900;color:${pal.ink};margin-top:3px">${esc(spec.stateCLabel)}</div>
          </div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, t3 + 0.22)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 8. `live-waveform-console` — Inner Voice / Recitation / Speech Studio Window
  // ===========================================================================
  if (spec.module === "live-waveform-console") {
    const winId = uid("lwcw");
    const icoId = uid("lwci");
    const capId = uid("lwccp");
    const barHeights = [34, 62, 92, 54, 118, 146, 88, 158, 124, 152, 96, 134, 72, 46];
    const barHtml: string[] = [];

    pushCmd({ op: "blurIn", sel: `#${winId}`, at: startSec + 0.05, dur: 0.46, a: 24, b: 0.94 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoId}`, at: startSec + 0.16, dur: 0.78 });

    barHeights.forEach((h, bi) => {
      const bId = uid(`lwcb${bi}`);
      pushCmd({
        op: "scaleY",
        sel: `#${bId}`,
        at: startSec + 0.12 + (bi % 7) * 0.07,
        dur: 0.55,
      });
      barHtml.push(
        `<div id="${bId}" style="width:22px;height:${h}px;border-radius:99px;background:linear-gradient(180deg, ${pal.acc}, ${pal.acc2});box-shadow:0 0 18px ${pal.accSoft}"></div>`,
      );
    });
    onMotionSfx?.(startSec + 0.08, "pop");

    return `
      ${topPillHtml}
      <div id="${winId}" style="position:absolute;left:68px;right:68px;top:330px;padding:38px 36px;border-radius:40px;background:${glassBg};border:2.4px solid ${pal.acc};box-shadow:${glassShadow};backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px);z-index:6">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:24px">
          <div style="display:flex;align-items:center;gap:10px">
            <span style="width:12px;height:12px;border-radius:50%;background:${pal.acc};box-shadow:0 0 14px ${pal.acc}"></span>
            <span style="font-size:14px;font-weight:900;letter-spacing:0.15em;color:${pal.acc}">ACTIVE VOICE STUDIO · ${esc(spec.kickerTag)}</span>
          </div>
          <span style="padding:6px 14px;border-radius:999px;background:${pal.accSoft};color:${pal.acc};font-size:13px;font-weight:900">SIGNAL LIVE</span>
        </div>

        <!-- Central Icon + Symmetric Equalizer Bars -->
        <div style="height:260px;border-radius:28px;background:${pal.dark ? "rgba(4,12,26,0.75)" : pal.surface2};border:1.8px solid ${pal.border2};display:flex;align-items:center;justify-content:center;gap:16px;padding:0 28px">
          ${barHtml.slice(0, 7).join("")}
          <div style="width:112px;height:112px;border-radius:32px;background:${pal.acc};display:flex;align-items:center;justify-content:center;margin:0 10px;box-shadow:0 16px 40px ${pal.accSoft};flex-shrink:0">
            ${renderDrawableIcon(spec.iconB ?? spec.iconA, 58, pal.onAcc, icoId, "🎙")}
          </div>
          ${barHtml.slice(7).join("")}
        </div>

        <!-- Before vs Active Speech Strip -->
        <div style="margin-top:26px;display:grid;grid-template-columns:1fr 1fr;gap:18px">
          <div style="padding:20px 22px;border-radius:22px;background:${mutedCardBg};border:1.5px solid ${pal.border2}">
            <div style="font-size:12.5px;font-weight:900;color:${pal.mutedInk};letter-spacing:0.1em">SILENT / PASSIVE</div>
            <div style="font-size:23px;font-weight:800;color:${pal.subInk};margin-top:6px">${esc(spec.stateALabel)}</div>
          </div>
          <div style="padding:20px 22px;border-radius:22px;background:${pal.accSoft};border:2px solid ${pal.acc}">
            <div style="font-size:12.5px;font-weight:900;color:${pal.acc};letter-spacing:0.1em">✓ ACTIVE RECALL</div>
            <div style="font-size:24px;font-weight:900;color:${pal.ink};margin-top:6px">${esc(spec.stateBLabel)}</div>
          </div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.16)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 9. `telemetry-benchmark-bars` — Linear/Stripe Dual-Track Impact Benchmark
  // ===========================================================================
  if (spec.module === "telemetry-benchmark-bars") {
    const cardId = uid("tbbc");
    const barAId = uid("tbba");
    const barBId = uid("tbbb");
    const icoAId = uid("tbbia");
    const icoBId = uid("tbbib");
    const numId = uid("tbbn");
    const capId = uid("tbbcp");

    pushCmd({ op: "blurIn", sel: `#${cardId}`, at: startSec + 0.05, dur: 0.46, a: 24, b: 0.94 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoAId}`, at: startSec + 0.14, dur: 0.65 });
    pushCmd({ op: "scaleX", sel: `#${barAId}`, at: startSec + 0.18, dur: 0.7 });
    pushCmd({ op: "drawSvgPaths", sel: `#${icoBId}`, at: pivotAt, dur: 0.7 });
    pushCmd({ op: "scaleX", sel: `#${barBId}`, at: pivotAt + 0.06, dur: 0.85 });
    if (spec.explicitNumber !== null) {
      pushCmd({
        op: "counter",
        sel: `#${numId}`,
        at: pivotAt,
        dur: 0.85,
        a: 0,
        b: spec.explicitNumber,
        suffix: spec.explicitUnit ? ` ${spec.explicitUnit}` : "",
      });
    }
    onMotionSfx?.(pivotAt, "whoosh");

    return `
      ${topPillHtml}
      <div id="${cardId}" style="position:absolute;left:68px;right:68px;top:335px;padding:38px 36px;border-radius:40px;background:${glassBg};border:2.2px solid ${glassBorder};box-shadow:${glassShadow};backdrop-filter:blur(26px);-webkit-backdrop-filter:blur(26px);z-index:6">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:30px">
          <span style="font-size:14px;font-weight:900;letter-spacing:0.15em;color:${pal.acc}">▊ IMPACT COMPARISON · ${esc(spec.kickerTag)}</span>
          ${
            spec.explicitNumber !== null
              ? `<span id="${numId}" style="padding:7px 18px;border-radius:999px;background:${pal.acc};color:${pal.onAcc};font-size:20px;font-weight:900">0</span>`
              : `<span style="padding:6px 16px;border-radius:999px;background:${pal.accSoft};color:${pal.acc};font-size:13px;font-weight:900">VERIFIED EFFECT</span>`
          }
        </div>

        <!-- Baseline Track A -->
        <div style="padding:24px 26px;border-radius:26px;background:${mutedCardBg};border:1.6px solid ${pal.border2};margin-bottom:24px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
            <div style="display:flex;align-items:center;gap:16px">
              <div style="width:62px;height:62px;border-radius:18px;background:${pal.surface2};display:flex;align-items:center;justify-content:center">
                ${renderDrawableIcon(spec.iconA, 34, pal.subInk, icoAId)}
              </div>
              <div>
                <div style="font-size:25px;font-weight:850;color:${pal.ink}">${esc(spec.stateALabel)}</div>
                <div style="font-size:17.5px;font-weight:600;color:${pal.subInk}">${esc(spec.stateASub)}</div>
              </div>
            </div>
            <span style="font-size:14px;font-weight:900;color:${dangerTint};letter-spacing:0.08em">WEAK</span>
          </div>
          <div style="height:18px;border-radius:999px;background:${pal.surface2};overflow:hidden">
            <div id="${barAId}" style="width:32%;height:100%;border-radius:999px;background:${dangerTint};transform-origin:left center"></div>
          </div>
        </div>

        <!-- Winning Track B -->
        <div style="padding:26px;border-radius:28px;background:${pal.accSoft};border:2.5px solid ${pal.acc};box-shadow:0 18px 44px ${pal.accSoft}">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
            <div style="display:flex;align-items:center;gap:16px">
              <div style="width:68px;height:68px;border-radius:20px;background:${pal.acc};display:flex;align-items:center;justify-content:center">
                ${renderDrawableIcon(spec.iconB, 38, pal.onAcc, icoBId, "⚡")}
              </div>
              <div>
                <div style="font-size:28px;font-weight:900;color:${pal.ink}">${esc(spec.stateBLabel)}</div>
                <div style="font-size:18.5px;font-weight:700;color:${pal.subInk}">${esc(spec.stateBSub)}</div>
              </div>
            </div>
            <span style="padding:6px 14px;border-radius:10px;background:${pal.acc};color:${pal.onAcc};font-size:13px;font-weight:900">DOMINANT ✓</span>
          </div>
          <div style="height:22px;border-radius:999px;background:${pal.cardBg};overflow:hidden;border:1px solid ${pal.acc}">
            <div id="${barBId}" style="width:92%;height:100%;border-radius:999px;background:linear-gradient(90deg, ${pal.acc}, ${pal.acc2});transform-origin:left center"></div>
          </div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.25)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 10. `momentum-spline-curve` — Animated Glowing Trajectory Spline Chart
  // ===========================================================================
  if (spec.module === "momentum-spline-curve") {
    const cardId = uid("mscc");
    const curveId = uid("mscv");
    const dotId = uid("mscd");
    const badgeId = uid("mscb");
    const capId = uid("msccp");

    pushCmd({ op: "blurIn", sel: `#${cardId}`, at: startSec + 0.05, dur: 0.46, a: 22, b: 0.95 });
    pushCmd({ op: "draw", sel: `#${curveId}`, at: startSec + 0.18, dur: Math.min(1.35, beatDur * 0.6), dash: 960 });
    pushCmd({ op: "pop", sel: `#${dotId}`, at: pivotAt + 0.15, dur: 0.45 });
    pushCmd({ op: "pop", sel: `#${badgeId}`, at: pivotAt + 0.2, dur: 0.48 });
    onMotionSfx?.(pivotAt + 0.15, "pop");

    return `
      ${topPillHtml}
      <div id="${cardId}" style="position:absolute;left:68px;right:68px;top:335px;padding:38px;border-radius:40px;background:${glassBg};border:2.2px solid ${glassBorder};box-shadow:${glassShadow};z-index:6">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px">
          <span style="font-size:14px;font-weight:900;letter-spacing:0.15em;color:${pal.acc}">📈 TRAJECTORY SHIFT · ${esc(spec.kickerTag)}</span>
          <span style="font-size:14px;font-weight:800;color:${pal.subInk}">${esc(spec.stateBLabel)}</span>
        </div>

        <div style="position:relative;height:470px;border-radius:28px;background:${pal.dark ? "rgba(4,12,26,0.72)" : pal.surface2};border:1.6px solid ${pal.border2};overflow:hidden;padding:20px">
          <svg viewBox="0 0 820 430" width="100%" height="100%" fill="none">
            <!-- Subtle Grid Lines -->
            <line x1="50" y1="90" x2="780" y2="90" stroke="${pal.border2}" stroke-dasharray="6 6"/>
            <line x1="50" y1="210" x2="780" y2="210" stroke="${pal.border2}" stroke-dasharray="6 6"/>
            <line x1="50" y1="330" x2="780" y2="330" stroke="${pal.border2}"/>

            <!-- Flat/Declining Old Habit Dashed Curve -->
            <path d="M 64 290 C 260 288, 480 315, 755 340" stroke="${dangerTint}" stroke-opacity="0.55" stroke-width="4" stroke-dasharray="10 10" stroke-linecap="round"/>

            <!-- Glowing Rising Active Trajectory Curve -->
            <path id="${curveId}" d="M 64 290 C 240 284, 390 235, 520 150 C 615 88, 690 68, 755 58" stroke="${pal.acc}" stroke-width="8" stroke-linecap="round" stroke-dasharray="960" stroke-dashoffset="960"/>
            <g id="${dotId}">
              <circle cx="755" cy="58" r="22" fill="${pal.accSoft}"/>
              <circle cx="755" cy="58" r="11" fill="${pal.acc}"/>
            </g>
          </svg>

          <!-- Start Callout -->
          <div style="position:absolute;left:42px;bottom:34px;padding:10px 18px;border-radius:14px;background:${pal.cardBg};border:1.5px solid ${dangerTint};font-size:16px;font-weight:800;color:${pal.subInk}">
            ✕ ${esc(spec.stateALabel)}
          </div>

          <!-- Peak Callout -->
          <div id="${badgeId}" style="position:absolute;right:46px;top:96px;padding:14px 22px;border-radius:18px;background:${pal.acc};color:${pal.onAcc};box-shadow:0 14px 34px ${pal.accSoft}">
            <div style="font-size:12px;font-weight:900;letter-spacing:0.12em;opacity:0.9">INFLECTION POINT</div>
            <div style="font-size:23px;font-weight:900;margin-top:2px">✓ ${esc(spec.stateBLabel)}</div>
          </div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.24)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 11. `habit-loop-rings` — Concentric Orbital Feedback Cycle (`Trigger -> Action -> Result`)
  // ===========================================================================
  if (spec.module === "habit-loop-rings") {
    const stageId = uid("hlrs");
    const ringId = uid("hlrr");
    const coreIcoId = uid("hlri");
    const n1Id = uid("hlrn1");
    const n2Id = uid("hlrn2");
    const n3Id = uid("hlrn3");
    const capId = uid("hlrcp");

    pushCmd({ op: "blurIn", sel: `#${stageId}`, at: startSec + 0.05, dur: 0.46, a: 22, b: 0.94 });
    pushCmd({ op: "draw", sel: `#${ringId}`, at: startSec + 0.14, dur: Math.min(1.4, beatDur * 0.65), dash: 1260 });
    pushCmd({ op: "drawSvgPaths", sel: `#${coreIcoId}`, at: startSec + 0.2, dur: 0.75 });
    pushCmd({ op: "pop", sel: `#${n1Id}`, at: startSec + 0.18, dur: 0.42 });
    pushCmd({ op: "pop", sel: `#${n2Id}`, at: pivotAt - 0.06, dur: 0.44 });
    pushCmd({ op: "pop", sel: `#${n3Id}`, at: pivotAt + 0.2, dur: 0.46 });
    onMotionSfx?.(pivotAt, "pop");

    return `
      ${topPillHtml}
      <div id="${stageId}" style="position:absolute;left:64px;right:64px;top:305px;height:830px;border-radius:40px;background:${glassBg};border:2.2px solid ${glassBorder};box-shadow:${glassShadow};z-index:6;overflow:hidden">
        <svg viewBox="0 0 952 830" width="952" height="830" fill="none" style="position:absolute;inset:0">
          <circle cx="476" cy="420" r="245" stroke="${pal.border2}" stroke-width="3" stroke-dasharray="10 10"/>
          <circle cx="476" cy="420" r="185" stroke="${pal.accSoft}" stroke-width="18"/>
          <circle id="${ringId}" cx="476" cy="420" r="185" stroke="${pal.acc}" stroke-width="9" stroke-linecap="round" stroke-dasharray="1260" stroke-dashoffset="1260" transform="rotate(-90 476 420)"/>
        </svg>

        <!-- Central Glowing Core -->
        <div style="position:absolute;left:50%;top:420px;transform:translate(-50%,-50%);width:154px;height:154px;border-radius:44px;background:${pal.acc};box-shadow:0 22px 54px ${pal.accSoft};display:flex;align-items:center;justify-content:center">
          ${renderDrawableIcon(spec.iconB ?? spec.iconA, 76, pal.onAcc, coreIcoId, "↻")}
        </div>

        <!-- Top Node 01 -->
        <div id="${n1Id}" style="position:absolute;left:50%;top:64px;transform:translateX(-50%);padding:16px 30px;border-radius:22px;background:${pal.cardBg};border:2px solid ${pal.border2};box-shadow:${glassShadow};text-align:center">
          <div style="font-size:12px;font-weight:900;letter-spacing:0.14em;color:${pal.subInk}">01 · CUE / INPUT</div>
          <div style="font-size:25px;font-weight:850;color:${pal.ink};margin-top:4px">${esc(spec.stateALabel)}</div>
        </div>

        <!-- Bottom-Right Node 02 -->
        <div id="${n2Id}" style="position:absolute;right:48px;bottom:84px;width:390px;padding:18px 24px;border-radius:24px;background:${pal.accSoft};border:2.4px solid ${pal.acc};text-align:center">
          <div style="font-size:12px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">02 · COUNTER-ACTION</div>
          <div style="font-size:25px;font-weight:900;color:${pal.ink};margin-top:4px">${esc(spec.stateBLabel)}</div>
        </div>

        <!-- Bottom-Left Node 03 -->
        <div id="${n3Id}" style="position:absolute;left:48px;bottom:84px;width:390px;padding:18px 24px;border-radius:24px;background:${pal.cardBg};border:2px solid ${pal.acc};text-align:center">
          <div style="font-size:12px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">03 · LOCKED REWARD ✓</div>
          <div style="font-size:25px;font-weight:850;color:${pal.ink};margin-top:4px">${esc(spec.stateCLabel)}</div>
        </div>
      </div>
      ${renderTakeawayStrip(capId, pivotAt + 0.25)}
      ${bottomLiveTypeHtml}`;
  }

  // ===========================================================================
  // 12. `kinetic-command-spotlight` — Raycast / Spotlight Insight Command Palette
  // ===========================================================================
  const palWinId = uid("kcsw");
  const r1Id = uid("kcsr1");
  const r2Id = uid("kcsr2");
  const keyId = uid("kcsk");
  const icoId = uid("kcsi");
  const capId = uid("kcscp");

  pushCmd({ op: "blurIn", sel: `#${palWinId}`, at: startSec + 0.05, dur: 0.45, a: 24, b: 0.94 });
  pushCmd({ op: "fadeDim", sel: `#${r1Id}`, at: pivotAt - 0.05, dur: 0.35, a: 0.38 });
  pushCmd({ op: "pop", sel: `#${r2Id}`, at: pivotAt, dur: 0.48 });
  pushCmd({ op: "drawSvgPaths", sel: `#${icoId}`, at: pivotAt + 0.1, dur: 0.72 });
  pushCmd({ op: "keyTap", sel: `#${keyId}`, at: pivotAt + 0.24, dur: 0.38 });
  onMotionSfx?.(pivotAt + 0.24, "tap");

  return `
    ${topPillHtml}
    <div id="${palWinId}" style="position:absolute;left:64px;right:64px;top:370px;border-radius:38px;background:${glassBg};border:2.4px solid ${pal.acc};box-shadow:${glassShadow};backdrop-filter:blur(28px);-webkit-backdrop-filter:blur(28px);overflow:hidden;z-index:6">
      <!-- Top Search / Query Header Bar -->
      <div style="display:flex;align-items:center;gap:18px;padding:26px 32px;border-bottom:1.8px solid ${pal.border2};background:${pal.surface2}">
        <span style="font-size:28px;color:${pal.acc};font-weight:900">⌘</span>
        <span style="font-size:24px;font-weight:800;color:${pal.ink};flex:1">${esc(spec.kickerTag)}</span>
        <span style="padding:6px 14px;border-radius:10px;background:${pal.cardBg};border:1.5px solid ${pal.border2};font-size:13px;font-weight:800;color:${pal.subInk}">INSIGHT</span>
      </div>

      <div style="padding:28px 30px;display:flex;flex-direction:column;gap:20px">
        <!-- Dismissed Myth Row -->
        <div id="${r1Id}" style="display:flex;align-items:center;justify-content:space-between;padding:22px 26px;border-radius:24px;background:${mutedCardBg};border:1.5px solid ${pal.border2}">
          <div>
            <div style="font-size:25px;font-weight:800;color:${pal.subInk};text-decoration:line-through">${esc(spec.stateALabel)}</div>
            <div style="font-size:18px;font-weight:600;color:${pal.mutedInk};margin-top:4px">${esc(spec.stateASub)}</div>
          </div>
          <span style="font-size:13px;font-weight:900;color:${dangerTint}">DISMISSED</span>
        </div>

        <!-- Selected Core Rule Row + Animated Keycap -->
        <div id="${r2Id}" style="display:flex;align-items:center;gap:22px;padding:26px 28px;border-radius:28px;background:${pal.accSoft};border:2.6px solid ${pal.acc};box-shadow:0 18px 44px ${pal.accSoft}">
          <div style="width:86px;height:86px;border-radius:24px;background:${pal.acc};display:flex;align-items:center;justify-content:center;flex-shrink:0">
            ${renderDrawableIcon(spec.iconB ?? spec.iconA, 46, pal.onAcc, icoId, "✦")}
          </div>
          <div style="flex:1;min-width:0">
            <div style="font-size:13px;font-weight:900;letter-spacing:0.14em;color:${pal.acc}">✦ CORE MECHANISM</div>
            <div style="font-size:30px;font-weight:900;color:${pal.ink};margin-top:4px">${esc(spec.stateBLabel)}</div>
            <div style="font-size:19.5px;font-weight:700;color:${pal.subInk};margin-top:5px">${esc(spec.stateBSub)}</div>
          </div>
          <div id="${keyId}" style="padding:14px 20px;border-radius:16px;background:${pal.acc};color:${pal.onAcc};font-size:16px;font-weight:900;box-shadow:0 8px 0 rgba(0,0,0,0.22);flex-shrink:0">↵ APPLY</div>
        </div>
      </div>
    </div>
    ${renderTakeawayStrip(capId, pivotAt + 0.24)}
    ${bottomLiveTypeHtml}`;
}
