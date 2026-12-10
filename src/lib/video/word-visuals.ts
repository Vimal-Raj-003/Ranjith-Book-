/**
 * Word-Exact Semantic Visual Enricher (`src/lib/video/word-visuals.ts`).
 *
 * Unifies ALL existing BookReel visual engines so every beat's on-screen motion graphics
 * directly illustrate the EXACT words spoken in that beat at the exact timestamps they are heard:
 *   1. `icons.ts`       — 5,166 neural-embedded Tabler outline SVG icons (`resolveIcon` / `findIcons`)
 *   2. `heroes.ts`      — 22 procedural Full-HD Three.js 3D WebGL heroes (`heroRanker` -> `cine-runtime.js`)
 *   3. `pro-stage.ts`   — 21 Apple VisionOS Glassmorphism & interactive creator rigs
 *   4. `vector-stage.ts`— 10 geometric draw-on SVG vector diagrams
 *   5. `scenes/types.ts`— AI Scene Director's grounded `Scene` plan (`comparison`, `steps`, `stat`, etc.)
 */
import type { ContentPackage } from "../content/schema";
import type { BeatAudio } from "../media/tts";
import type { TimedWord } from "../media/word-timing";
import { heroForTextSync, heroRanker, isHeroId, type HeroId } from "./scenes/heroes";
import { findIcons, iconPaths } from "./scenes/icons";
import type { ProModelKind } from "./scenes/pro-stage";
import type { Scene, SceneIcon } from "./scenes/types";
import { vectorKindForHero, type VectorDiagramKind } from "./scenes/vector-stage";

export interface EnrichedSpokenPhrase {
  /** Crisp 2–4 word phrase taken directly from THIS beat's spoken words. */
  label: string;
  /** Exact composition timestamp (including audioOffset) when this phrase is spoken. */
  atSec: number;
  /** Semantically matched drawable outline SVG icon from the 5,166 Tabler catalogue. */
  icon: SceneIcon | null;
}

export type BeatVisualArchetype =
  | "cine-3d-story"
  | "semantic-storyboard"
  | "semantic-contrast"
  | "pro-glass-rig"
  | "vector-kinetic-rig"
  | "semantic-metric";

export interface EnrichedBeatVisual {
  beatIndex: number;
  archetype: BeatVisualArchetype;
  /** Matched Three.js 3D WebGL hero (`cine-runtime.js`). */
  hero: HeroId;
  /** Matched VisionOS / creator interactive rig (`pro-stage.ts`). */
  proModel: ProModelKind;
  /** Matched geometric vector diagram (`vector-stage.ts`). */
  vectorKind: VectorDiagramKind;
  /** 2–3 word-synced phrases & neural-matched SVG icons drawn SOLELY from this beat's words. */
  phrases: EnrichedSpokenPhrase[];
  /** Present when this beat genuinely contrasts two ideas in its own text. */
  contrast?: {
    leftLabel: string;
    rightLabel: string;
    leftIcon: SceneIcon | null;
    rightIcon: SceneIcon | null;
    leftAtSec: number;
    rightAtSec: number;
    winnerSide: "left" | "right";
  };
}

const PHRASE_STOP = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by", "can", "could",
  "did", "do", "does", "even", "for", "from", "had", "has", "have", "he", "her", "here",
  "him", "his", "how", "i", "if", "in", "into", "is", "it", "its", "just", "like", "may",
  "might", "more", "most", "much", "must", "my", "no", "nor", "not", "now", "of", "on",
  "one", "only", "or", "other", "our", "out", "over", "own", "same", "she", "should", "so",
  "some", "such", "than", "that", "the", "their", "them", "then", "there", "these", "they",
  "this", "those", "through", "to", "too", "under", "up", "upon", "us", "very", "was", "we",
  "were", "what", "when", "where", "which", "while", "who", "whom", "why", "will", "with",
  "would", "yet", "you", "your", "also", "actually", "really", "simply", "often", "completely",
  "entirely", "almost", "nearly",
]);

/** Direct high-precision lexical boosts for concrete book/psychology concepts before neural embedding. */
const DIRECT_ICON_HINTS: ReadonlyArray<{ re: RegExp; query: string }> = [
  { re: /\b(voice|voices|speak|spoken|speech|aloud|pronounce|utter)\b/i, query: "microphone voice sound wave" },
  { re: /\b(hear|hearing|auditory|ear|listen|listening|sound|echo|echoes|melody|sing|music|clang)\b/i, query: "ear hearing sound wave" },
  { re: /\b(conversation|conversations|talk|talking|friend|acquaintance|question|questioning|ask)\b/i, query: "messages conversation chat bubbles" },
  { re: /\b(see|seeing|visual|vision|eye|eyes|gaze|sight|look|picture|image|imagery|watch|observe|observation)\b/i, query: "eye vision look view" },
  { re: /\b(color|colors|colored|vivid|vividly|bright|paint|hue|tint)\b/i, query: "palette colors paint brush" },
  { re: /\b(room|house|home|wall|door|window|peasant|furniture|space|spatial)\b/i, query: "home room interior layout" },
  { re: /\b(math|mathematical|calculate|calculator|calculation|multiply|numbers|digits|count|figure|figures)\b/i, query: "calculator math numbers" },
  { re: /\b(brain|mind|mental|head|thought|thoughts|think|thinking|neural|intellect|cognitive)\b/i, query: "brain mind thinking idea" },
  { re: /\b(memory|memories|remember|recall|forget|forgets|forgetting|memorize|memorizing|retention)\b/i, query: "brain bookmark memory spark" },
  { re: /\b(book|page|pages|read|reading|re-reading|notes|note|text|word|words|write|writing|passage)\b/i, query: "book open page notes" },
  { re: /\b(test|exam|study|cramming|school|student|practice|learn|learning|laboratory)\b/i, query: "school certificate checklist test" },
  { re: /\b(movement|movements|gesture|gestures|motor|hand|finger|body|physical|touch|walk)\b/i, query: "hand finger move gesture" },
  { re: /\b(object|objects|concrete|box|thing|items|material)\b/i, query: "cube box package object" },
  { re: /\b(time|clock|hour|hours|minute|second|fast|rapidly|speed|immediately|age|child|children|kids)\b/i, query: "clock time stopwatch hourglass" },
  { re: /\b(distract|interrupt|multitask|glitch|interfere|scatter|split|divided|fail|destroy|ruin|wrong)\b/i, query: "bolt alert arrows split" },
  { re: /\b(focus|attention|concentrate|intention|target|priority|sharp|lock)\b/i, query: "target focus crosshair bullseye" },
];

function cleanWord(w: string): string {
  return w.replace(/[^\p{L}\p{N}'-]/gu, "");
}

function titlePhrase(raw: string, maxWords = 4): string {
  const words = raw
    .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "Key Idea";

  // Trim leading/trailing weak stopwords so labels read like crisp motion-graphic titles
  while (words.length > 2 && PHRASE_STOP.has(words[0].toLowerCase())) words.shift();
  while (words.length > 2 && PHRASE_STOP.has(words[words.length - 1].toLowerCase())) words.pop();

  const picked = words.slice(0, maxWords);
  while (picked.length > 1 && PHRASE_STOP.has(picked[picked.length - 1].toLowerCase())) picked.pop();
  while (picked.length > 1 && PHRASE_STOP.has(picked[0].toLowerCase())) picked.shift();
  return picked
    .map((w, idx) => {
      const low = w.toLowerCase();
      if (idx > 0 && idx < picked.length - 1 && PHRASE_STOP.has(low) && low.length <= 3) {
        return low;
      }
      return w.charAt(0).toUpperCase() + w.slice(1);
    })
    .join(" ");
}

function semanticQueryForClause(clause: string, fallbackConcept?: string): string {
  for (const hint of DIRECT_ICON_HINTS) {
    if (hint.re.test(clause)) {
      return `${clause} ${hint.query}`;
    }
  }
  const contentWords = clause
    .split(/\s+/)
    .map(cleanWord)
    .filter((w) => w.length >= 3 && !PHRASE_STOP.has(w.toLowerCase()));
  if (contentWords.length > 0) {
    return contentWords.slice(0, 5).join(" ");
  }
  return fallbackConcept || clause;
}

function findPhraseTimestamp(
  phrase: string,
  beatWords: TimedWord[],
  beatStartSec: number,
  beatEndSec: number,
  audioOffset: number,
  fallbackFrac: number,
): number {
  const targets = phrase
    .split(/\s+/)
    .map((w) => cleanWord(w).toLowerCase())
    .filter((w) => w.length >= 4 && !PHRASE_STOP.has(w));

  for (const t of targets) {
    const hit = beatWords.find((bw) => {
      const cw = cleanWord(bw.word).toLowerCase();
      return cw === t || (cw.length >= 4 && (cw.startsWith(t.slice(0, 4)) || t.startsWith(cw.slice(0, 4))));
    });
    if (hit) {
      return Math.max(
        beatStartSec + 0.06,
        Math.min(beatEndSec - 0.35, +(audioOffset + hit.start).toFixed(3)),
      );
    }
  }
  return +(beatStartSec + 0.08 + (beatEndSec - beatStartSec - 0.4) * fallbackFrac).toFixed(3);
}

/**
 * Selects the best-matching Pro-Stage interactive rig (`pro-stage.ts` — 21 rigs!)
 * directly from the spoken meaning of THIS beat.
 */
function pickSemanticProRig(vo: string, hero: HeroId, usedRigs: Set<ProModelKind>, seed: number): ProModelKind {
  const rules: ReadonlyArray<{ kind: ProModelKind; re: RegExp; heroes?: HeroId[] }> = [
    { kind: "lab-apparatus", re: /\b(laboratory|experiment|binet|dodge|study|tested|subject|psycholog|research|trial)\b/i },
    { kind: "glass-prism-spectrum", re: /\b(color|colors|colored|vivid|light|eye|visual|sight|sense|senses|imagery)\b/i, heroes: ["spark"] },
    { kind: "glass-neural-synapse", re: /\b(brain|neural|mind|thought|memory|memories|recall|mental|associate|idea)\b/i, heroes: ["mind", "network"] },
    { kind: "glass-funnel-filter", re: /\b(filter|attention|focus|ignore|priority|select|narrow|noise|important)\b/i, heroes: ["focus"] },
    { kind: "glass-domino-chain", re: /\b(chain|interrupt|backfire|destroy|ruin|trigger|cascade|glitch|cause|effect)\b/i, heroes: ["chain", "storm"] },
    { kind: "glass-balance-scale", re: /\b(balance|weigh|compare|difference|equal|compromise|trade|advantage|disadvantage)\b/i, heroes: ["scales"] },
    { kind: "glass-hourglass-flow", re: /\b(time|hour|minute|second|wait|delay|age|evolve|duration|long|short)\b/i, heroes: ["hourglass", "clock"] },
    { kind: "glass-battery-drain", re: /\b(cramming|tired|exhaust|overload|fail|fails|weak|defect|lack|lacking|unable)\b/i, heroes: ["rest"] },
    { kind: "glass-iceberg-depth", re: /\b(hidden|unconscious|deep|beneath|fake|illusion|secret|internal|inner|silent)\b/i },
    { kind: "glass-step-staircase", re: /\b(step|practice|build|gradual|improve|progress|method|strategy|pivot)\b/i, heroes: ["staircase", "growth"] },
    { kind: "glass-vault-unlock", re: /\b(unlock|key|secret|protect|lock|rule|format|know|access)\b/i, heroes: ["wall"] },
    { kind: "glass-radar-sonar", re: /\b(observe|observation|search|spot|notice|detect|scan|room|environment)\b/i },
    { kind: "crowd-asymmetry", re: /\b(people|majority|children|kids|students|men|individuals|crowd|everyone|most)\b/i, heroes: ["dialogue"] },
    { kind: "glass-radial-gauge", re: /\b(fast|rapidly|speed|rate|efficiency|score|thousand|hundred|\d+)\b/i },
    { kind: "glass-orbit-gravity", re: /\b(orbit|system|cycle|habit|repeat|repeating|around|whole|type|types)\b/i, heroes: ["orbit", "loop"] },
    { kind: "glass-split-bars", re: /\b(more|less|faster|slower|better|worse|pure|mixed|two|both)\b/i },
  ];

  const candidates: Array<{ kind: ProModelKind; score: number }> = [];
  for (const r of rules) {
    if (usedRigs.has(r.kind)) continue;
    let score = 0;
    const hits = vo.match(new RegExp(r.re.source, "gi"));
    if (hits) score += hits.length * 3.2;
    if (r.heroes?.includes(hero)) score += 2.5;
    if (score > 0) candidates.push({ kind: r.kind, score });
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    const chosen = candidates[0].kind;
    usedRigs.add(chosen);
    return chosen;
  }

  const fallbacks: ProModelKind[] = [
    "glass-neural-synapse",
    "glass-funnel-filter",
    "lab-apparatus",
    "glass-prism-spectrum",
    "glass-iceberg-depth",
    "glass-step-staircase",
    "glass-radar-sonar",
    "glass-orbit-gravity",
  ];
  const avail = fallbacks.filter((f) => !usedRigs.has(f));
  const pick = (avail.length > 0 ? avail : fallbacks)[seed % (avail.length || fallbacks.length)];
  usedRigs.add(pick);
  return pick;
}

async function pickDistinctIcon(
  query: string,
  usedIcons: Set<string>,
): Promise<SceneIcon | null> {
  const matches = await findIcons(query, 8, { exclude: usedIcons, minScore: 0.22 });
  for (const m of matches) {
    const paths = await iconPaths(m.name);
    if (paths) {
      usedIcons.add(m.name);
      return {
        name: m.name,
        paths,
        query,
        score: Math.round(m.score * 1000) / 1000,
      };
    }
  }
  return null;
}

function detectSentenceContrast(
  vo: string,
  scene?: Scene,
): { left: string; right: string; winnerSide: "left" | "right" } | null {
  const inferWinner = (leftRaw: string, rightRaw: string, defaultWinner: "left" | "right"): "left" | "right" => {
    const negRe = /\b(ignore|ignored|ignores|fail|fails|failed|lost|never|blind|weak|last|miss|missed|misses|wrong|worse|drop|drops|lack|lacking|unable|without)\b/i;
    const posRe = /\b(priority|first|wins?|rules?|dominates?|immediately|stronger|faster|better|essential|paramount)\b/i;
    if (negRe.test(rightRaw) && !negRe.test(leftRaw)) return "left";
    if (negRe.test(leftRaw) && !negRe.test(rightRaw)) return "right";
    if (posRe.test(leftRaw) && !posRe.test(rightRaw)) return "left";
    return defaultWinner;
  };

  if (scene?.kind === "comparison" && scene.left && scene.right) {
    return {
      left: titlePhrase(scene.left, 3),
      right: titlePhrase(scene.right, 3),
      winnerSide: inferWinner(`${scene.left} ${vo.split(/\bbut\b/i)[0] ?? ""}`, `${scene.right} ${vo.split(/\bbut\b/i)[1] ?? ""}`, "right"),
    };
  }
  const patterns: Array<{ re: RegExp; defaultWinner: "left" | "right" }> = [
    { re: /\binstead of\s+([^,.;—–]+),\s*(?:they|we|you|it|he|she)?\s*([^,.;—–]+)/i, defaultWinner: "right" },
    { re: /\brather than\s+([^,.;—–]+),\s*([^,.;—–]+)/i, defaultWinner: "right" },
    { re: /\bnot\s+(?:to\s+|by\s+)?([^,.;—–]{4,34}?)\s+but\s+(?:to\s+|by\s+|primarily\s+to\s+)?([^,.;—–]{4,36})/i, defaultWinner: "right" },
    { re: /\b([^,.;—–]{4,36}?)\.\s*but\s+([^,.;—–]{4,36})/i, defaultWinner: "left" },
    { re: /\b([^,.;—–]{4,32}?)\s+(?:versus|vs\.?|beats?)\s+([^,.;—–]{4,32})/i, defaultWinner: "left" },
    { re: /\bwhile\s+([^,.;—–]{5,34}),\s*([^,.;—–]{5,34})/i, defaultWinner: "right" },
  ];
  for (const { re, defaultWinner } of patterns) {
    const m = re.exec(vo);
    if (m && m[1] && m[2]) {
      const l = titlePhrase(m[1], 3);
      const r = titlePhrase(m[2], 3);
      if (l.toLowerCase() !== r.toLowerCase() && l.length >= 3 && r.length >= 3) {
        return { left: l, right: r, winnerSide: inferWinner(m[1], m[2], defaultWinner) };
      }
    }
  }
  return null;
}

/**
 * Enriches every beat in an episode with 100% word-grounded semantic SVG icons (from 5,166 Tabler icons),
 * Three.js 3D WebGL procedural heroes (`cine-runtime.js`), VisionOS Glassmorphism Pro-Stage rigs (`pro-stage.ts`),
 * and Vector diagrams (`vector-stage.ts`).
 */
export async function enrichBeatVisuals(opts: {
  pkg: ContentPackage;
  beats: BeatAudio[];
  words: TimedWord[];
  scenes?: Scene[];
  audioOffsetSec?: number;
  episodeSeed?: string;
}): Promise<Map<number, EnrichedBeatVisual>> {
  const audioOffset = opts.audioOffsetSec ?? 0.45;
  const ranker = await heroRanker();
  const usedIcons = new Set<string>();
  const usedHeroes = new Set<HeroId>();
  const usedRigs = new Set<ProModelKind>();
  const usedArchetypes: BeatVisualArchetype[] = [];
  const out = new Map<number, EnrichedBeatVisual>();

  const totalDuration =
    opts.beats[opts.beats.length - 1]?.end ??
    (opts.words.length > 0 ? opts.words[opts.words.length - 1].end : 30);

  for (let idx = 0; idx < opts.pkg.beats.length; idx++) {
    const beat = opts.pkg.beats[idx];
    const vo = beat.voiceover.replace(/\s+/g, " ").trim();
    const beatWords = opts.words.filter((w) => w.beatIndex === idx);
    const prevEnd =
      idx === 0
        ? 0
        : +(audioOffset + (opts.beats[idx - 1]?.end ?? (idx * totalDuration) / opts.pkg.beats.length)).toFixed(3);
    const curEnd =
      idx === opts.pkg.beats.length - 1
        ? +(audioOffset + totalDuration).toFixed(3)
        : +(audioOffset + (opts.beats[idx]?.end ?? ((idx + 1) * totalDuration) / opts.pkg.beats.length)).toFixed(3);
    const startSec = prevEnd;
    const endSec = Math.max(prevEnd + 1.2, curEnd);

    const matchingScene = (opts.scenes ?? []).find((s) => s.beatIndex === idx);

    // 1. Resolve semantic 3D WebGL Hero (`cine-runtime.js` — 22 Three.js 3D models!)
    let hero: HeroId;
    if (matchingScene?.cine?.hero && isHeroId(matchingScene.cine.hero) && !usedHeroes.has(matchingScene.cine.hero)) {
      hero = matchingScene.cine.hero;
    } else {
      const ranked = await ranker.pick(`${beat.onScreen}. ${vo}`).catch(() => heroForTextSync(vo));
      hero = !usedHeroes.has(ranked) && ranked !== "orb" ? ranked : heroForTextSync(`${vo} ${beat.onScreen}`);
      if (usedHeroes.has(hero)) {
        const altPool: HeroId[] = [
          "mind", "bookletters", "dialogue", "focus", "spark", "scales",
          "clock", "hourglass", "path", "orbit", "staircase", "growth", "pulse", "network",
        ];
        hero = altPool.find((h) => !usedHeroes.has(h)) ?? hero;
      }
    }
    usedHeroes.add(hero);

    // 2. Split THIS beat's spoken voiceover into 2–3 real spoken clauses (NEVER borrowing from other beats!)
    const rawClauses = vo
      .split(/[,.;:—–!?]+|\b(?:while|whereas|because|instead|although|when|until)\b/gi)
      .map((c) => c.replace(/\s+/g, " ").trim())
      .filter((c) => c.split(/\s+/).length >= 2);

    const clauseTexts: string[] = [];
    if (matchingScene?.items && matchingScene.items.length >= 2) {
      clauseTexts.push(...matchingScene.items.slice(0, 3));
    } else if (matchingScene?.steps && matchingScene.steps.length >= 2) {
      clauseTexts.push(...matchingScene.steps.slice(0, 3));
    } else if (rawClauses.length >= 3) {
      clauseTexts.push(...rawClauses.slice(0, 3));
    } else {
      const wordsArr = vo.split(/\s+/).filter(Boolean);
      if (wordsArr.length >= 9) {
        const third = Math.ceil(wordsArr.length / 3);
        clauseTexts.push(
          wordsArr.slice(0, third).join(" "),
          wordsArr.slice(third, third * 2).join(" "),
          wordsArr.slice(third * 2).join(" "),
        );
      } else if (rawClauses.length === 2) {
        clauseTexts.push(...rawClauses);
      } else {
        const half = Math.max(2, Math.ceil(wordsArr.length / 2));
        clauseTexts.push(wordsArr.slice(0, half).join(" "));
        if (wordsArr.length > half + 1) {
          clauseTexts.push(wordsArr.slice(half).join(" "));
        }
      }
    }

    const phrases: EnrichedSpokenPhrase[] = [];
    for (let ci = 0; ci < Math.min(3, clauseTexts.length); ci++) {
      const rawClause = clauseTexts[ci];
      const label = titlePhrase(rawClause, 4);
      const atSec = findPhraseTimestamp(
        rawClause,
        beatWords,
        startSec,
        endSec,
        audioOffset,
        ci / Math.max(1, Math.min(3, clauseTexts.length)),
      );
      const query = semanticQueryForClause(rawClause, matchingScene?.concept || beat.onScreen);
      const icon = await pickDistinctIcon(query, usedIcons);
      phrases.push({ label, atSec, icon });
    }

    // Ensure monotonically increasing timestamps across the beat's phrases
    for (let pi = 1; pi < phrases.length; pi++) {
      if (phrases[pi].atSec <= phrases[pi - 1].atSec + 0.22) {
        phrases[pi].atSec = Math.min(endSec - 0.28, +(phrases[pi - 1].atSec + 0.36).toFixed(3));
      }
    }

    // 3. Detect genuine intra-sentence contrast (Left vs Right with dedicated semantic SVG icons!)
    const contrastRaw = detectSentenceContrast(vo, matchingScene);
    let contrast: EnrichedBeatVisual["contrast"];
    if (contrastRaw) {
      const leftIcon = await pickDistinctIcon(semanticQueryForClause(contrastRaw.left), usedIcons);
      const rightIcon = await pickDistinctIcon(semanticQueryForClause(contrastRaw.right), usedIcons);
      const leftAtSec = findPhraseTimestamp(contrastRaw.left, beatWords, startSec, endSec, audioOffset, 0.12);
      const rightAtSec = Math.max(
        leftAtSec + 0.38,
        findPhraseTimestamp(contrastRaw.right, beatWords, startSec, endSec, audioOffset, 0.52),
      );
      contrast = {
        leftLabel: contrastRaw.left,
        rightLabel: contrastRaw.right,
        leftIcon,
        rightIcon,
        leftAtSec,
        rightAtSec: Math.min(endSec - 0.3, rightAtSec),
        winnerSide: contrastRaw.winnerSide,
      };
    }

    // 4. Pick matched Pro-Stage Glassmorphism rig & Vector diagram
    const proModel = pickSemanticProRig(`${vo} ${beat.onScreen}`, hero, usedRigs, idx * 7 + vo.length);
    const vectorKind = vectorKindForHero(hero, vo);

    // 5. Choose diverse multi-engine visual archetype that best fits THIS beat's words
    //    while ensuring consecutive non-book beats never repeat the same visual engine!
    const prevArch = usedArchetypes[usedArchetypes.length - 1];
    const hasNumber = /\b(\d+|thousand|hundred|fifty|twenty|dozen|percent|%)\b/i.test(vo);
    const hasIcons = phrases.filter((p) => p.icon !== null).length >= 2;

    let archetype: BeatVisualArchetype;
    if (contrast && prevArch !== "semantic-contrast") {
      archetype = "semantic-contrast";
    } else if (hasNumber && prevArch !== "semantic-metric") {
      archetype = "semantic-metric";
    } else {
      const seedBias = (opts.episodeSeed ?? opts.pkg.title)
        .split("")
        .reduce((acc: number, ch: string) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
      const engineOrder: BeatVisualArchetype[] = [
        "cine-3d-story",
        "semantic-storyboard",
        "pro-glass-rig",
        "vector-kinetic-rig",
      ];
      const rotated = engineOrder.map(
        (_, k) => engineOrder[(k + seedBias + usedArchetypes.length) % engineOrder.length],
      );
      const canUse = (cand: BeatVisualArchetype) => {
        if (cand === prevArch) return false;
        if (cand === "cine-3d-story" && hero === "orb") return false;
        if (cand === "semantic-storyboard" && !hasIcons) return false;
        return true;
      };
      archetype =
        rotated.find((c) => canUse(c) && !usedArchetypes.includes(c)) ??
        rotated.find((c) => canUse(c)) ??
        "pro-glass-rig";
    }

    usedArchetypes.push(archetype);
    out.set(idx, {
      beatIndex: idx,
      archetype,
      hero,
      proModel,
      vectorKind,
      phrases,
      contrast,
    });
  }

  return out;
}
