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
  type RealBookPageAsset,
} from "../src/lib/video/kinetic-100-engine";
import type { ContentPackage } from "../src/lib/content/schema";
import type { TimedWord } from "../src/lib/media/word-timing";

const EPISODE_ID = "cmww1lp0o00xwn6lg0f1pzr53";
const SLUG = "v4_master_01_mental_math";
const ARTIFACT_DIR =
  process.env.ARTIFACT_DIR ??
  "C:/Users/jillj/.gemini/antigravity/brain/de76dd13-7b7c-4b0a-8415-0abafe08670a";

async function main() {
  const sfxLib = await loadProjectSfxLibrary();
  const ep = await prisma.episode.findUniqueOrThrow({
    where: { id: EPISODE_ID },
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
  const projectCopyAssets: Array<{ from: string; to: string }> = [];
  for (const p of dbPages) {
    const srcImg = p.derivedPath ?? p.filePath;
    const relName = `page-${p.pageIndex}.jpg`;
    projectCopyAssets.push({ from: srcImg, to: relName });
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
      words: rawAlign.map((a) => ({
        word: String(a.word ?? a.text ?? ""),
        box: a.box,
      })),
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
    paletteId: "dark-pro-glass",
    pkg,
    words,
    totalDuration: ep.durationSec!,
    audioOffsetSec,
    outroTailSec: 1.6,
    bookTitle: ep.book.title,
    author: ep.book.authorVerified ? ep.book.author : null,
    bookLink: ep.book.bookLink,
    pageAssets,
    beatOverrides: {
      0: { layout: "kinetic-hook-typo", badge: "PURE MENTAL MATH" },
      1: { layout: "real-book-highlight" },
      2: { layout: "open-wave-rings", badge: "SUBJECT 01 · AUDITORY SOUND CHANNEL" },
      3: {
        layout: "glass-bento-vs",
        leftTitle: "Auditory Prodigy",
        leftSub: "Spoken Digits",
        rightTitle: "Visual Prodigy",
        rightSub: "Mental Pictures",
      },
      4: {
        layout: "diamond-roadmap",
        nodes: [
          { code: "01", title: "Auditory Sense", sub: "Hearing spoken digits" },
          { code: "02", title: "Visual Sense", sub: "Seeing figures mentally" },
          { code: "03 ✓", title: "Same Peak", sub: "Identical math mastery" },
        ],
      },
      5: { layout: "glass-cta-signoff" },
    },
    music: true,
    sfx: true,
    episodeSeed: SLUG,
  });

  const workDir = path.join(process.cwd(), ".bookreel", "projects", SLUG);
  await fs.rm(workDir, { recursive: true, force: true });
  await fs.mkdir(workDir, { recursive: true });

  const musicPath = path.join(workDir, "music-src.wav");
  await fs.writeFile(musicPath, toWav(renderCinematicScore(comp.durationSec, MOODS.spotlight)));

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
    assets: projectCopyAssets,
  });

  const outRenderDir = path.join(process.cwd(), ".bookreel", "renders", "kinetic-100-samples");
  await fs.mkdir(outRenderDir, { recursive: true });
  const outMp4 = path.join(outRenderDir, `${SLUG}.mp4`);

  console.log(
    `Rendering ${SLUG} (${comp.shots.length} full-sentence shots, layouts=[${comp.shots.map((s) => s.layout).join(", ")}], ${comp.sfxEvents.length} SFX cues)...`,
  );
  await renderProject(workDir, outMp4, "high", "local", 8);

  const artifactMp4 = path.join(ARTIFACT_DIR, `${SLUG}.mp4`);
  await fs.copyFile(outMp4, artifactMp4);
  console.log(`DONE -> ${artifactMp4}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
