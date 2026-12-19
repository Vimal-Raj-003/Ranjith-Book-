/**
 * 5-Model Editorial Cinema Thumbnail Renderer (`kinetic-poster.ts`).
 *
 * Crafts scroll-stopping YouTube Shorts / Instagram Reels (9:16) and YouTube
 * Landscape (16:9) book-reel covers across 5 rich, dark-room editorial studio
 * palettes (`kinetic-emerald`, `kinetic-cobalt`, `kinetic-coral`,
 * `kinetic-violet`, `kinetic-obsidian`):
 *
 *   - `quote` : Macro Spotlight Book Passage (6–7 readable printed lines via
 *               `computeCrop` + glowing multiply highlighter stroke + dramatic
 *               vignette) seamlessly flowing into a giant editorial headline.
 *   - `bold`  : Pure Giant Typography Feed Dominator — massive left-aligned
 *               poster headline + italic serif hook pull-quote over a subtly
 *               textured cinema backdrop (100% legible in tiny 3-up Reels grids).
 *   - `split` : Editorial Magazine Cover — bold headline stage paired with a
 *               tactile tilted cream archival book-excerpt card under studio shadow.
 *
 * Zero SaaS pill widgets, zero microscopic full-page scans, zero clipped descenders.
 */
import type { AspectSpec, Variant } from "./types";
import { computeCrop, type Box, type Photo, type ThumbCopy } from "./render";
import { clean, escapeHtml, stripEmoji } from "./text";
import { normalizeReelModel, type ReelModelId } from "../video/reel-models";

interface KineticThumbPalette {
  id: ReelModelId;
  bgDeep: string;
  bgMid: string;
  bgSurface: string;
  ink: string;
  subInk: string;
  mutedInk: string;
  markerBg: string;
  markerEdge: string;
  markerInk: string;
  accent: string;
  glowA: string;
  glowB: string;
  paperTint: string;
  ruleColor: string;
}

const KINETIC_THUMB_PALETTES: Readonly<Record<ReelModelId, KineticThumbPalette>> = {
  "kinetic-emerald": {
    id: "kinetic-emerald",
    bgDeep: "#06110D",
    bgMid: "#0C231A",
    bgSurface: "#102E22",
    ink: "#F7F6F1",
    subInk: "rgba(247, 246, 241, 0.78)",
    mutedInk: "rgba(247, 246, 241, 0.54)",
    markerBg: "#FACC15",
    markerEdge: "#EAB308",
    markerInk: "#08120E",
    accent: "#34D399",
    glowA: "rgba(16, 185, 129, 0.28)",
    glowB: "rgba(250, 204, 21, 0.16)",
    paperTint: "#F5EFE2",
    ruleColor: "rgba(52, 211, 153, 0.26)",
  },
  "kinetic-cobalt": {
    id: "kinetic-cobalt",
    bgDeep: "#060B16",
    bgMid: "#0D1B35",
    bgSurface: "#13264A",
    ink: "#F8FAFC",
    subInk: "rgba(248, 250, 252, 0.78)",
    mutedInk: "rgba(248, 250, 252, 0.54)",
    markerBg: "#FBBF24",
    markerEdge: "#D97706",
    markerInk: "#070C18",
    accent: "#38BDF8",
    glowA: "rgba(56, 189, 248, 0.26)",
    glowB: "rgba(251, 191, 36, 0.16)",
    paperTint: "#F6F1E5",
    ruleColor: "rgba(56, 189, 248, 0.26)",
  },
  "kinetic-coral": {
    id: "kinetic-coral",
    bgDeep: "#120806",
    bgMid: "#26110C",
    bgSurface: "#331710",
    ink: "#FBF6EF",
    subInk: "rgba(251, 246, 239, 0.80)",
    mutedInk: "rgba(251, 246, 239, 0.55)",
    markerBg: "#FF5733",
    markerEdge: "#DC2626",
    markerInk: "#FFFFFF",
    accent: "#FB923C",
    glowA: "rgba(255, 87, 51, 0.28)",
    glowB: "rgba(251, 146, 60, 0.16)",
    paperTint: "#F7EFE2",
    ruleColor: "rgba(251, 146, 60, 0.28)",
  },
  "kinetic-violet": {
    id: "kinetic-violet",
    bgDeep: "#0A0614",
    bgMid: "#190F30",
    bgSurface: "#231542",
    ink: "#FAF8FF",
    subInk: "rgba(250, 248, 255, 0.79)",
    mutedInk: "rgba(250, 248, 255, 0.54)",
    markerBg: "#FDE047",
    markerEdge: "#EAB308",
    markerInk: "#0C0717",
    accent: "#C084FC",
    glowA: "rgba(168, 85, 247, 0.30)",
    glowB: "rgba(253, 224, 71, 0.14)",
    paperTint: "#F6F0E6",
    ruleColor: "rgba(192, 132, 252, 0.26)",
  },
  "kinetic-obsidian": {
    id: "kinetic-obsidian",
    bgDeep: "#05080F",
    bgMid: "#0C1424",
    bgSurface: "#121E36",
    ink: "#F8FAFC",
    subInk: "rgba(248, 250, 252, 0.78)",
    mutedInk: "rgba(248, 250, 252, 0.52)",
    markerBg: "#22D3EE",
    markerEdge: "#06B6D4",
    markerInk: "#041017",
    accent: "#22D3EE",
    glowA: "rgba(34, 211, 238, 0.25)",
    glowB: "rgba(139, 92, 246, 0.18)",
    paperTint: "#F4EFE4",
    ruleColor: "rgba(34, 211, 238, 0.25)",
  },
};

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "are", "was", "were",
  "from", "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
  "will", "would", "can", "could", "should", "into", "onto", "over", "under", "they",
  "them", "their", "there", "then", "than", "its", "just", "very", "more", "most",
  "some", "such", "only", "also", "even", "much", "many", "each", "every", "how",
  "why", "does", "dont", "don't", "can't", "cannot", "about", "after", "before",
  "might", "maybe", "really", "actually", "always", "never",
]);

function cleanNoArchive(raw: string | undefined | null): string {
  if (!raw) return "";
  return clean(stripEmoji(raw))
    .replace(/\s*;\s*\(?IA\s+[^)]+\)?/gi, "")
    .replace(/\s*\(IA\s+[^)]+\)/gi, "")
    .replace(/[;:]+\s*$/, "")
    .trim();
}

function chooseCompleteHeadline(copy: ThumbCopy): string {
  if (copy.headline && clean(copy.headline)) {
    return clean(stripEmoji(copy.headline));
  }
  const cleanTitle = cleanNoArchive(copy.title);
  const titleWords = cleanTitle.split(/\s+/).filter(Boolean);
  if (titleWords.length >= 3 && titleWords.length <= 10) {
    return cleanTitle.replace(/[.!?]+$/, "");
  }
  const firstOnScreen = (copy.onScreen ?? []).map(cleanNoArchive).find((s) => {
    const wc = s.split(/\s+/).filter(Boolean).length;
    return wc >= 3 && wc <= 7;
  });
  if (firstOnScreen) return firstOnScreen;

  const hookFirst = cleanNoArchive(copy.hook).split(/(?<=[.!?])\s+/)[0] ?? "";
  const hookWords = hookFirst.split(/\s+/).filter(Boolean);
  if (hookWords.length >= 3 && hookWords.length <= 8) {
    return hookFirst.replace(/[.!?]+$/, "");
  }
  if (cleanTitle) return cleanTitle;
  return "The Hidden Truth Inside The Page";
}

function chooseSubhook(copy: ThumbCopy, headline: string): string {
  const ctaRe = /^(follow|save|share|subscribe|comment|like|bookmark)\b/i;
  const candidates = [
    cleanNoArchive(copy.hook),
    ...(copy.takeaway ?? []).map(cleanNoArchive),
  ].filter((s) => s.length >= 16 && !ctaRe.test(s) && s.toLowerCase() !== headline.toLowerCase());

  if (candidates.length === 0) return "";
  const firstSentence = candidates[0].split(/(?<=[.!?])\s+/)[0] ?? candidates[0];
  return firstSentence.length <= 115 ? firstSentence : `${firstSentence.slice(0, 112).replace(/\s+\S*$/, "")}.`;
}

/**
 * Highlights 1–2 climax impact words inside the headline with an editorial marker brush
 * that never clips descenders (`g`, `y`, `p`).
 */
function renderEditorialHeadlineHtml(headline: string, keywords: string[] | undefined): string {
  const words = headline.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";

  const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const explicitKeys = new Set(
    (keywords ?? [])
      .flatMap((k) => clean(k).split(/\s+/))
      .map(norm)
      .filter((k) => k.length >= 4 && !STOPWORDS.has(k)),
  );

  let pickedIdx = -1;
  for (let i = words.length - 1; i >= 0; i--) {
    if (explicitKeys.has(norm(words[i]))) {
      pickedIdx = i;
      break;
    }
  }
  if (pickedIdx < 0) {
    let bestScore = -99;
    words.forEach((w, idx) => {
      const nw = norm(w);
      let score = nw.length;
      if (STOPWORDS.has(nw) || nw.length < 4) score = -30;
      if (idx >= Math.floor(words.length / 2)) score += 5;
      if (idx === words.length - 1 || idx === words.length - 2) score += 4;
      if (/^\d+/.test(nw)) score += 8;
      if (score > bestScore) {
        bestScore = score;
        pickedIdx = idx;
      }
    });
  }

  return words
    .map((w, i) =>
      i === pickedIdx
        ? `<span class="hl-word"><span class="hl-bg"></span><span class="hl-txt">${escapeHtml(w)}</span></span>`
        : escapeHtml(w),
    )
    .join(" ");
}

export function buildKineticThumbHtml(opts: {
  aspect: AspectSpec;
  variant: Variant;
  copy: ThumbCopy;
  photo: Photo | null;
  focus: Box | null;
  reelModel: string;
  bookTitle?: string | null;
  pageLabel?: string | null;
}): string {
  const { aspect, variant, copy, photo, focus } = opts;
  const modelId = normalizeReelModel(opts.reelModel, copy.title || copy.hook);
  const P = KINETIC_THUMB_PALETTES[modelId];
  const w = aspect.width;
  const h = aspect.height;
  const portrait = h > w;

  const headline = chooseCompleteHeadline(copy);
  const headlineHtml = renderEditorialHeadlineHtml(headline, copy.keywords);
  const subhook = chooseSubhook(copy, headline);
  const cleanBook = cleanNoArchive(opts.bookTitle) || "BookReel Archive";
  const shortBook = cleanBook.length > 34 ? `${cleanBook.slice(0, 32).replace(/\s+\S*$/, "")}` : cleanBook;
  const pageTag = opts.pageLabel?.trim() ? `PAGE ${opts.pageLabel.trim()}` : "BOOK EXCERPT";

  /**
   * Macro close-up of 5–7 printed book lines via `computeCrop`, so the actual
   * book words and real glowing marker highlighter are genuinely legible at
   * mobile feed size (never a tiny zoomed-out full-page scan).
   */
  const renderMacroPageStage = (
    boxW: number,
    boxH: number,
    linesCount: number,
    mode: "bleed" | "card",
  ): string => {
    if (!photo) {
      const quoteText = subhook || headline;
      return `
        <div class="macro-fallback ${mode}" style="width:${boxW}px;height:${boxH}px">
          <div class="quote-glyph">“</div>
          <div class="fallback-serif">${escapeHtml(quoteText)}</div>
        </div>`;
    }
    const crop = computeCrop(photo.width, photo.height, boxW, boxH, focus, linesCount);
    let markHtml = "";
    if (crop.mark) {
      const mL = Math.max(-8, Math.round(crop.mark.left - 8));
      const mT = Math.round(crop.mark.top - 4);
      const mW = Math.round(crop.mark.width + 16);
      const mH = Math.max(26, Math.round(crop.mark.height + 8));
      markHtml = `<div class="real-marker" style="left:${mL}px;top:${mT}px;width:${mW}px;height:${mH}px"></div>`;
    }
    const vignette =
      mode === "bleed"
        ? `<div class="bleed-vignette" style="background:
            radial-gradient(84% 70% at ${crop.focusPct.x}% ${crop.focusPct.y}%, rgba(0,0,0,0) 0%, rgba(0,0,0,0.22) 52%, ${P.bgDeep} 98%),
            linear-gradient(180deg, rgba(0,0,0,0.28) 0%, rgba(0,0,0,0) 24%, rgba(0,0,0,0.18) 64%, ${P.bgDeep} 100%)"></div>`
        : `<div class="card-vignette" style="background:
            radial-gradient(92% 82% at ${crop.focusPct.x}% ${crop.focusPct.y}%, rgba(245,239,226,0) 0%, rgba(20,16,12,0.14) 100%)"></div>`;

    return `
      <div class="macro-photo ${mode}" style="width:${boxW}px;height:${boxH}px">
        <img src="${escapeHtml(photo.dataUri)}" style="position:absolute;left:${crop.left}px;top:${crop.top}px;width:${crop.imgW}px;height:${crop.imgH}px;display:block;max-width:none" alt="" />
        ${markHtml}
        ${vignette}
      </div>`;
  };

  const eyebrowHtml = `
    <div class="eyebrow">
      <span class="eyebrow-bar"></span>
      <span class="eyebrow-txt">${escapeHtml(shortBook.toUpperCase())} &nbsp;·&nbsp; ${escapeHtml(pageTag)}</span>
    </div>`;

  let innerHtml = "";

  // =========================================================================
  // VARIANT 1: `quote` — Cinema Spotlight Macro Book Passage + Editorial Hook
  // =========================================================================
  if (variant === "quote") {
    if (portrait) {
      const topH = 870;
      innerHtml = `
        <div style="position:absolute;left:0;top:0;width:${w}px;height:${topH}px;overflow:hidden">
          ${renderMacroPageStage(w, topH, 7.5, "bleed")}
        </div>
        <div style="position:absolute;left:76px;right:76px;top:${topH - 36}px;bottom:130px;display:flex;flex-direction:column;justify-content:center;gap:28px;z-index:4">
          ${eyebrowHtml}
          <div class="fitbox" style="flex:1;max-height:590px;align-items:flex-start">
            <div class="fit" data-fit="76,144" style="text-align:left">${headlineHtml}</div>
          </div>
          ${subhook ? `<div class="subhook">${escapeHtml(subhook)}</div>` : ""}
        </div>`;
    } else {
      const rightW = 580;
      innerHtml = `
        <div style="position:absolute;right:0;top:0;width:${rightW}px;height:${h}px;overflow:hidden">
          ${renderMacroPageStage(rightW, h, 5.5, "bleed")}
          <div style="position:absolute;inset:0;background:linear-gradient(90deg, ${P.bgDeep} 0%, rgba(0,0,0,0.18) 38%, rgba(0,0,0,0.12) 100%);pointer-events:none"></div>
        </div>
        <div style="position:absolute;left:64px;top:58px;width:650px;bottom:58px;display:flex;flex-direction:column;justify-content:center;gap:22px;z-index:4">
          ${eyebrowHtml}
          <div class="fitbox" style="flex:1;max-height:430px">
            <div class="fit" data-fit="54,108" style="text-align:left">${headlineHtml}</div>
          </div>
          ${subhook ? `<div class="subhook" style="font-size:23px">${escapeHtml(subhook)}</div>` : ""}
        </div>`;
    }
  }
  // =========================================================================
  // VARIANT 2: `bold` — Giant Editorial Typography Poster (3-Up Grid Dominator)
  // =========================================================================
  else if (variant === "bold") {
    const ghostBg = photo
      ? `<div style="position:absolute;inset:0;opacity:0.09;filter:grayscale(1) contrast(1.25);pointer-events:none;overflow:hidden">
           ${renderMacroPageStage(w, h, portrait ? 10 : 7, "bleed")}
         </div>`
      : "";

    if (portrait) {
      innerHtml = `
        ${ghostBg}
        <div class="editorial-frame" style="inset:42px"></div>
        <div style="position:absolute;left:84px;right:84px;top:128px;bottom:164px;display:flex;flex-direction:column;justify-content:space-between;z-index:4">
          ${eyebrowHtml}
          <div class="fitbox" style="flex:1;margin:36px 0;align-items:center">
            <div class="fit" data-fit="92,168" style="text-align:left;line-height:1.01">${headlineHtml}</div>
          </div>
          ${
            subhook
              ? `<div class="quote-footer">
                   <div class="quote-rule"></div>
                   <div class="quote-serif">“${escapeHtml(subhook)}”</div>
                 </div>`
              : `<div class="quote-rule"></div>`
          }
        </div>`;
    } else {
      innerHtml = `
        ${ghostBg}
        <div class="editorial-frame" style="inset:28px"></div>
        <div style="position:absolute;left:72px;right:72px;top:58px;bottom:58px;display:flex;flex-direction:column;justify-content:space-between;z-index:4">
          ${eyebrowHtml}
          <div class="fitbox" style="flex:1;margin:18px 0;align-items:center">
            <div class="fit" data-fit="64,126" style="text-align:left;line-height:1.01">${headlineHtml}</div>
          </div>
          ${
            subhook
              ? `<div class="quote-footer">
                   <div class="quote-rule"></div>
                   <div class="quote-serif" style="font-size:27px">“${escapeHtml(subhook)}”</div>
                 </div>`
              : `<div class="quote-rule"></div>`
          }
        </div>`;
    }
  }
  // =========================================================================
  // VARIANT 3: `split` — Editorial Magazine Cover + Tactile Tilted Book Card
  // =========================================================================
  else {
    if (portrait) {
      const cardW = 916;
      const cardH = 560;
      innerHtml = `
        <div style="position:absolute;left:78px;right:78px;top:126px;height:780px;display:flex;flex-direction:column;justify-content:center;gap:28px;z-index:4">
          ${eyebrowHtml}
          <div class="fitbox" style="flex:1;max-height:640px">
            <div class="fit" data-fit="82,154" style="text-align:left">${headlineHtml}</div>
          </div>
        </div>
        <div class="tilted-paper-shell" style="position:absolute;left:${Math.round((w - cardW) / 2)}px;top:975px;width:${cardW}px;padding:22px;z-index:4">
          <div class="paper-tab">${escapeHtml(pageTag)} · ${escapeHtml(shortBook.toUpperCase())}</div>
          ${renderMacroPageStage(cardW - 44, cardH, 6.2, "card")}
        </div>`;
    } else {
      const cardW = 510;
      const cardH = 520;
      innerHtml = `
        <div style="position:absolute;left:62px;top:58px;width:610px;bottom:58px;display:flex;flex-direction:column;justify-content:center;gap:22px;z-index:4">
          ${eyebrowHtml}
          <div class="fitbox" style="flex:1;max-height:430px">
            <div class="fit" data-fit="54,110" style="text-align:left">${headlineHtml}</div>
          </div>
          ${subhook ? `<div class="subhook" style="font-size:22px">${escapeHtml(subhook)}</div>` : ""}
        </div>
        <div class="tilted-paper-shell" style="position:absolute;right:52px;top:${Math.round((h - (cardH + 36)) / 2)}px;width:${cardW}px;padding:18px;z-index:4">
          <div class="paper-tab" style="font-size:12px;padding:6px 14px">${escapeHtml(pageTag)}</div>
          ${renderMacroPageStage(cardW - 36, cardH, 5.2, "card")}
        </div>`;
    }
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@1,6..72,400;1,6..72,500&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${w}px; height: ${h}px; overflow: hidden;
    background: ${P.bgDeep}; color: ${P.ink};
    font-family: "Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .frame {
    position: relative; width: ${w}px; height: ${h}px; overflow: hidden;
    background:
      radial-gradient(120% 80% at 16% 12%, ${P.bgMid} 0%, transparent 62%),
      radial-gradient(100% 75% at 88% 86%, ${P.bgSurface} 0%, transparent 64%),
      ${P.bgDeep};
  }
  .glow-a {
    position: absolute; left: -200px; top: -180px; width: ${portrait ? 860 : 640}px; height: ${portrait ? 860 : 640}px;
    border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, ${P.glowA} 0%, transparent 68%);
    filter: blur(40px);
  }
  .glow-b {
    position: absolute; right: -200px; bottom: -180px; width: ${portrait ? 880 : 640}px; height: ${portrait ? 880 : 640}px;
    border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, ${P.glowB} 0%, transparent 68%);
    filter: blur(44px);
  }
  .film-grain {
    position: absolute; inset: 0; pointer-events: none; z-index: 6; opacity: 0.14;
    background-image: radial-gradient(rgba(255,255,255,0.42) 1px, transparent 1px);
    background-size: 4px 4px; mix-blend-mode: overlay;
  }
  .editorial-frame {
    position: absolute; pointer-events: none; z-index: 2;
    border: 1.5px solid ${P.ruleColor}; border-radius: 28px;
  }

  .eyebrow {
    display: flex; align-items: center; gap: 16px; flex-shrink: 0;
  }
  .eyebrow-bar {
    width: ${portrait ? 54 : 42}px; height: ${portrait ? 7 : 6}px;
    border-radius: 99px; background: ${P.markerBg};
    box-shadow: 0 0 22px ${P.glowB}; flex-shrink: 0;
  }
  .eyebrow-txt {
    font-size: ${portrait ? 22 : 17}px; font-weight: 800; letter-spacing: 0.16em;
    color: ${P.subInk}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }

  .fitbox { display: flex; align-items: center; width: 100%; overflow: hidden; }
  .fit {
    width: 100%; font-weight: 800; line-height: 1.07 !important; letter-spacing: -0.035em;
    color: ${P.ink}; padding: 0.14em 0.04em;
    text-shadow: 0 10px 34px rgba(0, 0, 0, 0.45);
    overflow-wrap: normal; word-break: normal; hyphens: none;
  }

  /* Slanted marker highlight behind the climax word — zero descender clipping */
  .hl-word {
    position: relative; display: inline-block; padding: 0 0.18em; margin: 0 0.02em;
    color: ${P.markerInk}; z-index: 1;
  }
  .hl-bg {
    position: absolute; left: 0; right: 0; top: 0.04em; bottom: -0.04em;
    background: linear-gradient(180deg, ${P.markerBg} 0%, ${P.markerEdge} 100%);
    border-radius: 0.18em; transform: skewX(-4deg);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36); z-index: -1;
  }
  .hl-txt {
    position: relative; z-index: 2; text-shadow: none;
  }

  .subhook {
    font-size: ${portrait ? 31 : 23}px; font-weight: 600; line-height: 1.36;
    color: ${P.subInk}; max-width: 96%;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }

  .quote-footer { display: flex; flex-direction: column; gap: 22px; }
  .quote-rule { width: 110px; height: 4px; border-radius: 99px; background: ${P.accent}; opacity: 0.85; }
  .quote-serif {
    font-family: "Newsreader", Georgia, serif; font-style: italic; font-weight: 400;
    font-size: ${portrait ? 38 : 27}px; line-height: 1.32; color: ${P.subInk};
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }

  .macro-photo {
    position: relative; overflow: hidden; background: ${P.paperTint};
  }
  .macro-photo img {
    filter: sepia(0.14) contrast(1.18) brightness(0.97);
  }
  .macro-photo.card {
    border-radius: 16px; border: 1px solid rgba(15, 23, 42, 0.14);
  }
  .real-marker {
    position: absolute; border-radius: 8px;
    background: linear-gradient(180deg, #FEF08A 0%, ${P.markerBg} 70%, ${P.markerEdge} 100%);
    mix-blend-mode: multiply; opacity: 0.88;
    box-shadow: 0 0 28px rgba(250, 204, 21, 0.55);
  }
  .bleed-vignette, .card-vignette {
    position: absolute; inset: 0; pointer-events: none;
  }

  .tilted-paper-shell {
    background: ${P.paperTint};
    border-radius: 24px;
    transform: rotate(-1.6deg);
    box-shadow:
      0 36px 80px rgba(0, 0, 0, 0.68),
      0 8px 24px rgba(0, 0, 0, 0.42),
      inset 0 1px 0 rgba(255, 255, 255, 0.75);
    border: 1px solid rgba(255, 255, 255, 0.22);
  }
  .paper-tab {
    display: inline-block; margin-bottom: 12px; padding: 7px 16px;
    border-radius: 8px; background: #1E1B18; color: #F8F5EE;
    font-size: 15px; font-weight: 800; letter-spacing: 0.14em;
  }

  .macro-fallback {
    display: flex; flex-direction: column; justify-content: center; padding: 44px;
    background: linear-gradient(145deg, ${P.bgSurface} 0%, ${P.bgMid} 100%);
  }
  .macro-fallback.card {
    background: ${P.paperTint}; color: #181512; border-radius: 16px;
  }
  .quote-glyph {
    font-family: "Newsreader", Georgia, serif; font-size: 96px; line-height: 0.7;
    color: ${P.markerBg}; margin-bottom: 14px;
  }
  .fallback-serif {
    font-family: "Newsreader", Georgia, serif; font-style: italic;
    font-size: ${portrait ? 40 : 30}px; line-height: 1.32;
  }
</style>
</head>
<body>
  <div class="frame ${variant}">
    <div class="glow-a"></div>
    <div class="glow-b"></div>
    ${innerHtml}
    <div class="film-grain"></div>
  </div>
</body>
</html>`;
}
