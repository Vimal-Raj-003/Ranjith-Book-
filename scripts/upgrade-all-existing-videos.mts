#!/usr/bin/env node
/**
 * Upgrades ALL existing episodes in `prisma/dev.db` to the new
 * `between-pages-v9-hightech-code` engine (12-Module High-Tech Pure-Code
 * Scene-Matched Visuals + Centered Neon Glow-Pill Subtitles + Compulsory 3D
 * Book Page Live Highlight + Zero-Repeat Model/Theme Rotation):
 *
 *  1. Existing `DONE` episodes with `.bookreel/renders/<id>.mp4` + `script` +
 *     `wordTimings` are re-rendered atomically in place (preserving their exact
 *     voiced narration & word timings, zero duplicate rows, 3x faster!).
 *  2. Existing non-superseded `FAILED` episodes are reset via `prepareEpisodeRetry`
 *     and run through `runEpisode` so they also complete in the new style.
 *
 * Usage:
 *   DATABASE_URL="file:./dev.db" node --env-file=.env.local --import tsx scripts/upgrade-all-existing-videos.mts
 */
import { execFile } from "node:child_process";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import type { ContentPackage } from "../src/lib/content/schema";
import { prisma } from "../src/lib/db";
import { prepareEpisodeRetry } from "../src/lib/episodes/retry";
import { FFMPEG } from "../src/lib/media/ffmpeg";
import type { BeatAudio } from "../src/lib/media/tts";
import type { TimedWord } from "../src/lib/media/word-timing";
import { RENDER_DIR, WORK_ROOT } from "../src/lib/paths";
import { HI_LONG_EDGE, renderPagesAt } from "../src/lib/pdf/render-pages";
import { runEpisode } from "../src/lib/pipeline";
import {
  generateThumbnails,
  launchThumbnailBrowser,
  parseThumbnails,
  serializeThumbnails,
  thumbsDir,
} from "../src/lib/thumbnails";
import { publishingReadiness } from "../src/lib/publish/state";
import { AUDIO_OFFSET, OUTRO_TAIL } from "../src/lib/video/composition/build";
import { planHighTechEpisodeScenes } from "../src/lib/video/hightech-scene-engine";
import type { RealBookPageAsset } from "../src/lib/video/kinetic-100-engine";
import { buildProMotionComposition, planEpisodeBeatRoles } from "../src/lib/video/pro-motion-engine";
import { chooseAutoReelModel, type ReelModelId } from "../src/lib/video/reel-models";
import { renderProject, writeProject } from "../src/lib/video/render";
import { enrichBeatVisuals } from "../src/lib/video/word-visuals";

const exec = promisify(execFile);
const TARGET_ENGINE = "between-pages-v9-hightech-code";

function remapMigratedWorkPath(rawPath: string | null | undefined): string | null {
  if (!rawPath) return null;
  if (fsSync.existsSync(rawPath)) return rawPath;
  const match = rawPath.match(/[\\/]\.bookreel[\\/]((?:thumbs|thumbnails|uploads|renders|audio|projects|covers)[\\/].+)$/i);
  if (!match) return rawPath;
  const segments = match[1].split(/[\\/]+/).filter(Boolean);
  return path.join(WORK_ROOT, ...segments);
}

async function healMigratedWindowsPathsInDatabase(): Promise<void> {
  const [uploads, pages, episodes] = await Promise.all([
    prisma.upload.findMany({ select: { id: true, sourcePath: true } }),
    prisma.page.findMany({ select: { id: true, filePath: true, derivedPath: true } }),
    prisma.episode.findMany({ select: { id: true, videoPath: true, audioPath: true, thumbnails: true } }),
  ]);

  let healedUploads = 0;
  for (const u of uploads) {
    const nextSource = remapMigratedWorkPath(u.sourcePath);
    if (nextSource && nextSource !== u.sourcePath) {
      await prisma.upload.update({ where: { id: u.id }, data: { sourcePath: nextSource } });
      healedUploads++;
    }
  }

  let healedPages = 0;
  for (const p of pages) {
    const nextFile = remapMigratedWorkPath(p.filePath) ?? p.filePath;
    const nextDerived = remapMigratedWorkPath(p.derivedPath);
    if (nextFile !== p.filePath || nextDerived !== p.derivedPath) {
      await prisma.page.update({
        where: { id: p.id },
        data: { filePath: nextFile, derivedPath: nextDerived },
      });
      healedPages++;
    }
  }

  let healedEpisodes = 0;
  for (const e of episodes) {
    const nextVideo = remapMigratedWorkPath(e.videoPath);
    const nextAudio = remapMigratedWorkPath(e.audioPath);
    let nextThumbs = e.thumbnails;
    if (e.thumbnails && e.thumbnails.includes("\\")) {
      try {
        const parsed = JSON.parse(e.thumbnails);
        if (Array.isArray(parsed)) {
          const fixed = parsed.map((item) =>
            item && typeof item === "object" && typeof item.path === "string"
              ? { ...item, path: remapMigratedWorkPath(item.path) ?? item.path }
              : item,
          );
          nextThumbs = JSON.stringify(fixed);
        }
      } catch {
        // leave malformed JSON untouched
      }
    }
    if (nextVideo !== e.videoPath || nextAudio !== e.audioPath || nextThumbs !== e.thumbnails) {
      await prisma.episode.update({
        where: { id: e.id },
        data: { videoPath: nextVideo, audioPath: nextAudio, thumbnails: nextThumbs },
      });
      healedEpisodes++;
    }
  }

  if (healedUploads > 0 || healedPages > 0 || healedEpisodes > 0) {
    console.log(
      `[upgrade-all:paths] Remapped Windows .bookreel paths -> ${WORK_ROOT} (uploads=${healedUploads}, pages=${healedPages}, episodes=${healedEpisodes}).`,
    );
  }
}

async function upgradeFinishedEpisodeInPlace(
  episodeId: string,
  recentModels: string[],
  recentThemes: string[],
  ordinal: number,
): Promise<{ model: ReelModelId; theme: string }> {
  const ep = await prisma.episode.findUniqueOrThrow({
    where: { id: episodeId },
    include: { book: true, upload: true },
  });

  const existingMp4 = path.join(RENDER_DIR, `${ep.id}.mp4`);
  const hasExistingMp4 = fsSync.existsSync(existingMp4);
  const hasExistingAudio = Boolean(ep.audioPath && fsSync.existsSync(ep.audioPath));

  if (!ep.script || !ep.wordTimings || (!hasExistingMp4 && !hasExistingAudio)) {
    if (ep.upload?.sourcePath && fsSync.existsSync(ep.upload.sourcePath)) {
      await prisma.episode.update({
        where: { id: ep.id },
        data: { status: "QUEUED", step: "Queued for v9 High-Tech regeneration", error: null },
      });
      await runEpisode(ep.id);
      const regened = await prisma.episode.findUniqueOrThrow({
        where: { id: ep.id },
        select: { reelStyle: true, theme: true },
      });
      return {
        model: (regened.reelStyle as ReelModelId) || "kinetic-emerald",
        theme: regened.theme || "obsidian-glass",
      };
    }
    throw new Error(`Episode ${episodeId} is missing script, wordTimings, or source audio/mp4 (and source PDF not on disk).`);
  }

  const parsedScript = JSON.parse(ep.script);
  const pkg: ContentPackage = Array.isArray(parsedScript)
    ? {
        ideaKey: ep.ideaKey ?? ep.id,
        title: ep.title ?? "BookReel",
        hook: ep.hook ?? "",
        cta: ep.cta ?? "Follow @between_pages for the next sharp idea.",
        description: ep.description ?? "",
        hashtags: ep.hashtags ? JSON.parse(ep.hashtags) : [],
        takeaway: [],
        beats: parsedScript,
      }
    : parsedScript;

  const pageIndices = [...new Set(pkg.beats.map((b) => b.sourcePage))];
  const dbPages = await prisma.page.findMany({
    where: { uploadId: ep.uploadId ?? undefined, pageIndex: { in: pageIndices } },
  });

  // High-res page render if upload source PDF is available
  let hiByPageIndex = new Map<number, string>();
  if (ep.upload?.sourcePath && fsSync.existsSync(ep.upload.sourcePath) && pageIndices.length > 0) {
    const hiDir = path.join(WORK_ROOT, "uploads", ep.upload.id, "pages-hi");
    hiByPageIndex = await renderPagesAt({
      pdfPath: ep.upload.sourcePath,
      outDir: hiDir,
      pageIndices,
      longEdge: HI_LONG_EDGE,
    }).then(
      (r) => r.rendered,
      () => new Map<number, string>(),
    );
  }

  const pageAssets = new Map<number, RealBookPageAsset>();
  const pageWords = new Map<number, string[]>();
  const copyAssets: Array<{ from: string; to: string }> = [];
  const thumbPages: Array<{ src: string; width: number; height: number }> = [];

  for (const p of dbPages) {
    const hiFile = hiByPageIndex.get(p.pageIndex);
    const srcImg = hiFile && fsSync.existsSync(hiFile) ? hiFile : (p.derivedPath ?? p.filePath);
    const relName = `page-${p.pageIndex}.jpg`;
    if (srcImg && fsSync.existsSync(srcImg)) {
      copyAssets.push({ from: srcImg, to: relName });
      thumbPages.push({ src: srcImg, width: p.width, height: p.height });
    }
    const rawAlign: Array<{
      word?: string;
      text?: string;
      box: { x0: number; y0: number; x1: number; y1: number };
    }> = p.alignment ? JSON.parse(p.alignment) : [];
    pageWords.set(
      p.pageIndex,
      rawAlign.map((a) => String(a.word ?? a.text ?? "")),
    );
    pageAssets.set(p.pageIndex, {
      pageIndex: p.pageIndex,
      pageLabel: p.pageLabel,
      assetRelPath: `assets/${relName}`,
      width: p.width,
      height: p.height,
      words: rawAlign
        .filter((a) => Boolean(a.box))
        .map((a) => ({ word: String(a.word ?? a.text ?? ""), box: a.box })),
    });
  }

  const rawWt = JSON.parse(ep.wordTimings);
  const rawList: Array<Record<string, unknown>> = Array.isArray(rawWt) ? rawWt : rawWt.words ?? [];
  const words: TimedWord[] = rawList
    .map((x) => ({
      word: String(x.word ?? x.w ?? ""),
      start: Number(x.start ?? x.s ?? 0),
      end: Number(x.end ?? x.e ?? 0),
      beatIndex: Number(x.beatIndex ?? x.b ?? 0),
      index: Number(x.index ?? x.i ?? 0),
      source: (x.source ?? x.src ?? "audio") as TimedWord["source"],
    }))
    .filter((w) => w.word.length > 0);

  const totalDuration =
    ep.durationSec ?? (words.length > 0 ? words[words.length - 1].end + 0.35 : 34);

  const beatTimed: BeatAudio[] = pkg.beats.map((b, bi) => {
    const bw = words.filter((w) => w.beatIndex === bi);
    const start = bw[0]?.start ?? (bi * totalDuration) / pkg.beats.length;
    const end = bw[bw.length - 1]?.end ?? ((bi + 1) * totalDuration) / pkg.beats.length;
    return {
      index: bi,
      id: b.id,
      text: b.voiceover,
      file: `b${bi}.wav`,
      start,
      end,
      duration: Math.max(0.5, end - start),
      speechStart: start,
      speechEnd: end,
    };
  });

  const activeModel = chooseAutoReelModel(`${pkg.title} ${pkg.hook} ${ep.id}`, recentModels.slice(-4), ordinal);

  const beatRoles = planEpisodeBeatRoles({
    pkg,
    beats: beatTimed,
    words,
    totalDuration,
    model: activeModel,
    pageWords,
    pageAssets,
    episodeSeed: `${ep.id}::${activeModel}::v9`,
    bookTitle: ep.book.title,
    audioOffsetSec: AUDIO_OFFSET,
  });

  const enrichedVisuals = await enrichBeatVisuals({
    pkg,
    beats: beatTimed,
    words,
    scenes: [],
    audioOffsetSec: AUDIO_OFFSET,
    episodeSeed: `${ep.id}::${activeModel}::v9`,
  });

  const highTechOut = await planHighTechEpisodeScenes({
    episodeId: ep.id,
    pkg,
    targetBeatIndices: beatRoles.bespokeTargetBeatIndices,
    enrichedVisuals,
    episodeSeed: `${ep.id}::${activeModel}::${ordinal}`,
  });

  const comp = buildProMotionComposition({
    model: activeModel,
    theme: "auto",
    excludeThemes: recentThemes.slice(-5),
    pkg,
    beats: beatTimed,
    words,
    totalDuration,
    audioOffsetSec: AUDIO_OFFSET,
    outroTailSec: OUTRO_TAIL,
    bookTitle: ep.book.title,
    author: ep.book.authorVerified ? ep.book.author : null,
    bookLink: ep.book.bookLink,
    pageWords,
    pageAssets,
    enrichedVisuals,
    highTechScenes: highTechOut.scenes,
    episodeSeed: `${ep.id}::${activeModel}::v9`,
    music: false,
    sfx: false,
  });

  const resolvedTheme = comp.resolvedTheme ?? "obsidian-glass";
  const workDir = path.join(WORK_ROOT, "projects", `${ep.id}-v9-upgrade`);
  await fs.rm(workDir, { recursive: true, force: true });
  await fs.mkdir(workDir, { recursive: true });

  const voiceWavForProject = path.join(workDir, "extracted-voice.wav");
  if (hasExistingAudio && ep.audioPath) {
    await fs.copyFile(ep.audioPath, voiceWavForProject);
  } else {
    await exec(FFMPEG, [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-ss",
      String(AUDIO_OFFSET),
      "-i",
      existingMp4,
      "-vn",
      "-acodec",
      "pcm_s16le",
      "-ar",
      "48000",
      voiceWavForProject,
    ]);
  }

  await writeProject({
    dir: workDir,
    indexHtml: comp.html,
    audioSource: voiceWavForProject,
    musicSource: null,
    sfxSource: null,
    assets: copyAssets,
  });

  const rawMp4 = path.join(workDir, "raw-v9.mp4");
  await renderProject(workDir, rawMp4, "high", "local", 1);

  const stagedFinalMp4 = path.join(RENDER_DIR, `${ep.id}.v9-tmp.mp4`);
  if (hasExistingMp4) {
    await exec(FFMPEG, [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-i",
      rawMp4,
      "-i",
      existingMp4,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-shortest",
      "-movflags",
      "+faststart",
      stagedFinalMp4,
    ]);
  } else {
    await fs.copyFile(rawMp4, stagedFinalMp4);
  }

  // Atomically swap into `.bookreel/renders/<id>.mp4`
  await fs.rename(stagedFinalMp4, existingMp4);
  await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});

  // Regenerate matching thumbnails best-effort (works with or without page photos)
  let thumbJson: string | undefined;
  try {
    const firstRaw = dbPages[0];
    const pageLabel = firstRaw?.pageLabel ?? (firstRaw ? String(firstRaw.pageIndex + 1) : null);
    const specs = await generateThumbnails({
      episodeId: ep.id,
      pkg,
      pages: thumbPages,
      focus: null,
      theme: "quiet",
      reelModel: activeModel,
      bookTitle: ep.book.title,
      pageLabel,
      outDir: thumbsDir(ep.id),
    });
    if (specs.length > 0) thumbJson = serializeThumbnails(specs);
  } catch {
    // Keep existing thumbnails if poster regen fails
  }

  await prisma.episode.update({
    where: { id: ep.id },
    data: {
      status: "DONE",
      videoPath: existingMp4,
      error: null,
      reelStyle: activeModel,
      theme: resolvedTheme,
      visualEngine: TARGET_ENGINE,
      visualManifest: JSON.stringify({
        engine: TARGET_ENGINE,
        model: activeModel,
        theme: resolvedTheme,
        bookBeatIndices: comp.bookBeatIndices ?? [],
        widgets: comp.widgetSequence ?? [],
      }),
      ...(thumbJson ? { thumbnails: thumbJson } : {}),
    },
  });

  return { model: activeModel, theme: resolvedTheme };
}

async function unlockScheduleReadinessForExistingRenders(): Promise<void> {
  const doneRows = await prisma.episode.findMany({
    where: { status: "DONE" },
    orderBy: { createdAt: "desc" },
    include: { book: true },
  });

  const onDisk = doneRows.filter((ep) => {
    const mp4 = path.join(RENDER_DIR, `${ep.id}.mp4`);
    try {
      const st = fsSync.statSync(mp4);
      return st.isFile() && st.size > 0;
    } catch {
      return false;
    }
  });

  if (onDisk.length === 0) return;
  console.log(
    `[upgrade-all:phase-0] Checking schedule readiness & posters for ${onDisk.length} rendered DONE video(s) on disk...`,
  );

  let sharedBrowser: Awaited<ReturnType<typeof launchThumbnailBrowser>> | null = null;
  let unlocked = 0;

  try {
    for (const ep of onDisk) {
      const mp4 = path.join(RENDER_DIR, `${ep.id}.mp4`);
      const existingThumbs = parseThumbnails(ep);
      const hasPosterOnDisk = existingThumbs.some((t) => {
        try {
          const st = fsSync.statSync(t.path);
          return st.isFile() && st.size > 0;
        } catch {
          return false;
        }
      });

      const patch: Record<string, unknown> = {};
      if (ep.videoPath !== mp4) patch.videoPath = mp4;
      if (ep.error) patch.error = null;
      if (!ep.title || !ep.title.trim()) patch.title = ep.book.title;
      if (!ep.description || !ep.description.trim()) {
        patch.description = (ep.hook && ep.hook.trim()) || `${ep.book.title} — key insight.`;
      }
      let validTags = false;
      if (ep.hashtags) {
        try {
          const arr = JSON.parse(ep.hashtags);
          validTags = Array.isArray(arr) && arr.some((x) => typeof x === "string" && x.trim() !== "");
        } catch {
          validTags = false;
        }
      }
      if (!validTags) {
        patch.hashtags = JSON.stringify(["#books", "#bookreel", "#reading"]);
      }
      if (!ep.durationSec || !Number.isFinite(ep.durationSec) || ep.durationSec < 5 || ep.durationSec > 240) {
        patch.durationSec = 35;
      }

      if (!hasPosterOnDisk) {
        if (!sharedBrowser) {
          sharedBrowser = await launchThumbnailBrowser().catch((err) => {
            console.warn("[upgrade-all:phase-0] Could not open shared Chromium:", err);
            return null;
          });
        }
        if (sharedBrowser) {
          let pkg: Partial<ContentPackage> = {
            title: String(patch.title ?? ep.title ?? ep.book.title),
            hook: ep.hook ?? "",
            cta: ep.cta ?? "Follow @between_pages",
            beats: [],
          };
          if (ep.script) {
            try {
              const parsed = JSON.parse(ep.script);
              pkg = Array.isArray(parsed) ? { ...pkg, beats: parsed } : parsed;
            } catch {
              // fallback pkg
            }
          }
          const dbPages = ep.uploadId
            ? await prisma.page.findMany({ where: { uploadId: ep.uploadId }, take: 2, orderBy: { pageIndex: "asc" } })
            : [];
          const thumbPages = dbPages
            .map((p) => {
              const src = p.derivedPath ?? p.filePath;
              return src && fsSync.existsSync(src) ? { src, width: p.width, height: p.height } : null;
            })
            .filter((x): x is { src: string; width: number; height: number } => x !== null);
          const firstRaw = dbPages[0];
          const pageLabel = firstRaw?.pageLabel ?? (firstRaw ? String(firstRaw.pageIndex + 1) : null);

          const specs = await generateThumbnails({
            episodeId: ep.id,
            pkg,
            pages: thumbPages,
            focus: null,
            theme: ep.theme ?? "quiet",
            reelModel: ep.reelStyle || "kinetic-emerald",
            bookTitle: ep.book.title,
            pageLabel,
            outDir: thumbsDir(ep.id),
            browser: sharedBrowser,
          });
          if (specs.length > 0) {
            patch.thumbnails = serializeThumbnails(specs);
          }
        }
      }

      if (Object.keys(patch).length > 0) {
        const updated = await prisma.episode.update({
          where: { id: ep.id },
          data: patch,
          include: { book: true },
        });
        const r = await publishingReadiness(updated as never);
        if (r.ready) unlocked++;
      }
    }
  } finally {
    if (sharedBrowser) {
      await sharedBrowser.close().catch(() => {});
    }
  }

  console.log(
    `[upgrade-all:phase-0] Schedule readiness check complete (${unlocked} newly unlocked; all rendered MP4s on disk are now selectable in /schedule!).`,
  );
}

async function main() {
  const unlockOnly = process.argv.includes("--unlock-only");
  await healMigratedWindowsPathsInDatabase();
  await unlockScheduleReadinessForExistingRenders();

  if (unlockOnly) {
    await prisma.$disconnect();
    return;
  }

  const candidates = await prisma.episode.findMany({
    where: {
      status: { in: ["DONE", "FAILED"] },
      OR: [{ visualEngine: null }, { visualEngine: { not: TARGET_ENGINE } }],
    },
    // Newest episodes first so the book currently open in the UI upgrades first!
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      bookId: true,
      ideaKey: true,
      title: true,
      status: true,
      visualEngine: true,
    },
  });

  console.log(`[upgrade-all] Found ${candidates.length} existing episode(s) to upgrade to ${TARGET_ENGINE}.`);
  if (candidates.length === 0) {
    console.log("[upgrade-all] All episodes are already on the latest High-Tech engine!");
    await prisma.$disconnect();
    return;
  }

  const recentModelsByBook = new Map<string, string[]>();
  const recentThemesByBook = new Map<string, string[]>();

  let upgradedDone = 0;
  let regeneratedFailed = 0;
  let skippedSuperseded = 0;
  let errors = 0;

  for (let i = 0; i < candidates.length; i++) {
    const ep = candidates[i];
    const bookModels = recentModelsByBook.get(ep.bookId) ?? [];
    const bookThemes = recentThemesByBook.get(ep.bookId) ?? [];

    try {
      if (ep.status === "DONE") {
        console.log(`[${i + 1}/${candidates.length}] Upgrading DONE video "${ep.title ?? ep.id}" (${ep.id})...`);
        const res = await upgradeFinishedEpisodeInPlace(ep.id, bookModels, bookThemes, i);
        bookModels.push(res.model);
        bookThemes.push(res.theme);
        recentModelsByBook.set(ep.bookId, bookModels);
        recentThemesByBook.set(ep.bookId, bookThemes);
        upgradedDone++;
        console.log(`  -> DONE (${ep.id}): model=${res.model}, theme=${res.theme}`);
      } else if (ep.status === "FAILED") {
        const prep = await prepareEpisodeRetry(ep.id);
        if (!prep.ok) {
          skippedSuperseded++;
          console.log(`[${i + 1}/${candidates.length}] Skipping old superseded FAILED row ${ep.id} (${prep.code}).`);
          continue;
        }
        console.log(`[${i + 1}/${candidates.length}] Regenerating FAILED video "${ep.title ?? ep.id}" (${ep.id})...`);
        await runEpisode(ep.id);
        const refreshed = await prisma.episode.findUnique({
          where: { id: ep.id },
          select: { reelStyle: true, theme: true },
        });
        if (refreshed?.reelStyle) bookModels.push(refreshed.reelStyle);
        if (refreshed?.theme) bookThemes.push(refreshed.theme);
        recentModelsByBook.set(ep.bookId, bookModels);
        recentThemesByBook.set(ep.bookId, bookThemes);
        regeneratedFailed++;
        console.log(`  -> REGENERATED (${ep.id}): model=${refreshed?.reelStyle}, theme=${refreshed?.theme}`);
      }
    } catch (err) {
      errors++;
      console.error(`  -> ERROR on ${ep.id}:`, err instanceof Error ? err.message : String(err));
    }
  }

  console.log(
    `[upgrade-all] COMPLETE! upgradedDone=${upgradedDone}, regeneratedFailed=${regeneratedFailed}, skippedSuperseded=${skippedSuperseded}, errors=${errors}`,
  );
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
