import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { prisma } from "../src/lib/db";
import { RENDER_DIR } from "../src/lib/paths";
import {
  serializeThumbnails,
  parseThumbnails,
  resolveThumbnailChromiumLaunchOptions,
  type ThumbSpec,
} from "../src/lib/thumbnails";
import { thumbsDir, THUMB_KEYS } from "../src/lib/thumbnails/types";
import { generatedVideos } from "../src/lib/schedule/board-read";
import { createBoardPlan } from "../src/lib/schedule/board-store";
import { addDays, todayIn, DEFAULT_TIMEZONE } from "../src/lib/schedule/reference-time";
import { requireIsolation } from "./setup/isolation";

after(() => prisma.$disconnect());

async function seedReadyEpisode(bookId: string, uploadId: string, userId: string | null, title: string): Promise<string> {
  const ep = await prisma.episode.create({
    data: {
      userId,
      bookId,
      uploadId,
      status: "DONE",
      title,
      description: "High-tech book reel insight.",
      hook: "Stop reading passively.",
      cta: "Follow @between_pages",
      hashtags: '["#books","#bookreel"]',
      durationSec: 36,
    },
  });
  const dir = thumbsDir(ep.id);
  await fs.mkdir(dir, { recursive: true });
  await fs.mkdir(RENDER_DIR, { recursive: true });
  const thumbs: ThumbSpec[] = THUMB_KEYS.map((key) => ({
    key,
    aspect: key.startsWith("9x16") ? "9:16" : "16:9",
    variant: key.split("-")[1] as ThumbSpec["variant"],
    path: path.join(dir, `${key}.jpg`),
    width: 1080,
    height: 1920,
    rev: 1,
  }));
  for (const t of thumbs) await fs.writeFile(t.path, "poster");
  const mp4 = path.join(RENDER_DIR, `${ep.id}.mp4`);
  await fs.writeFile(mp4, Buffer.alloc(4096));
  await prisma.episode.update({
    where: { id: ep.id },
    data: { videoPath: mp4, thumbnails: serializeThumbnails(thumbs) },
  });
  return ep.id;
}

test("strict approved operators (vims2023 & 01day01k) see and schedule ownerless and cross-operator videos while strangers cannot", async () => {
  requireIsolation("operator visibility test runs in isolated db");

  const vims = await prisma.user.upsert({
    where: { email: "vims2023@gmail.com" },
    update: {},
    create: { email: "vims2023@gmail.com" },
  });
  const day01 = await prisma.user.upsert({
    where: { email: "01day01k@gmail.com" },
    update: {},
    create: { email: "01day01k@gmail.com" },
  });
  const legacy = await prisma.user.create({
    data: { email: `prelock-${randomUUID()}@example.com` },
  });
  const stranger = await prisma.user.create({
    data: { email: `stranger-${randomUUID()}@example.test` },
  });

  const book = await prisma.book.create({
    data: { title: "Operator Shared Book", rightsStatus: "in-copyright" },
  });
  const upload = await prisma.upload.create({
    data: { userId: null, bookId: book.id, status: "DONE", kind: "pdf" },
  });

  const ownerlessId = await seedReadyEpisode(book.id, upload.id, null, "Ownerless Legacy Video");
  const siblingId = await seedReadyEpisode(book.id, upload.id, day01.id, "Sibling Operator Video");
  const prelockId = await seedReadyEpisode(book.id, upload.id, legacy.id, "Pre-lock Operator Video");

  // vims2023@gmail.com sees ALL 3 generated videos on /schedule and can select & schedule them!
  const vimsVideos = await generatedVideos(vims.id, { pageSize: 48 });
  const visibleIds = new Set(vimsVideos.items.map((v) => v.id));
  assert.ok(visibleIds.has(ownerlessId), "vims2023 sees ownerless (userId: null) video");
  assert.ok(visibleIds.has(siblingId), "vims2023 sees 01day01k video");
  assert.ok(visibleIds.has(prelockId), "vims2023 sees pre-lock video");
  assert.ok(vimsVideos.selectableIds.includes(ownerlessId));
  assert.ok(vimsVideos.selectableIds.includes(siblingId));
  assert.ok(vimsVideos.selectableIds.includes(prelockId));

  const draft = await createBoardPlan(vims.id, {
    startDate: addDays(todayIn(DEFAULT_TIMEZONE), 2),
    days: 2,
    seed: 101,
    creationIds: [ownerlessId, siblingId, prelockId],
    madeForKids: false,
  });
  assert.ok(draft.id);
  assert.equal(draft.warnings.length, 0, "zero ownership warnings when scheduling across approved operator accounts");

  // Non-allowlisted stranger sees 0 of those videos on /schedule
  const strangerVideos = await generatedVideos(stranger.id, { pageSize: 48 });
  assert.equal(strangerVideos.items.length, 0);
});

test("resolveThumbnailChromiumLaunchOptions returns valid Playwright launch options and parseThumbnails remaps Windows .bookreel paths", () => {
  const opts = resolveThumbnailChromiumLaunchOptions();
  assert.ok(typeof opts.timeout === "number" && opts.timeout > 0);

  const migrated = parseThumbnails({
    thumbnails: JSON.stringify([
      {
        key: "9x16-bold",
        aspect: "9:16",
        variant: "bold",
        path: "G:\\YT-Book\\.bookreel\\thumbs\\cmtest123\\9x16-bold.jpg",
        width: 1080,
        height: 1920,
        rev: 1,
      },
    ]),
  });
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].path, path.join(thumbsDir("cmtest123"), "9x16-bold.jpg"));
});
