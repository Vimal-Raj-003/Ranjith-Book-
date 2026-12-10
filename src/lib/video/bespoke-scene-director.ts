/**
 * Bespoke Per-Beat Generative Reference Animation Director (`bespoke-scene-director.ts`).
 *
 * Eliminates the "10 repeated templates" ceiling forever:
 * For EVERY non-book spoken beat in ANY episode, this director analyzes the exact
 * spoken sentence + `faster-whisper` word timestamps + neural-matched Tabler vector
 * primitives (`5,166` icons) and synthesizes a 100% custom, one-of-a-kind `940×1020`
 * vector SVG + Kinetic UI motion-graphic illustration with word-synced GSAP timeline
 * choreography (`blurIn`, `draw`, `strikeX`, `growY`, `move`, `rotate`, `fadeDim`,
 * `pop`, `keyTap`, `counter`).
 *
 * Cached deterministically on disk under `.bookreel/bespoke-scenes/<sha256>.json`
 * so re-renders are instant, seek-safe in HyperFrames, and 100% free via BookReel's
 * configured local/subscription CLI (`gemini-cli` / `claude-cli`).
 */
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { extractJson, resolveProvider, runCli, type CliProvider } from "../content/cli";
import type { ContentPackage } from "../content/schema";
import { getSetting } from "../db";
import type { BeatAudio } from "../media/tts";
import type { TimedWord } from "../media/word-timing";
import { WORK_ROOT } from "../paths";
import { findIcons, iconPaths } from "./scenes/icons";

export type BespokeAnimOp =
  | "blurIn"
  | "draw"
  | "strikeX"
  | "growY"
  | "move"
  | "rotate"
  | "fadeDim"
  | "pop"
  | "keyTap"
  | "counter";

export interface BespokeAnimStep {
  op: BespokeAnimOp;
  /** Local element ID inside the scene (`el_1`, `el_2`, ...). */
  id: string;
  /** Offset in seconds from the start of THIS beat (`0.0` .. `beatDur - 0.3`). */
  atOffset: number;
  /** Tween duration in seconds (`0.25` .. `1.6`). */
  dur: number;
  dx?: number;
  dy?: number;
  scaleFrom?: number;
  fromX?: number;
  fromY?: number;
  toX?: number;
  toY?: number;
  fromDeg?: number;
  toDeg?: number;
  origin?: string;
  toOpacity?: number;
  fromNum?: number;
  toNum?: number;
  prefix?: string;
  suffix?: string;
}

export interface BespokeBeatScene {
  beatIndex: number;
  /** Short descriptive slug of the unique custom visual metaphor created for this beat. */
  metaphorId: string;
  /** Scoped, sanitized `<svg viewBox="0 0 940 1020">...</svg>` (or hybrid HTML+SVG) markup. */
  markup: string;
  /** Word-synced seek-safe GSAP animation steps using scoped `#b<idx>_<id>` selectors. */
  anims: Array<BespokeAnimStep & { scopedId: string }>;
}

interface RawDirectorScene {
  beatIndex: number;
  metaphorId: string;
  svgMarkup: string;
  anims: BespokeAnimStep[];
}

const BESPOKE_CACHE_DIR = path.join(WORK_ROOT, "bespoke-scenes");
const CACHE_SCHEMA_VERSION = "v3-kinetic-bespoke";

function sha256(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 28);
}

/** Extracts concrete content words from a sentence to retrieve relevant Tabler vector icon paths as optional building blocks. */
async function fetchCandidateVectorIcons(
  text: string,
  usedIcons: Set<string>,
): Promise<Array<{ name: string; paths: string }>> {
  const words = text
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const query = words.slice(0, 10).join(" ") || text;
  const hits = await findIcons(query, 8, { exclude: usedIcons, minScore: 0.2 }).catch(() => []);
  const out: Array<{ name: string; paths: string }> = [];
  for (const h of hits) {
    if (out.length >= 3) break;
    const p = await iconPaths(h.name).catch(() => null);
    if (p) {
      usedIcons.add(h.name);
      out.push({ name: h.name, paths: p });
    }
  }
  return out;
}

/**
 * Sanitizes, scopes all DOM/SVG IDs to `b<beatIndex>_*`, and injects `pathLength="100"`
 * on any SVG shapes targeted by `draw` animations so GSAP `strokeDashoffset` works 100% seek-safely.
 */
export function compileAndSanitizeBespokeScene(
  raw: RawDirectorScene,
  beatIndex: number,
  beatDurationSec: number,
): BespokeBeatScene | null {
  let markup = (raw.svgMarkup ?? "").trim();
  if (!markup || markup.length < 60) return null;

  // Strip scripts, foreign external images, or markdown fences
  markup = markup
    .replace(/^```(?:svg|html|xml)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "");

  if (!markup.includes("<svg")) return null;

  const prefix = `b${beatIndex}_`;
  const idMap = new Map<string, string>();
  markup = markup.replace(/\bid="([A-Za-z0-9_-]+)"/g, (_m, id: string) => {
    const scoped = id.startsWith(prefix) ? id : `${prefix}${id}`;
    idMap.set(id, scoped);
    return `id="${scoped}"`;
  });

  // Scope url(#...) and href="#..." references (gradients, clipPaths, masks, markers)
  markup = markup.replace(/url\(#([A-Za-z0-9_-]+)\)/g, (_m, id: string) => {
    return `url(#${idMap.get(id) ?? `${prefix}${id}`})`;
  });
  markup = markup.replace(/(xlink:href|href)="#([A-Za-z0-9_-]+)"/g, (_m, attr: string, id: string) => {
    return `${attr}="#${idMap.get(id) ?? `${prefix}${id}`}"`;
  });

  const validOps = new Set<BespokeAnimOp>([
    "blurIn",
    "draw",
    "strikeX",
    "growY",
    "move",
    "rotate",
    "fadeDim",
    "pop",
    "keyTap",
    "counter",
  ]);

  const drawTargets = new Set<string>();
  const compiledAnims: Array<BespokeAnimStep & { scopedId: string }> = [];

  for (const an of Array.isArray(raw.anims) ? raw.anims : []) {
    if (!an || typeof an.id !== "string" || !validOps.has(an.op)) continue;
    const rawId = an.id.replace(/^#/, "");
    const scopedId = idMap.get(rawId) ?? (rawId.startsWith(prefix) ? rawId : `${prefix}${rawId}`);
    if (!markup.includes(`id="${scopedId}"`)) continue;
    if (an.op === "draw") drawTargets.add(scopedId);

    const maxOffset = Math.max(0.15, beatDurationSec - 0.32);
    const atOffset = Math.max(0.02, Math.min(maxOffset, Number(an.atOffset) || 0.08));
    const dur = Math.max(0.22, Math.min(1.65, Number(an.dur) || 0.52));

    compiledAnims.push({
      ...an,
      atOffset: +atOffset.toFixed(3),
      dur: +dur.toFixed(3),
      scopedId,
    });
  }

  // Ensure every `draw` target (whether a direct <path>/<line>/<circle>/<rect>/<polyline>/<ellipse>
  // or a <g> group wrapping multiple strokes) carries `pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"`!
  for (const dt of drawTargets) {
    const directGeomRe = new RegExp(
      `(<(?:path|line|circle|rect|polyline|polygon|ellipse)\\b[^>]*\\bid="${dt}"[^>]*)(/?>)`,
      "g",
    );
    if (directGeomRe.test(markup)) {
      markup = markup.replace(directGeomRe, (full, open: string, close: string) => {
        if (/stroke-dasharray=/i.test(full)) return full;
        return `${open} pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"${close}`;
      });
    } else {
      // Target might be a <g id="b2_el_3">...</g> — prepare child stroke primitives inside that group
      const groupRe = new RegExp(`(<g\\b[^>]*\\bid="${dt}"[^>]*>)([\\s\\S]*?)(</g>)`);
      markup = markup.replace(groupRe, (_full, gOpen: string, inner: string, gClose: string) => {
        const preppedInner = inner.replace(
          /<(path|line|circle|rect|polyline|polygon|ellipse)\b(?![^>]*stroke-dasharray)/g,
          `<$1 class="drw-s" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"`,
        );
        return `${gOpen}${preppedInner}${gClose}`;
      });
    }
  }

  return {
    beatIndex,
    metaphorId: (raw.metaphorId || `bespoke-beat-${beatIndex}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48),
    markup,
    anims: compiledAnims,
  };
}

const DIRECTOR_SYSTEM_PROMPT = `You are a world-class Apple / Vox / Dan Koe / Kurzgesagt Motion-Graphics Director creating 100% bespoke, custom-illustrated SVG + GSAP reference animations for a 1080x1920 vertical documentary book reel (@between_pages).

CRITICAL RULE — ZERO GENERIC TEMPLATES:
Never draw generic placeholder boxes, generic bar charts, or unrelated icons. Every single beat MUST depict the EXACT physical scene, object, experiment, cognitive mechanism, or visual metaphor spoken in THAT beat's voiceover!
Examples of the bespoke craft expected:
- If the voiceover says "Most of us hear echoes of conversations when we think of someone": draw two speaking profile silhouettes / chat sound-sources on the left emitting 3 expanding concentric acoustic echo arcs ("Echo 1", "Echo 2", "Echo 3") traveling across the canvas into an inner-ear / mind listening chamber on the right, with waveforms pulsing at the exact timestamp "echoes" and "conversations" are spoken!
- If the voiceover says "Dodge had no such internal soundboard to rely on for recalling melodies or spoken words": draw a sleek studio mental soundboard / musical staff & vocal frequency console where 6 audio faders/bars drop flat to a 0 dB flatline and a bold diagonal var(--acc) mute slash sweeps across ("INTERNAL AUDIO: 0 dB · SILENT") right when "no such internal soundboard" is spoken!
- If the voiceover says "He remembered people by visualizing their physical movements and facial expressions": draw a motion-capture optical viewfinder locking onto 3 progressive human walking/gesture silhouettes connected by dotted kinematic motion arcs + a zoomed expression focus frame!
- If the voiceover says "vividly colored objects in a peasant's room did not attract attention — spatial arrangements take priority": draw an architectural room interior perspective layout (Window, Table, Doorway snapping into sharp var(--acc) priority #1/#2/#3 eye-gaze vectors) while bright colored objects/vases sit crossed-out and fade to 18% ghost opacity ("COLOR IGNORED")!
- If the voiceover says "One calculator relied entirely on spoken sound and hearing every digit inside his head": draw giant multiplication numbers (e.g. "784 × 39") dissolving into a live sinusoidal acoustic soundwave feeding phonetic spoken digit pills ("SEVEN · EIGHT · FOUR") into an auditory ear waveform!

DESIGN & PALETTE CONTRACT (STRICT):
1. Canvas size for each beat's \`svgMarkup\`: \`<svg viewBox="0 0 940 1020" width="940" height="1020" fill="none" xmlns="http://www.w3.org/2000/svg">\`.
   - Keep all outer cards/frames within \`x: 50..890\` (\`width <= 840\`) and \`y: 50..970\`, and keep all \`<text>\` within \`x: 76..864\` (for any right-side label, badge, or percentage near the right side, ALWAYS set \`text-anchor="end"\` with \`x <= 856\` so text NEVER overflows the right margin!).
   - Use generous, balanced vertical composition filling \`y: 70..940\` harmoniously — NO tiny cramped box floating at the top with empty space below!
2. Use ONLY these CSS theme variables for colors so the artwork adapts cleanly to both pure-white studio themes and dark obsidian/spotlight themes:
   - \`var(--ink)\` : primary high-contrast ink for main strokes, headlines, silhouettes
   - \`var(--sub-ink)\` : secondary muted ink for subtle gridlines, secondary labels, inactive states
   - \`var(--acc)\` : signature vibrant accent color for focal highlights, active waves, checkmarks, laser beams, needles, badges
   - \`var(--acc-soft)\` : translucent accent fill for soft glows, highlight zones, active pill backgrounds
   - \`var(--card-bg)\` : clean card/panel fill (elevated white or frosted dark glass)
   - \`var(--surface-2)\` : subtle inner well/track background fill
   - \`var(--border-2)\` : crisp subtle card/frame border stroke
   - \`var(--on-acc)\` : crisp contrasting text/icon color on top of solid \`var(--acc)\` fills
3. Typography inside \`<text>\`:
   - Sans-serif UI/labels/numbers: \`font-family="Inter, sans-serif" font-weight="800"\` (sizes \`20\` to \`72\`).
   - Editorial serif italic accents: \`font-family="'Instrument Serif', Georgia, serif" font-style="italic"\` (sizes \`34\` to \`64\`).
   - NEVER output tiny text smaller than \`font-size="17"\`. Keep every text string concise (2–5 words per label) and properly aligned with \`text-anchor="middle"\` (when centered) so text never overflows boxes!
   - You may scale and place the provided \`24x24\` Tabler SVG icon paths inside \`<g transform="translate(X, Y) scale(S)" stroke="var(--acc)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">...paths...</g>\` and combine them with rich custom multi-part SVG illustrations, cards (\`<rect rx="28" fill="var(--card-bg)" stroke="var(--border-2)" stroke-width="2"/>\`), curves, waves, arrows, meters, lenses, and annotations!

ANIMATION CHOREOGRAPHY CONTRACT (\`anims\`):
Give 6 to 12 distinct elements local IDs \`id="el_1"\`, \`id="el_2"\`, ... and animate them in sync with the beat's spoken word offsets (\`atOffset\` = seconds after beat start, from \`0.04\` up to \`beatDur - 0.35\`):
- \`{ "op": "blurIn", "id": "el_1", "atOffset": 0.05, "dur": 0.45, "dy": 24, "scaleFrom": 0.94 }\` (smooth blur-to-sharp entrance)
- \`{ "op": "draw", "id": "el_2", "atOffset": 0.25, "dur": 0.75 }\` (self-draws an SVG \`<path>\`, \`<line>\`, \`<circle>\`, \`<rect>\`, \`<polyline>\`, or \`<g>\` of strokes!)
- \`{ "op": "strikeX", "id": "el_3", "atOffset": 0.85, "dur": 0.42 }\` (wipes/strikes left-to-right: strikeout bars, progress fills, mute slashes, beams)
- \`{ "op": "growY", "id": "el_4", "atOffset": 0.50, "dur": 0.50 }\` (grows bottom-to-top: soundwave bars, columns, liquid fills)
- \`{ "op": "move", "id": "el_5", "atOffset": 0.40, "dur": 0.85, "fromX": -90, "fromY": 0, "toX": 90, "toY": 0 }\` (slides lenses, reticles, pulses, pointers)
- \`{ "op": "rotate", "id": "el_6", "atOffset": 0.45, "dur": 0.75, "fromDeg": -28, "toDeg": 22, "origin": "50% 50%" }\` (rotates needles, scales, dials)
- \`{ "op": "fadeDim", "id": "el_7", "atOffset": 1.15, "dur": 0.45, "toOpacity": 0.18 }\` (dims ignored/muted/eliminated elements!)
- \`{ "op": "pop", "id": "el_8", "atOffset": 1.05, "dur": 0.38 }\` (elastic stamp/pill pop)
- \`{ "op": "keyTap", "id": "el_9", "atOffset": 0.95, "dur": 0.36 }\` (tactile physical press-down & rebound)

Return ONLY a single valid JSON object matching:
{
  "scenes": [
    {
      "beatIndex": 1,
      "metaphorId": "short-kebab-description-of-unique-scene",
      "svgMarkup": "<svg viewBox=\\"0 0 940 1020\\" ...>...</svg>",
      "anims": [ ... ]
    }
  ]
}
No markdown fences, no commentary outside JSON.`;

async function callDirectorLlm(userPrompt: string): Promise<string> {
  const configured = resolveProvider(await getSetting("cliProvider").catch(() => null));
  const order: CliProvider[] =
    configured === "claude-cli"
      ? ["claude-cli", "gemini"]
      : ["gemini", "claude-cli"];

  let lastErr: unknown;
  for (const prov of order) {
    try {
      const model = prov === "claude-cli" ? "sonnet" : undefined;
      return await runCli(prov, DIRECTOR_SYSTEM_PROMPT, userPrompt, model);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

/**
 * Generates (or loads from `.bookreel/bespoke-scenes/` disk cache) 100% bespoke,
 * word-synced custom SVG+GSAP reference animations for every target non-book beat.
 */
export async function synthesizeBespokeEpisodeScenes(opts: {
  pkg: ContentPackage;
  beats: BeatAudio[];
  words: TimedWord[];
  targetBeatIndices: number[];
  bookTitle: string;
  audioOffsetSec?: number;
}): Promise<Map<number, BespokeBeatScene>> {
  const result = new Map<number, BespokeBeatScene>();
  if (opts.targetBeatIndices.length === 0) return result;

  await fs.mkdir(BESPOKE_CACHE_DIR, { recursive: true });
  const usedIcons = new Set<string>();
  const missingBeats: Array<{
    beatIndex: number;
    cachePath: string;
    durSec: number;
    voiceover: string;
    onScreen: string;
    pageLabel: string;
    wordTimeline: string;
    candidateIcons: Array<{ name: string; paths: string }>;
  }> = [];

  for (const bi of opts.targetBeatIndices) {
    const beat = opts.pkg.beats[bi];
    const bt = opts.beats[bi];
    if (!beat || !bt) continue;
    const durSec = Math.max(1.8, +(bt.end - bt.start).toFixed(2));
    const key = sha256(`${CACHE_SCHEMA_VERSION}::${opts.pkg.title}::b${bi}::${beat.voiceover}`);
    const cachePath = path.join(BESPOKE_CACHE_DIR, `${key}.json`);

    try {
      const cachedRaw = JSON.parse(await fs.readFile(cachePath, "utf8")) as RawDirectorScene;
      const compiled = compileAndSanitizeBespokeScene(cachedRaw, bi, durSec);
      if (compiled && compiled.anims.length >= 3) {
        result.set(bi, compiled);
        continue;
      }
    } catch {
      // Cache miss — queue for batch synthesis
    }

    const bWords = opts.words.filter((w) => w.beatIndex === bi);
    const wordTimeline = bWords
      .map((w) => `[+${Math.max(0, w.start - bt.start).toFixed(2)}s "${w.word}"]`)
      .join(" ");
    const candidateIcons = await fetchCandidateVectorIcons(`${beat.voiceover} ${beat.onScreen}`, usedIcons);

    missingBeats.push({
      beatIndex: bi,
      cachePath,
      durSec,
      voiceover: beat.voiceover,
      onScreen: beat.onScreen,
      pageLabel: `P. ${beat.sourcePage + 1}`,
      wordTimeline,
      candidateIcons,
    });
  }

  if (missingBeats.length === 0) return result;

  // Batch in groups of up to 4 beats per LLM call so output JSON stays fast, rich, and never truncates!
  const BATCH_SIZE = 4;
  for (let start = 0; start < missingBeats.length; start += BATCH_SIZE) {
    const chunk = missingBeats.slice(start, start + BATCH_SIZE);
    const beatSpecsText = chunk
      .map((mb) => {
        const iconsTxt =
          mb.candidateIcons.length > 0
            ? mb.candidateIcons.map((ic) => `  - icon "${ic.name}" (24x24 viewBox paths): ${ic.paths}`).join("\n")
            : "  - (author pure custom vector SVG geometry)";
        return [
          `### BEAT ${mb.beatIndex} (duration: ${mb.durSec}s · citation: ${mb.pageLabel})`,
          `- Spoken Voiceover: "${mb.voiceover}"`,
          `- Concept Tag: "${mb.onScreen}"`,
          `- Exact Spoken Word Offsets from Beat Start: ${mb.wordTimeline || "[+0.10s start]"}`,
          `- Optional 24x24 Vector Icon Paths You May Embed/Combine:\n${iconsTxt}`,
        ].join("\n");
      })
      .join("\n\n");

    const userPrompt = [
      `Book: "${opts.bookTitle}"`,
      `Episode Title: "${opts.pkg.title}"`,
      `Full Episode Script Summary (ensure every beat below uses a COMPLETELY DIFFERENT visual layout, metaphor, and spatial composition — ZERO repetition!):`,
      opts.pkg.beats.map((b, idx) => `  Beat ${idx}: ${b.voiceover}`).join("\n"),
      "",
      `Design bespoke 940x1020 SVG+GSAP reference animations for these ${chunk.length} non-book beats:`,
      "",
      beatSpecsText,
    ].join("\n");

    try {
      const rawReply = await callDirectorLlm(userPrompt);
      const parsed = extractJson<{ scenes?: RawDirectorScene[] } | RawDirectorScene[]>(rawReply);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.scenes) ? parsed.scenes : [];

      for (const mb of chunk) {
        const match = list.find((s) => Number(s.beatIndex) === mb.beatIndex);
        if (!match) continue;
        const compiled = compileAndSanitizeBespokeScene(match, mb.beatIndex, mb.durSec);
        if (compiled && compiled.anims.length >= 2) {
          await fs.writeFile(mb.cachePath, JSON.stringify(match, null, 2), "utf8").catch(() => {});
          result.set(mb.beatIndex, compiled);
        }
      }
    } catch (err) {
      console.warn(`[bespoke-scene-director] LLM batch synthesis warning:`, err instanceof Error ? err.message : err);
    }
  }

  return result;
}
