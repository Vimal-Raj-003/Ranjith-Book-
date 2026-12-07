/**
 * Renders the remaining 4 V4 Master Showcase Videos (`v4_master_02..05.mp4`) using the
 * exact automatic V4 Master 12-Layout Multi-Reference Engine wired into `src/lib/pipeline.ts`
 * (with real scanned book page assets + OCR word highlights + 4 distinct studio worlds),
 * alongside the already-approved `v4_master_01_mental_math.mp4`!
 */
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { renderCinematicScore } from "../src/lib/media/cinematic-score";
import { MOODS } from "../src/lib/media/moods";
import { toWav } from "../src/lib/media/music-synth";
import { loadProjectSfxLibrary } from "../src/lib/media/sfx-library";
import { renderProject, writeProject } from "../src/lib/video/render";
import {
  buildKinetic100Composition,
  renderKinetic100SfxBuffer,
  type KineticPaletteId,
  type RealBookPageAsset,
} from "../src/lib/video/kinetic-100-engine";
import type { ContentPackage } from "../src/lib/content/schema";
import type { TimedWord } from "../src/lib/media/word-timing";

const SAMPLES: ReadonlyArray<{
  slug: string;
  episodeId: string;
  palette: KineticPaletteId;
  mood: "spotlight" | "blueprint" | "editorial" | "vista" | "terminal";
}> = [
  {
    slug: "v4_master_02_inner_voice_emerald_glass",
    episodeId: "cmww1lp5m00xyn6lgqtzr7rhc",
    palette: "emerald-amber-pro",
    mood: "blueprint",
  },
  {
    slug: "v4_master_03_bright_colors_vox_editorial",
    episodeId: "cmww1lr4l00yon6lgczsyxzjd",
    palette: "vox-editorial-paper",
    mood: "editorial",
  },
  {
    slug: "v4_master_04_multitasking_amber_spotlight",
    episodeId: "cmww1lqtp00ykn6lg3x9bupd7",
    palette: "cinema-amber-spotlight",
    mood: "vista",
  },
  {
    slug: "v4_master_05_brain_glitch_clean_studio",
    episodeId: "cmww1lr9b00yqn6lgk3h22h7f",
    palette: "clean-v1-studio",
    mood: "terminal",
  },
];

async function main() {
  const sfxLib = await loadProjectSfxLibrary();
  const globalUsedFrames = new Set<number>();
  const artifactDir =
    process.env.ARTIFACT_DIR ??
    "C:/Users/jillj/.gemini/antigravity/brain/de76dd13-7b7c-4b0a-8415-0abafe08670a";
  const outRenderDir = path.join(process.cwd(), ".bookreel", "renders", "kinetic-100-samples");
  await fs.mkdir(outRenderDir, { recursive: true });

  const filterArg = process.argv[2]?.trim() ?? "";
  const activeSamples = filterArg
    ? SAMPLES.filter((s) => s.slug.includes(filterArg) || s.episodeId === filterArg)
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
          title: ep.title ?? "BookReel",
          hook: ep.hook ?? "",
          cta: ep.cta ?? "Follow BookReel for the next sharp idea.",
          description: ep.description ?? "",
          hashtags: [],
          takeaway: [],
          beats: parsedScript,
        }
      : parsedScript;

    const pageIndices = [...new Set(pkg.beats.map((b) => b.sourcePage))];
    const dbPages = await prisma.page.findMany({
      where: { uploadId: ep.uploadId ?? undefined, pageIndex: { in: pageIndices } },
    });

    const pageAssets = new Map<number, RealBookPageAsset>();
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

    const audioOffsetSec = 0.45;
    const comp = buildKinetic100Composition({
      paletteId: spec.palette,
      pkg,
      words,
      totalDuration: ep.durationSec!,
      audioOffsetSec,
      outroTailSec: 1.6,
      bookTitle: ep.book.title,
      author: ep.book.authorVerified ? ep.book.author : null,
      bookLink: ep.book.bookLink,
      pageAssets,
      music: true,
      sfx: true,
      globalUsedFrames,
      episodeSeed: `${spec.slug}::${i}`,
    });

    const workDir = path.join(process.cwd(), ".bookreel", "projects", spec.slug);
    await fs.rm(workDir, { recursive: true, force: true });
    await fs.mkdir(workDir, { recursive: true });

    const musicPath = path.join(workDir, "music-src.wav");
    await fs.writeFile(musicPath, toWav(renderCinematicScore(comp.durationSec, MOODS[spec.mood])));

    const sfxPath = path.join(workDir, "sfx-src.wav");
    await fs.writeFile(
      sfxPath,
      toWav(
        renderKinetic100SfxBuffer({
          durationSec: comp.durationSec,
          events: comp.sfxEvents,
          library: sfxLib,
          speechSpans: words.map((w) => ({ start: w.start, end: w.end })),
          audioOffsetSec,
        }),
      ),
    );

    await writeProject({
      dir: workDir,
      indexHtml: comp.html,
      audioSource: ep.audioPath!,
      musicSource: musicPath,
      sfxSource: sfxPath,
      assets: copyAssets,
    });

    const outMp4 = path.join(outRenderDir, `${spec.slug}.mp4`);
    console.log(
      `[${i + 1}/4] Rendering ${spec.slug} (${comp.shots.length} shots, layouts=[${comp.shots.map((s) => s.layout).join(", ")}], ${comp.sfxEvents.length} SFX cues)...`,
    );
    await renderProject(workDir, outMp4, "high", "local", 8);

    if (artifactDir) {
      const artifactMp4 = path.join(artifactDir, `${spec.slug}.mp4`);
      await fs.copyFile(outMp4, artifactMp4);
      console.log(`  -> DONE: ${outMp4} (copied to ${artifactMp4})`);
    }
  }

  console.log(`\nALL 4 REMAINING V4 MASTER VIDEOS RENDERED!`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
