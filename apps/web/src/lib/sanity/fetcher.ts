import { client } from "./client";
import {
  SERMONS_QUERY,
  LATEST_SERMONS_QUERY,
  SERMON_BY_SLUG_QUERY,
  RELATED_SERMONS_QUERY,
  EVENTS_QUERY,
  UPCOMING_EVENTS_QUERY,
  PAST_EVENTS_QUERY,
  EVENT_BY_SLUG_QUERY,
  BLOG_POSTS_QUERY,
  BLOG_POST_BY_SLUG_QUERY,
  GALLERY_QUERY,
  LEADERSHIP_QUERY,
  GROUPS_QUERY,
  HOUSE_FELLOWSHIP_QUERY,
  ANNOUNCEMENTS_QUERY,
  WATCH_ONLINE_QUERY,
} from "./queries";
import { Sermon, DEFAULT_SERMON } from "@/lib/sermons-data";
import { EventItem, EventDetail, ALL_EVENTS, EVENTS_DETAILS } from "@/lib/events-data";
import { BlogPost, ALL_BLOG_POSTS, FEATURED_ARTICLE } from "@/lib/blog-data";
import { GalleryImage, GALLERY_IMAGES } from "@/lib/gallery-data";
import { Leader, LeadershipTier, SENIOR_PASTORS, LEADERSHIP_TEAM } from "@/lib/leadership-data";
import { FellowshipCenter, HOUSE_FELLOWSHIP_CENTERS } from "@/lib/house-fellowship-data";

export interface GroupItem {
  id: string;
  _sanityId?: string;
  isPublished?: boolean;
  name: string;
  tagline: string;
  watermark: [string, string];
  description: string;
  schedule: string;
  image: string;
  imageAlt: string;
  isImageLeft: boolean;
  link: string;
  order?: number;
}

export interface AnnouncementItem {
  id: string;
  _sanityId?: string;
  isPublished?: boolean;
  title: string;
  message: string;
  category: "general" | "special" | "urgent";
  link?: string;
  isActive: boolean;
  publishDate?: string;
}

/**
 * Converts plain strings into a single Sanity Portable Text block array when saving via Admin Portal.
 */
export function plainTextToPortableText(text: string) {
  if (!text || !text.trim()) return [];
  const paragraphs = text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return paragraphs.map((para, idx) => ({
    _type: "block",
    _key: `block-${Date.now()}-${idx}`,
    style: "normal",
    markDefs: [],
    children: [
      {
        _type: "span",
        _key: `span-${Date.now()}-${idx}`,
        text: para,
        marks: [],
      },
    ],
  }));
}

/**
 * Robust YouTube ID extractor.
 * Handles full URLs (https://youtu.be/..., https://www.youtube.com/watch?v=...),
 * embed links, and raw 11-character video IDs.
 */
export function extractYouTubeId(urlOrId?: string): string {
  if (!urlOrId) return "vBvP_h0k_X8";
  const str = urlOrId.trim();

  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
    return str;
  }

  const shortMatch = str.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return shortMatch[1];

  const queryMatch = str.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (queryMatch) return queryMatch[1];

  const embedMatch = str.match(/youtube\.com\/(?:embed|v|live)\/([a-zA-Z0-9_-]{11})/);
  if (embedMatch) return embedMatch[1];

  return str;
}

/**
 * Converts Sanity rich text / portable text blocks or strings to plain text while preserving
 * single and double line breaks (`\n` and `\n\n`).
 */
export function blocksToPlainText(blocks: any): string {
  if (!blocks) return "";
  if (typeof blocks === "string") return blocks.replace(/\r\n/g, "\n");
  if (!Array.isArray(blocks)) return "";

  return blocks
    .map((block) => {
      if (block._type === "block") {
        if (!block.children || !Array.isArray(block.children)) return "";
        const prefix = block.listItem === "bullet" ? "• " : block.listItem === "number" ? "- " : "";
        const content = block.children.map((c: any) => c.text || "").join("");
        return content ? `${prefix}${content}` : "";
      }
      if (block._type === "quote") {
        const text = block.quote || block.text || "";
        const ref = block.reference || block.attribution;
        return ref ? `“${text}” — ${ref}` : `“${text}”`;
      }
      return "";
    })
    .filter((line) => line.length > 0)
    .join("\n\n");
}

/**
 * Converts Sanity rich text / portable text blocks or strings into distinct paragraph strings,
 * preserving internal single line breaks (`\n`) within each paragraph while splitting double newlines (`\n\n`).
 */
export function blocksToParagraphs(blocks: any): string[] {
  if (!blocks) return [];
  if (typeof blocks === "string") {
    return blocks
      .replace(/\r\n/g, "\n")
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (!Array.isArray(blocks)) return [];

  const paragraphs: string[] = [];
  for (const block of blocks) {
    if (block._type === "block") {
      const prefix = block.listItem === "bullet" ? "• " : "";
      const rawText = (block.children?.map((c: any) => c.text || "").join("") || "").replace(
        /\r\n/g,
        "\n"
      );
      if (rawText.trim()) {
        const subParas = rawText
          .split(/\n\s*\n/)
          .map((s: string) => s.trim())
          .filter(Boolean);
        subParas.forEach((sp: string, idx: number) => {
          paragraphs.push(idx === 0 && prefix ? `${prefix}${sp}` : sp);
        });
      }
    } else if (block._type === "quote") {
      const text = block.quote || block.text || "";
      const ref = block.reference || block.attribution;
      if (text.trim()) {
        paragraphs.push(ref ? `“${text.trim()}” — ${ref}` : `“${text.trim()}”`);
      }
    }
  }
  return paragraphs;
}

// ─── Sermons ─────────────────────────────────────────────────────────────────
export function mapSanitySermon(doc: any): Sermon {
  const slug = doc.slug?.current || doc._id;
  const youtubeId = extractYouTubeId(doc.youtubeId);
  const descText = blocksToPlainText(doc.description) || "";
  const descParas = blocksToParagraphs(doc.description);

  return {
    id: slug,
    _sanityId: doc._id,
    isPublished: doc.isPublished !== false,
    title: doc.title || "Untitled Sermon",
    speaker: doc.speaker || "Pastor Fred Odekhian",
    date: doc.date || "",
    series: doc.series || "Sunday Service",
    duration: doc.duration || "1 hr",
    thumbnail: doc.thumbnail || "/images/sermons/sermon-hero-video.png",
    youtubeId,
    description: descText,
    descriptionParagraphs: descParas,
    supportingCopy:
      "Watch the full message and continue exploring sermons from Court of His Majesty below.",
    biblePassage: doc.biblePassage || "",
    keyPoints: Array.isArray(doc.keyPoints) && doc.keyPoints.length > 0 ? doc.keyPoints : undefined,
    transcript:
      Array.isArray(doc.transcript) && doc.transcript.length > 0
        ? doc.transcript.map((t: any) => ({
            timestamp: t.timestamp || "00:00",
            speaker: t.speaker || doc.speaker || "Speaker",
            text: t.text || "",
          }))
        : undefined,
  };
}

export async function fetchSanitySermons(): Promise<Sermon[]> {
  try {
    const docs = await client.fetch(SERMONS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs)) {
      return docs.map(mapSanitySermon);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch sermons:", err);
  }
  return [];
}

export async function fetchSanitySermonsRevalidated(
  revalidateSeconds = 60
): Promise<Sermon[]> {
  try {
    const docs = await client.fetch(
      SERMONS_QUERY,
      {},
      { next: { revalidate: revalidateSeconds } }
    );
    if (Array.isArray(docs)) {
      return docs.map(mapSanitySermon);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch revalidated sermons:", err);
  }
  return [];
}

export async function fetchSanityLatestSermons(): Promise<Sermon[]> {
  try {
    const docs = await client.fetch(LATEST_SERMONS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs)) {
      return docs.slice(0, 5).map(mapSanitySermon);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch latest sermons:", err);
  }
  return [];
}

export async function fetchSanitySermonBySlug(slug: string): Promise<Sermon> {
  try {
    const doc = await client.fetch(SERMON_BY_SLUG_QUERY, { slug }, { cache: "no-store" });
    if (doc) {
      return mapSanitySermon(doc);
    }
  } catch (err) {
    console.error(`[Sanity] Failed to fetch sermon ${slug}:`, err);
  }
  return DEFAULT_SERMON;
}

export async function fetchSanityRelatedSermons(excludeSlug: string): Promise<Sermon[]> {
  try {
    const docs = await client.fetch(
      RELATED_SERMONS_QUERY,
      { slug: excludeSlug },
      { cache: "no-store" }
    );
    if (Array.isArray(docs)) {
      return docs.map(mapSanitySermon);
    }
  } catch (err) {
    console.error(`[Sanity] Failed to fetch related sermons for ${excludeSlug}:`, err);
  }
  return [];
}

// ─── Events ──────────────────────────────────────────────────────────────────
export function isEventConcluded(doc: {
  isPast?: boolean;
  startDate?: string;
  startDateIso?: string;
  endDate?: string;
  endDateIso?: string;
}): boolean {
  if (doc.isPast === true) return true;
  const effectiveDate = doc.endDate || doc.endDateIso || doc.startDate || doc.startDateIso;
  if (!effectiveDate) return false;
  const ts = new Date(effectiveDate).getTime();
  if (isNaN(ts)) return false;
  return ts < Date.now();
}

export function mapSanityEvent(doc: any): EventItem {
  const slug = doc.slug?.current || doc._id;
  const posterImg = doc.posterImage || doc.posterImageUrl || "/images/events/fod-2026-poster.webp";
  const startDate = doc.startDate || doc.date || "";
  const endDate = doc.endDate || "";
  const concluded = isEventConcluded({
    isPast: doc.isPast,
    startDate: doc.startDate,
    endDate: doc.endDate,
  });

  const themeWords = (doc.theme || "CHURCH ENCOUNTER").trim().split(/\s+/);
  const watermark: [string, string] = [
    themeWords[0] ? themeWords[0].toUpperCase() : "CHURCH",
    themeWords.slice(1).join(" ").toUpperCase() || "ENCOUNTER",
  ];

  return {
    id: slug,
    _sanityId: doc._id,
    isPublished: doc.isPublished !== false,
    title: doc.title || "Untitled Event",
    theme: doc.theme || "",
    watermark,
    date: doc.date || "",
    startDateIso: startDate,
    endDateIso: endDate,
    time: doc.time || "6:00 PM Daily",
    location: doc.venue || "Main Auditorium, RCCG Court of His Majesty",
    venue: doc.venue || "Main Auditorium, RCCG Court of His Majesty",
    posterImage: posterImg,
    image: posterImg,
    videoUrl: doc.videoUrl || "",
    isPast: concluded,
    isFeatured: Boolean(doc.isFeatured),
    featuredDisplayType: doc.featuredDisplayType || "text",
    featuredImage: doc.featuredImage || "",
    badge: doc.badge || "Church Event",
    description: blocksToPlainText(doc.description) || "",
    gallery: doc.gallery || [],
    link: `/events/${slug}`,
  };
}

export function mapSanityEventDetail(doc: any): EventDetail {
  const slug = doc.slug?.current || doc._id;
  const posterImg = doc.posterImage || doc.posterImageUrl || "/images/events/fod-2026-poster.webp";
  const descText = blocksToPlainText(doc.description) || doc.title || "";
  const descParas = blocksToParagraphs(doc.description);
  const concluded = isEventConcluded({
    isPast: doc.isPast,
    startDate: doc.startDate,
    endDate: doc.endDate,
  });

  return {
    slug,
    status: concluded ? "Past event" : "Upcoming event",
    title: doc.title || "Untitled Event",
    theme: doc.theme || "",
    date: doc.date || "",
    fullDate: doc.date || "",
    time: doc.time || "6:00 PM Daily",
    venue: doc.venue || "Church Auditorium",
    churchName: "RCCG Court of His Majesty",
    addressLine1: "163 Ipaja Road, Abesan Estate Gate,",
    addressLine2: "Lagos, Nigeria",
    posterImage: posterImg,
    videoUrl: doc.videoUrl || "",
    aboutTitle: "About the event",
    overviewParagraph1: descText,
    overviewParagraph2: `Date: ${doc.date} • Venue: ${doc.venue || "Church Auditorium"}`,
    descriptionParagraphs: descParas.length > 0 ? descParas : [descText],
    inviteHeading: "Come with someone",
    inviteCopy: "Invite a friend or family member to join you.",
    calendarEvent: {
      title: `${doc.title}${doc.theme ? ` - ${doc.theme}` : ""}`,
      description: descText,
      location: doc.venue || "RCCG Court of His Majesty",
      startDate: doc.startDate || doc.date || "2026-12-07T18:00:00",
      endDate: doc.endDate || doc.startDate || doc.date || "2026-12-12T21:00:00",
    },
  };
}

export async function fetchSanityEvents(): Promise<EventItem[]> {
  try {
    const docs = await client.fetch(EVENTS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs)) {
      return docs.map(mapSanityEvent);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch events:", err);
  }
  return ALL_EVENTS;
}

export async function fetchSanityUpcomingEvents(): Promise<EventItem[]> {
  try {
    const docs = await client.fetch(UPCOMING_EVENTS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs)) {
      return docs.map(mapSanityEvent);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch upcoming events:", err);
  }
  return [];
}

export async function fetchSanityPastEvents(): Promise<EventItem[]> {
  try {
    const docs = await client.fetch(PAST_EVENTS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs)) {
      return docs.slice(0, 7).map(mapSanityEvent);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch past events:", err);
  }
  return [];
}

export async function fetchSanityEventBySlug(slug: string): Promise<EventDetail> {
  try {
    const doc = await client.fetch(EVENT_BY_SLUG_QUERY, { slug }, { cache: "no-store" });
    if (doc) {
      return mapSanityEventDetail(doc);
    }
  } catch (err) {
    console.error(`[Sanity] Failed to fetch event ${slug}:`, err);
  }
  return EVENTS_DETAILS[slug] || EVENTS_DETAILS["festival-of-destiny"];
}

// ─── Blog ────────────────────────────────────────────────────────────────────
export function mapSanityBlog(doc: any): BlogPost {
  const slug = doc.slug?.current || doc._id;

  const sections: {
    id: string;
    heading: string;
    paragraphs: string[];
    scripture?: { quote: string; reference: string };
  }[] = [];

  if (Array.isArray(doc.content) && doc.content.length > 0) {
    let currentSection: (typeof sections)[0] | null = null;

    doc.content.forEach((item: any, idx: number) => {
      if (item._type === "block") {
        const text = (item.children || []).map((c: any) => c.text || "").join("");
        const isHeading = ["h1", "h2", "h3", "h4"].includes(item.style);

        if (isHeading && text.trim()) {
          if (currentSection) {
            sections.push(currentSection);
          }
          currentSection = {
            id: `sec-${idx}`,
            heading: text.trim(),
            paragraphs: [],
          };
        } else if (text.trim()) {
          if (!currentSection) {
            currentSection = {
              id: `sec-${idx}`,
              heading: "Introduction",
              paragraphs: [],
            };
          }
          currentSection.paragraphs.push(text.trim());
        }
      } else if (item._type === "quote") {
        const qText = item.quote || item.text || "";
        const qRef =
          [item.reference, item.attribution].filter(Boolean).join(" • ") || "Scripture Reflection";
        if (!currentSection) {
          currentSection = {
            id: `sec-${idx}`,
            heading: "Reflection & Scripture",
            paragraphs: [],
          };
        }
        currentSection.scripture = {
          quote: qText,
          reference: qRef,
        };
      }
    });

    if (currentSection) {
      sections.push(currentSection);
    }
  }

  if (sections.length === 0 && doc.excerpt) {
    sections.push({
      id: "sec-overview",
      heading: "Overview",
      paragraphs: blocksToParagraphs(doc.excerpt),
    });
  }

  return {
    id: slug,
    slug,
    title: doc.title || "Untitled Article",
    category: doc.category || "Faith & everyday life",
    excerpt: doc.excerpt || "",
    author: doc.author || "CHM Editorial Team",
    date: doc.publishedAt || "",
    dateTimestamp: doc.publishedAt ? new Date(doc.publishedAt).getTime() : Date.now(),
    readTime: doc.readTime || "5 min read",
    image: doc.coverImage || "/images/blog/featured-bible-hands.png",
    coverImage: doc.coverImage || "/images/blog/article-cover.png",
    isFeatured: Boolean(doc.isFeatured),
    sections,
  };
}

export async function fetchSanityBlogs(): Promise<BlogPost[]> {
  try {
    const docs = await client.fetch(BLOG_POSTS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs) && docs.length > 0) {
      return docs.map(mapSanityBlog);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch blogs:", err);
  }
  return ALL_BLOG_POSTS;
}

export async function fetchSanityBlogBySlug(slug: string): Promise<BlogPost> {
  try {
    const doc = await client.fetch(BLOG_POST_BY_SLUG_QUERY, { slug }, { cache: "no-store" });
    if (doc) {
      return mapSanityBlog(doc);
    }
  } catch (err) {
    console.error(`[Sanity] Failed to fetch blog ${slug}:`, err);
  }
  const fallback = ALL_BLOG_POSTS.find((b) => b.slug === slug);
  return fallback || FEATURED_ARTICLE;
}

// ─── Gallery ─────────────────────────────────────────────────────────────────
export function mapSanityGallery(doc: any): GalleryImage {
  return {
    id: doc._id,
    title: doc.title || "Gallery Photo",
    caption: doc.caption || "",
    imageUrl: doc.imageUrl || "",
    eventSlug: doc.eventSlug || "",
    eventName: doc.eventName || "",
    eventTag: doc.eventTag || "General",
    date: doc.date || "",
    year: doc.year || 2026,
    month: doc.date ? new Date(doc.date).toLocaleString("default", { month: "long" }) : "",
  };
}

export async function fetchSanityGallery(): Promise<GalleryImage[]> {
  try {
    const docs = await client.fetch(GALLERY_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs) && docs.length > 0) {
      return docs.map(mapSanityGallery);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch gallery:", err);
  }
  return GALLERY_IMAGES;
}

// ─── Leadership ──────────────────────────────────────────────────────────────
export function normalizeLeaderCategory(rawCategory?: string, role?: string, order?: number): LeadershipTier {
  if (
    rawCategory === "provincial" ||
    rawCategory === "parish" ||
    rawCategory === "ministers" ||
    rawCategory === "directors"
  ) {
    return rawCategory;
  }

  const r = (role || "").toLowerCase();
  if (r.includes("province") || r.includes("picp") || r.includes("apicp") || order === 1) {
    return "provincial";
  }
  if (rawCategory === "pastoral" || rawCategory === "senior") {
    return "provincial";
  }
  if (rawCategory === "assistant" || rawCategory === "associate") {
    return "parish";
  }
  if (r.includes("minister") && !r.includes("director") && !r.includes("pastor")) {
    return "ministers";
  }
  if (
    rawCategory === "ministry" ||
    rawCategory === "director" ||
    rawCategory === "executive" ||
    rawCategory === "elders" ||
    r.includes("director")
  ) {
    return "directors";
  }
  return "parish";
}

export function mapSanityLeader(doc: any): Leader {
  const slug = doc.slug?.current || doc._id;
  const category = normalizeLeaderCategory(doc.category, doc.role, doc.order);

  const bioText = blocksToPlainText(doc.bio) || "";
  const bioParagraphs = blocksToParagraphs(doc.bio);
  const fullBio =
    Array.isArray(doc.fullBio) && doc.fullBio.length > 0
      ? doc.fullBio
      : bioParagraphs.length > 0
      ? bioParagraphs
      : [
          `${doc.name} serves faithfully at RCCG Court of His Majesty, advancing spiritual excellence and kingdom growth.`,
        ];

  return {
    id: slug,
    _sanityId: doc._id,
    isPublished: doc.isPublished !== false,
    order: doc.order ?? 99,
    name: doc.name || "Church Leader",
    role: doc.role || "Pastoral Ministry",
    category,
    image: doc.image || doc.imageUrl || "/images/explore/teachings.webp",
    shortBio: bioText || fullBio[0] || "",
    fullBio,
    scripture: doc.scripture || {
      quote:
        "“And my speech and my preaching was not with enticing words of man's wisdom, but in demonstration of the Spirit and of power.”",
      reference: "1 Corinthians 2:4",
    },
    responsibilities:
      Array.isArray(doc.responsibilities) && doc.responsibilities.length > 0
        ? doc.responsibilities
        : [
            `${doc.role} and spiritual direction`,
            "Pulpit ministry and pastoral care",
            "Mentorship and community discipleship",
          ],
    contactEmail: doc.contactEmail || "info@rccgchm.com",
  };
}

export async function fetchSanityLeadership(): Promise<Leader[]> {
  try {
    const docs = await client.fetch(LEADERSHIP_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs) && docs.length > 0) {
      return docs.map(mapSanityLeader);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch leadership:", err);
  }
  return [SENIOR_PASTORS, ...LEADERSHIP_TEAM];
}

// ─── Groups & Fellowships ────────────────────────────────────────────────────
export function mapSanityGroup(doc: any, idx: number = 0): GroupItem {
  const slug = doc.slug?.current || doc._id;
  const rawImg = doc.image || doc.imageUrl || "/images/groups/house fellowship.webp";
  const normalizedImg = rawImg.startsWith("./") ? rawImg.slice(1) : rawImg;
  const nameWords = (doc.name || "COMMUNITY GROUP").trim().split(/\s+/);

  return {
    id: slug,
    _sanityId: doc._id,
    isPublished: doc.isPublished !== false,
    name: doc.name || "Community Group",
    tagline: doc.tagline || "",
    watermark: [
      (doc.watermarkLine1 || nameWords[0] || "COMMUNITY").toUpperCase(),
      (doc.watermarkLine2 || nameWords.slice(1).join(" ") || "FELLOWSHIP").toUpperCase(),
    ],
    description: doc.description || "",
    schedule: doc.schedule || "Weekly Gatherings",
    image: normalizedImg,
    imageAlt: `${doc.name || "Group"} at RCCG Court of His Majesty`,
    isImageLeft: typeof doc.isImageLeft === "boolean" ? doc.isImageLeft : idx % 2 === 1,
    link: typeof doc.link === "string" ? doc.link.trim() : "",
    order: doc.order ?? idx + 1,
  };
}

export async function fetchSanityGroups(): Promise<GroupItem[]> {
  try {
    const docs = await client.fetch(GROUPS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs)) {
      return docs.map((d, i) => mapSanityGroup(d, i));
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch groups:", err);
  }
  return [];
}

// ─── Announcements & Alerts ──────────────────────────────────────────────────
export function mapSanityAnnouncement(doc: any): AnnouncementItem {
  const cat =
    doc.category === "special" || doc.category === "urgent" ? doc.category : "general";
  return {
    id: doc._id,
    _sanityId: doc._id,
    isPublished: doc.isPublished !== false,
    title: doc.title || "Church Announcement",
    message: doc.message || "",
    category: cat,
    link: typeof doc.link === "string" ? doc.link.trim() : "",
    isActive: doc.isActive !== false,
    publishDate: doc.publishDate || (doc._createdAt ? doc._createdAt.slice(0, 10) : ""),
  };
}

export async function fetchSanityAnnouncements(): Promise<AnnouncementItem[]> {
  try {
    const docs = await client.fetch(ANNOUNCEMENTS_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs)) {
      return docs.map(mapSanityAnnouncement);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch announcements:", err);
  }
  return [];
}

// ─── House Fellowship ────────────────────────────────────────────────────────
export function mapSanityHouseFellowship(doc: any): FellowshipCenter {
  const id = doc.slug?.current || doc._id;
  const rawLandmark = doc.landmark || "Abesan";
  const landmark: "Abesan" | "Ayobo" | "Ikola" | "Mosan" | "Gowon Estate" | "Ipaja" =
    ["Abesan", "Ayobo", "Ikola", "Mosan", "Gowon Estate", "Ipaja"].includes(rawLandmark)
      ? (rawLandmark as any)
      : "Abesan";

  return {
    id,
    name: doc.centerName || "House Fellowship Center",
    landmark,
    landmarkArea: doc.landmarkArea || `${rawLandmark} District`,
    address: doc.address || "",
    leaderName: doc.leaderName || doc.LeaderName || doc.hostName || "Fellowship Leader",
    leaderPhone: doc.leaderPhone || doc.LeaderPhone || doc.hostPhone || "",
    meetingTime: doc.meetingTime || "5:00 PM – 6:00 PM",
    meetingDay: doc.meetingDay || "Sundays",
    directionsHint: doc.directionsHint || `Located within ${rawLandmark}`,
  };
}

export async function fetchSanityHouseFellowship(): Promise<FellowshipCenter[]> {
  try {
    const docs = await client.fetch(HOUSE_FELLOWSHIP_QUERY, {}, { cache: "no-store" });
    if (Array.isArray(docs) && docs.length > 0) {
      return docs.map(mapSanityHouseFellowship);
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch house fellowship:", err);
  }
  return HOUSE_FELLOWSHIP_CENTERS;
}

// ─── Watch Online & Livestream ───────────────────────────────────────────────
export interface WatchOnlineSettings {
  title: string;
  youtubeId: string;
  isLive: boolean;
  serviceName: string;
  speaker: string;
  scripturePassage: string;
  description: string;
}

export const DEFAULT_WATCH_ONLINE: WatchOnlineSettings = {
  title: "Watch Online & Experience God's Presence",
  youtubeId: "GAtafaSSyxw",
  isLive: true,
  serviceName: "Sunday Celebration Service",
  speaker: "Pastor Fred Odekhian",
  scripturePassage: "1 Corinthians 2:4",
  description:
    "Join us live online from anywhere in the world and experience transformative worship and the undiluted Word of God.",
};

export async function fetchSanityWatchOnline(): Promise<WatchOnlineSettings> {
  try {
    const doc = await client.fetch(WATCH_ONLINE_QUERY, {}, { cache: "no-store" });
    if (doc) {
      return {
        title: doc.title || DEFAULT_WATCH_ONLINE.title,
        youtubeId: extractYouTubeId(doc.youtubeId) || DEFAULT_WATCH_ONLINE.youtubeId,
        isLive: typeof doc.isLive === "boolean" ? doc.isLive : DEFAULT_WATCH_ONLINE.isLive,
        serviceName: doc.serviceName || DEFAULT_WATCH_ONLINE.serviceName,
        speaker: doc.speaker || DEFAULT_WATCH_ONLINE.speaker,
        scripturePassage: doc.scripturePassage || DEFAULT_WATCH_ONLINE.scripturePassage,
        description: blocksToPlainText(doc.description) || DEFAULT_WATCH_ONLINE.description,
      };
    }
  } catch (err) {
    console.error("[Sanity] Failed to fetch watchOnline:", err);
  }
  return DEFAULT_WATCH_ONLINE;
}
