/**
 * 5-Model Studio Kinetic Thumbnail Renderer (`kinetic-poster.ts`).
 *
 * Crafts high-CTR YouTube Shorts / Reels (9:16) and YouTube Landscape (16:9)
 * thumbnails in the exact visual language of BookReel's 5 Approved Kinetic Models
 * (`kinetic-emerald`, `kinetic-cobalt`, `kinetic-coral`, `kinetic-violet`, `kinetic-obsidian`)
 * and the user's 3 approved card layouts:
 *
 *   - `quote` : Verified Archival Book Scan Card (clean framed page + glowing accent OCR
 *               highlight box + `★★★★★`) paired with a giant bold `Inter` viral headline
 *   - `bold`  : Full-frame Kinetic Viewfinder Poster (`⌜ ⌝ ⌞ ⌟` corner brackets + giant
 *               `Inter` & `Instrument Serif` headline + Myth vs Proof contrast pills)
 *   - `split` : Viral Headline + 3-Stage Progression Bento Stack (`STAGE 01` -> `STAGE 02` -> `LOCKED ✓`)
 *
 * Zero truncated `...` sentences, zero stretched Arial Black, 100% crisp hierarchy.
 */
import type { AspectSpec, Variant } from "./types";
import { type Box, type Photo, type ThumbCopy } from "./render";
import { clean, escapeHtml, stripEmoji } from "./text";
import { normalizeReelModel, type ReelModelId } from "../video/reel-models";

interface KineticThumbPalette {
  id: ReelModelId;
  bg: string;
  ink: string;
  subInk: string;
  acc: string;
  acc2: string;
  accSoft: string;
  onAcc: string;
  cardBg: string;
  cardBorder: string;
  cardShadow: string;
  gridLine: string;
  dark: boolean;
}

const KINETIC_THUMB_PALETTES: Readonly<Record<ReelModelId, KineticThumbPalette>> = {
  "kinetic-emerald": {
    id: "kinetic-emerald",
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#475569",
    acc: "#18D422",
    acc2: "#059669",
    accSoft: "rgba(24, 212, 34, 0.17)",
    onAcc: "#FFFFFF",
    cardBg: "#FFFFFF",
    cardBorder: "#E2E8F0",
    cardShadow: "0 26px 60px rgba(15, 23, 42, 0.09), 0 4px 16px rgba(15, 23, 42, 0.04)",
    gridLine: "rgba(15, 23, 42, 0.045)",
    dark: false,
  },
  "kinetic-cobalt": {
    id: "kinetic-cobalt",
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#475569",
    acc: "#146EF5",
    acc2: "#4F46E5",
    accSoft: "rgba(20, 110, 245, 0.17)",
    onAcc: "#FFFFFF",
    cardBg: "#FFFFFF",
    cardBorder: "#E2E8F0",
    cardShadow: "0 26px 60px rgba(20, 110, 245, 0.10), 0 4px 16px rgba(15, 23, 42, 0.04)",
    gridLine: "rgba(15, 23, 42, 0.045)",
    dark: false,
  },
  "kinetic-coral": {
    id: "kinetic-coral",
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#475569",
    acc: "#F04424",
    acc2: "#DC2626",
    accSoft: "rgba(240, 68, 36, 0.16)",
    onAcc: "#FFFFFF",
    cardBg: "#FFFFFF",
    cardBorder: "#E2E8F0",
    cardShadow: "0 26px 60px rgba(240, 68, 36, 0.10), 0 4px 16px rgba(15, 23, 42, 0.04)",
    gridLine: "rgba(15, 23, 42, 0.045)",
    dark: false,
  },
  "kinetic-violet": {
    id: "kinetic-violet",
    bg: "#FFFFFF",
    ink: "#0B0D0E",
    subInk: "#475569",
    acc: "#6D28D9",
    acc2: "#7C3AED",
    accSoft: "rgba(109, 40, 217, 0.16)",
    onAcc: "#FFFFFF",
    cardBg: "#FFFFFF",
    cardBorder: "#E2E8F0",
    cardShadow: "0 26px 60px rgba(109, 40, 217, 0.10), 0 4px 16px rgba(15, 23, 42, 0.04)",
    gridLine: "rgba(15, 23, 42, 0.045)",
    dark: false,
  },
  "kinetic-obsidian": {
    id: "kinetic-obsidian",
    bg: "#070B14",
    ink: "#F8FAFC",
    subInk: "#94A3B8",
    acc: "#22D3EE",
    acc2: "#A855F7",
    accSoft: "rgba(34, 211, 238, 0.20)",
    onAcc: "#041019",
    cardBg: "#0F172A",
    cardBorder: "rgba(56, 189, 248, 0.28)",
    cardShadow: "0 30px 70px rgba(0, 0, 0, 0.62)",
    gridLine: "rgba(148, 163, 184, 0.08)",
    dark: true,
  },
};

const STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "you", "your", "are", "was", "were",
  "from", "have", "has", "had", "not", "but", "what", "when", "where", "which", "who",
  "will", "would", "can", "could", "should", "into", "onto", "over", "under", "they",
  "them", "their", "there", "then", "than", "its", "just", "very", "more", "most",
  "some", "such", "only", "also", "even", "much", "many", "each", "every", "how",
  "why", "does", "dont", "don't", "can't", "cannot", "about", "after", "before",
]);

function cleanNoArchive(raw: string | undefined | null): string {
  if (!raw) return "";
  return clean(stripEmoji(raw))
    .replace(/\s*;\s*\(?IA\s+[^)]+\)?/gi, "")
    .replace(/[;:]+\s*$/, "")
    .trim();
}

function chooseCompleteHeadline(copy: ThumbCopy): string {
  if (copy.headline && clean(copy.headline)) {
    return clean(stripEmoji(copy.headline));
  }
  const cleanTitle = cleanNoArchive(copy.title);
  const titleWords = cleanTitle.split(/\s+/).filter(Boolean);
  // Viral episode titles (3–9 words, e.g. "Why Memory Tricks Backfire") are ideal high-CTR headlines!
  if (titleWords.length >= 3 && titleWords.length <= 9) {
    return cleanTitle.replace(/[.!?]+$/, "");
  }
  const firstOnScreen = (copy.onScreen ?? []).map(cleanNoArchive).find((s) => {
    const wc = s.split(/\s+/).filter(Boolean).length;
    return wc >= 2 && wc <= 7;
  });
  if (firstOnScreen) return firstOnScreen;

  const hookFirst = cleanNoArchive(copy.hook).split(/(?<=[.!?])\s+/)[0] ?? "";
  const hookWords = hookFirst.split(/\s+/).filter(Boolean);
  if (hookWords.length >= 2 && hookWords.length <= 8) {
    return hookFirst.replace(/[.!?]+$/, "");
  }
  if (cleanTitle) return cleanTitle;
  return "Verified Book Insight";
}

function chooseStageTriad(copy: ThumbCopy, headline: string): [string, string, string] {
  const ctaRe = /^(follow|save|share|subscribe|comment|like|bookmark)\b/i;
  const labels = (copy.onScreen ?? [])
    .map(cleanNoArchive)
    .filter((s) => s.length >= 3 && s.length <= 32 && !ctaRe.test(s) && s.toLowerCase() !== headline.toLowerCase());

  const unique: string[] = [];
  for (const l of labels) {
    if (!unique.some((u) => u.toLowerCase() === l.toLowerCase())) unique.push(l);
  }
  const defaults = ["Common Assumption", "Cognitive Mechanism", "Verified Principle"];
  while (unique.length < 3) {
    unique.push(defaults[unique.length]);
  }
  return [unique[0], unique[1], unique[2]];
}

/**
 * Highlights 1–2 high-impact words inside the headline with a glowing rounded accent pill.
 */
function renderKineticHeadlineHtml(headline: string, keywords: string[] | undefined): string {
  const words = headline.split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";

  const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  const explicitKeys = new Set(
    (keywords ?? [])
      .flatMap((k) => clean(k).split(/\s+/))
      .map(norm)
      .filter((k) => k.length >= 3),
  );

  let pickedIdx = -1;
  for (let i = 0; i < words.length; i++) {
    if (explicitKeys.has(norm(words[i]))) {
      pickedIdx = i;
      break;
    }
  }
  if (pickedIdx < 0) {
    // Pick the punchiest non-stopword (preferring the climax word near the end of the title)
    let bestScore = -99;
    words.forEach((w, idx) => {
      const nw = norm(w);
      let score = nw.length;
      if (STOPWORDS.has(nw) || nw.length < 4) score = -25;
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
        ? `<span class="k-hl-pill">${escapeHtml(w)}</span>`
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
  const headlineHtml = renderKineticHeadlineHtml(headline, copy.keywords);
  const triad = chooseStageTriad(copy, headline);
  const cleanBook = cleanNoArchive(opts.bookTitle) || "BOOKREEL";
  const shortBook = cleanBook.split(/\s+/).slice(0, 4).join(" ").toUpperCase();
  const pageTag = opts.pageLabel?.trim() ? `P. ${opts.pageLabel.trim()}` : "VERIFIED EDITION";

  const bokehHtml = P.dark
    ? `
      <div class="aura-tl"></div>
      <div class="aura-br"></div>`
    : `
      <div class="bokeh-ring bokeh-tl"></div>
      <div class="bokeh-ring bokeh-br"></div>`;

  const topPillHtml = `
    <div class="top-pill">
      <span class="top-dot"></span>
      <span>${escapeHtml(pageTag.toUpperCase())} · ${escapeHtml(shortBook)}</span>
    </div>`;

  const renderArchivalWindow = (boxW: number, boxH: number): string => {
    if (!photo) {
      return `
        <div class="arch-win" style="width:${boxW}px;height:${boxH}px;display:flex;align-items:center;justify-content:center;padding:32px;background:${P.dark ? "#0B1220" : "#F8FAFC"}">
          <div class="serif-it" style="font-size:${portrait ? 44 : 32}px;line-height:1.3;text-align:center;color:${P.ink}">“${escapeHtml(headline)}”</div>
        </div>`;
    }
    // Fit the full printed text column horizontally (trimming only ~3% outer PDF page margin)
    // and centre vertically on the verified OCR focus passage — matching Screenshot #1.
    const scale = Math.max((boxW * 1.06) / photo.width, boxH / photo.height);
    const imgW = Math.round(photo.width * scale);
    const imgH = Math.round(photo.height * scale);
    const left = Math.round((boxW - imgW) / 2);
    const focusCy = focus ? (focus.y0 + focus.y1) / 2 : photo.height * 0.46;
    const rawTop = Math.round(boxH * 0.46 - focusCy * scale);
    const top = Math.min(0, Math.max(boxH - imgH, rawTop));

    let markHtml = "";
    if (focus) {
      const mLeft = Math.max(12, Math.round(left + focus.x0 * scale - 6));
      const mRight = Math.min(boxW - 12, Math.round(left + focus.x1 * scale + 6));
      const mTop = Math.round(top + focus.y0 * scale - 5);
      const mHeight = Math.max(24, Math.round((focus.y1 - focus.y0) * scale + 10));
      if (mRight > mLeft + 24 && mTop + mHeight > 8 && mTop < boxH - 8) {
        markHtml = `<div class="arch-mark" style="left:${mLeft}px;top:${mTop}px;width:${mRight - mLeft}px;height:${mHeight}px"></div>`;
      }
    }
    return `
      <div class="arch-win" style="width:${boxW}px;height:${boxH}px">
        <img src="${escapeHtml(photo.dataUri)}" style="position:absolute;left:${left}px;top:${top}px;width:${imgW}px;height:${imgH}px;display:block;max-width:none;filter:contrast(1.08) brightness(1.02)" alt="" />
        ${markHtml}
      </div>`;
  };

  let innerHtml = "";

  // =========================================================================
  // VARIANT 1: `quote` — Verified Archival Scan Card + Giant Viral Title
  // =========================================================================
  if (variant === "quote") {
    if (portrait) {
      const cardW = 936;
      const winW = 872;
      const winH = 740;
      innerHtml = `
        ${topPillHtml}
        <div class="k-card" style="position:absolute;left:72px;top:212px;width:${cardW}px;padding:24px 32px 30px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
            <span style="font-size:18px;font-weight:800;letter-spacing:0.12em;color:${P.subInk}">VERIFIED ARCHIVAL SCAN · ${escapeHtml(pageTag.toUpperCase())}</span>
            <span style="font-size:20px;font-weight:800;color:${P.acc};letter-spacing:2px">★★★★★</span>
          </div>
          ${renderArchivalWindow(winW, winH)}
        </div>
        <div style="position:absolute;left:84px;right:84px;top:1076px;bottom:136px;display:flex;flex-direction:column;justify-content:center;gap:34px">
          <div class="fitbox" style="max-height:500px">
            <div class="fit" data-fit="68,126" style="text-align:center">${headlineHtml}</div>
          </div>
          <div style="display:flex;justify-content:center;gap:18px">
            <span class="mini-tag mini-tag-muted">${escapeHtml(triad[0])}</span>
            <span class="mini-tag mini-tag-acc">✓ ${escapeHtml(triad[2])}</span>
          </div>
        </div>`;
    } else {
      // 16:9 Landscape (`1280×720`)
      const cardW = 540;
      const winW = 492;
      const winH = 470;
      innerHtml = `
        <div style="position:absolute;left:56px;top:54px;width:620px;bottom:56px;display:flex;flex-direction:column;justify-content:space-between">
          <div class="top-pill" style="position:static;transform:none;align-self:flex-start">
            <span class="top-dot"></span>
            <span>${escapeHtml(pageTag.toUpperCase())} · ${escapeHtml(shortBook)}</span>
          </div>
          <div class="fitbox" style="flex:1;margin:22px 0">
            <div class="fit" data-fit="48,98" style="text-align:left">${headlineHtml}</div>
          </div>
          <div style="display:flex;gap:14px">
            <span class="mini-tag mini-tag-acc">✓ ${escapeHtml(triad[2])}</span>
          </div>
        </div>
        <div class="k-card" style="position:absolute;right:52px;top:64px;width:${cardW}px;padding:20px 24px 24px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <span style="font-size:14px;font-weight:800;letter-spacing:0.11em;color:${P.subInk}">ARCHIVAL SCAN · ${escapeHtml(pageTag.toUpperCase())}</span>
            <span style="font-size:16px;font-weight:800;color:${P.acc}">★★★★★</span>
          </div>
          ${renderArchivalWindow(winW, winH)}
        </div>`;
    }
  }
  // =========================================================================
  // VARIANT 2: `bold` — Full-Frame Kinetic Viewfinder Poster + Myth/Proof Pills
  // =========================================================================
  else if (variant === "bold") {
    if (portrait) {
      innerHtml = `
        ${topPillHtml}
        <div class="vf-br vf-tl" style="left:76px;top:256px"></div>
        <div class="vf-br vf-tr" style="right:76px;top:256px"></div>
        <div class="vf-br vf-bl" style="left:76px;bottom:168px"></div>
        <div class="vf-br vf-brr" style="right:76px;bottom:168px"></div>

        <div style="position:absolute;left:112px;right:112px;top:330px;bottom:230px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:46px;text-align:center">
          <div style="padding:12px 30px;border-radius:999px;background:${P.accSoft};color:${P.acc};font-size:22px;font-weight:800;letter-spacing:0.12em">
            BOOKREEL · ${escapeHtml(pageTag.toUpperCase())}
          </div>
          <div class="fitbox" style="width:100%;max-height:760px">
            <div class="fit" data-fit="78,168" style="text-align:center;line-height:1.04">${headlineHtml}</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:20px;width:100%;max-width:760px">
            <div class="k-card" style="padding:24px 32px;border-radius:24px;display:flex;align-items:center;justify-content:space-between">
              <span style="font-size:19px;font-weight:800;letter-spacing:0.1em;color:${P.subInk}">✗ COMMON MYTH</span>
              <span style="font-size:26px;font-weight:700;color:${P.ink}">${escapeHtml(triad[0])}</span>
            </div>
            <div class="k-card" style="padding:26px 32px;border-radius:24px;border:3px solid ${P.acc};display:flex;align-items:center;justify-content:space-between">
              <span style="font-size:19px;font-weight:800;letter-spacing:0.1em;color:${P.acc}">✓ BOOK PROOF</span>
              <span style="font-size:27px;font-weight:800;color:${P.ink}">${escapeHtml(triad[2])}</span>
            </div>
          </div>
        </div>`;
    } else {
      // 16:9 Landscape (`1280×720`)
      innerHtml = `
        <div class="vf-br vf-tl" style="left:44px;top:44px;width:72px;height:72px"></div>
        <div class="vf-br vf-tr" style="right:44px;top:44px;width:72px;height:72px"></div>
        <div class="vf-br vf-bl" style="left:44px;bottom:44px;width:72px;height:72px"></div>
        <div class="vf-br vf-brr" style="right:44px;bottom:44px;width:72px;height:72px"></div>
        <div style="position:absolute;left:96px;right:96px;top:72px;bottom:72px;display:flex;flex-direction:column;align-items:center;justify-content:space-between;text-align:center">
          <div class="top-pill" style="position:static;transform:none">
            <span class="top-dot"></span>
            <span>${escapeHtml(pageTag.toUpperCase())} · ${escapeHtml(shortBook)}</span>
          </div>
          <div class="fitbox" style="width:100%;max-height:340px">
            <div class="fit" data-fit="56,124" style="text-align:center;line-height:1.04">${headlineHtml}</div>
          </div>
          <div style="display:flex;gap:22px">
            <span class="mini-tag mini-tag-muted">✗ ${escapeHtml(triad[0])}</span>
            <span class="mini-tag mini-tag-acc">✓ ${escapeHtml(triad[2])}</span>
          </div>
        </div>`;
    }
  }
  // =========================================================================
  // VARIANT 3: `split` — Viral Headline + 3-Stage Progression Bento Stack
  // =========================================================================
  else {
    const stage1Bg = P.dark ? "rgba(255,255,255,0.09)" : "rgba(15,23,42,0.07)";
    if (portrait) {
      innerHtml = `
        ${topPillHtml}
        <div style="position:absolute;left:76px;right:76px;top:248px;height:620px;display:flex;align-items:center;justify-content:center">
          <div class="fitbox" style="width:100%;height:100%">
            <div class="fit" data-fit="72,152" style="text-align:center;line-height:1.05">${headlineHtml}</div>
          </div>
        </div>
        <div style="position:absolute;left:80px;right:80px;top:930px;display:flex;flex-direction:column;gap:26px">
          <div class="k-card" style="border-radius:28px;padding:30px 34px;display:flex;align-items:center;gap:26px">
            <span style="padding:12px 20px;border-radius:14px;background:${stage1Bg};font-size:18px;font-weight:800;letter-spacing:0.1em;color:${P.subInk};flex-shrink:0">STAGE 01</span>
            <span style="font-size:32px;font-weight:800;color:${P.ink}">${escapeHtml(triad[0])}</span>
          </div>
          <div class="k-card" style="border-radius:28px;padding:30px 34px;display:flex;align-items:center;gap:26px">
            <span style="padding:12px 20px;border-radius:14px;background:${P.acc2};color:#FFFFFF;font-size:18px;font-weight:800;letter-spacing:0.1em;flex-shrink:0">STAGE 02</span>
            <span style="font-size:32px;font-weight:800;color:${P.ink}">${escapeHtml(triad[1])}</span>
          </div>
          <div class="k-card" style="border-radius:28px;border:3px solid ${P.acc};padding:32px 34px;display:flex;align-items:center;gap:26px">
            <span style="padding:12px 20px;border-radius:14px;background:${P.acc};color:${P.onAcc};font-size:18px;font-weight:800;letter-spacing:0.1em;flex-shrink:0">LOCKED ✓</span>
            <span style="font-size:33px;font-weight:800;color:${P.ink}">${escapeHtml(triad[2])}</span>
          </div>
        </div>
        <div style="position:absolute;left:80px;right:80px;bottom:145px;text-align:center;font-size:23px;font-weight:700;letter-spacing:0.08em;color:${P.subInk}">
          BOOKREEL · ${escapeHtml(pageTag.toUpperCase())}
        </div>`;
    } else {
      // 16:9 Landscape (`1280×720`)
      innerHtml = `
        <div style="position:absolute;left:56px;top:60px;width:590px;bottom:60px;display:flex;flex-direction:column;justify-content:space-between">
          <div class="top-pill" style="position:static;transform:none;align-self:flex-start">
            <span class="top-dot"></span>
            <span>${escapeHtml(pageTag.toUpperCase())} · BOOKREEL</span>
          </div>
          <div class="fitbox" style="flex:1;margin:20px 0">
            <div class="fit" data-fit="48,106" style="text-align:left">${headlineHtml}</div>
          </div>
          <div style="font-size:18px;font-weight:700;letter-spacing:0.08em;color:${P.subInk}">${escapeHtml(shortBook)}</div>
        </div>
        <div style="position:absolute;right:52px;top:105px;width:540px;display:flex;flex-direction:column;gap:20px">
          <div class="k-card" style="border-radius:22px;padding:22px 26px;display:flex;align-items:center;gap:18px">
            <span style="padding:9px 15px;border-radius:11px;background:${stage1Bg};font-size:14px;font-weight:800;letter-spacing:0.1em;color:${P.subInk};flex-shrink:0">STAGE 01</span>
            <span style="font-size:23px;font-weight:800;color:${P.ink}">${escapeHtml(triad[0])}</span>
          </div>
          <div class="k-card" style="border-radius:22px;padding:22px 26px;display:flex;align-items:center;gap:18px">
            <span style="padding:9px 15px;border-radius:11px;background:${P.acc2};color:#FFFFFF;font-size:14px;font-weight:800;letter-spacing:0.1em;flex-shrink:0">STAGE 02</span>
            <span style="font-size:23px;font-weight:800;color:${P.ink}">${escapeHtml(triad[1])}</span>
          </div>
          <div class="k-card" style="border-radius:22px;border:2.5px solid ${P.acc};padding:24px 26px;display:flex;align-items:center;gap:18px">
            <span style="padding:9px 15px;border-radius:11px;background:${P.acc};color:${P.onAcc};font-size:14px;font-weight:800;letter-spacing:0.1em;flex-shrink:0">LOCKED ✓</span>
            <span style="font-size:24px;font-weight:800;color:${P.ink}">${escapeHtml(triad[2])}</span>
          </div>
        </div>`;
    }
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@600;700;800;900&display=swap" rel="stylesheet" />
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${w}px; height: ${h}px; overflow: hidden;
    background: ${P.bg}; color: ${P.ink};
    font-family: "Inter", "Segoe UI Variable Display", "Segoe UI", system-ui, -apple-system, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .frame {
    position: relative; width: ${w}px; height: ${h}px; overflow: hidden;
    background: ${P.bg};
  }
  .bg-grid {
    position: absolute; inset: 0; pointer-events: none;
    background-image:
      linear-gradient(to right, ${P.gridLine} 1px, transparent 1px),
      linear-gradient(to bottom, ${P.gridLine} 1px, transparent 1px);
    background-size: ${portrait ? 60 : 48}px ${portrait ? 60 : 48}px;
  }
  .bokeh-ring {
    position: absolute; border-radius: 50%;
    border: ${portrait ? 48 : 36}px solid ${P.accSoft};
    filter: blur(26px); pointer-events: none;
  }
  .bokeh-tl { width: ${portrait ? 520 : 380}px; height: ${portrait ? 520 : 380}px; left: -160px; top: -130px; }
  .bokeh-br { width: ${portrait ? 500 : 360}px; height: ${portrait ? 500 : 360}px; right: -150px; bottom: -130px; }
  .aura-tl {
    position: absolute; left: -180px; top: -150px; width: 680px; height: 680px;
    border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, rgba(34,211,238,0.22) 0%, transparent 70%);
  }
  .aura-br {
    position: absolute; right: -180px; bottom: -150px; width: 680px; height: 680px;
    border-radius: 50%; pointer-events: none;
    background: radial-gradient(circle, rgba(168,85,247,0.18) 0%, transparent 70%);
  }
  .serif-it { font-family: "Instrument Serif", Georgia, serif; font-style: italic; font-weight: 400; }

  .top-pill {
    position: absolute; left: 50%; top: 96px; transform: translateX(-50%);
    height: 52px; padding: 0 30px; border-radius: 999px;
    background: ${P.cardBg}; border: 1.5px solid ${P.cardBorder};
    box-shadow: ${P.cardShadow};
    display: inline-flex; align-items: center; gap: 12px;
    font-size: ${portrait ? 18 : 15}px; font-weight: 800; letter-spacing: 0.12em;
    color: ${P.ink}; white-space: nowrap; z-index: 5;
  }
  .top-dot {
    width: 11px; height: 11px; border-radius: 50%;
    background: ${P.acc}; box-shadow: 0 0 12px ${P.acc}; flex-shrink: 0;
  }

  .k-card {
    background: ${P.cardBg};
    border: 1.5px solid ${P.cardBorder};
    border-radius: 34px;
    box-shadow: ${P.cardShadow};
  }
  .arch-win {
    position: relative; border-radius: 22px; overflow: hidden;
    background: #F5EFE2; border: 1.5px solid rgba(15, 23, 42, 0.12);
  }
  .arch-mark {
    position: absolute; border-radius: 8px;
    background: ${P.acc}; opacity: 0.28;
    box-shadow: 0 0 0 3px ${P.acc};
  }

  .fitbox { display: flex; align-items: center; justify-content: center; overflow: hidden; }
  .fit {
    width: 100%; font-weight: 800; line-height: 1.16 !important; letter-spacing: -0.035em;
    color: ${P.ink}; padding: 0.1em 0;
    overflow-wrap: normal; word-break: normal; hyphens: none;
  }
  .k-hl-pill {
    display: inline-block; padding: 0.04em 0.24em 0.12em; margin: 0.03em 0.02em;
    border-radius: 0.24em; background: ${P.acc}; color: ${P.onAcc};
    box-shadow: 0 12px 30px ${P.accSoft};
    line-height: 1.06;
  }

  .mini-tag {
    display: inline-flex; align-items: center; padding: 14px 28px;
    border-radius: 999px; font-size: ${portrait ? 24 : 18}px; font-weight: 700;
    white-space: nowrap;
  }
  .mini-tag-muted {
    background: ${P.cardBg}; color: ${P.subInk}; border: 2px solid ${P.cardBorder};
  }
  .mini-tag-acc {
    background: ${P.acc}; color: ${P.onAcc}; box-shadow: 0 12px 28px ${P.accSoft};
  }

  .vf-br { position: absolute; width: 104px; height: 104px; border-color: ${P.acc}; border-style: solid; border-width: 0; }
  .vf-tl { border-left-width: 6px; border-top-width: 6px; border-top-left-radius: 18px; }
  .vf-tr { border-right-width: 6px; border-top-width: 6px; border-top-right-radius: 18px; }
  .vf-bl { border-left-width: 6px; border-bottom-width: 6px; border-bottom-left-radius: 18px; }
  .vf-brr { border-right-width: 6px; border-bottom-width: 6px; border-bottom-right-radius: 18px; }
</style>
</head>
<body>
  <div class="frame ${variant}">
    <div class="bg-grid"></div>
    ${bokehHtml}
    ${innerHtml}
  </div>
</body>
</html>`;
}
