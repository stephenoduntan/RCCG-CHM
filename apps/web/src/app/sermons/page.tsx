import type { Metadata } from "next";
import { fetchSanitySermonsRevalidated } from "@/lib/sanity/fetcher";
import { SermonsView } from "@/components/sermons/SermonsView";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Sermons",
  description:
    "Catch up on our latest Sunday messages, spiritual foundations, and sermon series from RCCG Court of His Majesty.",
};

export default async function SermonsPage() {
  const initialSermons = await fetchSanitySermonsRevalidated(60);

  return <SermonsView initialSermons={initialSermons} />;
}
