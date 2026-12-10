/**
 * Renders `@between_pages` v8 Master Showcase Videos implementing ALL 4 User-Approved Reference Styles:
 *   1. `cinema-broll`       — Option 1: Real HD 35mm Cinema B-Roll + Depth Dolly, Rack-Focus & Light Leaks
 *   2. `illustrated-motion` — Option 2: Rich 2.5D/3D Studio Illustration + Sweeping Spotlight & HUD Arc
 *   3. `vox-cutout-collage` — Option 3: Vox Dual Torn-Paper Photo Cutouts + Masking Tape + Live Marker Arrows
 *   4. `apple-glass-ui`     — Option 4: Apple VisionOS 3D Floating Frosted-Glass Panels + Cyan Hologram & Radar
 * Plus COMPULSORY 2–3 Center 3D ShotCraft Book-Reference Zoom Highlights + `@between_pages` Intro & Outro!
 */
import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { prisma } from "../src/lib/db";
import { FFMPEG } from "../src/lib/media/ffmpeg";
import { renderCinematicScore } from "../src/lib/media/cinematic-score";
import { MOODS } from "../src/lib/media/moods";
import { toWav } from "../src/lib/media/music-synth";
import { loadProjectSfxLibrary, type SelectiveLibrarySfxPlanItem } from "../src/lib/media/sfx-library";
import { renderProMotionSfxBuffer } from "../src/lib/media/sfx-synth";
import type { BeatAudio } from "../src/lib/media/tts";
import type { TimedWord } from "../src/lib/media/word-timing";
import type { ContentPackage } from "../src/lib/content/schema";
import { synthesizeFourStyleEpisodeVisuals } from "../src/lib/video/four-style-visual-engine";
import type { RealBookPageAsset } from "../src/lib/video/kinetic-100-engine";
import { buildProMotionComposition, planEpisodeBeatRoles } from "../src/lib/video/pro-motion-engine";
import type { ReelModelId } from "../src/lib/video/reel-models";
import { renderProject, writeProject } from "../src/lib/video/render";
import { enrichBeatVisuals } from "../src/lib/video/word-visuals";

const execFileAsync = promisify(execFile);

const SAMPLES: ReadonlyArray<{
  slug: string;
  episodeId: string;
  theme: string;
  model: ReelModelId;
  mood: "spotlight" | "blueprint" | "editorial";
  styleOffset: number;
}> = [
  {
    slug: "between_pages_v8_01_bright_colors_4styles",
    episodeId: "cmww1lr4l00yon6lgczsyxzjd", // 8 beats (4 reference beats = ALL 4 styles + 3 3D book zooms!)
    theme: "marginalia",
    model: "kinetic-coral",
    mood: "spotlight",
    styleOffset: 0,
  },
  {
    slug: "between_pages_v8_02_stop_rereading_4styles",
    episodeId: "cmww1lq7e00ycn6lgbscdh29n", // 8 beats ("Stop Re-Reading Notes")
    theme: "obsidian-glass",
    model: "kinetic-obsidian",
    mood: "blueprint",
    styleOffset: 2,
  },
];

async function extractFrame(mp4Path: string, timeSec: number, outJpg: string) {
  await execFileAsync(FFMPEG, [
    "-y",
    "-ss",
    timeSec.toFixed(2),
    "-i",
    mp4Path,
    "-frames:v",
    "1",
    "-q:v",
    "3",
    outJpg,
  ]);
}

async function main() {
  const sfxLib = await loadProjectSfxLibrary();
  const artifactDir =
    process.env.ARTIFACT_DIR ??
    "C:/Users/jillj/.gemini/antigravity/brain/de76dd13-7b7c-4b0a-8415-0abafe08670a";
  const outRenderDir = path.join(process.cwd(), ".bookreel", "renders", "between-pages-v8-4styles");
  await fs.mkdir(outRenderDir, { recursive: true });

  const filterSlug = process.argv[2]?.trim() ?? "";
  const activeSamples = filterSlug
    ? SAMPLES.filter((s) => s.slug.includes(filterSlug))
    : SAMPLES;

  for (let i = 0; i < activeSamples.length; i++) {
    const spec = activeSamples[i];
    const ep = await prisma.episode.findUniqueOrThrow({
      where: { id: spec.episodeId },
      include: { book: true },
    });

    const parsedScript = JSON.parse(ep.script!);
    const pkg: ContentPackage = Array.isArray(parsedScript)
      ? {
          ideaKey: ep.ideaKey ?? "idea",
          title: ep.title ?? "Between Pages",
          hook: ep.hook ?? "",
          cta: ep.cta ?? "Follow @between_pages for the next sharp idea.",
          description: ep.description ?? "",
          hashtags: [],
          takeaway: [],
          beats: parsedScript,
        }
      : parsedScript;

    const pageIndices = [...new Set(pkg.beats.map((b) => b.sourcePage))];
    const dbPages = await prisma.page.findMany({
      where: { uploadId: ep.uploadId, pageIndex: { in: pageIndices } },
    });

    const pageAssets = new Map<number, RealBookPageAsset>();
    const pageWords = new Map<number, string[]>();
    const copyAssets: Array<{ from: string; to: string }> = [];
    for (const p of dbPages) {
      const srcImg = p.derivedPath ?? p.filePath;
      const relName = `page-${p.pageIndex}.jpg`;
      copyAssets.push({ from: srcImg, to: relName });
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

    const rawWt = JSON.parse(ep.wordTimings!);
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
      const end =
        bw[bw.length - 1]?.end ?? ((bi + 1) * totalDuration) / pkg.beats.length;
      return {
        index: bi,
        text: b.voiceover,
        file: `b${bi}.wav`,
        start,
        end,
        speechStart: start,
        speechEnd: end,
      };
    });

    const audioOffset = 0.45;
    const parsedScenes = ep.scenePlan ? JSON.parse(ep.scenePlan) : undefined;
    const episodeSeed = `between-pages-v8:${spec.slug}`;

    const roles = planEpisodeBeatRoles({
      pkg,
      beats: beatTimed,
      words,
      totalDuration,
      model: spec.model,
      pageWords,
      pageAssets,
      scenes: parsedScenes,
      episodeSeed,
      bookTitle: ep.book.title,
      audioOffsetSec: audioOffset,
    });

    console.log(
      `[${i + 1}/${activeSamples.length}] Generating 4-Style Local GPU Visual Plates for "${pkg.title}" (refBeats=[${roles.bespokeTargetBeatIndices.join(",")}], bookBeats=[${roles.bookBeatIndices.join(",")}])...`,
    );

    const enrichedVisuals = await enrichBeatVisuals({
      pkg,
      beats: beatTimed,
      words,
      scenes: parsedScenes,
      audioOffsetSec: audioOffset,
      episodeSeed,
    });
    const fourStyleOut = await synthesizeFourStyleEpisodeVisuals({
      episodeId: spec.episodeId,
      pkg,
      targetBeatIndices: roles.bespokeTargetBeatIndices,
      styleRotationOffset: spec.styleOffset,
    });
    for (const n of fourStyleOut.notes) console.log(`  -> ${n}`);

    const comp = buildProMotionComposition({
      model: spec.model,
      theme: spec.theme,
      channelHandle: "@between_pages",
      scenes: parsedScenes,
      pkg,
      beats: beatTimed,
      words,
      totalDuration,
      audioOffsetSec: audioOffset,
      outroTailSec: 1.8,
      bookTitle: ep.book.title,
      author: ep.book.authorVerified ? ep.book.author : null,
      bookLink: ep.book.bookLink,
      pageWords,
      pageAssets,
      enrichedVisuals,
      fourStyleVisuals: fourStyleOut.beatVisuals,
      episodeSeed,
      music: true,
      sfx: true,
    });

    const workDir = path.join(process.cwd(), ".bookreel", "projects", spec.slug);
    await fs.rm(workDir, { recursive: true, force: true });
    await fs.mkdir(workDir, { recursive: true });

    const speechSpans = words.map((w) => ({ start: w.start, end: w.end }));
    const sfxPlan: Array<SelectiveLibrarySfxPlanItem & { transientWeight?: number }> =
      comp.sfxMoments.map((m) => {
        const match =
          sfxLib.find((s) => s.fileName === m.preferredFile) ??
          sfxLib.find((s) => s.roles.includes(m.role)) ??
          sfxLib[0];
        return {
          timeSec: m.timeSec,
          kind: m.kind,
          role: m.role,
          fileName: match.fileName,
          gainScale: m.gainScale ?? 1.0,
          sceneIndex: m.sceneIndex,
          modelId: spec.model,
          reason: `between-pages-v8:${spec.model}:${m.kind}`,
          transientWeight: m.transientWeight ?? 0,
        };
      });

    const sfxPcm = renderProMotionSfxBuffer({
      durationSec: comp.durationSec,
      plan: sfxPlan,
      library: sfxLib,
      speechSpans,
      audioOffsetSec: audioOffset,
    });
    const sfxWavPath = path.join(workDir, "sfx-src.wav");
    await fs.writeFile(sfxWavPath, toWav(sfxPcm));

    const musicWavPath = path.join(workDir, "music-src.wav");
    await fs.writeFile(musicWavPath, toWav(renderCinematicScore(comp.durationSec, MOODS[spec.mood])));

    await writeProject({
      dir: workDir,
      indexHtml: comp.html,
      audioSource: ep.audioPath!,
      musicSource: musicWavPath,
      sfxSource: sfxWavPath,
      assets: [...copyAssets, ...fourStyleOut.projectAssets],
    });

    const outMp4 = path.join(outRenderDir, `${spec.slug}.mp4`);
    console.log(
      `  -> Rendering ${spec.slug} (scenes=[${(comp.widgetSequence ?? []).join(", ")}])...`,
    );
    await renderProject(workDir, outMp4, "high", "local", 4);

    const artMp4 = path.join(artifactDir, `${spec.slug}.mp4`);
    await fs.copyFile(outMp4, artMp4);

    // Extract every single beat frame to artifactDir so all 4 styles + 3D book zooms can be inspected & embedded!
    const midOfBeat = (bi: number, frac = 0.64) => {
      const bt = beatTimed[bi];
      if (!bt) return 4;
      return audioOffset + bt.start + Math.max(0.4, (bt.end - bt.start) * frac);
    };
    const hookDur = beatTimed[0] ? Math.max(1, beatTimed[0].end - beatTimed[0].start) : 2;
    const hookTime = Math.min(1.8, audioOffset + hookDur * 0.62);

    for (let bi = 0; bi < beatTimed.length; bi++) {
      const t = bi === 0 ? hookTime : midOfBeat(bi, 0.66);
      await extractFrame(outMp4, t, path.join(artifactDir, `${spec.slug}_beat${bi}.jpg`));
    }
    await extractFrame(outMp4, Math.max(1, comp.durationSec - 0.65), path.join(artifactDir, `${spec.slug}_outro.jpg`));

    console.log(`  -> DONE: ${artMp4}`);
  }

  console.log("\nALL @between_pages V8 4-STYLE VIDEOS RENDERED!");
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
