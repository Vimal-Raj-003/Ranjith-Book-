/**
 * Renders 5 verification videos — one for each of the 5 user-approved models
 * (`kinetic-emerald`, `kinetic-cobalt`, `kinetic-coral`, `kinetic-violet`, `kinetic-obsidian`)
 * directly through `buildProMotionComposition` + `renderProMotionSfxBuffer` + real `Page`
 * OCR scans (`VERIFIED ARCHIVAL SCAN`, `STAGE 01..LOCKED ✓`, `SPECTRUM SLIDER`).
 */
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "../src/lib/db";
import { renderCinematicScore } from "../src/lib/media/cinematic-score";
import { MOODS } from "../src/lib/media/moods";
import { toWav } from "../src/lib/media/music-synth";
import { loadProjectSfxLibrary, type SelectiveLibrarySfxPlanItem } from "../src/lib/media/sfx-library";
import { renderProMotionSfxBuffer } from "../src/lib/media/sfx-synth";
import type { BeatAudio } from "../src/lib/media/tts";
import type { TimedWord } from "../src/lib/media/word-timing";
import type { ContentPackage } from "../src/lib/content/schema";
import type { RealBookPageAsset } from "../src/lib/video/kinetic-100-engine";
import { buildProMotionComposition } from "../src/lib/video/pro-motion-engine";
import type { ReelModelId } from "../src/lib/video/reel-models";
import { renderProject, writeProject } from "../src/lib/video/render";

const SAMPLES: ReadonlyArray<{
  slug: string;
  episodeId: string;
  model: ReelModelId;
  mood: "spotlight" | "blueprint" | "editorial" | "vista" | "terminal";
}> = [
  {
    slug: "final_01_kinetic_emerald_mental_math",
    episodeId: "cmww1lp0o00xwn6lg0f1pzr53",
    model: "kinetic-emerald",
    mood: "spotlight",
  },
  {
    slug: "final_02_kinetic_cobalt_brain_glitch",
    episodeId: "cmww1lr9b00yqn6lgk3h22h7f",
    model: "kinetic-cobalt",
    mood: "blueprint",
  },
  {
    slug: "final_03_kinetic_coral_bright_colors",
    episodeId: "cmww1lr4l00yon6lgczsyxzjd",
    model: "kinetic-coral",
    mood: "editorial",
  },
  {
    slug: "final_04_kinetic_violet_multitasking",
    episodeId: "cmww1lqtp00ykn6lg3x9bupd7",
    model: "kinetic-violet",
    mood: "vista",
  },
  {
    slug: "final_05_kinetic_obsidian_inner_voice",
    episodeId: "cmww1lp5m00xyn6lgqtzr7rhc",
    model: "kinetic-obsidian",
    mood: "terminal",
  },
];

async function main() {
  const sfxLib = await loadProjectSfxLibrary();
  const artifactDir =
    process.env.ARTIFACT_DIR ??
    "C:/Users/jillj/.gemini/antigravity/brain/de76dd13-7b7c-4b0a-8415-0abafe08670a";
  const outRenderDir = path.join(process.cwd(), ".bookreel", "renders", "approved-5-models");
  await fs.mkdir(outRenderDir, { recursive: true });

  const filterArg = process.argv[2]?.trim() ?? "";
  const active = filterArg
    ? SAMPLES.filter((s) => s.slug.includes(filterArg) || s.model === filterArg)
    : SAMPLES;

  for (let i = 0; i < active.length; i++) {
    const spec = active[i];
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
        duration: Math.max(0.5, end - start),
        speechStart: start,
        speechEnd: end,
      };
    });

    const comp = buildProMotionComposition({
      model: spec.model,
      pkg,
      beats: beatTimed,
      words,
      totalDuration,
      audioOffsetSec: 0.45,
      outroTailSec: 1.8,
      bookTitle: ep.book.title,
      author: ep.book.authorVerified ? ep.book.author : null,
      bookLink: ep.book.bookLink,
      pageWords,
      pageAssets,
      episodeSeed: `approved5:${spec.slug}`,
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
          gainScale: m.gainScale ?? 1.85,
          sceneIndex: m.sceneIndex,
          modelId: spec.model,
          reason: `approved5:${spec.model}:${m.kind}`,
          transientWeight: m.transientWeight ?? 0.9,
        };
      });

    const sfxPcm = renderProMotionSfxBuffer({
      durationSec: comp.durationSec,
      plan: sfxPlan,
      library: sfxLib,
      speechSpans,
      audioOffsetSec: 0.45,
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
      assets: copyAssets,
    });

    const outMp4 = path.join(outRenderDir, `${spec.slug}.mp4`);
    console.log(
      `[${i + 1}/${active.length}] Rendering ${spec.slug} (model=${spec.model}, widgets=[${(comp.widgetSequence ?? []).join(", ")}], ${sfxPlan.length} SFX)...`,
    );
    await renderProject(workDir, outMp4, "high", "local", 8);

    const artMp4 = path.join(artifactDir, `${spec.slug}.mp4`);
    await fs.copyFile(outMp4, artMp4);
    console.log(`  -> DONE: ${outMp4} (copied to ${artMp4})`);
  }

  console.log("\nALL 5 APPROVED MODELS RENDERED!");
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  process.exit(1);
});
