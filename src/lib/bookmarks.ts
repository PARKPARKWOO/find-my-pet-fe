import { z } from "zod";
import type { MissingAnimalStatus } from "./homeFeed";

const postId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const row = z.object({
  id: postId,
  title: z.string(),
  missingAnimalStatus: z.enum(["SEARCHING", "SEEN", "FOUND"]),
});
export type Bookmark = z.infer<typeof row>;

const response = z.object({ success: z.literal(true), data: z.array(row) });
export function parseBookmarks(value: unknown): Bookmark[] {
  return response.parse(value).data;
}

export function bookmarkAction(items: Bookmark[] | null, id: string, status: MissingAnimalStatus) {
  if (!items || !postId.safeParse(id).success) return null;
  if (items.some(item => item.id === id)) return "delete";
  return status === "SEARCHING" || status === "SEEN" ? "post" : null;
}
