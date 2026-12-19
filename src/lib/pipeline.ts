import path from "node:path";
import fs from "node:fs/promises";
import sharp from "sharp";
import { prisma, getSetting } from "./db";
import { WORK_ROOT, RENDER_DIR } from "./paths";
import { IngestFailed } from "./errors";
import { StepTimer } from "./step-timer";
import { GenerationAttempt } from "./episodes/generation-attempt";
import { mapLimit } from "./concurrency";
import { callContext } from "./content/cli-metrics";
import { ideaEpisodeSource, ideaVideoDuration, IDEA_VIDEO_HARD, type IdeaSource } from "./episodes/idea-episode";
import { planDuration, ideaSignals, writerSpecFor, gateSpecFor, tierOfScript, expectedSeconds, overrunFix, type DurationPlan } from "./content/duration";
import { spokenWordCount } from "./content/schema";
import { readPage, wordsOf, type PageText } from "./ingest/vision";
import { measurePage, disposeOcr, type OcrWord } from "./ingest/ocr";
import { alignWords, ALIGNMENT_FLOOR, type AlignedWord } from "./ingest/align";
import { buildLineRuns, clusterLineRuns, runsForRange } from "./ingest/lines";
import { lookupBook, resolveAuthor } from "./ingest/identity";
import { validatePlan, type EpisodePlan } from "./ingest/plan-episodes";
import { generateContent, beatTexts, voScriptFromPackage, type Archetype } from "./content";
import { releaseIdea } from "./content/idea";
import { appendBookLink } from "./content/book-link";
import { titleEmojiShape } from "./content/emoji";
import { DESCRIPTION_MAX } from "./content/metadata-rules";
import { runPlatformMetadataStep } from "./publish/generate";
import { runCliJson } from "./content/cli-provider";
import { numberedWordLines } from "./content/prompt";
import { resolveProvider, type CliProvider } from "./content/cli";
import type { RightsStatus } from "./content/quotation";
import { synthesizeVoiceover } from "./media/tts";
import { voiceFields } from "./episode-view";
import { generateMusicBed } from "./media/ffmpeg";
import { generateCinematicScoreWav } from "./media/cinematic-score";
import { toWav } from "./media/music-synth";
import { loadProjectSfxLibrary, renderSelectiveLibrarySfxBuffer, type SelectiveLibrarySfxPlanItem } from "./media/sfx-library";
import { generateSfxTrack, renderProMotionSfxBuffer } from "./media/sfx-synth";
import { readMusicSettings, bedStyle } from "./settings/music";
import { toSrt } from "./media/captions";
import { timeNarration, serializeTiming } from "./media/narration-timing";
import { sweepForBeat, timedSweepForBeat, cameraTrack, type SweepStep } from "./video/sweep";
import { planScenes, describePlan, type ScenePlan } from "./video/scenes";
import { generateEpisodeVisuals } from "./video/visual-engine";
import { DEFAULT_VISUAL_ENGINE, isHybridVisualEngine } from "./video/visual-engine/types";
import { enforceFreeRenderMode } from "./video/visual-engine/cost-guard";
import {
  applyReelModelToScenes,
  chooseAutoReelModel,
  isReelModelId,
  normalizeReelModel,
  type ReelModelId,
} from "./video/reel-models";
import { buildProMotionComposition, planEpisodeBeatRoles } from "./video/pro-motion-engine";
import { planHighTechEpisodeScenes } from "./video/hightech-scene-engine";
import { enrichBeatVisuals } from "./video/word-visuals";
import type { RealBookPageAsset } from "./video/kinetic-100-engine";
import { AUDIO_OFFSET, OUTRO_TAIL, cardViewportHeight } from "./video/composition/build";
import { generateThumbnails, thumbsDir, serializeThumbnails, type ThumbFocus } from "./thumbnails";
import { bookThemeById, isBookThemeId } from "./video/composition/themes";
import { themeRanker } from "./video/composition/themes/choose";
import { writeProject, checkProject, renderProject } from "./video/render";
import { renderPagesAt, HI_LONG_EDGE } from "./pdf/render-pages";
import type { BookTheme } from "./video/composition/theme-contract";
import { themeMusicStyle } from "./video/composition/themes/music";
import { beginCancellable, endCancellable, throwIfCancelled, wasCancelled } from "./cancel";

/**
 * `BookTheme.mood` and `generateMusicBed`'s `style` option come from two
 * different vocabularies — the theme contract names a *feeling*, the bed
 * generator names a specific chord progression (see `MUSIC_MOODS` in
 * `media/ffmpeg.ts`). This is the one place that translates between them.
 * `editorial` for `warm` is not an arbitrary pick: its own doc comment reads
 * "Warm paper, magazine feature" — Marginalia's palette, in one sentence.
 *
 * It is now the FALLBACK rather than the whole answer. `media/moods.ts` holds
 * ten beds; this table can only ever reach four of them, so a theme that wants
 * `nocturne` names it directly in `BookTheme.musicMood` and `themeMusicStyle`
 * prefers that. A theme with no `musicMood` — which is every theme that shipped
 * before the field existed — still gets exactly the string below, so re-rendering
 * an old episode cannot change its key, tempo or progression.
 */
const MOOD_TO_STYLE: Record<BookTheme["mood"], string> = {
  warm: "editorial",
  calm: "blueprint",
  driving: "spotlight",
  sparse: "terminal",
};

/**
 * Re-exported from `./pipeline-steps`, which is the actual source of truth.
 * That module has zero imports; this one imports sharp, Prisma, ffmpeg, the
 * CLI spawner, etc., so `PipelineRail.tsx` (a `"use client"` component) must
 * import the step names from `./pipeline-steps` directly, never from here —
 * importing this module from client code drags all of the above into the
 * browser bundle, where `child_process` (among others) cannot resolve.
 */
export { INGEST_STEPS, EPISODE_STEPS } from "./pipeline-steps";
import { INGEST_STEPS, EPISODE_STEPS } from "./pipeline-steps";

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** `<` and `>` out of a piece of posting copy: YouTube refuses an upload that holds either. */
function stripAngleBrackets(text: string): string {
  return text.replace(/[<>]/g, "");
}

/**
 * How long a finished render waits for the platform copy (YouTube tags and the
 * Instagram fields) before marking the episode DONE. That call starts as soon as
 * the script is stored and has the whole voiceover-to-render span to finish in,
 * so this is the tail case: a slow writer, not a normal one.
 */
const PLATFORM_COPY_GRACE_MS = 60_000;

/**
 * Which CLI provider drives content generation (writing, grounding, planning,
 * the author guess). Vision is exempt from this setting — `readPage` only
 * works with the Claude Code CLI (see `cli-vision.ts`), so it is always called
 * with `"claude-cli"` regardless of what the operator has chosen here.
 */
async function contentProvider(): Promise<CliProvider> {
  const v = await getSetting("cliProvider");
  return resolveProvider(v);
}

/**
 * Parallel capture workers for a local render. Measured on a 24-thread
 * machine, a 96 s video: HyperFrames' "auto" 147 s, 4 workers 142 s, 8 workers
 * 116 s — and the output no more different from auto than two auto renders are
 * from each other (SSIM 0.997 either way: capture timing, not quality). On a
 * smaller machine 8 would oversubscribe the CPU, so below 16 threads the
 * choice stays with HyperFrames. The `renderWorkers` setting (1–8) overrides.
 */
async function renderWorkers(): Promise<number | undefined> {
  const setting = Number(await getSetting("renderWorkers"));
  if (Number.isInteger(setting) && setting >= 1 && setting <= 4) return setting;
  // Default to 1 worker so every frame streams sequentially from one identical
  // Chromium session — eliminating multi-worker probeSession vs worker[1..N]
  // compositing/WebGL discrepancies that cause periodic frame blinking.
  return 1;
}

async function cliModel(): Promise<string | undefined> {
  return (await getSetting("cliModel")) || undefined;
}

// --- Identity: the two model calls `resolveAuthor` needs beyond the catalogue ---

const AUTHOR_GUESS_SCHEMA = {
  type: "object",
  required: ["author"],
  additionalProperties: false,
  properties: { author: { type: ["string", "null"] } },
} as const;

/**
 * An independent reading of who wrote this book, from the same page text
 * vision already transcribed — never from the catalogue, which is checked
 * separately in `resolveAuthor`. Best-effort: any failure here (a CLI outage,
 * an unparseable reply) is swallowed and reported as "no guess", the same as
 * a title page that genuinely never names an author. See `resolveAuthor` for
 * why an absent guess is treated as an unverified author, not a placeholder.
 */
async function guessAuthor(
  pages: PageText[],
  provider: CliProvider,
  model?: string,
): Promise<string | null> {
  try {
    const sample = pages
      .slice(0, 3)
      .map((p) => [p.chapterHeading, ...p.paragraphs].filter(Boolean).join("\n"))
      .join("\n\n")
      .slice(0, 4000);
    if (!sample.trim()) return null;

    const system =
      "You read the first pages of a photographed book and report who wrote it, ONLY if a title page, " +
      "byline or copyright page on these pages actually states it. If it is not clearly stated, answer " +
      "null. Never guess from writing style or subject matter.";
    const { author } = await runCliJson<{ author: string | null }>(
      provider,
      system,
      `Pages:\n\n${sample}`,
      AUTHOR_GUESS_SCHEMA,
      model,
    );
    return typeof author === "string" && author.trim() ? author.trim() : null;
  } catch {
    return null;
  }
}

const AUTHOR_CONFIRM_SCHEMA = {
  type: "object",
  required: ["confirmed"],
  additionalProperties: false,
  properties: { confirmed: { type: "boolean" } },
} as const;

/**
 * A SEPARATE, adversarial pass over the same page text — the same shape as the
 * grounding checker in `content/verify.ts`: a model given a claim and told to
 * find reasons to reject it produces a more trustworthy answer than asking the
 * same context that made the claim to grade itself. Best-effort like
 * `guessAuthor` above: any failure here reads as "not confirmed", which is the
 * safe default for `resolveAuthor` — an unconfirmed guess never reveals a name.
 */
async function confirmAuthor(
  candidate: string,
  pages: PageText[],
  provider: CliProvider,
  model?: string,
): Promise<boolean> {
  try {
    const sample = pages
      .slice(0, 3)
      .map((p) => [p.chapterHeading, ...p.paragraphs].filter(Boolean).join("\n"))
      .join("\n\n")
      .slice(0, 4000);

    const system =
      "You are an adversarial checker. You did not make the claim below and have no stake in it holding up. " +
      "Given the page text, decide whether these pages truly state that the named person wrote this book — " +
      "not merely that the name sounds plausible. Answer false on any doubt.";
    const { confirmed } = await runCliJson<{ confirmed: boolean }>(
      provider,
      system,
      `Candidate author: ${candidate}\n\nPages:\n\n${sample}`,
      AUTHOR_CONFIRM_SCHEMA,
      model,
    );
    return confirmed === true;
  } catch {
    return false;
  }
}

// --- Planning: segment the upload into one or more single-idea episodes ---

const PLAN_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    required: ["ideaKey", "title", "startPage", "endPage", "startWord", "endWord"],
    additionalProperties: false,
    properties: {
      ideaKey: { type: "string" },
      title: { type: "string" },
      startPage: { type: "integer" },
      endPage: { type: "integer" },
      startWord: { type: "integer" },
      endWord: { type: "integer" },
    },
  },
} as const;

const PLAN_SYSTEM = `You split a photographed batch of book pages into one or more high-retention short-form video episodes (YouTube Shorts & Reels), each built around a single scroll-stopping idea from the pages.

Rules:
- Prefer ONE strong episode covering the whole batch unless the pages clearly contain more than one genuinely separate, viral-worthy angle (a counter-intuitive truth, painful everyday mistake, sharp contrast, or 1-step shift).
- Every episode needs a unique, kebab-case ideaKey naming its angle (lowercase letters, digits and hyphens only) and a punchy, plain-English curiosity title (never a dry textbook heading like "Chapter 2 Summary").
- startPage/endPage are the page numbers (labelled "PAGE n") the episode covers; startWord/endWord are word indices on those pages, using the exact numbers shown.
- Episodes must not overlap, and together should not skip meaningful content.
- If in doubt, return a single episode covering every page from 0 to the last page shown.`;

function buildPlanPrompt(
  bookTitle: string,
  pages: { pageIndex: number; chapterHeading: string | null; words: string[] }[],
): string {
  const body = pages
    .map((p) => {
      const heading = p.chapterHeading ? `Heading: ${p.chapterHeading}\n` : "";
      return `--- PAGE ${p.pageIndex} ---\n${heading}${numberedWordLines(p.words)}`;
    })
    .join("\n\n");
  return `Book: ${bookTitle}\n\n${body}`;
}

// --- runIngest ---------------------------------------------------------------

/** How much of a planned episode's own pages describe it well enough to pick a theme. */
const THEME_SAMPLE_WORDS = 150;

/**
 * What a planned episode is ABOUT, in the only words available at the moment its
 * row is created: the planner's title, the chapter heading it sits under, and the
 * opening of the stretch of book it covers.
 *
 * This path has no idea brief (that is the other episode kind), and the script
 * does not exist yet — the theme has to be stamped now so that the file on disk
 * and the row always agree. So the pages themselves are the content, capped: a
 * page or two of real prose says what the part is about, while the whole range
 * would just dilute it with whatever else the chapter covers, and the chooser
 * truncates past 1000 characters anyway.
 */
function planEpisodeThemeText(ep: EpisodePlan, texts: PageText[]): string {
  const words: string[] = [];
  const headings: string[] = [];
  for (const page of texts) {
    if (page.pageIndex < ep.startPage || page.pageIndex > ep.endPage) continue;
    if (page.chapterHeading) headings.push(page.chapterHeading);
    const own = wordsOf(page);
    words.push(...(page.pageIndex === ep.startPage ? own.slice(ep.startWord) : own));
    if (words.length >= THEME_SAMPLE_WORDS) break;
  }
  return [ep.title, ...headings, ...words.slice(0, THEME_SAMPLE_WORDS)].join(" ");
}

/**
 * Turns one uploaded batch of photographs into one or more `Episode` rows,
 * ready for `runEpisode`. Every step here is recorded on the `Upload` row
 * (there is no `Episode` yet for most of it) so the rail has something to show
 * before a single episode exists.
 *
 * Reading and measuring run CONCURRENTLY — they are independent, and only
 * alignment needs both (binding decision #2). Reading a page (vision) is
 * FATAL on failure; everything else in this function is non-fatal and is
 * recorded as a note instead (binding decision #5).
 */
export async function runIngest(uploadId: string): Promise<string[]> {
  const upload = await prisma.upload.findUniqueOrThrow({
    where: { id: uploadId },
    include: { book: true, pages: { orderBy: { pageIndex: "asc" } } },
  });


  const provider = await contentProvider();
  const model = await cliModel();
  const notes: string[] = [];

  try {
    await prisma.upload.update({
      where: { id: uploadId },
      data: { status: "RUNNING", step: INGEST_STEPS[0], error: null },
    });

    // 1 & 2: Reading and measuring run concurrently — see the doc comment
    // above. Both start under the same `Reading the pages` step name since
    // neither is done yet. The moment vision (reading) finishes, the step is
    // advanced to `Measuring the pages` even though OCR may still be running
    // — vision has a proven, fast path (the CLI), while OCR is the one doing
    // real, sometimes-slow work (and the one `measurePage`'s own hard
    // timeout below exists to bound). Without this, an operator watching a
    // stalled OCR pass sees the misleading "Reading the pages" and has no
    // way to tell which of the two concurrent jobs is actually stuck.
    const visionJob = mapLimit(upload.pages, 4, async (p) => {
      if (!p.derivedPath) {
        throw new IngestFailed(
          `Page ${p.pageIndex + 1} has no derived image; re-upload this photograph.`,
        );
      }
      const text = await readPage(p.derivedPath, p.pageIndex, provider, model);
      await prisma.page.update({ where: { id: p.id }, data: { visionText: JSON.stringify(text) } });
      return text;
    });
    // Best-effort: if this update loses a race with the upload being deleted,
    // or the DB hiccups, that must never fail (or delay) the real ingest.
    void visionJob
      .then(() => prisma.upload.update({ where: { id: uploadId }, data: { step: INGEST_STEPS[1] } }))
      .catch(() => {});

    const [texts, boxesList] = await Promise.all([
      visionJob,
      mapLimit(upload.pages, 4, async (p): Promise<OcrWord[]> => {
        try {
          if (!p.derivedPath) return [];
          const boxes = await measurePage(p.derivedPath);
          await prisma.page.update({ where: { id: p.id }, data: { ocrBoxes: JSON.stringify(boxes) } });
          return boxes;
        } catch (err) {
          notes.push(
            `Page ${p.pageIndex + 1}: OCR measurement failed (${message(err)}) — this page highlights by block instead of by word.`,
          );
          return [];
        }
      }),
    ]);

    // 3: Aligning text to geometry.
    await prisma.upload.update({ where: { id: uploadId }, data: { step: INGEST_STEPS[2] } });
    for (let i = 0; i < upload.pages.length; i++) {
      const page = upload.pages[i];
      const visionWords = wordsOf(texts[i]);
      const { aligned, confidence } = alignWords(visionWords, boxesList[i]);
      const { words } = buildLineRuns(aligned);
      await prisma.page.update({
        where: { id: page.id },
        data: { alignment: JSON.stringify(words), alignmentConfidence: confidence },
      });
      if (confidence < ALIGNMENT_FLOOR) {
        notes.push(
          `Page ${page.pageIndex + 1}: alignment confidence ${Math.round(confidence * 100)}% is below the reliable threshold — this page highlights by block instead of by word.`,
        );
      }
    }

    // 4: Identifying the book. Every link is non-fatal — a broken catalogue
    // lookup, a silent model, a declined adversarial pass all leave the title
    // standing on its own and simply omit the author (see `resolveAuthor`).
    await prisma.upload.update({ where: { id: uploadId }, data: { step: INGEST_STEPS[3] } });
    try {
      const identity = await lookupBook(upload.book.title);
      const modelGuess = await guessAuthor(texts, provider, model);
      const adversarialConfirmed = modelGuess
        ? await confirmAuthor(modelGuess, texts, provider, model)
        : false;
      const resolved = resolveAuthor({ works: identity.works, modelGuess, adversarialConfirmed });

      await prisma.book.update({
        where: { id: upload.book.id },
        data: {
          openLibraryId: identity.openLibraryId,
          year: identity.year,
          subjects: JSON.stringify(identity.subjects),
          author: resolved.author,
          authorVerified: resolved.verified,
          authorOmissionReason: resolved.reason,
        },
      });
    } catch (err) {
      notes.push(`Identifying the book failed (${message(err)}) — continuing with no verified author.`);
    }

    // 5: Planning the episodes.
    await prisma.upload.update({ where: { id: uploadId }, data: { step: INGEST_STEPS[4] } });
    const wordsPerPage = texts.map((t) => wordsOf(t).length);
    let rawPlan: EpisodePlan[] = [];
    try {
      const planPages = texts.map((t) => ({
        pageIndex: t.pageIndex,
        chapterHeading: t.chapterHeading,
        words: wordsOf(t),
      }));
      rawPlan = await runCliJson<EpisodePlan[]>(
        provider,
        PLAN_SYSTEM,
        buildPlanPrompt(upload.book.title, planPages),
        PLAN_SCHEMA,
        model,
      );
    } catch (err) {
      notes.push(
        `Episode planning failed (${message(err)}) — falling back to one episode covering the whole upload.`,
      );
      rawPlan = [];
    }
    // validatePlan guarantees at least one usable episode even from `[]` — the
    // whole-upload fallback IS the planner-failure recovery path.
    const plan = validatePlan(rawPlan, upload.pages.length, wordsPerPage);

    // The theme, stamped onto each episode at creation so a later change never
    // silently re-skins an episode that has already been rendered with a
    // different one.
    //
    // A specific theme in Settings is still an instruction and is obeyed exactly.
    // Otherwise — "auto", nothing stored, or an id this build does not have — the
    // theme is derived from what each episode is about. It used to fall back to
    // `DEFAULT_BOOK_THEME_ID` here, which is why a 40-episode sample came out
    // marginalia 16, editorial 20, spotlight 3, terminal 1: the look tracked when
    // the operator last touched the setting and nothing about the book.
    //
    // The ranker rather than the keyword floor because this is a background job
    // that has already spent minutes on vision and OCR, so the sentence model's
    // load is free here in a way it is not in `createIdeaEpisodes`; it degrades
    // to that same floor when the model is unavailable, so no ingest can fail
    // over a theme. Asked once per episode, inside the loop, because the whole
    // point is that a book's parts may differ from each other.
    const settingTheme = await getSetting("theme");
    const fixedTheme = isBookThemeId(settingTheme) ? settingTheme : null;
    const ranker = fixedTheme ? null : await themeRanker();

    const episodeIds: string[] = [];
    for (let i = 0; i < plan.length; i++) {
      const ep = plan[i];
      const theme = fixedTheme ?? (await ranker!.pick(planEpisodeThemeText(ep, texts)));
      const created = await prisma.episode.create({
        data: {
          bookId: upload.book.id,
          uploadId: upload.id,
          userId: upload.userId,
          partNumber: i + 1,
          seriesTotal: plan.length,
          theme,
          ideaKey: ep.ideaKey,
          title: ep.title,
          status: "QUEUED",
          step: "Queued",
          notes: notes.length ? JSON.stringify(notes) : null,
          visualPlan: JSON.stringify({
            startPage: ep.startPage,
            endPage: ep.endPage,
            startWord: ep.startWord,
            endWord: ep.endWord,
          }),
        },
      });
      episodeIds.push(created.id);
    }

    // `error: null` for the same reason as the episode success path below: a
    // retried upload must not stay branded with the failure it just recovered from.
    await prisma.upload.update({
      where: { id: uploadId },
      data: { status: "DONE", step: "Done", error: null },
    });
    return episodeIds;
  } catch (err) {
    await prisma.upload.update({
      where: { id: uploadId },
      data: { status: "FAILED", step: "Failed", error: message(err) },
    });
    throw err;
  } finally {
    // A live tesseract.js worker holds the Node event loop open — see the doc
    // comment on `disposeOcr`. Called unconditionally, success or failure.
    await disposeOcr().catch(() => {});
  }
}

// --- runEpisode ----------------------------------------------------------------

interface PlanRange {
  startPage: number;
  endPage: number;
  startWord: number;
  endWord: number;
}

/** Cumulative top offset of each page inside the composition's one scrolling
 *  column — mirrors `build.ts`'s own private `offsetsFor`, which is not
 *  exported: the camera track this function feeds must be computed in the
 *  same column space `buildComposition` lays pages out in. */
function columnOffsets(pages: { height: number }[]): number[] {
  const offsets: number[] = [];
  let y = 0;
  for (const p of pages) {
    offsets.push(y);
    y += p.height;
  }
  return offsets;
}

/**
 * Runs one episode through `EPISODE_STEPS` in order. The ordering rules that
 * must not be reordered (spec): the grounding check gates the voiceover —
 * nothing is spoken until the script passes; captions are timed from measured
 * audio, never estimated; sweeps use the real `speechStart`/`speechEnd`, which
 * only exist after the voiceover is recorded.
 */
/**
 * Append advisory notes to an episode, re-reading what is already stored.
 *
 * Every note-writing site used to build its list from `episode.notes` on the
 * row fetched at the top of `runEpisode`. That snapshot is minutes stale by the
 * time the later steps run, so each block overwrote whatever the blocks before
 * it had recorded — and the last writer won.
 *
 * This was not theoretical. A real run generated all six thumbnails on disk and
 * then failed to store them; the note explaining why was written correctly and
 * then erased by the composition check a few seconds later, leaving a DONE
 * episode with no thumbnails, no error, and nothing in `notes` to say what
 * happened. Notes are the only diagnostic these best-effort steps have, so
 * losing them is the difference between a bug that explains itself and one that
 * has to be excavated.
 *
 * Best-effort by design, like every caller: a note that cannot be written must
 * never take down the render it is describing.
 */
async function appendNotes(episodeId: string, lines: string[]): Promise<void> {
  if (lines.length === 0) return;
  try {
    const row = await prisma.episode.findUnique({
      where: { id: episodeId },
      select: { notes: true },
    });
    const existing: string[] = row?.notes ? (JSON.parse(row.notes) as string[]) : [];
    await prisma.episode.update({
      where: { id: episodeId },
      data: { notes: JSON.stringify([...existing, ...lines]) },
    });
  } catch {
    // Deliberately swallowed — see the doc comment.
  }
}

/**
 * A script that has ALREADY passed the grounding check, to render again
 * without writing a new one — e.g. to re-time and re-render a finished
 * episode's exact narration (scripts/rerender-episode.mjs). Never used by the
 * queue: every normal run writes and grounds its own script.
 */
export interface ApprovedScript {
  pkg: Awaited<ReturnType<typeof generateContent>>["pkg"];
  report: Awaited<ReturnType<typeof generateContent>>["report"];
  revised: boolean;
}

export async function runEpisode(episodeId: string, opts: { approvedScript?: ApprovedScript } = {}): Promise<void> {
  const episode = await prisma.episode.findUniqueOrThrow({
    where: { id: episodeId },
    include: {
      book: true,
      contentIdea: true,
      upload: { include: { pages: { orderBy: { pageIndex: "asc" } } } },
    },
  });

  const timer = new StepTimer(episodeId);
  await timer.begin();

  // Every model call below is recorded against this episode and the step it
  // ran in (content/cli-metrics.ts).
  const callCtx: { episodeId: string; step?: string } = { episodeId, step: EPISODE_STEPS[1] };
  callContext.enterWith(callCtx);

  // Makes this run's cancellation signal ambient for everything below: the
  // CLI spawner, ffmpeg, faster-whisper, the renderer, all read it without a
  // `signal` parameter threaded through every function in between (the same
  // trick `callContext` above already relies on). `endCancellable` runs from
  // `fail()` (every failure AND cancellation path calls it) and once more
  // after the success path's final write, so the registry never keeps a
  // stale entry for a run that finished.
  beginCancellable(episodeId);

  const provider = await contentProvider();
  const model = await cliModel();

  // Called before every step transition, so a cancellation lands between
  // steps even when the step that was running did not itself spawn anything
  // abort-aware (e.g. the plain DB/sharp work in "Preparing page assets").
  const startStep = async (name: string) => {
    throwIfCancelled();
    await timer.start(name);
  };

  const fail = async (err: unknown) => {
    // `wasCancelled()`, not `err instanceof CancelledError`: most of what
    // reaches here is Node's own `AbortError` from a killed child process or
    // an aborted fetch, not our own class — the ambient signal itself is the
    // only reliable way to tell "the operator cancelled this" from any other
    // failure, across every subprocess kind the pipeline spawns.
    const cancelled = wasCancelled();
    await timer.fail();
    await prisma.episode.update({
      where: { id: episodeId },
      data: {
        status: cancelled ? "CANCELLED" : "FAILED",
        error: cancelled ? "Cancelled by the operator." : message(err),
      },
    });
    endCancellable(episodeId);
  };

  // An idea episode (Phase 3a) is made from one ContentIdea of a book PDF: the
  // writer sees that idea's source and related pages and a brief of it, and
  // writes the long, 1–2 minute script. Everything after the script — voice,
  // composition, render — is the same path a photographed page takes.
  let ideaSource: IdeaSource | null = null;
  if (episode.contentIdea) {
    try {
      ideaSource = ideaEpisodeSource(
        episode.contentIdea,
        episode.upload.pages.map((p) => ({
          pageIndex: p.pageIndex,
          words: p.visionText ? wordsOf(JSON.parse(p.visionText) as PageText) : [],
        })),
      );
    } catch (err) {
      await fail(err);
      throw err;
    }
  }

  // How long this video should be, from what the idea contains (content/duration.ts):
  // the writer gets that tier's word budget, a draft is checked against a band
  // around it, and 90 s is a ceiling nothing exceeds.
  const durationPlan: DurationPlan | null = episode.contentIdea ? planDuration(ideaSignals(episode.contentIdea)) : null;

  // `visualPlan` is set at creation time in `runIngest` to exactly this shape
  // (see there); the fallback below only guards against a row created by some
  // other path, so this episode still covers *something* rather than nothing.
  const range: PlanRange = ideaSource
    ? {
        startPage: ideaSource.pageIndices[0],
        endPage: ideaSource.pageIndices[ideaSource.pageIndices.length - 1],
        startWord: 0,
        endWord: 0,
      }
    : episode.visualPlan
      ? (JSON.parse(episode.visualPlan) as PlanRange)
      : { startPage: 0, endPage: Math.max(0, episode.upload.pages.length - 1), startWord: 0, endWord: 0 };

  const pages = ideaSource
    ? episode.upload.pages.filter((p) => ideaSource.pageIndices.includes(p.pageIndex))
    : episode.upload.pages.filter((p) => p.pageIndex >= range.startPage && p.pageIndex <= range.endPage);

  // Phase 1: write, ground-check and revise the script. Fatal on failure — a
  // rejected grounding verdict, an exceeded quotation budget, or a CLI failure
  // all propagate out here. `generateContent` reserves the idea itself and
  // releases it on every one of its own failure paths, so nothing further is
  // needed on this branch (binding decision #6 covers everything AFTER it
  // succeeds, in the second try block below).
  let pkg: Awaited<ReturnType<typeof generateContent>>["pkg"];
  let report: Awaited<ReturnType<typeof generateContent>>["report"];
  let revised: boolean;
  // Audio prepared WHILE a draft is being grounding-checked (a network wait),
  // instead of after it passes. Used only if the approved script is exactly
  // the draft it was made from; otherwise discarded and the approved script
  // is voiced as usual — nothing unapproved is ever used in a video.
  const attempt = new GenerationAttempt<Prepared>(episodeId);
  const workDir = attempt.workDir;

  // What the scene planner needs besides the script and its timing. Neither
  // depends on the script, so both are built once, here, rather than after it
  // is approved: the planner is also started while the draft is checked.
  const pageWords = new Map<number, string[]>();
  for (const p of pages) {
    if (p.visionText) pageWords.set(p.pageIndex, wordsOf(JSON.parse(p.visionText) as PageText));
  }
  // Line geometry per page, built once: the sweeps below need it, and so does
  // the scene planner, which zooms a book-crop to the lines a beat cites.
  // Pages whose alignment fell below the floor have none, and both consumers
  // degrade the same way: block highlight, whole-page scene.
  const linesByPage = new Map<number, ReturnType<typeof clusterLineRuns>>();
  for (const page of pages) {
    if (!page.alignment || (page.alignmentConfidence ?? 0) < ALIGNMENT_FLOOR) continue;
    linesByPage.set(page.pageIndex, clusterLineRuns(JSON.parse(page.alignment) as AlignedWord[]));
  }
  type Beats = Awaited<ReturnType<typeof generateContent>>["pkg"]["beats"];
  type Scripted = { beats: Beats; hook: string; hookKeywords?: string[] };
  const planScenesFor = (script: Scripted, words: Awaited<ReturnType<typeof timeNarration>>["words"]): Promise<ScenePlan> =>
    planScenes({
      bookTitle: episode.book.title,
      beats: script.beats,
      hook: { text: script.hook, keywords: script.hookKeywords ?? [] },
      words,
      pageWords,
      hasPage: (page) => pages.some((p) => p.pageIndex === page),
      pageWidthFor: (page) => pages.find((p) => p.pageIndex === page)?.width ?? null,
      cropFor: (page, startWord, endWord) => {
        const lines = linesByPage.get(page);
        if (!lines) return null;
        const runs = runsForRange(lines, startWord, endWord);
        if (runs.length === 0) return null;
        return {
          x0: Math.min(...runs.map((r) => r.box.x0)),
          y0: Math.min(...runs.map((r) => r.box.y0)),
          x1: Math.max(...runs.map((r) => r.box.x1)),
          y1: Math.max(...runs.map((r) => r.box.y1)),
        };
      },
      provider,
      model,
    });
  /** Everything the scene planner reads from the script; a draft and the approved script must agree on it. */
  const sceneInputKey = (script: Scripted) =>
    JSON.stringify([script.hook, script.hookKeywords ?? [], script.beats.map((b) => [b.voiceover, b.sourcePage, b.startWord, b.endWord])]);

  // The scenes are planned from the draft too, once its voice has been timed:
  // a model call that needs only the script and its timing, so it runs
  // alongside the rest of the grounding check instead of after it. Settled to
  // null on any failure, which just means planning them afterwards.
  type Prepared = {
    voice: Awaited<ReturnType<typeof synthesizeVoiceover>>;
    timing: Awaited<ReturnType<typeof timeNarration>>;
    scenes: Promise<ScenePlan | null>;
  };
  let speculative: { texts: string[]; sceneKey: string; job: Promise<Prepared> } | null = null;
  const prepareAudio = (candidate: Awaited<ReturnType<typeof generateContent>>["pkg"], dir: string): Promise<Prepared> =>
    (async () => {
      const voice = await synthesizeVoiceover(beatTexts(candidate), dir, episode.voiceId ?? undefined);
      const timing = await timeNarration(voice, dir);
      const scenes = callContext
        .run({ ...callCtx, step: EPISODE_STEPS[6] }, () => planScenesFor(candidate, timing.words))
        .catch(() => null);
      return { voice, timing, scenes };
    })();
  const onCheckStart = (candidate: Awaited<ReturnType<typeof generateContent>>["pkg"]) => {
    const { job } = attempt.start(candidate, (dir) => prepareAudio(candidate, dir));
    speculative = { texts: beatTexts(candidate), sceneKey: sceneInputKey(candidate), job };
  };

  if (opts.approvedScript) {
    ({ pkg, report, revised } = opts.approvedScript);
  } else {
    try {
      const genPages = pages.map((p) => {
        const vt = p.visionText ? (JSON.parse(p.visionText) as PageText) : null;
        return {
          pageIndex: p.pageIndex,
          chapterHeading: vt?.chapterHeading ?? null,
          words: vt ? wordsOf(vt) : [],
        };
      });

      await startStep(EPISODE_STEPS[0]); // Reserving the idea
      const result = await generateContent({
        bookId: episode.bookId,
        bookTitle: episode.book.title,
        author: episode.book.authorVerified ? episode.book.author : null,
        authorVerified: episode.book.authorVerified,
        archetype: episode.book.archetype as Archetype,
        rightsStatus: episode.book.rightsStatus as RightsStatus,
        ideaKey: episode.ideaKey ?? episode.id,
        pages: genPages,
        provider,
        model,
        ...(ideaSource ? { brief: ideaSource.brief, length: "long" as const } : {}),
        ...(durationPlan ? { lengthPlan: { writer: writerSpecFor(durationPlan), gate: gateSpecFor(durationPlan) } } : {}),
        onCheckStart,
        onFailure: async (error, draft) => {
          try {
            await attempt.reject(error, draft);
          } catch (cleanupError) {
            await appendNotes(episodeId, [`Draft evidence/cleanup failed; outputs retained at ${workDir}: ${message(cleanupError)}`]).catch(() => {});
          }
        },
        // The 90 s ceiling is met by cutting the script, not by failing the episode: the
        // draft's voice is already being recorded alongside its grounding check, so
        // its real length is known the moment the check approves it.
        ...(ideaSource
          ? {
              measureDraft: async (candidate: Awaited<ReturnType<typeof generateContent>>["pkg"]) => {
                const spec = speculative as { texts: string[]; sceneKey: string; job: Promise<Prepared> } | null;
                const texts = beatTexts(candidate);
                if (!spec || spec.texts.length !== texts.length || !spec.texts.every((t, i) => t === texts[i])) return null;
                const done = await spec.job.catch(() => null);
                if (!done) return null;
                const video = AUDIO_OFFSET + done.voice.totalDuration + OUTRO_TAIL;
                const fix = overrunFix(spokenWordCount(candidate), done.voice.totalDuration, video);
                return fix ? { brief: fix.brief, finalMessage: fix.problem, data: { video, ...fix } } : null;
              },
            }
          : {}),
        onStep: async (step) => {
          callCtx.step = /checking/i.test(step) ? EPISODE_STEPS[2] : EPISODE_STEPS[1];
          // `writing` matches the first draft, `rewriting` matches every retry;
          // both belong to the same step. Measured on a real run, the first
          // draft alone was 254s -- 51% of the whole episode -- and it was being
          // billed to "Reserving the idea", a step that does almost nothing.
          if (/checking/i.test(step)) await startStep(EPISODE_STEPS[2]); // Grounding check
          else if (/writing/i.test(step)) await startStep(EPISODE_STEPS[1]); // Writing the script
        },
      });
      pkg = result.pkg;
      report = result.report;
      revised = result.revised;
      if (result.rangeRepairs?.length) {
        await appendNotes(episodeId, result.rangeRepairs.map((r) => `Word range repaired before the grounding check: ${r}`));
      }
    } catch (err) {
      await fail(err);
      throw err;
    }
  }

  // Phase 2: everything from here needs a video to count as a success. Any
  // failure in this block must release the idea reservation the phase above
  // just earned (binding decision #6) — `releaseIdea` is idempotent, so this
  // is safe even alongside a path above that already released it.
  try {
    await prisma.episode.update({
      where: { id: episodeId },
      data: {
        // YouTube refuses an upload whose title or description holds `<` or
        // `>` (`publish/youtube/publisher.ts`). Neither carries meaning in
        // this copy, and finding out at upload time is a worse moment to learn
        // it than here.
        title: stripAngleBrackets(pkg.title),
        hook: pkg.hook,
        script: JSON.stringify(pkg.beats),
        voScript: voScriptFromPackage(pkg),
        // The purchase link is appended in code, never asked of the model:
        // a model that invents or mistypes a URL is worse than no URL. With
        // no link on the book this returns the description unchanged.
        description: appendBookLink(stripAngleBrackets(pkg.description), episode.book.bookLink),
        hashtags: JSON.stringify(pkg.hashtags),
        cta: pkg.cta,
        verification: report ? JSON.stringify(report) : null,
        groundedness: report?.groundedness ?? null,
        revised,
      },
    });

    // The title is asked to carry one leading and one or two trailing emoji
    // (`content/metadata-rules.ts`). A model that ignores that still gives a
    // perfectly good title, so this only SAYS so — it must never cost a render
    // minutes of work — and the operator can press Regenerate on the title.
    // The writer is asked for far less than YouTube's 5,000, and the link is appended after it.
    // A description that nonetheless ends up over is stored as written (cutting a structured body
    // mid-section is worse than a red counter) and said so, so the operator can regenerate it.
    if ([...appendBookLink(stripAngleBrackets(pkg.description), episode.book.bookLink)].length > DESCRIPTION_MAX) {
      await appendNotes(episodeId, [
        `The description is over YouTube's ${DESCRIPTION_MAX} characters once the purchase link is added. It is stored as written; press Regenerate on the description in Publish to redo it.`,
      ]);
    }
    const titleShape = titleEmojiShape(pkg.title);
    if (titleShape.leading !== 1 || titleShape.trailing < 1 || titleShape.trailing > 2 || titleShape.inside > 0) {
      await appendNotes(episodeId, [
        `The title has ${titleShape.leading} leading and ${titleShape.trailing} trailing emoji (one leading and one or two trailing were asked for). It is stored as written; press Regenerate on the title in Publish to redo it.`,
      ]);
    }

    // YouTube tags and the Instagram hook, caption and hashtags: the four
    // fields nothing else in the render writes. Started here, with the script
    // stored, and NOT awaited — it is one model call that needs only the stored
    // script, and the voiceover, scene plan and render below take minutes it can
    // run inside. Best-effort in the same sense the music bed is: the step never
    // rejects (`runPlatformMetadataStep` turns every failure into a note), so a
    // writer that is down costs these four fields — which the Publish panel
    // offers to generate — and never the video. Awaited, briefly, just before
    // the episode is marked DONE.
    const platformJob = callContext.run({ ...callCtx, step: "Writing the platform copy" }, () =>
      runPlatformMetadataStep(episodeId, { provider, model }),
    );

    await startStep(EPISODE_STEPS[3]); // Preparing page assets
    const compPages = await Promise.all(
      pages.map(async (p) => {
        const derivedPath = p.derivedPath ?? p.filePath;
        const meta = await sharp(derivedPath).metadata();
        return {
          pageId: p.id,
          pageIndex: p.pageIndex,
          src: `assets/${path.basename(derivedPath)}`,
          from: derivedPath,
          to: path.basename(derivedPath),
          width: meta.width ?? p.width,
          height: meta.height ?? p.height,
        };
      }),
    );

    // Sharp pixels for the close shots. Best-effort: a failure here leaves the
    // 1600px assets in place and costs the video nothing but softness.
    const hiDir = path.join(workDir, "hires");
    let hiByPageIndex = new Map<number, string>();
    try {
      if (!episode.upload.sourcePath) throw new Error("the upload has no source PDF");
      await fs.mkdir(hiDir, { recursive: true });
      ({ rendered: hiByPageIndex } = await renderPagesAt({
        pdfPath: episode.upload.sourcePath,
        outDir: hiDir,
        pageIndices: compPages.map((p) => p.pageIndex),
        longEdge: HI_LONG_EDGE,
      }));
      if (hiByPageIndex.size === 0) {
        await appendNotes(episodeId, ["No high-resolution page images were produced; close shots use the standard assets."]);
      }
    } catch (err) {
      await appendNotes(episodeId, [`High-resolution page rendering failed (${message(err)}) — the video is unaffected.`]);
    }

    await startStep(EPISODE_STEPS[4]); // Recording the voiceover
    const approvedTexts = beatTexts(pkg);
    let prepared: Prepared | null = null;
    let scenesPlannedEarly = false;
    const spec = speculative as { texts: string[]; sceneKey: string; job: Promise<Prepared> } | null;
    if (spec && spec.texts.length === approvedTexts.length && spec.texts.every((t, i) => t === approvedTexts[i])) {
      prepared = await spec.job.catch(() => null);
      scenesPlannedEarly = spec.sceneKey === sceneInputKey(pkg);
      if (prepared) await appendNotes(episodeId, ["The voice was recorded and timed while the grounding check ran, from the exact script it approved."]);
    }
    const voice = prepared?.voice ?? (await synthesizeVoiceover(approvedTexts, workDir, episode.voiceId ?? undefined));
    // Settle audio AND nested scene planning before removing rejected drafts.
    const usedDir = prepared ? path.dirname(prepared.voice.audioPath) : null;
    await attempt.discardExcept(usedDir).catch(async (err) => {
      await appendNotes(episodeId, [`Rejected draft cleanup failed: ${message(err)}`]);
    });

    // An idea episode must come out 60–120 s. The script's word count is
    // gated before any audio exists; this checks what the voice actually
    // produced, before minutes of rendering are spent on it.
    if (ideaSource) {
      const video = AUDIO_OFFSET + voice.totalDuration + OUTRO_TAIL;
      const verdict = ideaVideoDuration(video);
      if (verdict === "fail") {
        throw new Error(
          `The narration came out ${video.toFixed(1)} s long, outside the ${IDEA_VIDEO_HARD.min}–${IDEA_VIDEO_HARD.max} s this video can run. Nothing was rendered; generate it again.`,
        );
      }
      if (verdict === "note") {
        await appendNotes(episodeId, [
          `The finished video runs ${video.toFixed(1)} s, a little short of the 45 s target: the content did not need more room, so it was not padded.`,
        ]);
      }
      // What was planned, and what the script turned out to need.
      if (durationPlan) {
        const words = spokenWordCount(pkg);
        const actual = tierOfScript(words, pkg.beats.length);
        await appendNotes(episodeId, [
          `Duration: planned ${durationPlan.tier} s (${durationPlan.reasons.join(", ") || "a simple idea"}); the script is ${words} words in ${pkg.beats.length} beats, predicted ${Math.round(expectedSeconds(words, pkg.beats.length))} s, so it is a ${actual} s video; it finished at ${video.toFixed(1)} s.`,
        ]);
      }
    }

    await startStep(EPISODE_STEPS[5]); // Timing the captions
    // Word timing from the recorded voice (faster-whisper over the mastered
    // track, matched to the script). Subtitles, highlights and each beat's
    // speech window all come from it. Where it is unavailable the estimate is
    // used instead — and said so, in `timingSource` and in a note.
    const timing = prepared?.timing ?? (await timeNarration(voice, workDir));
    const captions = timing.captions;
    const timedBeats = timing.beats;
    if (timing.notes.length) await appendNotes(episodeId, timing.notes);

    // Sweeps: one array of strokes per beat, in PAGE-LOCAL coordinates (what
    // `buildComposition` itself expects — it adds each beat's page offset).
    // A page whose alignment fell below `ALIGNMENT_FLOOR` (or has none at
    // all, e.g. an OCR failure) highlights by a single whole-page block
    // instead of by line (binding decision #5).
    const offsets = columnOffsets(compPages);
    const offsetByPageIndex = new Map(compPages.map((p, i) => [p.pageIndex, offsets[i]]));
    const dimsByPageIndex = new Map(compPages.map((p) => [p.pageIndex, { width: p.width, height: p.height }]));

    const sweeps: SweepStep[][] = [];
    const columnSteps: SweepStep[] = [];

    pkg.beats.forEach((beat, i) => {
      const audio = timedBeats[i];
      const page = pages.find((p) => p.pageIndex === beat.sourcePage);
      if (!page || !audio) {
        sweeps.push([]);
        return;
      }

      let steps: SweepStep[];
      const lines = linesByPage.get(page.pageIndex);
      if (!lines) {
        const dims = dimsByPageIndex.get(page.pageIndex);
        steps = dims
          ? [
              {
                box: { x0: 0, y0: 0, x1: dims.width, y1: dims.height },
                start: audio.speechStart,
                end: audio.speechEnd,
              },
            ]
          : [];
      } else {
        const words = JSON.parse(page.alignment!) as AlignedWord[];
        // From the audio when this beat was timed from it: strokes start and
        // stop on spoken words, and a passage read aloud is swept as it is
        // said. Otherwise the estimate, as the timing notes already record.
        steps =
          timing.perBeat[i]?.source === "audio"
            ? timedSweepForBeat(
                lines,
                beat.startWord,
                beat.endWord,
                timing.words.filter((w) => w.beatIndex === audio.index),
                words.map((w) => w.word),
              )
            : sweepForBeat(lines, beat.startWord, beat.endWord, audio.speechStart, audio.speechEnd);
      }

      sweeps.push(steps);

      const offset = offsetByPageIndex.get(page.pageIndex) ?? 0;
      for (const s of steps) {
        columnSteps.push({
          box: { x0: s.box.x0, y0: offset + s.box.y0, x1: s.box.x1, y1: offset + s.box.y1 },
          start: s.start,
          end: s.end,
        });
      }
    });

    // `episode.theme` is whatever was stamped at creation. `bookThemeById`
    // never throws and never returns undefined -- an unknown or null id falls
    // back to the default rather than taking down a render for a bad string.
    const theme = bookThemeById(episode.theme);

    const columnHeight = compPages.reduce((sum, p) => sum + p.height, 0);

    // The window the viewer actually sees is the CARD, not the whole frame:
    // since spec 2026-08-23 the page scrolls inside a 960x1120 paper card
    // rather than filling all 1080x1920. `cameraTrack` works entirely in
    // column pixels, so it must be given the card's height expressed in that
    // space -- `cardViewportHeight` does exactly that conversion.
    //
    // Passing `FRAME.height` here still typechecks and still passes every
    // composition test (they build their own camera), and it fails silently in
    // two ways at once: the camera stops scrolling ~640 column pixels early so
    // the end of the last page is never brought into the card, and the "middle
    // third" the marker is centred in is a third of the wrong number, so the
    // marker drifts out of the bottom of the card. Both look like a highlight
    // bug and are not one.
    const columnWidth = compPages.length ? Math.max(...compPages.map((p) => p.width)) : 0;
    const camera = cameraTrack(columnSteps, cardViewportHeight(columnWidth), columnHeight);

    // The music bed: a full-composition-length pad, sidechain-ducked against
    // the voice, that is what actually carries the CTA's outro hold — the
    // voice track itself only ever spans AUDIO_OFFSET..AUDIO_OFFSET+totalDuration,
    // never the OUTRO_TAIL past it (see spec §10, "A known gap fixed rather
    // than inherited"). Generation is best-effort, same contract as
    // `writeProject`'s own optional-asset copies below: a failed bed must
    // never sink an otherwise-good render, it just plays dry, exactly as it
    // did before this was wired in.
    const compositionDuration = AUDIO_OFFSET + voice.totalDuration + OUTRO_TAIL;
    const musicPath = path.join(workDir, "music.wav");
    // Started, not awaited: the bed is ffmpeg work and the scene plan below is
    // a model call, so they are independent and the bed costs no wall clock.
    // It is awaited before the composition is built, which is the first thing
    // that needs to know whether there is one.
    //
    // The four music settings are read here, at render time, and inside the same
    // best-effort chain: a settings read that fails must cost the bed and not the
    // video, exactly as a failed synthesis does. `auto` (the default) keeps the
    // theme's own mood, so an operator who has chosen nothing gets the bed they
    // always had: `themeMusicStyle` prefers a bed the theme names outright and
    // falls back to `MOOD_TO_STYLE` otherwise, and no theme that has rendered a
    // video names one.
    const musicJob = readMusicSettings(getSetting)
      .then((music) => {
        const chosenStyle = bedStyle(music.mood, themeMusicStyle(theme, MOOD_TO_STYLE[theme.mood]));
        if (music.intensity === 0) {
          return generateMusicBed(compositionDuration, musicPath, {
            style: chosenStyle,
            voicePath: voice.audioPath,
            voiceOffsetSec: AUDIO_OFFSET,
            intensity: 0,
            level: music.level,
            duck: music.duck,
          });
        }
        return generateCinematicScoreWav(compositionDuration, musicPath, {
          style: chosenStyle,
          voicePath: voice.audioPath,
          voiceOffsetSec: AUDIO_OFFSET,
          targetMeanDb: Math.max(-28, Math.min(-22, music.level - 3)),
        });
      })
      .then(
        () => true,
        async (err: unknown) => {
          await appendNotes(episodeId, [`Music bed generation failed (${message(err)}) — rendering without one.`]);
          return false;
        },
      );

    // --- the scene plan (§3C) -----------------------------------------------
    // What is on screen, sentence by sentence. Best-effort in the same sense
    // the music bed is: a failed director call costs variety, never the video
    // (`planScenes` falls back to the narration itself, grouped into scenes).
    await startStep(EPISODE_STEPS[6]); // Planning the scenes
    // Already planned (or being planned) from the draft this script was
    // approved as, when the two agree on everything the planner reads.
    const earlyPlan = scenesPlannedEarly && prepared ? await prepared.scenes : null;
    const scenePlan = earlyPlan ?? (await planScenesFor(pkg, timing.words));
    if (scenePlan.notes.length) await appendNotes(episodeId, scenePlan.notes);
    await appendNotes(episodeId, [describePlan(scenePlan)]);

    // --- 5-Model Approved Kinetic + 12-Module High-Tech Pure-Code Scene Engine ($0, Zero GPU, 1080×1920) ---
    await startStep(EPISODE_STEPS[7]); // Generating cinematic visuals
    throwIfCancelled();

    // Query recent sibling episodes of the same book so consecutive videos NEVER
    // repeat the same ReelModel, ThemeWorld palette, or High-Tech module sequence!
    const recentSiblings = await prisma.episode
      .findMany({
        where: {
          bookId: episode.bookId,
          id: { not: episodeId },
          status: { in: ["DONE", "RUNNING"] },
        },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: { reelStyle: true, theme: true },
      })
      .catch(() => [] as Array<{ reelStyle: string | null; theme: string | null }>);
    const recentModels = recentSiblings
      .slice(0, 4)
      .map((r) => r.reelStyle)
      .filter((m): m is string => Boolean(m));
    const recentThemes = recentSiblings
      .slice(0, 5)
      .map((r) => r.theme)
      .filter((t): t is string => Boolean(t));

    const configuredReelModel = await getSetting("reelModel");
    const activeReelModel: ReelModelId = episode.reelStyle
      ? normalizeReelModel(episode.reelStyle, `${episode.book.title} ${pkg.title} ${pkg.hook}`)
      : isReelModelId(configuredReelModel)
        ? configuredReelModel
        : chooseAutoReelModel(`${pkg.title} ${pkg.hook} ${episodeId}`, recentModels, recentSiblings.length);
    const styledScenes = applyReelModelToScenes(activeReelModel, scenePlan.scenes, pkg);
    await appendNotes(
      episodeId,
      [`High-Tech Pure-Code Kinetic Engine: selected model "${activeReelModel}" (excluding recent: [${recentModels.join(", ") || "none"}]).`],
    );

    const kineticPageAssets = new Map<number, RealBookPageAsset>();
    const kineticPageWords = new Map<number, string[]>();
    for (const cp of compPages) {
      const rawPage = pages.find((p) => p.pageIndex === cp.pageIndex);
      const rawAlign: AlignedWord[] = rawPage?.alignment ? (JSON.parse(rawPage.alignment) as AlignedWord[]) : [];
      const hiFile = hiByPageIndex.get(cp.pageIndex);
      kineticPageWords.set(cp.pageIndex, rawAlign.map((a) => a.word));
      kineticPageAssets.set(cp.pageIndex, {
        pageIndex: cp.pageIndex,
        pageLabel: rawPage?.pageLabel ?? null,
        assetRelPath: hiFile ? `assets/${path.basename(hiFile)}` : cp.src,
        width: cp.width,
        height: cp.height,
        words: rawAlign
          .filter((a) => Boolean(a.box))
          .map((a) => ({ word: a.word, box: a.box! })),
      });
    }

    const configuredThemeSetting = await getSetting("theme");
    const requestedThemeForEngine =
      configuredThemeSetting && configuredThemeSetting !== "auto" && isBookThemeId(configuredThemeSetting)
        ? configuredThemeSetting
        : episode.theme && !["quiet", "marginalia"].includes(episode.theme)
          ? episode.theme
          : "auto";
    const beatRoles = planEpisodeBeatRoles({
      pkg,
      beats: voice.beats,
      words: timing.words,
      totalDuration: voice.totalDuration,
      model: activeReelModel,
      pageWords: kineticPageWords,
      pageAssets: kineticPageAssets,
      scenes: styledScenes,
      episodeSeed: `${episodeId}::${activeReelModel}`,
      bookTitle: episode.book.title,
      audioOffsetSec: AUDIO_OFFSET,
    });
    const enrichedVisuals = await enrichBeatVisuals({
      pkg,
      beats: voice.beats,
      words: timing.words,
      scenes: styledScenes,
      audioOffsetSec: AUDIO_OFFSET,
      episodeSeed: `${episodeId}::${activeReelModel}`,
    });
    const highTechOut = await planHighTechEpisodeScenes({
      episodeId,
      pkg,
      targetBeatIndices: beatRoles.bespokeTargetBeatIndices,
      enrichedVisuals,
      episodeSeed: `${episodeId}::${activeReelModel}::${recentSiblings.length}`,
    });
    if (highTechOut.notes.length > 0) {
      await appendNotes(episodeId, highTechOut.notes);
    }
    const proMotionPreview = buildProMotionComposition({
      model: activeReelModel,
      theme: requestedThemeForEngine,
      excludeThemes: recentThemes,
      scenes: styledScenes,
      sweeps,
      pkg,
      beats: voice.beats,
      words: timing.words,
      totalDuration: voice.totalDuration,
      audioOffsetSec: AUDIO_OFFSET,
      outroTailSec: OUTRO_TAIL,
      bookTitle: episode.book.title,
      author: episode.book.authorVerified ? episode.book.author : null,
      bookLink: episode.book.bookLink,
      pageWords: kineticPageWords,
      pageAssets: kineticPageAssets,
      enrichedVisuals,
      highTechScenes: highTechOut.scenes,
      episodeSeed: `${episodeId}::${activeReelModel}`,
      music: true,
      sfx: true,
    });

    const hasMusic = await musicJob;
    const sfxPath = path.join(workDir, "sfx.wav");
    const speechSpans = timing.words.map((w) => ({ start: w.start, end: w.end }));
    const hasSfx = await (async () => {
      const lib = await loadProjectSfxLibrary();
      if (lib.length > 0 && proMotionPreview.sfxMoments.length > 0) {
        const sfxPlan: Array<SelectiveLibrarySfxPlanItem & { transientWeight?: number }> =
          proMotionPreview.sfxMoments.map((m) => {
            const match =
              lib.find((s) => s.fileName === m.preferredFile) ??
              lib.find((s) => s.roles.includes(m.role)) ??
              lib[0];
            return {
              timeSec: m.timeSec,
              kind: m.kind,
              role: m.role,
              fileName: match.fileName,
              gainScale: m.gainScale ?? 1.0,
              sceneIndex: m.sceneIndex,
              modelId: activeReelModel,
              reason: `approved-kinetic:${activeReelModel}:${m.kind}`,
              transientWeight: m.transientWeight ?? 0,
            };
          });
        const buf = renderProMotionSfxBuffer({
          durationSec: proMotionPreview.durationSec,
          plan: sfxPlan,
          library: lib,
          speechSpans,
          audioOffsetSec: AUDIO_OFFSET,
        });
        await fs.writeFile(sfxPath, toWav(buf));
        await appendNotes(episodeId, [
          `SFX studio choreography (${activeReelModel} / theme=${proMotionPreview.resolvedTheme ?? theme.id}): synced ${sfxPlan.length} cues across [${(proMotionPreview.widgetSequence ?? []).join(", ")}].`,
        ]);
        return true;
      }
      const fallback = await generateSfxTrack({
        durationSec: compositionDuration,
        audioOffsetSec: AUDIO_OFFSET,
        scenes: styledScenes,
        strokes: columnSteps.map((st) => ({ start: st.start, end: st.end })),
        speechSpans,
        reelModel: activeReelModel,
        seedKey: `${episodeId}::${pkg.title}`,
        outPath: sfxPath,
      });
      return fallback.cues.length > 0;
    })().catch(async (err: unknown) => {
      await appendNotes(episodeId, [`SFX track generation failed (${message(err)}) — rendering without SFX.`]);
      return false;
    });

    await startStep(EPISODE_STEPS[8]); // Building the composition
    const { html } = buildProMotionComposition({
      model: activeReelModel,
      theme: requestedThemeForEngine,
      excludeThemes: recentThemes,
      scenes: styledScenes,
      sweeps,
      pkg,
      beats: voice.beats,
      words: timing.words,
      totalDuration: voice.totalDuration,
      audioOffsetSec: AUDIO_OFFSET,
      outroTailSec: OUTRO_TAIL,
      bookTitle: episode.book.title,
      author: episode.book.authorVerified ? episode.book.author : null,
      bookLink: episode.book.bookLink,
      pageWords: kineticPageWords,
      pageAssets: kineticPageAssets,
      enrichedVisuals,
      highTechScenes: highTechOut.scenes,
      episodeSeed: `${episodeId}::${activeReelModel}`,
      music: hasMusic,
      sfx: hasSfx,
    });

    await prisma.episode.update({
      where: { id: episodeId },
      data: {
        captions: JSON.stringify(captions),
        // In the finished video's clock: the voice starts AUDIO_OFFSET in.
        srt: toSrt(captions, AUDIO_OFFSET),
        wordTimings: serializeTiming(timing),
        timingSource: timing.source,
        scenePlan: JSON.stringify(styledScenes),
        theme: proMotionPreview.resolvedTheme ?? theme.id,
        reelStyle: activeReelModel,
        visualEngine: "between-pages-v9-hightech-code",
        visualManifest: JSON.stringify({
          engine: "between-pages-v9-hightech-code",
          model: activeReelModel,
          theme: proMotionPreview.resolvedTheme ?? theme.id,
          bookBeatIndices: proMotionPreview.bookBeatIndices ?? [],
          widgets: proMotionPreview.widgetSequence ?? [],
        }),
        durationSec: voice.totalDuration,
        audioPath: voice.audioPath,
        ...voiceFields({ voiceId: voice.voiceId, voiceProvider: voice.provider }),
        visualPlan: JSON.stringify({ ...range, sweeps, camera }),
      },
    });

    // Thumbnails: six posters (quote / bold / split, in 9:16 and 16:9) built
    // from the operator's own photograph. Best-effort, same contract as the
    // music bed above -- a poster that fails to render must never sink a video
    // that is otherwise finished.
    //
    // The focus box is the single widest stroke in the whole episode: the
    // longest continuous run of highlighted words is, by construction, the
    // most quotable line on the page, so it is what the crop centres on.
    // `sweeps[i]` is beat `i`'s strokes in PAGE-LOCAL coordinates, which is
    // exactly what the thumbnail renderer wants -- `columnSteps` would be
    // wrong here, its y values carry the whole column's offset.
    let focus: ThumbFocus | null = null;
    let widest = 0;
    sweeps.forEach((steps, i) => {
      const sourcePage = pkg.beats[i]?.sourcePage;
      // `ThumbFocus.pageIndex` indexes the `pages` ARRAY handed below, not the
      // book's own page numbering; an episode can cover a non-contiguous slice
      // of an upload, so the two are not interchangeable.
      const arrayIndex = compPages.findIndex((p) => p.pageIndex === sourcePage);
      if (arrayIndex < 0) return;
      for (const step of steps) {
        const area = Math.max(0, step.box.x1 - step.box.x0) * Math.max(0, step.box.y1 - step.box.y0);
        if (area <= widest) continue;
        widest = area;
        focus = { pageIndex: arrayIndex, x0: step.box.x0, y0: step.box.y0, x1: step.box.x1, y1: step.box.y1 };
      }
    });

    try {
      const focusCompPage = focus ? compPages[(focus as ThumbFocus).pageIndex] : compPages[0];
      const focusRawPage = focusCompPage ? pages.find((p) => p.pageIndex === focusCompPage.pageIndex) : pages[0];
      const thumbPageLabel = focusRawPage?.pageLabel ?? (focusRawPage ? String(focusRawPage.pageIndex + 1) : null);
      const specs = await generateThumbnails({
        episodeId,
        pkg,
        // `p.from` is the real path on disk. `p.src` is the "assets/..."
        // reference the composition uses, which nothing outside the rendered
        // project directory can resolve.
        pages: compPages.map((p) => ({ src: p.from, width: p.width, height: p.height })),
        focus,
        theme: theme.id,
        reelModel: activeReelModel,
        bookTitle: episode.book.title,
        pageLabel: thumbPageLabel,
        outDir: thumbsDir(episodeId),
      });
      if (specs.length) {
        await prisma.episode.update({
          where: { id: episodeId },
          data: { thumbnails: serializeThumbnails(specs) },
        });
      }
    } catch (err) {
      await appendNotes(episodeId, [
        `Thumbnail generation failed (${message(err)}) — the video is unaffected.`,
      ]);
    }

    const projectDir = path.join(WORK_ROOT, "projects", episodeId);
    await writeProject({
      dir: projectDir,
      indexHtml: html,
      audioSource: voice.audioPath,
      musicSource: hasMusic ? musicPath : null,
      sfxSource: hasSfx ? sfxPath : null,
      assets: [
        ...compPages.map((p) => ({ from: p.from, to: p.to })),
        ...[...hiByPageIndex.values()].map((f) => ({ from: f, to: path.basename(f) })),
      ],
    });
    await prisma.episode.update({ where: { id: episodeId }, data: { projectPath: projectDir } });

    // Checking the composition is non-fatal: any finding is recorded as a
    // note, but the render still runs — only the render itself is fatal. It
    // only reads the project (the folder is identical before and after), so it
    // runs alongside the render rather than ahead of it; its notes are
    // recorded once the render is done.
    await startStep(EPISODE_STEPS[9]); // Checking the composition
    const checking = checkProject(projectDir);
    checking.catch(() => {}); // a render that fails first must not leave this unhandled

    await startStep(EPISODE_STEPS[10]); // Rendering the video
    const quality = ((await getSetting("renderQuality")) as "draft" | "high" | null) ?? "high";
    const rawMode = ((await getSetting("renderMode")) as "local" | "cloud" | null) ?? "local";
    const mode = enforceFreeRenderMode(rawMode);
    const outputAbs = path.join(RENDER_DIR, `${episodeId}.mp4`);
    const recordCheck = async () => {
      const check = await checking;
      if (!check.ok || check.notes.length) {
        await appendNotes(episodeId, check.notes.map((n) => `Composition check: ${n}`));
      }
    };
    try {
      await renderProject(projectDir, outputAbs, quality, mode, await renderWorkers());
    } catch (err) {
      // What the check found is the likeliest explanation for a render that failed.
      await recordCheck().catch(() => {});
      throw err;
    }
    await recordCheck();
    // Free intermediate HTML/WAV scratch directories once the final .mp4 is on disk
    // so repeated batch renders never exhaust disk space on G:\.
    await fs.rm(projectDir, { recursive: true, force: true }).catch(() => {});
    await fs.rm(path.join(WORK_ROOT, "audio", episodeId), { recursive: true, force: true }).catch(() => {});

    // The platform copy has had the whole voiceover, scene-planning and render to
    // finish in, so this almost always returns at once. If the writer is slow the
    // video does not wait for it past a minute: the call carries on in the
    // background and writes into the row when it lands (the Publish panel's own
    // request joins it rather than starting a second one — `inflight` in
    // `publish/generate.ts`).
    let grace: ReturnType<typeof setTimeout> | undefined;
    const platformNote = await Promise.race([
      platformJob,
      new Promise<null>((resolve) => {
        grace = setTimeout(() => resolve(null), PLATFORM_COPY_GRACE_MS);
      }),
    ]);
    if (grace) clearTimeout(grace);
    if (platformNote) await appendNotes(episodeId, [platformNote]);

    await timer.finish();
    // `StepTimer.finish()` deliberately only stamps `finishedAt`/`totalMs` —
    // it has no opinion on terminal status, the same way `fail()` (below,
    // and in this function's own `fail` wrapper) leaves it to the caller.
    // Leaving this unset here would strand a genuinely finished episode
    // showing "RUNNING" / "Rendering the video" forever.
    await prisma.episode.update({
      where: { id: episodeId },
      // `error: null` because this row may be a re-run of one that failed, and
      // a DONE episode still carrying the previous attempt's error reads as a
      // contradiction to anything that looks past `status` — the API returns
      // both fields, and the next reader of them will not be this component.
      data: { status: "DONE", videoPath: outputAbs, error: null },
    });
    endCancellable(episodeId);
  } catch (err) {
    await attempt.settle();
    await releaseIdea(episode.bookId, episode.ideaKey ?? episode.id);
    if (pkg?.hook) {
      const doneWithSameHook = await prisma.episode
        .findFirst({
          where: {
            bookId: episode.bookId,
            id: { not: episodeId },
            status: "DONE",
            hook: pkg.hook,
          },
          select: { id: true },
        })
        .catch(() => null);
      if (!doneWithSameHook) {
        await prisma.usedHook
          .deleteMany({ where: { bookId: episode.bookId, hook: pkg.hook } })
          .catch(() => {});
      }
    }
    await fail(err);
    throw err;
  }
}
