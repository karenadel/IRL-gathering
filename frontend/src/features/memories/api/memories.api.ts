import api from "../../../api/client";

export interface MemoryAuthor {
  id: string | null;
  fullName: string;
  profilePhotoUrl?: string | null;
}

export interface MemoryComment {
  id: string;
  author: MemoryAuthor;
  content: string;
  createdAt: string;
}

export interface MemoryItem {
  id: string;
  author: MemoryAuthor;
  note: string | null;
  photoUrl: string | null;
  createdAt: string;
  reactionCount: number;
  hasReacted: boolean;
  comments: MemoryComment[];
}

export interface CreateMemoryInput {
  note?: string;
  photoUrl?: string;
}

export interface UpdateMemoryInput {
  note?: string | null;
  photoUrl?: string | null;
}

const memoriesPath = (outingId: string) =>
  `/outings/${encodeURIComponent(outingId)}/memories`;

export const getOutingMemories = async (
  outingId: string,
): Promise<MemoryItem[]> => {
  const response = await api.get<{ memories: MemoryItem[] }>(
    memoriesPath(outingId),
  );
  return response.data.memories;
};

export const createMemory = async (
  outingId: string,
  input: CreateMemoryInput,
): Promise<MemoryItem> => {
  const response = await api.post<MemoryItem>(memoriesPath(outingId), input);
  return response.data;
};

export const updateMemory = async (
  outingId: string,
  memoryId: string,
  input: UpdateMemoryInput,
): Promise<MemoryItem> => {
  const response = await api.patch<MemoryItem>(
    `${memoriesPath(outingId)}/${encodeURIComponent(memoryId)}`,
    input,
  );
  return response.data;
};

export const addMemoryComment = async (
  outingId: string,
  memoryId: string,
  content: string,
): Promise<MemoryComment> => {
  const response = await api.post<MemoryComment>(
    `${memoriesPath(outingId)}/${encodeURIComponent(memoryId)}/comments`,
    { content },
  );
  return response.data;
};

export const deleteMemory = async (
  outingId: string,
  memoryId: string,
): Promise<void> => {
  await api.delete(
    `${memoriesPath(outingId)}/${encodeURIComponent(memoryId)}`,
  );
};

export const deleteMemoryComment = async (
  outingId: string,
  memoryId: string,
  commentId: string,
): Promise<void> => {
  await api.delete(
    `${memoriesPath(outingId)}/${encodeURIComponent(memoryId)}/comments/${encodeURIComponent(commentId)}`,
  );
};

export const updateMemoryComment = async (
  outingId: string,
  memoryId: string,
  commentId: string,
  content: string,
): Promise<MemoryComment> => {
  const response = await api.patch<MemoryComment>(
    `${memoriesPath(outingId)}/${encodeURIComponent(memoryId)}/comments/${encodeURIComponent(commentId)}`,
    { content },
  );
  return response.data;
};

export const setMemoryReaction = async (
  outingId: string,
  memoryId: string,
  active: boolean,
): Promise<{ reactionCount: number; hasReacted: boolean }> => {
  const url = `${memoriesPath(outingId)}/${encodeURIComponent(memoryId)}/reaction`;
  const response = active
    ? await api.put<{ reactionCount: number; hasReacted: boolean }>(url)
    : await api.delete<{ reactionCount: number; hasReacted: boolean }>(url);
  return response.data;
};
