import { prisma } from "@/lib/db";
import { isSharedWorkspaceOperator, visibleTo } from "@/lib/episodes/visibility";
import { parseThumbnails } from "@/lib/thumbnails/store";
import { posterFields, publicThumbs, type PublicThumb } from "@/lib/episode-view";
import type { AttemptIdentity } from "./attempt-groups";

export interface EpisodeListItem extends AttemptIdentity {
  id: string;
  title: string | null;
  status: string;
  step: string;
  error: string | null;
  theme: string;
  partNumber: number;
  seriesTotal: number;
  durationSec: number | null;
  createdAt: Date;
  bookTitle: string;
  thumbnails: PublicThumb[];
  /** The poster the operator picked, or null for "no choice made". */
  thumbChoice: string | null;
  /** The operator's headline override, or null for the generated one. */
  thumbHeadline: string | null;
}

/**
 * The library listing, as a plain function of the viewer.
 *
 * This lives outside the route handler for the same reason `createUpload`
 * does: `requireUser()` reads `cookies()`, which throws outside a request
 * scope, so a test that calls the route directly can only ever assert on that
 * throw. Keeping the query here lets the visibility rule — the security-
 * relevant part — be tested directly, and leaves the route responsible for
 * exactly one thing: establishing who is asking.
 *
 * Visibility matches `GET /api/episodes/[id]` exactly: an episode is visible
 * when it has no owner, or when its owner is the viewer. Episodes created
 * before sign-in existed carry no `userId`, and excluding them would empty
 * the operator's own library.
 */
export async function listEpisodes(userId: string): Promise<EpisodeListItem[]> {
  await isSharedWorkspaceOperator(userId);
  const rows = await prisma.episode.findMany({
    where: visibleTo(userId),
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      bookId: true,
      contentIdeaId: true,
      ideaKey: true,
      kind: true,
      startedAt: true,
      updatedAt: true,
      title: true,
      status: true,
      step: true,
      error: true,
      theme: true,
      partNumber: true,
      seriesTotal: true,
      durationSec: true,
      createdAt: true,
      thumbnails: true,
      thumbChoice: true,
      thumbHeadline: true,
      book: { select: { title: true } },
    },
  });

  return rows.map((e) => ({
    id: e.id,
    bookId: e.bookId,
    contentIdeaId: e.contentIdeaId,
    ideaKey: e.ideaKey,
    kind: e.kind,
    startedAt: e.startedAt,
    updatedAt: e.updatedAt,
    title: e.title,
    status: e.status,
    step: e.step,
    error: e.error,
    theme: e.theme,
    partNumber: e.partNumber,
    seriesTotal: e.seriesTotal,
    durationSec: e.durationSec,
    createdAt: e.createdAt,
    bookTitle: e.book.title,
    // Lets the library grid show a real poster instead of a placeholder.
    thumbnails: publicThumbs(parseThumbnails(e)),
    ...posterFields(e),
  }));
}
