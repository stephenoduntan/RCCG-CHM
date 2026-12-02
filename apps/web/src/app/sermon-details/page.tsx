import { Metadata } from "next";
import { DEFAULT_SERMON } from "@/lib/sermons-data";
import { fetchSanityLatestSermons, fetchSanityRelatedSermons } from "@/lib/sanity/fetcher";
import { SermonWatchDetailView } from "@/components/sermons/SermonWatchDetailView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `${DEFAULT_SERMON.title} | RCCG Court of His Majesty`,
  description: DEFAULT_SERMON.description,
  openGraph: {
    title: `${DEFAULT_SERMON.title} | RCCG Court of His Majesty`,
    description: DEFAULT_SERMON.description,
    images: [
      {
        url: DEFAULT_SERMON.thumbnail,
        width: 1200,
        height: 630,
        alt: DEFAULT_SERMON.title,
      },
    ],
  },
};

export default async function SermonDetailsPage() {
  const latest = await fetchSanityLatestSermons();
  const activeSermon = latest[0] || DEFAULT_SERMON;
  const related = latest[0] ? await fetchSanityRelatedSermons(latest[0].id) : [];

  return <SermonWatchDetailView sermon={activeSermon} relatedSermons={related} />;
}
