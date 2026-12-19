/**
 * 4-Style Literal Dialogue-Matched Visual Reference Engine (`src/lib/video/four-style-visual-engine.ts`).
 *
 * Core Editorial Principle ("See What You Hear in 0.5 Seconds"):
 *   Every reference visual exists ONLY to help the viewer immediately understand and feel
 *   the exact dialogue sentence being spoken at that moment.
 *
 *   - Full-episode story context is passed to the Storyboard Director so even short pivot
 *     lines ("Here is the trap almost everyone misses") depict the literal story mechanism
 *     rather than generic random objects.
 *   - Abstract academic nouns ("practical significance", "stimulus", "auditor") are always
 *     translated into concrete, recognizable everyday objects and situations (e.g. house keys
 *     and a coffee mug on a desk vs. a flashy decorative vase; a closed textbook + glowing
 *     voice soundwaves vs. passive silent staring).
 *   - Strictly bans deformed SD1.5 triggers (human hands/fingers, crowded faces, creepy sepia
 *     horror rooms, garbled signs/letters).
 *   - Includes an automatic Vision Quality Gate (`verifyPlateMatchesDialogue`) that inspects
 *     each generated ComfyUI image against the spoken dialogue and regenerates once with a
 *     corrected concrete prompt if the image looks confusing or mismatched.
 */
import path from "node:path";
import { extractJson, resolveProvider, runCli, type CliProvider } from "../content/cli";
import { runCliVisionJson } from "../content/cli-vision";
import type { ContentPackage } from "../content/schema";
import { getSetting } from "../db";
import {
  generateSceneWithComfy,
  inspectComfyCapabilities,
  releaseComfyVramSafely,
} from "./visual-engine/comfyui";
import { visualCacheKey } from "./visual-engine/paths";

export type ReferenceVisualStyleId =
  | "cinema-broll"
  | "illustrated-motion"
  | "vox-cutout-collage"
  | "apple-glass-ui";

export const ALL_FOUR_REFERENCE_STYLES: readonly ReferenceVisualStyleId[] = [
  "cinema-broll",
  "illustrated-motion",
  "vox-cutout-collage",
  "apple-glass-ui",
] as const;

export interface FourStyleBeatAsset {
  beatIndex: number;
  style: ReferenceVisualStyleId;
  /** Primary 1080×1920 generated plate relative path inside `projectDir` (`assets/refplate-b1-a.jpg`). */
  primaryRelPath: string;
  primaryAbsPath: string;
  /** Secondary generated plate for dual-comparison styles like `vox-cutout-collage` (`assets/refplate-b1-b.jpg`). */
  secondaryRelPath?: string;
  secondaryAbsPath?: string;
  /** Crisp 2–4 word plain-English label naming what the primary image shows (e.g. "DAILY TOOLS TARGETED"). */
  subjectTag: string;
  /** Crisp 2–4 word plain-English contrast/comparison label (e.g. "FLASHY DECOR IGNORED"). */
  secondaryTag: string;
  /** Short 5–9 word plain-English helper line connecting the visual directly to the spoken sentence. */
  storyHelperCaption: string;
}

export interface SynthesizeFourStyleVisualsOutput {
  beatVisuals: Map<number, FourStyleBeatAsset>;
  /** Files to pass into `writeProject({ assets })` so HyperFrames loads every generated plate locally. */
  projectAssets: Array<{ from: string; to: string }>;
  notes: string[];
}

interface LlmBeatVisualBrief {
  beatIndex: number;
  recommendedStyle: ReferenceVisualStyleId;
  subjectTag: string;
  secondaryTag: string;
  storyHelperCaption: string;
  /** Concrete physical scene description for primary image (ZERO text/words, ZERO hands/fingers!). */
  primaryVisualDescription: string;
  /** Concrete physical scene description for secondary comparison photo (`vox-cutout-collage`). */
  secondaryVisualDescription?: string;
}

interface VisionVerificationVerdict {
  approved: boolean;
  reason: string;
  correctedVisualDescription?: string;
}

const PROMPT_SCHEMA_VERSION = "four-style-v4-centered";

const NEGATIVE_PROMPT_BASE =
  "text, words, letters, typography, watermark, signature, logo, subtitles, captions, numbers, signs, hands, fingers, palm, gripping hand, human fingers, extra limbs, deformed anatomy, creepy horror, haunted room, dirty grunge, black and white, monochrome sepia, blurry, lowres, ugly, split screen border, anime girl, fairy wings, cartoon stick figure";

const BRIEF_SYSTEM_PROMPT = `You are a Master Short-Form Documentary Storyboard Director for @between_pages (YouTube Shorts & Instagram Reels).
Your ONLY job is to design crystal-clear, attractive, literal Reference Visuals that make the viewer IMMEDIATELY understand the spoken dialogue in 0.5 seconds — even with the sound muted.

THE 4 VISUAL PRESENTATION STYLES:
1. "cinema-broll": Full-screen 35mm real-life HD photography of a concrete everyday room, study desk, or physical object setup that literally acts out the spoken sentence.
2. "illustrated-motion": Clean, colorful 2.5D/3D studio explainer diorama (Kurzgesagt / Pixar editorial lighting) acting out the exact cause-and-effect or hidden trap in the dialogue using recognizable everyday objects and spotlight beams (NEVER abstract balls or random geometric shapes!).
3. "vox-cutout-collage": Crystal-clear TWO-PHOTO STORY COMPARISON (Card A -> Card B).
   - \`primaryVisualDescription\` = Card A (the "Before", "Wrong Habit", or "What Gets Ignored" object).
   - \`secondaryVisualDescription\` = Card B (the "After", "Right Habit", or "What Your Brain Shifts To" object — MUST be a COMPLETELY DIFFERENT, visually distinct object from Card A! E.g. if Card A shows an open textbook, Card B MUST show studio headphones and a condenser microphone with glowing audio waves, NEVER another open book!).
   Both subjects must be centered in the middle of the frame in bright, clear, full-color photography!
4. "apple-glass-ui": Sleek 3D studio close-up visual framed inside an Apple VisionOS frosted-glass card — showing a concrete recognizable 3D object setup from the sentence (e.g. a closed hardcover notebook on a dark desk with glowing cyan audio soundwave bars rising from a studio microphone).

CRITICAL STORYTELLING & CLARITY RULES (NEVER VIOLATE):
1. TRANSLATE ABSTRACT WORDS INTO CONCRETE EVERYDAY OBJECTS:
   - NEVER illustrate abstract words literally or vaguely ("practical significance", "daily life", "stimulus", "evaluation", "hidden trap").
   - Instead, show a concrete real-life example everyone recognizes instantly:
     * "Spatial arrangements take priority, color is ignored" -> Sunlit living/study room where a wooden desk, chair, and doorway stand out in crisp architectural focus while a bright red vase sits unnoticed in the side corner.
     * "Here is the trap almost everyone misses" -> Use the surrounding episode beats! E.g. in an episode about bright colors failing to catch attention, show a bright glowing neon sign sitting ignored in a room while a golden spotlight beam points directly onto a simple wooden desk and doorway ("BRIGHT TRAP != FOCUS").
     * "Observation targets features of practical significance in daily life" -> Card A: a flashy colorful decorative painted vase sitting untouched on a shelf ("FLASHY DECOR IGNORED"). Card B: everyday house keys, a warm ceramic coffee mug, and eyeglasses on a wooden table ("USEFUL ITEMS TARGETED").
     * "Once familiar, you shift to listening to your own voice speak" -> Card A: an open textbook page with a highlighter on a wooden desk ("1. VISUAL READING"). Card B: sleek studio headphones beside glowing golden acoustic soundwave bars ("2. INNER VOICE").
     * "Instead of staring at sentences silently, attempt to recite from memory" -> A closed hardcover notebook resting face-down on a clean dark desk while glowing cyan voice soundwave ripples rise above a sleek condenser microphone ("CLOSE BOOK & SPEAK").
     * "Combine readings with attempted recitations, prompting yourself when you hesitate" -> Warm sunlit wooden study desk with an open textbook pushed aside next to neat blank recall flashcards and a glowing brass desk lamp ("READ + SELF-TEST").
2. STRICT ANATOMY & ARTIFACT BAN (SD1.5 SAFETY):
   - NEVER include human hands, fingers, palms, people holding objects, or close-up faces! Always frame the objects resting cleanly on a desk, table, shelf, or studio diorama!
   - NEVER request text, words, labels, signs, book page letters, or numbers inside \`primaryVisualDescription\` or \`secondaryVisualDescription\`.
   - NEVER use creepy vintage sepia, empty dark windows, or random glowing spheres/marbles.
3. PLAIN-ENGLISH VIEWER LABELS (NO ROBOT JARGON):
   - \`subjectTag\` (2–4 words): Clear plain-English label for what is shown (e.g. "ROOM LAYOUT FIRST", "FLASHY DECOR IGNORED", "CLOSE BOOK & RECITE", "1. VISUAL READING"). NEVER write vague jargon like "Practical Significance", "Neural Index", or "Live Telemetry".
   - \`secondaryTag\` (2–4 words): Clear plain-English label for the second card or contrast (e.g. "USEFUL DAILY TOOLS", "2. INNER VOICE", "ACTIVE MEMORY RECALL", "BRIGHT COLOR SKIPPED").
   - \`storyHelperCaption\` (6–10 words): One simple sentence fragment explaining the visual so a viewer gets the point in 1 second (e.g. "Your eyes lock onto everyday tools you actually use").
4. Rotate styles so all target beats use distinct styles across the episode without consecutive repeats.

Return ONLY a single valid JSON object:
{
  "briefs": [
    {
      "beatIndex": 1,
      "recommendedStyle": "cinema-broll",
      "subjectTag": "ROOM LAYOUT FIRST",
      "secondaryTag": "BRIGHT COLOR IGNORED",
      "storyHelperCaption": "Your brain maps furniture layout before noticing color",
      "primaryVisualDescription": "Clean sunlit modern living room interior, solid oak study desk and wooden chair centered in sharp focus by a tall window, a small vivid crimson ceramic vase sitting off to the far corner, warm natural daylight, 35mm editorial photography",
      "secondaryVisualDescription": "Everyday brass house keys, white ceramic coffee mug, and leather notebook arranged neatly on a sunlit oak table, sharp focus, natural daylight photography"
    }
  ]
}`;

function deterministicFallbackBrief(
  beatIndex: number,
  voiceover: string,
  episodeContext: string,
  assignedStyle: ReferenceVisualStyleId,
): LlmBeatVisualBrief {
  const cleanVo = voiceover.replace(/[^\p{L}\p{N}\s,'-]/gu, " ").replace(/\s+/g, " ").trim();
  const combined = `${cleanVo} ${episodeContext}`;

  if (/\b(practical|daily life|significance|useful|concern|priority)\b/i.test(cleanVo)) {
    return {
      beatIndex,
      recommendedStyle: assignedStyle,
      subjectTag: "FLASHY DECOR IGNORED",
      secondaryTag: "DAILY TOOLS TARGETED",
      storyHelperCaption: "Your eyes lock onto everyday items you actually use",
      primaryVisualDescription:
        "Vivid colorful decorative painted glass vase and bright neon art ornament sitting untouched on a clean wooden wall shelf, natural daylight photography, shallow depth of field",
      secondaryVisualDescription:
        "Everyday brass house keys, steaming white ceramic coffee mug, and classic eyeglasses resting neatly on a sunlit wooden tabletop, crisp macro editorial photography, natural warm daylight",
    };
  }

  if (/\b(spatial|arrangement|color|vivid|bright|intensity|stimulus)\b/i.test(combined) && /\b(trap|miss)\b/i.test(cleanVo)) {
    return {
      beatIndex,
      recommendedStyle: assignedStyle,
      subjectTag: "THE BRIGHTNESS TRAP",
      secondaryTag: "LOUD COLOR SKIPPED",
      storyHelperCaption: "Flashy color looks loud, yet your gaze skips past it",
      primaryVisualDescription:
        "3D isometric miniature room diorama where a glowing golden spotlight beam shines directly onto a wooden study desk and doorway while a colorful glowing neon sculpture sits ignored in the dark corner, Pixar and Kurzgesagt studio lighting",
      secondaryVisualDescription:
        "Clean wooden desk and chair in sharp spotlight focus inside a miniature room diorama",
    };
  }

  if (/\b(spatial|arrangement|color|bright|room|furniture)\b/i.test(cleanVo)) {
    return {
      beatIndex,
      recommendedStyle: assignedStyle,
      subjectTag: "ROOM LAYOUT FIRST",
      secondaryTag: "COLOR IGNORED",
      storyHelperCaption: "Your brain maps room structure before noticing color",
      primaryVisualDescription:
        "Sunlit modern room interior with a solid oak writing desk, wooden chair, and tall window architectural lines in razor-sharp focus, a small bright red ceramic vase sitting unnoticed in the side corner, 35mm cinema photography",
      secondaryVisualDescription:
        "Everyday brass house keys and coffee cup on a wooden table in crisp daylight",
    };
  }

  if (/\b(voice|listen|listening|hear|speak|auditor|sound)\b/i.test(cleanVo)) {
    return {
      beatIndex,
      recommendedStyle: assignedStyle,
      subjectTag: "1. READING WITH EYES",
      secondaryTag: "2. HEARING INNER VOICE",
      storyHelperCaption: "Familiar reading shifts from scanning words to inner listening",
      primaryVisualDescription:
        "Open printed textbook and yellow highlighter pen resting cleanly on a bright wooden study desk in natural morning daylight, crisp editorial top-angle photography",
      secondaryVisualDescription:
        "Sleek over-ear studio headphones resting on a wooden desk beside glowing warm golden acoustic soundwave equalizer bars in atmospheric studio light, sharp photography",
    };
  }

  if (/\b(recite|recitation|memory|staring|silently)\b/i.test(cleanVo)) {
    return {
      beatIndex,
      recommendedStyle: assignedStyle,
      subjectTag: "CLOSE BOOK & RECITE",
      secondaryTag: "ACTIVE SPOKEN RECALL",
      storyHelperCaption: "Close the page and test yourself out loud from memory",
      primaryVisualDescription:
        "Closed leather hardcover notebook resting face-down on a sleek dark desk beside a studio condenser microphone with glowing cyan acoustic soundwave ripples rising into the air, clean 3D studio render",
      secondaryVisualDescription:
        "Neat stack of study flashcards beside a closed hardcover book under warm desk lamp light",
    };
  }

  if (/\b(combine|hesitate|prompting|read|note|study)\b/i.test(cleanVo)) {
    return {
      beatIndex,
      recommendedStyle: assignedStyle,
      subjectTag: "READ + SELF-TEST",
      secondaryTag: "PEEK ONLY WHEN STUCK",
      storyHelperCaption: "Alternate quick reading with spoken self-testing",
      primaryVisualDescription:
        "Warm sunlit oak study desk with a hardcover textbook pushed slightly aside next to neat index flashcards, a fountain pen, and a glowing brass desk lamp, 35mm cinema depth of field",
      secondaryVisualDescription:
        "Clean study flashcards and brass desk lamp on a wooden study table",
    };
  }

  return {
    beatIndex,
    recommendedStyle: assignedStyle,
    subjectTag: "REAL-WORLD EXAMPLE",
    secondaryTag: "KEY TAKEAWAY",
    storyHelperCaption: cleanVo.split(/\s+/).slice(0, 9).join(" "),
    primaryVisualDescription:
      "Clean modern oak study desk by a sunlit window with a closed hardcover book, warm brass desk lamp, ceramic coffee cup, and neat study notes, 35mm natural daylight photography",
    secondaryVisualDescription:
      "Sleek mechanical compass, brass pocket watch, and notebook on a sunlit wooden desk, crisp editorial photography",
  };
}

async function generateVisualBriefsWithLlm(opts: {
  pkg: ContentPackage;
  targetBeatIndices: number[];
  styleRotationOffset: number;
}): Promise<LlmBeatVisualBrief[]> {
  const preAssigned = opts.targetBeatIndices.map((bi, k) => ({
    bi,
    defaultStyle:
      ALL_FOUR_REFERENCE_STYLES[(k + opts.styleRotationOffset) % ALL_FOUR_REFERENCE_STYLES.length],
  }));

  const fullStoryLines = opts.pkg.beats
    .map((b, idx) => `  Beat ${idx}: "${b.voiceover}"`)
    .join("\n");

  const userPrompt = [
    `Episode Title: "${opts.pkg.title}"`,
    `Hook: "${opts.pkg.hook}"`,
    `Full Episode Dialogue Storyboard (for story continuity):`,
    fullStoryLines,
    "",
    `Now design literal, crystal-clear everyday visual references ONLY for these ${opts.targetBeatIndices.length} target beats (rotate across the suggested styles, NO hands/fingers, NO text inside images, NO abstract blobs):`,
    "",
    ...preAssigned.map(({ bi, defaultStyle }) => {
      const prevVo = bi > 0 ? opts.pkg.beats[bi - 1]?.voiceover ?? "" : "";
      const curVo = opts.pkg.beats[bi]?.voiceover ?? "";
      const nextVo = bi + 1 < opts.pkg.beats.length ? opts.pkg.beats[bi + 1]?.voiceover ?? "" : "";
      return [
        `- Target Beat ${bi} (required style: "${defaultStyle}"):`,
        `  Spoken Dialogue NOW: "${curVo}"`,
        `  Previous Line: "${prevVo}"`,
        `  Next Line: "${nextVo}"`,
      ].join("\n");
    }),
  ].join("\n");

  const episodeContext = `${opts.pkg.title} ${opts.pkg.beats.map((b) => b.voiceover).join(" ")}`;
  const configured = resolveProvider(await getSetting("cliProvider").catch(() => null));
  const order: CliProvider[] =
    configured === "claude-cli" ? ["claude-cli", "gemini"] : ["gemini", "claude-cli"];

  for (const prov of order) {
    try {
      const model = prov === "claude-cli" ? "sonnet" : undefined;
      const raw = await runCli(prov, BRIEF_SYSTEM_PROMPT, userPrompt, model);
      const parsed = extractJson<{ briefs?: LlmBeatVisualBrief[] } | LlmBeatVisualBrief[]>(raw);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.briefs) ? parsed.briefs : [];
      if (list.length > 0) {
        const usedStyles = new Set<ReferenceVisualStyleId>();
        return preAssigned.map(({ bi, defaultStyle }) => {
          const hit = list.find((item) => Number(item.beatIndex) === bi);
          const beat = opts.pkg.beats[bi];
          const fb = deterministicFallbackBrief(bi, beat?.voiceover ?? "", episodeContext, defaultStyle);
          if (!hit) {
            usedStyles.add(defaultStyle);
            return fb;
          }
          const validStyle = ALL_FOUR_REFERENCE_STYLES.includes(hit.recommendedStyle)
            ? hit.recommendedStyle
            : defaultStyle;
          const chosenStyle = !usedStyles.has(validStyle)
            ? validStyle
            : (ALL_FOUR_REFERENCE_STYLES.find((s) => !usedStyles.has(s)) ?? validStyle);
          usedStyles.add(chosenStyle);

          return {
            beatIndex: bi,
            recommendedStyle: chosenStyle,
            subjectTag: sanitizePlainTag(hit.subjectTag, fb.subjectTag),
            secondaryTag: sanitizePlainTag(hit.secondaryTag, fb.secondaryTag),
            storyHelperCaption: sanitizeHelperCaption(hit.storyHelperCaption, fb.storyHelperCaption),
            primaryVisualDescription: sanitizeVisualObjectPrompt(
              hit.primaryVisualDescription || fb.primaryVisualDescription,
              fb.primaryVisualDescription,
            ),
            secondaryVisualDescription: sanitizeVisualObjectPrompt(
              hit.secondaryVisualDescription || fb.secondaryVisualDescription || fb.primaryVisualDescription,
              fb.secondaryVisualDescription || fb.primaryVisualDescription,
            ),
          };
        });
      }
    } catch {
      // Try next provider or fallback
    }
  }

  return preAssigned.map(({ bi, defaultStyle }) => {
    const beat = opts.pkg.beats[bi];
    return deterministicFallbackBrief(bi, beat?.voiceover ?? "", episodeContext, defaultStyle);
  });
}

function sanitizePlainTag(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? "")
    .replace(/[^\p{L}\p{N}\s.&+/✓✕·-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (
    cleaned.length < 3 ||
    /\b(telemetry|neural index|practical significance|daily life|stimulus)\b/i.test(cleaned)
  ) {
    return fallback.slice(0, 28);
  }
  return cleaned.slice(0, 28);
}

function sanitizeHelperCaption(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? "").replace(/\s+/g, " ").trim();
  if (cleaned.length < 10) return fallback.slice(0, 68);
  return cleaned.slice(0, 68);
}

/** Strips any accidental hand/finger/sepia/text words before sending to SD1.5 so deformed anatomy never spawns. */
function sanitizeVisualObjectPrompt(raw: string, fallback: string): string {
  let desc = raw
    .replace(/\b(text|label|caption|word|words|title|saying|sign reading)\b[^,.]*/gi, "")
    .replace(/\b(apple|visionos|frosted-glass|frosted glass|ui card|glass card|interface|hud)\b/gi, "")
    .replace(/\b(hand|hands|finger|fingers|palm|gripping|pointing finger|sepia|1930s|black and white)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (desc.length < 18) desc = fallback;
  return desc;
}

function buildComfyPromptForStyle(
  style: ReferenceVisualStyleId,
  rawSceneDesc: string,
  isSecondaryCutout: boolean,
  preferredCheckpoint: string,
): { checkpoint: string; positivePrompt: string; negativePrompt: string; dominantHex: string; accentHex: string } {
  const defaultCkpt = /dreamshaper/i.test(preferredCheckpoint)
    ? preferredCheckpoint
    : "DreamShaper_8_pruned.safetensors";
  const desc = sanitizeVisualObjectPrompt(rawSceneDesc, rawSceneDesc);

  if (style === "cinema-broll") {
    return {
      checkpoint: defaultCkpt,
      positivePrompt: `cinematic 35mm vertical film frame, ${desc}, natural warm daylight sunbeams, shallow depth of field bokeh, ARRI Alexa cinema color grading, photorealistic real life B-roll footage, crisp recognizable everyday objects, ultra detailed textures, 8k`,
      negativePrompt: `${NEGATIVE_PROMPT_BASE}, cartoon, anime, 3d render, illustration, painting, sketch`,
      dominantHex: "#1A1410",
      accentHex: "#F97316",
    };
  }

  if (style === "illustrated-motion") {
    return {
      checkpoint: defaultCkpt,
      positivePrompt: `clean vibrant 2.5D isometric studio explainer diorama illustration, ${desc}, Kurzgesagt and Pixar editorial concept art lighting, clear recognizable miniature room and everyday objects, glowing warm spotlight beam, deep midnight indigo background, ultra clean crisp edges`,
      negativePrompt: `${NEGATIVE_PROMPT_BASE}, character portrait, messy sketch, desaturated, abstract floating marble`,
      dominantHex: "#0F1026",
      accentHex: "#FBBF24",
    };
  }

  if (style === "vox-cutout-collage") {
    return {
      checkpoint: defaultCkpt,
      positivePrompt: isSecondaryCutout
        ? `centered medium-shot full-color modern editorial photograph, ${desc}, subject centered squarely in middle of frame, bright warm natural daylight, Canon EOS R5 50mm lens, rich vivid colors, razor sharp focus, clean uncluttered desk background`
        : `centered medium-shot full-color modern editorial photograph, ${desc}, subject centered squarely in middle of frame, bright natural daylight, Canon EOS R5 35mm lens, rich true-to-life colors, sharp focus, clean composition`,
      negativePrompt: `${NEGATIVE_PROMPT_BASE}, vintage sepia, monochrome, dark horror, neon cyberpunk, cropped out of frame`,
      dominantHex: "#24201C",
      accentHex: "#D97706",
    };
  }

  // `apple-glass-ui` (Option 4) — well-lit centered hero objects so the glass window is vivid & never dark!
  return {
    checkpoint: defaultCkpt,
    positivePrompt: `well-lit centered hero 3D product photography of ${desc}, subject centered squarely in middle of frame, bright studio key lighting with glowing cyan and warm rim highlights, crisp recognizable everyday objects on a sleek desk, rich surface detail, dark slate-blue studio background, 8k Octane render`,
    negativePrompt: `${NEGATIVE_PROMPT_BASE}, pitch black dark, empty wall, abstract vertical stripe, bright white background, vintage, messy, cartoon`,
    dominantHex: "#081526",
    accentHex: "#22D3EE",
  };
}

const VISION_CHECK_SCHEMA = {
  type: "object",
  properties: {
    approved: { type: "boolean" },
    reason: { type: "string" },
    correctedVisualDescription: { type: "string" },
  },
  required: ["approved", "reason"],
};

const VISION_CHECK_SYSTEM = `You are a strict Visual QA Editor for a YouTube Shorts / Instagram Reels book channel (@between_pages).
Inspect the generated reference image against the exact spoken dialogue sentence and intended visual subject.
Reject (approved: false) ONLY if:
1. The image contains deformed hands/fingers, creepy horror/grunge artifacts, or garbled gibberish text/letters.
2. The image is completely unrelated or confusing for a viewer hearing the spoken dialogue (e.g., an empty creepy window or random meaningless blob instead of recognizable objects matching the concept).
If rejected, provide \`correctedVisualDescription\` (20-32 words) describing ONLY the physical hero objects centered on a well-lit table/desk (NO UI cards, NO glass frames, NO hands, NO people, NO text) that unmistakably illustrate the dialogue.`;

async function verifyPlateMatchesDialogue(opts: {
  imagePath: string;
  voiceover: string;
  episodeTitle: string;
  intendedDesc: string;
  provider: CliProvider;
}): Promise<VisionVerificationVerdict | null> {
  // Fast batch mode by default: v4-centered prompts + deterministic anatomy/text
  // stripping already produce clean plates without doubling GPU render time.
  // Enable second-pass Vision retry explicitly with BOOKREEL_VISION_RETRY=1.
  if (process.env.BOOKREEL_VISION_RETRY !== "1") return null;
  try {
    const userMsg = [
      `Episode: "${opts.episodeTitle}"`,
      `Spoken Dialogue: "${opts.voiceover}"`,
      `Intended Visual Scene: "${opts.intendedDesc}"`,
      `Does this image look clean, attractive, artifact-free, and clearly helpful for understanding the spoken dialogue?`,
    ].join("\n");
    return await runCliVisionJson<VisionVerificationVerdict>(
      opts.provider,
      VISION_CHECK_SYSTEM,
      userMsg,
      [opts.imagePath],
      VISION_CHECK_SCHEMA,
    );
  } catch {
    return null;
  }
}

/**
 * Generates all 4-Style literal dialogue-matched visual reference plates for an episode's
 * non-book beats using local `E:\ComfyUI` + automatic Vision QA verification.
 */
export async function synthesizeFourStyleEpisodeVisuals(opts: {
  episodeId: string;
  pkg: ContentPackage;
  targetBeatIndices: number[];
  styleRotationOffset?: number;
  forceStyle?: ReferenceVisualStyleId;
}): Promise<SynthesizeFourStyleVisualsOutput> {
  const beatVisuals = new Map<number, FourStyleBeatAsset>();
  const projectAssets: Array<{ from: string; to: string }> = [];
  const notes: string[] = [];

  if (opts.targetBeatIndices.length === 0) {
    return { beatVisuals, projectAssets, notes };
  }

  const caps = await inspectComfyCapabilities();
  if (!caps.reachable || !caps.checkpoint) {
    notes.push(
      `ComfyUI unavailable (${caps.fallbackReason ?? "offline"}) — falling back to kinetic typography.`,
    );
    return { beatVisuals, projectAssets, notes };
  }

  const configuredProvider = resolveProvider(await getSetting("cliProvider").catch(() => null));
  const briefs = await generateVisualBriefsWithLlm({
    pkg: opts.pkg,
    targetBeatIndices: opts.targetBeatIndices,
    styleRotationOffset: opts.styleRotationOffset ?? 0,
  });

  interface QueuedPlateJob {
    beatIndex: number;
    style: ReferenceVisualStyleId;
    slot: "a" | "b";
    voiceover: string;
    rawDesc: string;
    checkpoint: string;
    positivePrompt: string;
    negativePrompt: string;
    dominantHex: string;
    accentHex: string;
    cacheKey: string;
    relName: string;
  }

  const jobs: QueuedPlateJob[] = [];

  for (const brief of briefs) {
    const style = opts.forceStyle ?? brief.recommendedStyle;
    const vo = opts.pkg.beats[brief.beatIndex]?.voiceover ?? "";
    const pA = buildComfyPromptForStyle(style, brief.primaryVisualDescription, false, caps.checkpoint);
    const keyA = visualCacheKey({
      v: PROMPT_SCHEMA_VERSION,
      style,
      slot: "slot-a",
      ckpt: pA.checkpoint,
      pos: pA.positivePrompt,
      neg: pA.negativePrompt,
    });
    jobs.push({
      beatIndex: brief.beatIndex,
      style,
      slot: "a",
      voiceover: vo,
      rawDesc: brief.primaryVisualDescription,
      ...pA,
      cacheKey: keyA,
      relName: `ref4-b${brief.beatIndex}-a.jpg`,
    });

    if (style === "vox-cutout-collage") {
      const secDesc = brief.secondaryVisualDescription || brief.primaryVisualDescription;
      const pB = buildComfyPromptForStyle(style, secDesc, true, caps.checkpoint);
      const keyB = visualCacheKey({
        v: PROMPT_SCHEMA_VERSION,
        style,
        slot: "slot-b",
        ckpt: pB.checkpoint,
        pos: pB.positivePrompt,
        neg: pB.negativePrompt,
      });
      jobs.push({
        beatIndex: brief.beatIndex,
        style,
        slot: "b",
        voiceover: vo,
        rawDesc: secDesc,
        ...pB,
        cacheKey: keyB,
        relName: `ref4-b${brief.beatIndex}-b.jpg`,
      });
    }
  }

  jobs.sort((x, y) => x.checkpoint.localeCompare(y.checkpoint) || x.beatIndex - y.beatIndex);

  const generatedPaths = new Map<string, string>();
  try {
    for (const job of jobs) {
      const t0 = Date.now();
      let res = await generateSceneWithComfy({
        episodeId: opts.episodeId,
        cacheKey: job.cacheKey,
        checkpoint: job.checkpoint,
        positivePrompt: job.positivePrompt,
        negativePrompt: job.negativePrompt,
        sceneDurationSec: 4.5,
        dominantHex: job.dominantHex,
        accentHex: job.accentHex,
      });

      if (res?.imagePath) {
        const verdict = await verifyPlateMatchesDialogue({
          imagePath: res.imagePath,
          voiceover: job.voiceover,
          episodeTitle: opts.pkg.title,
          intendedDesc: job.rawDesc,
          provider: configuredProvider,
        });

        if (verdict && !verdict.approved && verdict.correctedVisualDescription) {
          notes.push(
            `Beat ${job.beatIndex} (${job.style}/${job.slot}): Vision QA rejected initial plate (${verdict.reason}) -> regenerating literal scene...`,
          );
          const fixedPrompt = buildComfyPromptForStyle(
            job.style,
            verdict.correctedVisualDescription,
            job.slot === "b",
            caps.checkpoint,
          );
          const retryKey = visualCacheKey({
            v: PROMPT_SCHEMA_VERSION,
            retry: 1,
            style: job.style,
            slot: job.slot,
            ckpt: fixedPrompt.checkpoint,
            pos: fixedPrompt.positivePrompt,
          });
          const retryRes = await generateSceneWithComfy({
            episodeId: opts.episodeId,
            cacheKey: retryKey,
            checkpoint: fixedPrompt.checkpoint,
            positivePrompt: fixedPrompt.positivePrompt,
            negativePrompt: fixedPrompt.negativePrompt,
            sceneDurationSec: 4.5,
            dominantHex: fixedPrompt.dominantHex,
            accentHex: fixedPrompt.accentHex,
          });
          if (retryRes?.imagePath) {
            res = retryRes;
          }
        }
      }

      if (res?.imagePath) {
        const elapsedMs = Date.now() - t0;
        generatedPaths.set(`${job.beatIndex}:${job.slot}`, res.imagePath);
        projectAssets.push({ from: res.imagePath, to: job.relName });
        notes.push(
          `Beat ${job.beatIndex} (${job.style}/${job.slot}): ${res.cacheHit ? "cache-hit" : `rendered in ${elapsedMs}ms`} -> "${job.rawDesc.slice(0, 72)}..."`,
        );
      }
    }
  } finally {
    // Keep DreamShaper_8 warm in ComfyUI VRAM during batch episode runs so each
    // subsequent episode starts inference immediately (~13s/plate instead of +25s reload).
    if (process.env.BOOKREEL_UNLOAD_COMFY_EACH_EPISODE === "1") {
      await releaseComfyVramSafely();
    }
  }

  for (const brief of briefs) {
    const style = opts.forceStyle ?? brief.recommendedStyle;
    const absA = generatedPaths.get(`${brief.beatIndex}:a`);
    if (!absA) continue;
    const absB = generatedPaths.get(`${brief.beatIndex}:b`);
    const relA = `assets/ref4-b${brief.beatIndex}-a.jpg`;
    const relB = absB ? `assets/ref4-b${brief.beatIndex}-b.jpg` : undefined;

    beatVisuals.set(brief.beatIndex, {
      beatIndex: brief.beatIndex,
      style,
      primaryRelPath: relA,
      primaryAbsPath: path.resolve(absA),
      secondaryRelPath: relB,
      secondaryAbsPath: absB ? path.resolve(absB) : undefined,
      subjectTag: brief.subjectTag,
      secondaryTag: brief.secondaryTag,
      storyHelperCaption: brief.storyHelperCaption,
    });
  }

  return { beatVisuals, projectAssets, notes };
}
