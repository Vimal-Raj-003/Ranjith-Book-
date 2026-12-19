import test from "node:test";
import assert from "node:assert/strict";
import {
  ALL_HIGHTECH_MODULES,
  buildDeterministicBeatSpec,
  planHighTechEpisodeScenes,
  renderHighTechPureCodeScene,
  type HighTechRuntimeCmd,
} from "../src/lib/video/hightech-scene-engine";
import { buildProMotionComposition } from "../src/lib/video/pro-motion-engine";
import { chooseAutoReelModel } from "../src/lib/video/reel-models";
import { alignBeatRangesToSource } from "../src/lib/content/quoted-ranges";
import type { ContentPackage } from "../src/lib/content/schema";

const SAMPLE_PKG: ContentPackage = {
  ideaKey: "habit-counter-pathway",
  title: "Why You Never Really Break a Habit",
  hook: "You are trying to break your bad habits the wrong way.",
  beats: [
    {
      id: "hook",
      sourcePage: 0,
      startWord: 0,
      endWord: 14,
      voiceover: "You are trying to break your bad habits the wrong way, and here is why it fails.",
      onScreen: "Wrong Habit Strategy",
    },
    {
      id: "b1",
      sourcePage: 0,
      startWord: 15,
      endWord: 34,
      voiceover: "You cannot simply erase an old habit because the neural pathway stays wired inside your brain.",
      onScreen: "Neural Pathway Stays",
    },
    {
      id: "b2",
      sourcePage: 0,
      startWord: 35,
      endWord: 56,
      voiceover: "Quitting without a replacement leaves an empty mental void that pulls you straight back into routine.",
      onScreen: "Empty Void Pullback",
    },
    {
      id: "b3",
      sourcePage: 0,
      startWord: 57,
      endWord: 78,
      voiceover: "Instead, form an active counter habit that gives your brain equal advantage and a clear outlet.",
      onScreen: "Form Counter Habit",
    },
    {
      id: "b4",
      sourcePage: 0,
      startWord: 79,
      endWord: 98,
      voiceover: "Listen to your inner voice trigger and switch immediately into the new physical action.",
      onScreen: "Trigger To New Action",
    },
    {
      id: "b5",
      sourcePage: 0,
      startWord: 99,
      endWord: 112,
      voiceover: "Save this before your next habit reset and follow BookReel for daily insights.",
      onScreen: "Save For Later",
    },
  ],
  description: "Why counter habits beat willpower.",
  takeaway: ["Replace old habits with an active counter habit."],
  hashtags: ["#habits", "#psychology"],
  cta: "Follow @between_pages for the next page.",
};

test("all 12 High-Tech Pure-Code scene modules render crisp vector/glass HTML and GSAP commands without external images", () => {
  const dummyPalette = {
    id: "obsidian-glass",
    bg: "#060B19",
    bgCss: "#060B19",
    patternKind: "cyber-grid" as const,
    ink: "#F8FAFC",
    subInk: "#94A3B8",
    mutedInk: "#64748B",
    cardBg: "rgba(15, 27, 56, 0.78)",
    cardBorder: "rgba(56, 189, 248, 0.38)",
    cardShadow: "0 28px 70px rgba(0, 0, 0, 0.58)",
    surface2: "rgba(24, 42, 84, 0.72)",
    border2: "rgba(96, 165, 250, 0.26)",
    acc: "#38BDF8",
    acc2: "#A855F7",
    accSoft: "rgba(56, 189, 248, 0.18)",
    onAcc: "#041024",
    hlFill: "#38BDF8",
    hlStroke: "#0284C7",
    dark: true,
  };

  for (let i = 0; i < ALL_HIGHTECH_MODULES.length; i++) {
    const mod = ALL_HIGHTECH_MODULES[i];
    const spec = buildDeterministicBeatSpec(
      1,
      "Instead of erasing an old habit, build an active counter habit outlet.",
      "Counter Habit Route",
      mod,
    );
    const cmds: HighTechRuntimeCmd[] = [];
    let n = 1;
    const html = renderHighTechPureCodeScene({
      spec,
      pal: dummyPalette,
      startSec: 4,
      endSec: 9,
      midSec: 6.5,
      topPillHtml: "<div>@between_pages</div>",
      bottomLiveTypeHtml: "<div>caption</div>",
      uid: (p) => `${p}_${i}_${n++}`,
      pushCmd: (c) => cmds.push(c),
    });

    assert.ok(html.length > 400, `module ${mod} produced rich HTML`);
    assert.equal(/<img\b/i.test(html), false, `module ${mod} uses 100% pure code with zero blurry <img> plates`);
    assert.ok(cmds.length >= 3, `module ${mod} registered seek-safe GSAP animation commands`);
  }
});

test("planHighTechEpisodeScenes assigns distinct scene-matched modules across every target beat", async () => {
  const { scenes } = await planHighTechEpisodeScenes({
    episodeId: "ep-habit-test",
    pkg: SAMPLE_PKG,
    targetBeatIndices: [1, 2, 3, 4],
    skipLlm: true,
  });

  assert.equal(scenes.size, 4);
  const chosenModules = [...scenes.values()].map((s) => s.module);
  assert.equal(new Set(chosenModules).size, 4, `expected 4 distinct modules, got ${chosenModules.join(", ")}`);
});

test("Zero-Repeat rotation produces 5 distinct ReelModels AND 5 distinct ThemeWorld palettes across 5 consecutive episodes of the same book", () => {
  const usedModels: string[] = [];
  const usedThemes: string[] = [];

  const beatsAudio = SAMPLE_PKG.beats.map((b, idx) => ({
    index: idx,
    id: b.id,
    text: b.voiceover,
    file: `b${idx}.wav`,
    duration: 5,
    start: idx * 5,
    end: (idx + 1) * 5,
    speechStart: idx * 5 + 0.05,
    speechEnd: (idx + 1) * 5 - 0.1,
  }));

  for (let epIdx = 0; epIdx < 5; epIdx++) {
    const model = chooseAutoReelModel(`${SAMPLE_PKG.title} ep-${epIdx}`, usedModels, epIdx);
    const out = buildProMotionComposition({
      model,
      theme: "auto",
      excludeThemes: usedThemes,
      pkg: SAMPLE_PKG,
      beats: beatsAudio,
      words: [],
      totalDuration: 30,
      bookTitle: "The Psychology of Habit",
      author: null,
      bookLink: null,
      episodeSeed: `ep-${epIdx}::${model}`,
      music: false,
      sfx: false,
    });

    assert.equal(usedModels.includes(model), false, `episode ${epIdx} repeated model ${model}`);
    assert.ok(out.resolvedTheme, "resolvedTheme must be set");
    assert.equal(usedThemes.includes(out.resolvedTheme!), false, `episode ${epIdx} repeated theme ${out.resolvedTheme}`);

    usedModels.push(model);
    usedThemes.push(out.resolvedTheme!);
  }

  assert.equal(new Set(usedModels).size, 5);
  assert.equal(new Set(usedThemes).size, 5);
});

test("alignBeatRangesToSource extends dangling mid-clause conjunction endWords ('...is made necessary because') to sentence end", () => {
  const words = (
    "Old habits persist stubbornly. " +
    "The substitution of a counter habit is made necessary because quitting without a replacement leaves an empty neural void in daily life. " +
    "Practice locks the new pathway."
  ).split(" ");

  // "The" is index 4, "because" is index 13, "life." is index 25
  assert.equal(words[4], "The");
  assert.equal(words[13], "because");
  assert.equal(words[25], "life.");

  const repaired = alignBeatRangesToSource(
    [
      {
        id: "b1",
        sourcePage: 0,
        startWord: 0,
        endWord: 3,
        voiceover: "Old habits persist stubbornly.",
        onScreen: "Persist",
      },
      {
        id: "b2",
        sourcePage: 0,
        startWord: 4,
        endWord: 13, // truncated right on "because"!
        voiceover: "Quitting without a replacement leaves an empty void, so a counter habit is required.",
        onScreen: "Counter Habit",
      },
      {
        id: "b3",
        sourcePage: 0,
        startWord: 26,
        endWord: 30,
        voiceover: "Practice locks the new pathway.",
        onScreen: "Practice",
      },
    ],
    [{ pageIndex: 0, chapterHeading: null, words }],
  );

  assert.equal(repaired.beats[1].startWord, 4);
  assert.equal(repaired.beats[1].endWord, 25);
});
