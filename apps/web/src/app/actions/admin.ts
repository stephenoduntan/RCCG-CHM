"use server";

import { getSanityWriteClient, serverReadClient } from "@/lib/sanity/server";
import { ADMIN_PORTAL_BUNDLE_QUERY } from "@/lib/sanity/queries";
import {
  mapSanitySermon,
  mapSanityEvent,
  mapSanityLeader,
  mapSanityGroup,
  mapSanityAnnouncement,
  mapSanityBlog,
  mapSanityGallery,
  plainTextToPortableText,
  GroupItem,
  AnnouncementItem,
} from "@/lib/sanity/fetcher";
import { Sermon } from "@/lib/sermons-data";
import { EventItem } from "@/lib/events-data";
import { Leader, LeadershipTier } from "@/lib/leadership-data";
import { BlogPost } from "@/lib/blog-data";
import { GalleryImage } from "@/lib/gallery-data";
import { revalidateAllPublicPaths } from "@/lib/revalidate";

export interface DonationRecord {
  _id: string;
  reference: string;
  donorName: string;
  donorEmail: string;
  amount: number;
  currency: string;
  category: string;
  subaccountCode?: string;
  country?: string;
  channel?: string;
  status: string;
  paidAt?: string;
  verifiedVia?: string;
}

export interface AdminPortalBundle {
  sermons: Sermon[];
  events: EventItem[];
  leadership: Leader[];
  groups: GroupItem[];
  announcements: AnnouncementItem[];
  blogs: BlogPost[];
  gallery: GalleryImage[];
  donations: DonationRecord[];
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 88) || `item-${Date.now()}`
  );
}

/**
 * Fetch complete Admin Portal dataset (including both Published and Unpublished/Draft items).
 */
export async function fetchAdminPortalBundleAction(): Promise<{
  success: boolean;
  data?: AdminPortalBundle;
  error?: string;
}> {
  try {
    const raw = await serverReadClient.fetch(ADMIN_PORTAL_BUNDLE_QUERY, {}, { cache: "no-store" });

    return {
      success: true,
      data: {
        sermons: Array.isArray(raw?.sermons) ? raw.sermons.map(mapSanitySermon) : [],
        events: Array.isArray(raw?.events) ? raw.events.map(mapSanityEvent) : [],
        leadership: Array.isArray(raw?.leadership) ? raw.leadership.map(mapSanityLeader) : [],
        groups: Array.isArray(raw?.groups)
          ? raw.groups.map((g: any, idx: number) => mapSanityGroup(g, idx))
          : [],
        announcements: Array.isArray(raw?.announcements)
          ? raw.announcements.map(mapSanityAnnouncement)
          : [],
        blogs: Array.isArray(raw?.blogs)
          ? raw.blogs.map((b: any) => ({
              ...mapSanityBlog(b),
              _sanityId: b._id,
              isPublished: b.isPublished !== false,
            }))
          : [],
        gallery: Array.isArray(raw?.gallery)
          ? raw.gallery.map((g: any) => ({
              ...mapSanityGallery(g),
              _sanityId: g._id,
              isPublished: g.isPublished !== false,
            }))
          : [],
        donations: Array.isArray(raw?.donations) ? raw.donations : [],
      },
    };
  } catch (error) {
    console.error("[Admin Action] Failed to load admin bundle:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to load CMS records",
    };
  }
}

/**
 * Server Action: Unpublish / Republish any Sanity document via `patch().set({ isPublished }).commit()`.
 */
export async function togglePublishStatusAction(
  sanityId: string,
  nextIsPublished: boolean
): Promise<{ success: boolean; isPublished?: boolean; error?: string }> {
  try {
    if (!sanityId || typeof sanityId !== "string") {
      return { success: false, error: "Invalid document ID" };
    }

    const writeClient = getSanityWriteClient();
    const cleanId = sanityId.replace(/^drafts\./, "");

    await writeClient.patch(cleanId).set({ isPublished: Boolean(nextIsPublished) }).commit();

    revalidateAllPublicPaths();

    return { success: true, isPublished: Boolean(nextIsPublished) };
  } catch (error) {
    console.error("[Admin Action] Failed to toggle publish status:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to update publish status",
    };
  }
}

/**
 * Server Action: Delete a Sanity document permanently.
 */
export async function deleteSanityDocumentAction(
  sanityId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!sanityId) return { success: false, error: "Missing document ID" };
    const writeClient = getSanityWriteClient();
    const cleanId = sanityId.replace(/^drafts\./, "");
    await writeClient.delete(cleanId);
    revalidateAllPublicPaths();
    return { success: true };
  } catch (error) {
    console.error("[Admin Action] Delete failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Delete failed",
    };
  }
}

/**
 * Server Action: Create or Update a Sermon in Sanity.
 */
export async function saveSermonAction(input: {
  sanityId?: string;
  title: string;
  speaker: string;
  series: string;
  date: string;
  duration: string;
  biblePassage: string;
  youtubeId: string;
  description: string;
  thumbnailUrl: string;
  keyPoints: string[];
  isPublished?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const writeClient = getSanityWriteClient();
    const slugCurrent = slugify(input.title);
    const fields = {
      title: input.title.trim(),
      slug: { _type: "slug", current: slugCurrent },
      speaker: input.speaker.trim() || "Pastor Fred Odekhian",
      series: input.series.trim() || "Sunday Service",
      date: input.date.trim(),
      duration: input.duration.trim() || "1 hr",
      biblePassage: input.biblePassage.trim(),
      youtubeId: input.youtubeId.trim(),
      thumbnailUrl: input.thumbnailUrl.trim() || "/images/sermons/sermon-hero-video.png",
      description: plainTextToPortableText(input.description),
      keyPoints: input.keyPoints.filter(Boolean),
      isPublished: input.isPublished !== false,
    };

    if (input.sanityId) {
      await writeClient.patch(input.sanityId.replace(/^drafts\./, "")).set(fields).commit();
    } else {
      await writeClient.create({
        _type: "sermon",
        ...fields,
      });
    }

    revalidateAllPublicPaths([`/sermons/${slugCurrent}`]);
    return { success: true };
  } catch (error) {
    console.error("[Admin Action] Save sermon failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save sermon",
    };
  }
}

/**
 * Server Action: Create or Update an Event in Sanity.
 */
export async function saveEventAction(input: {
  sanityId?: string;
  title: string;
  theme: string;
  date: string;
  startDateIso: string;
  endDateIso?: string;
  time: string;
  venue: string;
  badge: string;
  posterImageUrl: string;
  videoUrl?: string;
  description: string;
  isPast: boolean;
  isFeatured?: boolean;
  isPublished?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const writeClient = getSanityWriteClient();
    const slugCurrent = slugify(input.title);
    const startIso = input.startDateIso || new Date().toISOString();

    if (input.isFeatured) {
      const existingFeatured: string[] = await writeClient.fetch(
        `*[_type == "event" && isFeatured == true]._id`
      );
      for (const fid of existingFeatured) {
        if (fid !== input.sanityId) {
          await writeClient.patch(fid).set({ isFeatured: false }).commit();
        }
      }
    }

    const fields: Record<string, any> = {
      title: input.title.trim(),
      slug: { _type: "slug", current: slugCurrent },
      theme: input.theme.trim(),
      date: input.date.trim(),
      startDate: startIso,
      time: input.time.trim() || "6:00 PM Daily",
      venue: input.venue.trim() || "Main Auditorium, RCCG Court of His Majesty",
      badge: input.badge.trim() || "Church Event",
      posterImageUrl: input.posterImageUrl.trim() || "/images/events/fod-2026-poster.webp",
      videoUrl: (input.videoUrl || "").trim(),
      description: plainTextToPortableText(input.description),
      isPast: Boolean(input.isPast),
      isFeatured: Boolean(input.isFeatured),
      isPublished: input.isPublished !== false,
    };

    if (input.endDateIso) {
      fields.endDate = input.endDateIso;
    }

    if (input.sanityId) {
      await writeClient.patch(input.sanityId.replace(/^drafts\./, "")).set(fields).commit();
    } else {
      await writeClient.create({
        _type: "event",
        ...fields,
      });
    }

    revalidateAllPublicPaths([`/events/${slugCurrent}`]);
    return { success: true };
  } catch (error) {
    console.error("[Admin Action] Save event failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save event",
    };
  }
}

/**
 * Server Action: Create or Update a Leadership member in Sanity.
 */
export async function saveLeadershipAction(input: {
  sanityId?: string;
  name: string;
  role: string;
  category: LeadershipTier;
  imageUrl: string;
  bio: string;
  order: number;
  isPublished?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const writeClient = getSanityWriteClient();
    const slugCurrent = slugify(input.name);
    const fields = {
      name: input.name.trim(),
      slug: { _type: "slug", current: slugCurrent },
      role: input.role.trim(),
      category: input.category,
      imageUrl: input.imageUrl.trim() || "/images/explore/teachings.webp",
      bio: plainTextToPortableText(input.bio),
      order: Number(input.order) || 1,
      isPublished: input.isPublished !== false,
    };

    if (input.sanityId) {
      await writeClient.patch(input.sanityId.replace(/^drafts\./, "")).set(fields).commit();
    } else {
      await writeClient.create({
        _type: "leadership",
        ...fields,
      });
    }

    revalidateAllPublicPaths();
    return { success: true };
  } catch (error) {
    console.error("[Admin Action] Save leadership failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save leader",
    };
  }
}

/**
 * Server Action: Create or Update a Community Group in Sanity.
 */
export async function saveGroupAction(input: {
  sanityId?: string;
  name: string;
  tagline: string;
  watermarkLine1: string;
  watermarkLine2: string;
  description: string;
  schedule: string;
  imageUrl: string;
  link: string;
  isImageLeft: boolean;
  order: number;
  isPublished?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const writeClient = getSanityWriteClient();
    const slugCurrent = slugify(input.name);
    const fields = {
      name: input.name.trim(),
      slug: { _type: "slug", current: slugCurrent },
      tagline: input.tagline.trim(),
      watermarkLine1: input.watermarkLine1.trim().toUpperCase(),
      watermarkLine2: input.watermarkLine2.trim().toUpperCase(),
      description: input.description.trim(),
      schedule: input.schedule.trim(),
      imageUrl: input.imageUrl.trim() || "/images/groups/house fellowship.webp",
      link: input.link.trim(),
      isImageLeft: Boolean(input.isImageLeft),
      order: Number(input.order) || 1,
      isPublished: input.isPublished !== false,
    };

    if (input.sanityId) {
      await writeClient.patch(input.sanityId.replace(/^drafts\./, "")).set(fields).commit();
    } else {
      await writeClient.create({
        _type: "group",
        ...fields,
      });
    }

    revalidateAllPublicPaths();
    return { success: true };
  } catch (error) {
    console.error("[Admin Action] Save group failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save group",
    };
  }
}

/**
 * Server Action: Create or Update an Announcement / Alert in Sanity.
 */
export async function saveAnnouncementAction(input: {
  sanityId?: string;
  title: string;
  message: string;
  category: "general" | "special" | "urgent";
  link?: string;
  isActive: boolean;
  publishDate: string;
  isPublished?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const writeClient = getSanityWriteClient();
    const fields = {
      title: input.title.trim(),
      message: input.message.trim(),
      category: input.category || "general",
      link: (input.link || "").trim() || undefined,
      isActive: Boolean(input.isActive),
      publishDate: input.publishDate || new Date().toISOString().slice(0, 10),
      isPublished: input.isPublished !== false,
    };

    if (input.sanityId) {
      await writeClient.patch(input.sanityId.replace(/^drafts\./, "")).set(fields).commit();
    } else {
      await writeClient.create({
        _type: "announcement",
        ...fields,
      });
    }

    revalidateAllPublicPaths();
    return { success: true };
  } catch (error) {
    console.error("[Admin Action] Save announcement failed:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to save announcement",
    };
  }
}
