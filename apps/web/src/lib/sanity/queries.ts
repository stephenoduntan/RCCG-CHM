/**
 * GROQ queries for fetching data from Sanity CMS.
 * Public website queries strictly enforce `(!defined(isPublished) || isPublished == true)`
 * so unpublished/draft items immediately disappear from the frontend without deletion.
 */

// ─── Sermons (Public) ────────────────────────────────────────────────────────
export const SERMONS_QUERY = `*[_type == "sermon" && (!defined(isPublished) || isPublished == true)] | order(date desc) {
  _id,
  isPublished,
  title,
  slug,
  speaker,
  series,
  date,
  duration,
  biblePassage,
  youtubeId,
  description,
  keyPoints,
  transcript,
  "thumbnail": coalesce(thumbnail.asset->url, thumbnailUrl)
}`;

export const LATEST_SERMONS_QUERY = `*[_type == "sermon" && (!defined(isPublished) || isPublished == true)] | order(date desc)[0...5] {
  _id,
  isPublished,
  title,
  slug,
  speaker,
  series,
  date,
  duration,
  biblePassage,
  youtubeId,
  description,
  keyPoints,
  transcript,
  "thumbnail": coalesce(thumbnail.asset->url, thumbnailUrl)
}`;

export const SERMON_BY_SLUG_QUERY = `*[_type == "sermon" && (!defined(isPublished) || isPublished == true) && (slug.current == $slug || _id == $slug)][0] {
  _id,
  isPublished,
  title,
  slug,
  speaker,
  series,
  date,
  duration,
  biblePassage,
  youtubeId,
  description,
  keyPoints,
  transcript,
  "thumbnail": coalesce(thumbnail.asset->url, thumbnailUrl)
}`;

export const RELATED_SERMONS_QUERY = `*[_type == "sermon" && (!defined(isPublished) || isPublished == true) && slug.current != $slug && _id != $slug] | order(date desc)[0...3] {
  _id,
  isPublished,
  title,
  slug,
  speaker,
  series,
  date,
  duration,
  biblePassage,
  youtubeId,
  description,
  "thumbnail": coalesce(thumbnail.asset->url, thumbnailUrl)
}`;

// ─── Events (Public) ─────────────────────────────────────────────────────────
export const EVENTS_QUERY = `*[_type == "event" && (!defined(isPublished) || isPublished == true)] | order(isFeatured desc, startDate asc) {
  _id,
  isPublished,
  title,
  slug,
  theme,
  date,
  startDate,
  endDate,
  time,
  venue,
  badge,
  description,
  isPast,
  isFeatured,
  featuredDisplayType,
  "featuredImage": coalesce(featuredImage.asset->url, featuredImageUrl),
  "posterImage": coalesce(posterImage.asset->url, posterImageUrl),
  "videoUrl": coalesce(videoFile.asset->url, videoUrl),
  "gallery": gallery[]{
    "url": asset->url,
    caption,
    alt
  }
}`;

export const UPCOMING_EVENTS_QUERY = `*[_type == "event" && (!defined(isPublished) || isPublished == true) && isPast != true && coalesce(endDate, startDate) >= now()] | order(startDate asc) {
  _id,
  isPublished,
  title,
  slug,
  theme,
  date,
  startDate,
  endDate,
  time,
  venue,
  badge,
  description,
  isPast,
  isFeatured,
  featuredDisplayType,
  "featuredImage": coalesce(featuredImage.asset->url, featuredImageUrl),
  "posterImage": coalesce(posterImage.asset->url, posterImageUrl),
  "videoUrl": coalesce(videoFile.asset->url, videoUrl)
}`;

export const PAST_EVENTS_QUERY = `*[_type == "event" && (!defined(isPublished) || isPublished == true) && (isPast == true || coalesce(endDate, startDate) < now())] | order(startDate desc)[0...7] {
  _id,
  isPublished,
  title,
  slug,
  theme,
  date,
  startDate,
  endDate,
  time,
  venue,
  badge,
  description,
  isPast,
  "posterImage": coalesce(posterImage.asset->url, posterImageUrl),
  "videoUrl": coalesce(videoFile.asset->url, videoUrl)
}`;

export const EVENT_BY_SLUG_QUERY = `*[_type == "event" && (!defined(isPublished) || isPublished == true) && (slug.current == $slug || _id == $slug)][0] {
  _id,
  isPublished,
  title,
  slug,
  theme,
  date,
  startDate,
  endDate,
  time,
  venue,
  badge,
  description,
  isPast,
  isFeatured,
  featuredDisplayType,
  "featuredImage": coalesce(featuredImage.asset->url, featuredImageUrl),
  "posterImage": coalesce(posterImage.asset->url, posterImageUrl),
  "videoUrl": coalesce(videoFile.asset->url, videoUrl),
  "gallery": gallery[]{
    "url": asset->url,
    caption,
    alt
  }
}`;

// ─── Blog & Articles (Public) ────────────────────────────────────────────────
export const BLOG_POSTS_QUERY = `*[_type == "blog" && (!defined(isPublished) || isPublished == true)] | order(publishedAt desc) {
  _id,
  isPublished,
  title,
  slug,
  category,
  publishedAt,
  readTime,
  excerpt,
  isFeatured,
  "author": coalesce(author->name, author, "CHM Editorial Team"),
  "authorRole": author->role,
  "coverImage": coalesce(coverImage.asset->url, coverImageUrl),
  content
}`;

export const BLOG_POST_BY_SLUG_QUERY = `*[_type == "blog" && (!defined(isPublished) || isPublished == true) && (slug.current == $slug || _id == $slug)][0] {
  _id,
  isPublished,
  title,
  slug,
  category,
  publishedAt,
  readTime,
  excerpt,
  isFeatured,
  "author": coalesce(author->name, author, "CHM Editorial Team"),
  "authorRole": author->role,
  "coverImage": coalesce(coverImage.asset->url, coverImageUrl),
  content
}`;

// ─── Photo Gallery (Public) ──────────────────────────────────────────────────
export const GALLERY_QUERY = `*[_type == "gallery" && (!defined(isPublished) || isPublished == true)] | order(date desc) {
  _id,
  isPublished,
  title,
  caption,
  "eventName": coalesce(event->title, eventName, "RCCG Court of His Majesty"),
  "eventSlug": coalesce(event->slug.current, ""),
  eventTag,
  date,
  year,
  "imageUrl": coalesce(image.asset->url, imageUrl)
}`;

// ─── Leadership (Public) ─────────────────────────────────────────────────────
export const LEADERSHIP_QUERY = `*[_type == "leadership" && (!defined(isPublished) || isPublished == true)] | order(order asc) {
  _id,
  isPublished,
  name,
  slug,
  role,
  category,
  order,
  bio,
  "image": coalesce(image.asset->url, imageUrl)
}`;

// ─── Groups & Fellowships (Public) ───────────────────────────────────────────
export const GROUPS_QUERY = `*[_type == "group" && (!defined(isPublished) || isPublished == true)] | order(order asc) {
  _id,
  isPublished,
  name,
  slug,
  tagline,
  watermarkLine1,
  watermarkLine2,
  description,
  schedule,
  isImageLeft,
  order,
  link,
  "image": coalesce(image.asset->url, imageUrl)
}`;

// ─── House Fellowship (Public) ───────────────────────────────────────────────
export const HOUSE_FELLOWSHIP_QUERY = `*[_type == "houseFellowship" && (!defined(isPublished) || isPublished == true)] | order(landmark asc, centerName asc) {
  _id,
  isPublished,
  centerName,
  landmark,
  address,
  "leaderName": coalesce(leaderName, LeaderName, hostName, "Leader"),
  "leaderPhone": coalesce(leaderPhone, LeaderPhone, hostPhone, ""),
  meetingDay,
  meetingTime
}`;

// ─── Announcements & Alerts (Public) ─────────────────────────────────────────
export const ANNOUNCEMENTS_QUERY = `*[_type == "announcement" && isActive == true && (!defined(isPublished) || isPublished == true)] | order(coalesce(publishDate, _createdAt) desc) {
  _id,
  isPublished,
  title,
  message,
  category,
  link,
  isActive,
  publishDate,
  _createdAt
}`;

// ─── Watch Online & Livestream ───────────────────────────────────────────────
export const WATCH_ONLINE_QUERY = `coalesce(
  *[_type == "watchOnline" && (_id == "watchOnlineSettings" || _id == "drafts.watchOnlineSettings")][0],
  *[_type == "watchOnline"] | order(_updatedAt desc)[0]
) {
  _id,
  title,
  youtubeId,
  isLive,
  serviceName,
  speaker,
  scripturePassage,
  description
}`;

// ─── Admin Portal Queries (Includes Published + Unpublished/Draft Records) ───
export const ADMIN_PORTAL_BUNDLE_QUERY = `{
  "sermons": *[_type == "sermon" && !(_id in path("drafts.**"))] | order(date desc) {
    _id,
    isPublished,
    title,
    slug,
    speaker,
    series,
    date,
    duration,
    biblePassage,
    youtubeId,
    description,
    keyPoints,
    "thumbnail": coalesce(thumbnail.asset->url, thumbnailUrl)
  },
  "events": *[_type == "event" && !(_id in path("drafts.**"))] | order(startDate desc) {
    _id,
    isPublished,
    title,
    slug,
    theme,
    date,
    startDate,
    endDate,
    time,
    venue,
    badge,
    description,
    isPast,
    isFeatured,
    "posterImage": coalesce(posterImage.asset->url, posterImageUrl),
    "videoUrl": coalesce(videoFile.asset->url, videoUrl)
  },
  "leadership": *[_type == "leadership" && !(_id in path("drafts.**"))] | order(order asc) {
    _id,
    isPublished,
    name,
    slug,
    role,
    category,
    order,
    bio,
    "image": coalesce(image.asset->url, imageUrl)
  },
  "groups": *[_type == "group" && !(_id in path("drafts.**"))] | order(order asc) {
    _id,
    isPublished,
    name,
    slug,
    tagline,
    watermarkLine1,
    watermarkLine2,
    description,
    schedule,
    isImageLeft,
    order,
    link,
    "image": coalesce(image.asset->url, imageUrl)
  },
  "announcements": *[_type == "announcement" && !(_id in path("drafts.**"))] | order(coalesce(publishDate, _createdAt) desc) {
    _id,
    isPublished,
    title,
    message,
    category,
    link,
    isActive,
    publishDate,
    _createdAt
  },
  "blogs": *[_type == "blog" && !(_id in path("drafts.**"))] | order(publishedAt desc) {
    _id,
    isPublished,
    title,
    slug,
    category,
    publishedAt,
    readTime,
    excerpt,
    isFeatured,
    "author": coalesce(author->name, author, "CHM Editorial Team"),
    "coverImage": coalesce(coverImage.asset->url, coverImageUrl),
    content
  },
  "gallery": *[_type == "gallery" && !(_id in path("drafts.**"))] | order(date desc) {
    _id,
    isPublished,
    title,
    caption,
    "eventName": coalesce(event->title, eventName, "RCCG Court of His Majesty"),
    eventTag,
    date,
    year,
    "imageUrl": coalesce(image.asset->url, imageUrl)
  },
  "donations": *[_type == "donation"] | order(coalesce(paidAt, _createdAt) desc)[0...100] {
    _id,
    reference,
    donorName,
    donorEmail,
    amount,
    currency,
    category,
    subaccountCode,
    country,
    channel,
    status,
    paidAt,
    verifiedVia
  }
}`;
