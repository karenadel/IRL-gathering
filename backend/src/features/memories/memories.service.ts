import { prisma } from "../../config/prisma";
import { AppError } from "../../shared/errors";
import type { AuthContext } from "../auth/middleware";
import { getOutingDetails, visibleOutingWhere } from "../outings/outings.service";

export function positiveId(value: unknown): number {
  const id = typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(id)) throw new AppError(400, "VALIDATION_ERROR", "Invalid ID");
  return id;
}

function bodyFrom(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
    Object.keys(value).some((key) => !keys.includes(key))) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid request body");
  }
  return value as Record<string, unknown>;
}

export function memoryInputFrom(value: unknown) {
  const body = bodyFrom(value, ["note", "photoUrl"]);
  if ((body.note != null && typeof body.note !== "string") ||
    (body.photoUrl != null && typeof body.photoUrl !== "string")) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid note or photo URL");
  }
  const note = typeof body.note === "string" ? body.note.trim() : null;
  const photoUrl = typeof body.photoUrl === "string" ? body.photoUrl.trim() : null;
  if ((!note && !photoUrl) || (note && note.length > 2000) ||
    (photoUrl && (photoUrl.length > 2048 || !/^https:\/\//i.test(photoUrl)))) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide a note (up to 2000 characters) and/or one HTTPS photo URL");
  }
  return { note, photoUrl };
}

export function commentInputFrom(value: unknown) {
  const body = bodyFrom(value, ["content"]);
  if (typeof body.content !== "string" || !body.content.trim() || body.content.trim().length > 2000) {
    throw new AppError(400, "VALIDATION_ERROR", "Provide a comment of 1–2000 characters");
  }
  return body.content.trim();
}

async function visibleOuting(auth: AuthContext, outingId: number) {
  // The shared detail rule covers audience, mutual blocks, removal and deleted hosts.
  await getOutingDetails(auth, outingId);
  const outing = await prisma.outing.findUnique({
    where: { outingId }, select: { hostStudentId: true, status: true, endAt: true },
  });
  if (!outing) throw new AppError(404, "OUTING_NOT_FOUND", "Outing does not exist");
  return outing;
}

async function visibleMemory(auth: AuthContext, outingId: number, memoryId: number) {
  const memory = await prisma.memory.findUnique({ where: { memoryId }, select: { outingId: true } });
  if (!memory || memory.outingId !== outingId) throw new AppError(404, "MEMORY_NOT_FOUND", "Memory does not exist");
  await visibleOuting(auth, outingId);
}

const photoField = (profilePhotoUrl: string | null) =>
  profilePhotoUrl ? { profilePhotoUrl } : {};

const author = (
  id: number,
  user: { fullName: string; deletedAt: Date | null; profilePhotoUrl?: string | null },
) => user.deletedAt
  ? { id: null, fullName: "Deleted account" }
  : { id: String(id), fullName: user.fullName, ...photoField(user.profilePhotoUrl ?? null) };

const memorySelect = (viewerId: number) => ({
  memoryId: true, studentId: true, note: true, photoUrl: true, createdAt: true,
  student: { select: { user: { select: { fullName: true, deletedAt: true, profilePhotoUrl: true } } } },
  comments: {
    orderBy: [{ createdAt: "asc" as const }, { commentId: "asc" as const }],
    select: {
      commentId: true, studentId: true, content: true, createdAt: true,
      student: { select: { user: { select: { fullName: true, deletedAt: true, profilePhotoUrl: true } } } },
    },
  },
  _count: { select: { reactions: true } },
  reactions: { where: { studentId: viewerId }, select: { studentId: true } },
});

type MemoryRow = {
  memoryId: number; studentId: number; note: string | null; photoUrl: string | null; createdAt: Date;
  student: { user: { fullName: string; deletedAt: Date | null; profilePhotoUrl: string | null } };
  comments: {
    commentId: number; studentId: number; content: string; createdAt: Date;
    student: { user: { fullName: string; deletedAt: Date | null; profilePhotoUrl: string | null } };
  }[];
  _count: { reactions: number };
  reactions: { studentId: number }[];
};

function memoryView(row: MemoryRow) {
  return {
    id: String(row.memoryId),
    author: author(row.studentId, row.student.user),
    note: row.note, photoUrl: row.photoUrl, createdAt: row.createdAt,
    reactionCount: row._count.reactions,
    hasReacted: row.reactions.length > 0,
    comments: row.comments.map((comment) => ({
      id: String(comment.commentId),
      author: author(comment.studentId, comment.student.user),
      content: comment.content, createdAt: comment.createdAt,
    })),
  };
}

export async function listMemories(auth: AuthContext, outingId: number) {
  await visibleOuting(auth, outingId);
  const rows = await prisma.memory.findMany({
    where: { outingId },
    orderBy: [{ createdAt: "desc" }, { memoryId: "desc" }],
    select: memorySelect(auth.user.userId),
  });
  return rows.map(memoryView);
}

export async function createMemory(auth: AuthContext, outingId: number, input: ReturnType<typeof memoryInputFrom>) {
  const outing = await visibleOuting(auth, outingId);
  if (outing.status === "cancelled" || outing.endAt >= new Date()) {
    throw new AppError(409, "OUTING_STATE_CONFLICT", "Memories open after the outing ends");
  }
  const studentId = auth.user.userId;
  if (outing.hostStudentId !== studentId) {
    const participation = await prisma.participation.findUnique({
      where: { studentId_outingId: { studentId, outingId } },
      select: { joinStatus: true, attendanceStatus: true },
    });
    if (participation?.joinStatus !== "accepted" || participation.attendanceStatus !== "attended") {
      throw new AppError(403, "MEMORY_NOT_ELIGIBLE", "Only the host or an attended participant may add a memory");
    }
  }
  const row = await prisma.memory.create({
    data: { outingId, studentId, ...input },
    select: { memoryId: true, note: true, photoUrl: true, createdAt: true },
  });
  return { id: String(row.memoryId), author: { id: String(studentId), fullName: auth.user.fullName },
    note: row.note, photoUrl: row.photoUrl, createdAt: row.createdAt, reactionCount: 0, hasReacted: false, comments: [] };
}

export async function updateOwnMemory(
  auth: AuthContext,
  outingId: number,
  memoryId: number,
  input: ReturnType<typeof memoryInputFrom>,
) {
  const memory = await prisma.memory.findUnique({
    where: { memoryId },
    select: { studentId: true, outingId: true },
  });
  if (!memory || memory.outingId !== outingId) {
    throw new AppError(404, "MEMORY_NOT_FOUND", "Memory not found");
  }
  if (memory.studentId !== auth.user.userId) {
    throw new AppError(403, "MEMORY_EDIT_FORBIDDEN", "Only the Memory author may edit it");
  }
  const updated = await prisma.memory.update({
    where: { memoryId },
    data: input,
    select: memorySelect(auth.user.userId),
  }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new AppError(404, "MEMORY_NOT_FOUND", "Memory not found");
    }
    throw error;
  });
  return memoryView(updated);
}

export async function addComment(auth: AuthContext, outingId: number, memoryId: number, content: string) {
  await visibleMemory(auth, outingId, memoryId);
  const row = await prisma.memoryComment.create({
    data: { memoryId, studentId: auth.user.userId, content },
    select: { commentId: true, createdAt: true },
  });
  return { id: String(row.commentId), author: author(auth.user.userId, auth.user),
    content, createdAt: row.createdAt };
}

export async function setReaction(auth: AuthContext, outingId: number, memoryId: number, active: boolean) {
  await visibleMemory(auth, outingId, memoryId);
  const key = { studentId_memoryId: { studentId: auth.user.userId, memoryId } };
  if (active) {
    await prisma.memoryReaction.upsert({
      where: key, create: { studentId: auth.user.userId, memoryId }, update: {},
    });
  } else {
    await prisma.memoryReaction.deleteMany({ where: { studentId: auth.user.userId, memoryId } });
  }
  return { reactionCount: await prisma.memoryReaction.count({ where: { memoryId } }), hasReacted: active };
}

export async function listMemoryNotifications(auth: AuthContext) {
  const userId = auth.user.userId;
  const blocks = await prisma.userBlock.findMany({
    where: { OR: [{ blockingUserId: userId }, { blockedUserId: userId }] },
    select: { blockingUserId: true, blockedUserId: true },
  });
  const excluded = [...new Set([userId, ...blocks.flatMap(b => [b.blockingUserId, b.blockedUserId])])];
  const where = {
    memory: { studentId: userId, outing: { ...visibleOutingWhere(auth), removedAt: null } },
    studentId: { notIn: excluded },
    student: { user: { deletedAt: null } },
  };
  const select = {
    memoryId: true, studentId: true, createdAt: true,
    student: { select: { user: { select: { fullName: true } } } },
    memory: { select: { outingId: true, outing: { select: { title: true } } } },
  };
  const [comments, reactions] = await prisma.$transaction([
    prisma.memoryComment.findMany({ where, select: { ...select, commentId: true }, orderBy: [{ createdAt: "desc" }, { commentId: "desc" }], take: 100 }),
    prisma.memoryReaction.findMany({ where: { ...where, createdAt: { not: null } }, select, orderBy: [{ createdAt: "desc" }, { memoryId: "desc" }, { studentId: "desc" }], take: 100 }),
  ]);
  const candidates = [
    ...comments.map(row => ({ ...row, id: `memory-comment:${row.commentId}`, kind: "memory_comment" as const })),
    ...reactions.map(row => ({ ...row, id: `memory-love:${row.memoryId}:${row.studentId}:${row.createdAt!.toISOString()}`, kind: "memory_love" as const })),
  ];
  return candidates
    .sort((a, b) => b.createdAt!.getTime() - a.createdAt!.getTime() || a.id.localeCompare(b.id))
    .slice(0, 100).map(row => ({
      id: row.id, kind: row.kind,
      title: row.kind === "memory_love" ? "Your memory received love" : "New comment on your memory",
      detail: `${row.student.user.fullName} ${row.kind === "memory_love" ? "loved" : "commented on"} your memory · ${row.memory.outing.title}`,
      href: `/student/outings/${row.memory.outingId}#memory-${row.memoryId}`,
      date: row.createdAt!.toISOString(),
    }));
}

export async function removeOwnComment(auth: AuthContext, outingId: number, memoryId: number, commentId: number) {
  const comment = await prisma.memoryComment.findUnique({
    where: { commentId }, select: { studentId: true, memoryId: true, memory: { select: { outingId: true } } },
  });
  if (!comment || comment.memoryId !== memoryId || comment.memory.outingId !== outingId) {
    throw new AppError(404, "COMMENT_NOT_FOUND", "Comment not found");
  }
  if (comment.studentId !== auth.user.userId) {
    throw new AppError(403, "COMMENT_DELETE_FORBIDDEN", "Only the comment author may remove it");
  }
  const removed = await prisma.memoryComment.deleteMany({
    where: { commentId, memoryId, studentId: auth.user.userId },
  });
  if (!removed.count) throw new AppError(404, "COMMENT_NOT_FOUND", "Comment not found");
}

export async function updateOwnComment(auth: AuthContext, outingId: number, memoryId: number, commentId: number, content: string) {
  const comment = await prisma.memoryComment.findUnique({
    where: { commentId }, select: { studentId: true, memoryId: true, memory: { select: { outingId: true } } },
  });
  if (!comment || comment.memoryId !== memoryId || comment.memory.outingId !== outingId) {
    throw new AppError(404, "COMMENT_NOT_FOUND", "Comment not found");
  }
  if (comment.studentId !== auth.user.userId) {
    throw new AppError(403, "COMMENT_EDIT_FORBIDDEN", "Only the comment author may edit it");
  }
  const updated = await prisma.memoryComment.update({
    where: { commentId }, data: { content }, select: { createdAt: true },
  }).catch((error: unknown) => {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2025") {
      throw new AppError(404, "COMMENT_NOT_FOUND", "Comment not found");
    }
    throw error;
  });
  return { id: String(commentId), author: author(auth.user.userId, auth.user), content, createdAt: updated.createdAt };
}

export async function removeOwnMemory(auth: AuthContext, outingId: number, memoryId: number) {
  await prisma.$transaction(async (tx) => {
    const [locked] = await tx.$queryRaw<{ memoryId: number }[]>`
      SELECT "memoryId" FROM "Memory" WHERE "memoryId" = ${memoryId} FOR UPDATE
    `;
    if (!locked) throw new AppError(404, "MEMORY_NOT_FOUND", "Memory not found");
    const memory = await tx.memory.findUniqueOrThrow({
      where: { memoryId }, select: { outingId: true, studentId: true },
    });
    if (memory.outingId !== outingId) throw new AppError(404, "MEMORY_NOT_FOUND", "Memory not found");
    if (memory.studentId !== auth.user.userId) {
      throw new AppError(403, "MEMORY_DELETE_FORBIDDEN", "Only the Memory author may remove it");
    }
    // Delete dependent interactions atomically so no orphan comments/reactions
    // survive and the Memory cannot remain partially removed.
    await tx.memoryComment.deleteMany({ where: { memoryId } });
    await tx.memoryReaction.deleteMany({ where: { memoryId } });
    await tx.memory.delete({ where: { memoryId } });
  });
}
