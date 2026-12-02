import { revalidatePath } from "next/cache";

const ALL_REVALIDATE_PATHS = [
  "/",
  "/sermons",
  "/events",
  "/leadership",
  "/groups",
  "/blog",
  "/gallery",
  "/house-fellowship",
  "/watch-online",
  "/management",
  "/api/content",
];

export function revalidateAllPublicPaths(extraPaths: string[] = []) {
  for (const p of ALL_REVALIDATE_PATHS) {
    revalidatePath(p);
  }
  revalidatePath("/sermons/[slug]", "page");
  revalidatePath("/events/[slug]", "page");
  revalidatePath("/blog/[slug]", "page");
  for (const ep of extraPaths) {
    if (ep && ep.startsWith("/")) {
      revalidatePath(ep);
    }
  }
}
