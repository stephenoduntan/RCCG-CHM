"use client";

import { useState, useMemo, useEffect, useCallback, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Video,
  Calendar,
  Users,
  Layers,
  Megaphone,
  CreditCard,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  ExternalLink,
  Search,
  Sparkles,
  RefreshCw,
  Eye,
  EyeOff,
  X,
  AlertCircle,
  Loader2,
  Clock,
  MapPin,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { SITE_CONFIG } from "@/lib/constants";
import { Sermon } from "@/lib/sermons-data";
import { EventItem } from "@/lib/events-data";
import { Leader, LeadershipTier, LEADERSHIP_CATEGORIES } from "@/lib/leadership-data";
import { GroupItem, AnnouncementItem } from "@/lib/sanity/fetcher";
import { resetContentStore } from "@/lib/content-store";
import {
  fetchAdminPortalBundleAction,
  togglePublishStatusAction,
  deleteSanityDocumentAction,
  saveSermonAction,
  saveEventAction,
  saveLeadershipAction,
  saveGroupAction,
  saveAnnouncementAction,
  DonationRecord,
} from "@/app/actions/admin";

type ModuleTab =
  | "sermons"
  | "events"
  | "leadership"
  | "groups"
  | "announcements"
  | "donations";

type EventTimeTab = "all" | "upcoming" | "past";

function isEventUpcomingByTimestamp(event: EventItem, nowMs: number): boolean {
  if (event.isPast === true) return false;
  const compareIso = event.endDateIso || event.startDateIso;
  if (!compareIso) return true;
  const parsed = new Date(compareIso).getTime();
  if (isNaN(parsed)) return true;
  return parsed >= nowMs;
}

function StatusBadge({ isPublished }: { isPublished?: boolean }) {
  const published = isPublished !== false;
  return published ? (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 whitespace-nowrap">
      <span className="size-1.5 rounded-full bg-emerald-600" />
      Published
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 whitespace-nowrap">
      <span className="size-1.5 rounded-full bg-amber-500" />
      Unpublished / Draft
    </span>
  );
}

export default function ManagementPortal() {
  const [activeTab, setActiveTab] = useState<ModuleTab>("sermons");
  const [eventTimeTab, setEventTimeTab] = useState<EventTimeTab>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [publishFilter, setPublishFilter] = useState<"all" | "published" | "draft">("all");

  // Live Sanity CMS records
  const [sermons, setSermons] = useState<Sermon[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [leadership, setLeadership] = useState<Leader[]>([]);
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [donations, setDonations] = useState<DonationRecord[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [isSaving, startTransition] = useTransition();

  // Toast feedback
  const [notification, setNotification] = useState<{
    message: string;
    tone: "success" | "error";
  } | null>(null);

  const showToast = useCallback((message: string, tone: "success" | "error" = "success") => {
    setNotification({ message, tone });
    setTimeout(() => setNotification(null), 4000);
  }, []);

  const loadPortalData = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      const res = await fetchAdminPortalBundleAction();
      if (res.success && res.data) {
        setSermons(res.data.sermons);
        setEvents(res.data.events);
        setLeadership(res.data.leadership);
        setGroups(res.data.groups);
        setAnnouncements(res.data.announcements);
        setDonations(res.data.donations);
      } else if (res.error) {
        showToast(res.error, "error");
      }
      setIsLoading(false);
    },
    [showToast]
  );

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  // Modal & Delete states
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSanityId, setEditingSanityId] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<{
    sanityId: string;
    title: string;
  } | null>(null);

  // Module Form States (isPublished defaults to true on creation)
  const [sermonForm, setSermonForm] = useState({
    title: "",
    speaker: "Pastor Fred Odekhian",
    series: "Sunday Service",
    date: new Date().toISOString().slice(0, 10),
    duration: "1 hr 15 mins",
    biblePassage: "",
    youtubeId: "",
    thumbnailUrl: "/images/sermons/sermon-hero-video.png",
    description: "",
    keyPoints: "",
    isPublished: true,
  });

  const [eventForm, setEventForm] = useState({
    title: "",
    theme: "",
    date: "",
    startDateIso: new Date().toISOString().slice(0, 16),
    endDateIso: "",
    time: "6:00 PM Daily",
    venue: "Main Auditorium, RCCG Court of His Majesty",
    badge: "Special Service",
    posterImageUrl: "/images/events/fod-2026-poster.webp",
    videoUrl: "",
    description: "",
    isPast: false,
    isFeatured: false,
    isPublished: true,
  });

  const [leaderForm, setLeaderForm] = useState<{
    name: string;
    role: string;
    category: LeadershipTier;
    imageUrl: string;
    bio: string;
    order: number;
    isPublished: boolean;
  }>({
    name: "",
    role: "",
    category: "parish",
    imageUrl: "/images/explore/teachings.webp",
    bio: "",
    order: 10,
    isPublished: true,
  });

  const [groupForm, setGroupForm] = useState({
    name: "",
    tagline: "",
    watermarkLine1: "",
    watermarkLine2: "",
    description: "",
    schedule: "Weekly Gatherings",
    imageUrl: "/images/groups/house fellowship.webp",
    link: "",
    isImageLeft: false,
    order: 1,
    isPublished: true,
  });

  const [announcementForm, setAnnouncementForm] = useState<{
    title: string;
    message: string;
    category: "general" | "special" | "urgent";
    link: string;
    isActive: boolean;
    publishDate: string;
    isPublished: boolean;
  }>({
    title: "",
    message: "",
    category: "general",
    link: "",
    isActive: true,
    publishDate: new Date().toISOString().slice(0, 10),
    isPublished: true,
  });

  // Toggle Publish / Unpublish via Server Action
  const handleTogglePublish = async (
    sanityId: string | undefined,
    currentIsPublished: boolean | undefined,
    label: string
  ) => {
    if (!sanityId) return;
    const nextState = currentIsPublished === false ? true : false;
    setTogglingId(sanityId);

    const res = await togglePublishStatusAction(sanityId, nextState);
    if (res.success) {
      resetContentStore("all");
      await loadPortalData(true);
      showToast(
        nextState
          ? `"${label}" republished and live on the website.`
          : `"${label}" unpublished and hidden from the public site.`
      );
    } else {
      showToast(res.error || "Failed to update publish status", "error");
    }
    setTogglingId(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setTogglingId(target.sanityId);

    const res = await deleteSanityDocumentAction(target.sanityId);
    if (res.success) {
      resetContentStore("all");
      await loadPortalData(true);
      showToast(`"${target.title}" deleted permanently.`);
    } else {
      showToast(res.error || "Failed to delete document", "error");
    }
    setTogglingId(null);
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setModalMode("add");
    setEditingSanityId(undefined);
    const todayIso = new Date().toISOString().slice(0, 10);

    if (activeTab === "sermons") {
      setSermonForm({
        title: "",
        speaker: "Pastor Fred Odekhian",
        series: "Sunday Service",
        date: todayIso,
        duration: "1 hr 15 mins",
        biblePassage: "",
        youtubeId: "",
        thumbnailUrl: "/images/sermons/sermon-hero-video.png",
        description: "",
        keyPoints: "",
        isPublished: true,
      });
    } else if (activeTab === "events") {
      setEventForm({
        title: "",
        theme: "",
        date: "",
        startDateIso: new Date().toISOString().slice(0, 16),
        endDateIso: "",
        time: "6:00 PM Daily",
        venue: "Main Auditorium, RCCG Court of His Majesty",
        badge: "Special Service",
        posterImageUrl: "/images/events/fod-2026-poster.webp",
        videoUrl: "",
        description: "",
        isPast: false,
        isFeatured: false,
        isPublished: true,
      });
    } else if (activeTab === "leadership") {
      setLeaderForm({
        name: "",
        role: "",
        category: "parish",
        imageUrl: "/images/explore/teachings.webp",
        bio: "",
        order: leadership.length + 1,
        isPublished: true,
      });
    } else if (activeTab === "groups") {
      setGroupForm({
        name: "",
        tagline: "",
        watermarkLine1: "",
        watermarkLine2: "",
        description: "",
        schedule: "Every Sunday, 5:00 PM – 6:00 PM",
        imageUrl: "/images/groups/house fellowship.webp",
        link: "",
        isImageLeft: groups.length % 2 === 1,
        order: groups.length + 1,
        isPublished: true,
      });
    } else if (activeTab === "announcements") {
      setAnnouncementForm({
        title: "",
        message: "",
        category: "general",
        link: "",
        isActive: true,
        publishDate: todayIso,
        isPublished: true,
      });
    }

    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditSermon = (s: Sermon) => {
    setModalMode("edit");
    setEditingSanityId(s._sanityId || s.id);
    setSermonForm({
      title: s.title,
      speaker: s.speaker,
      series: s.series,
      date: s.date,
      duration: s.duration,
      biblePassage: s.biblePassage || "",
      youtubeId: s.youtubeId,
      thumbnailUrl: s.thumbnail,
      description: s.description,
      keyPoints: (s.keyPoints || []).join("\n"),
      isPublished: s.isPublished !== false,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditEvent = (e: EventItem) => {
    setModalMode("edit");
    setEditingSanityId(e._sanityId || e.id);
    setEventForm({
      title: e.title,
      theme: e.theme || "",
      date: e.date,
      startDateIso: e.startDateIso ? e.startDateIso.slice(0, 16) : "",
      endDateIso: e.endDateIso ? e.endDateIso.slice(0, 16) : "",
      time: e.time || "6:00 PM Daily",
      venue: e.venue || e.location || "Church Auditorium",
      badge: e.badge || "Church Event",
      posterImageUrl: e.posterImage || e.image || "/images/events/fod-2026-poster.webp",
      videoUrl: e.videoUrl || "",
      description: e.description || "",
      isPast: Boolean(e.isPast),
      isFeatured: Boolean(e.isFeatured),
      isPublished: e.isPublished !== false,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditLeader = (l: Leader) => {
    setModalMode("edit");
    setEditingSanityId(l._sanityId || l.id);
    setLeaderForm({
      name: l.name,
      role: l.role,
      category: l.category,
      imageUrl: l.image,
      bio: l.fullBio.join("\n\n"),
      order: l.order ?? 1,
      isPublished: l.isPublished !== false,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditGroup = (g: GroupItem) => {
    setModalMode("edit");
    setEditingSanityId(g._sanityId || g.id);
    setGroupForm({
      name: g.name,
      tagline: g.tagline || "",
      watermarkLine1: g.watermark[0] || "",
      watermarkLine2: g.watermark[1] || "",
      description: g.description,
      schedule: g.schedule,
      imageUrl: g.image,
      link: g.link || "",
      isImageLeft: g.isImageLeft,
      order: g.order ?? 1,
      isPublished: g.isPublished !== false,
    });
    setIsModalOpen(true);
  };

  const handleOpenEditAnnouncement = (a: AnnouncementItem) => {
    setModalMode("edit");
    setEditingSanityId(a._sanityId || a.id);
    setAnnouncementForm({
      title: a.title,
      message: a.message,
      category: a.category,
      link: a.link || "",
      isActive: a.isActive,
      publishDate: a.publishDate || new Date().toISOString().slice(0, 10),
      isPublished: a.isPublished !== false,
    });
    setIsModalOpen(true);
  };

  // Submit Add/Edit Modal via Server Action
  const handleFormSubmit = (ev: React.FormEvent) => {
    ev.preventDefault();
    startTransition(async () => {
      let res: { success: boolean; error?: string } = { success: false };

      if (activeTab === "sermons") {
        res = await saveSermonAction({
          sanityId: editingSanityId,
          ...sermonForm,
          keyPoints: sermonForm.keyPoints
            .split("\n")
            .map((k) => k.trim())
            .filter(Boolean),
        });
      } else if (activeTab === "events") {
        res = await saveEventAction({
          sanityId: editingSanityId,
          ...eventForm,
          startDateIso: eventForm.startDateIso
            ? new Date(eventForm.startDateIso).toISOString()
            : new Date().toISOString(),
          endDateIso: eventForm.endDateIso
            ? new Date(eventForm.endDateIso).toISOString()
            : undefined,
        });
      } else if (activeTab === "leadership") {
        res = await saveLeadershipAction({
          sanityId: editingSanityId,
          ...leaderForm,
        });
      } else if (activeTab === "groups") {
        res = await saveGroupAction({
          sanityId: editingSanityId,
          ...groupForm,
        });
      } else if (activeTab === "announcements") {
        res = await saveAnnouncementAction({
          sanityId: editingSanityId,
          ...announcementForm,
        });
      }

      if (res.success) {
        setIsModalOpen(false);
        resetContentStore("all");
        await loadPortalData(true);
        showToast(
          modalMode === "add"
            ? "Record created and synced with Sanity CMS."
            : "Changes saved and revalidated on the website."
        );
      } else {
        showToast(res.error || "Failed to save record", "error");
      }
    });
  };

  // Filtered Views + Event Categorization (All / Upcoming / Past compared against now())
  const nowMs = Date.now();
  const q = searchQuery.trim().toLowerCase();

  const matchesPublishFilter = useCallback(
    (isPublished?: boolean) => {
      const pub = isPublished !== false;
      if (publishFilter === "published") return pub;
      if (publishFilter === "draft") return !pub;
      return true;
    },
    [publishFilter]
  );

  const eventCounts = useMemo(() => {
    let upcoming = 0;
    let past = 0;
    events.forEach((e) => {
      if (isEventUpcomingByTimestamp(e, nowMs)) upcoming++;
      else past++;
    });
    return { all: events.length, upcoming, past };
  }, [events, nowMs]);

  const filteredSermons = useMemo(
    () =>
      sermons.filter(
        (s) =>
          matchesPublishFilter(s.isPublished) &&
          (!q ||
            s.title.toLowerCase().includes(q) ||
            s.speaker.toLowerCase().includes(q) ||
            s.series.toLowerCase().includes(q))
      ),
    [sermons, q, matchesPublishFilter]
  );

  const filteredEvents = useMemo(() => {
    const sorted = [...events].sort((a, b) => {
      const ta = new Date(a.startDateIso || 0).getTime() || 0;
      const tb = new Date(b.startDateIso || 0).getTime() || 0;
      if (eventTimeTab === "upcoming") return ta - tb;
      return tb - ta;
    });

    return sorted.filter((e) => {
      if (!matchesPublishFilter(e.isPublished)) return false;
      const upcoming = isEventUpcomingByTimestamp(e, nowMs);
      if (eventTimeTab === "upcoming" && !upcoming) return false;
      if (eventTimeTab === "past" && upcoming) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        (e.theme && e.theme.toLowerCase().includes(q)) ||
        e.date.toLowerCase().includes(q)
      );
    });
  }, [events, eventTimeTab, q, matchesPublishFilter, nowMs]);

  const filteredLeaders = useMemo(
    () =>
      leadership.filter(
        (l) =>
          matchesPublishFilter(l.isPublished) &&
          (!q || l.name.toLowerCase().includes(q) || l.role.toLowerCase().includes(q))
      ),
    [leadership, q, matchesPublishFilter]
  );

  const filteredGroups = useMemo(
    () =>
      groups.filter(
        (g) =>
          matchesPublishFilter(g.isPublished) &&
          (!q || g.name.toLowerCase().includes(q) || g.schedule.toLowerCase().includes(q))
      ),
    [groups, q, matchesPublishFilter]
  );

  const filteredAnnouncements = useMemo(
    () =>
      announcements.filter(
        (a) =>
          matchesPublishFilter(a.isPublished) &&
          (!q || a.title.toLowerCase().includes(q) || a.message.toLowerCase().includes(q))
      ),
    [announcements, q, matchesPublishFilter]
  );

  const filteredDonations = useMemo(
    () =>
      donations.filter(
        (d) =>
          !q ||
          d.donorName?.toLowerCase().includes(q) ||
          d.donorEmail?.toLowerCase().includes(q) ||
          d.reference?.toLowerCase().includes(q) ||
          d.category?.toLowerCase().includes(q)
      ),
    [donations, q]
  );

  const moduleCards: {
    id: ModuleTab;
    label: string;
    count: number;
    subtext: string;
    icon: typeof Video;
  }[] = [
    {
      id: "sermons",
      label: "Sermons",
      count: sermons.length,
      subtext: `${sermons.filter((s) => s.isPublished !== false).length} Published`,
      icon: Video,
    },
    {
      id: "events",
      label: "Events & Conferences",
      count: events.length,
      subtext: `${eventCounts.upcoming} Upcoming · ${eventCounts.past} Past`,
      icon: Calendar,
    },
    {
      id: "leadership",
      label: "Leadership",
      count: leadership.length,
      subtext: `${leadership.filter((l) => l.isPublished !== false).length} Published`,
      icon: Users,
    },
    {
      id: "groups",
      label: "Groups",
      count: groups.length,
      subtext: `${groups.filter((g) => g.isPublished !== false).length} Published`,
      icon: Layers,
    },
    {
      id: "announcements",
      label: "Announcements & Alerts",
      count: announcements.length,
      subtext: `${announcements.filter((a) => a.isPublished !== false && a.isActive).length} Active`,
      icon: Megaphone,
    },
    {
      id: "donations",
      label: "Online Giving",
      count: donations.length,
      subtext: "Verified Paystack Ledger",
      icon: CreditCard,
    },
  ];

  return (
    <div className="w-full bg-[#f8f9fa] min-h-screen pt-[128px] pb-24 text-[#1a1a1a]">
      <Container className="max-w-[1440px]">
        {/* Toast Notification */}
        {notification && (
          <div
            className={`fixed top-28 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-2xl border flex items-center gap-3 animate-in fade-in slide-in-from-top-3 duration-200 ${
              notification.tone === "error"
                ? "bg-red-950 text-white border-red-500/40"
                : "bg-[#051202] text-white border-[#c8a96e]/40"
            }`}
          >
            {notification.tone === "error" ? (
              <AlertCircle className="size-5 text-red-400 shrink-0" />
            ) : (
              <CheckCircle className="size-5 text-[#c8a96e] shrink-0" />
            )}
            <span className="text-sm font-medium">{notification.message}</span>
          </div>
        )}

        {/* Header Bar */}
        <div className="bg-white p-6 sm:p-8 rounded-[28px] border border-gray-200/80 shadow-xs mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#c8a96e] mb-1.5">
              <Sparkles className="size-3.5" />
              <span>Sanity Content Lake Administration</span>
            </div>
            <h1 className="font-display font-recursive-sans font-extrabold text-2xl sm:text-3xl lg:text-4xl text-[#051202] tracking-tight">
              Custom Admin Portal
            </h1>
            <p className="text-gray-500 text-sm mt-1 max-w-2xl leading-relaxed">
              Manage live content, toggle Published vs. Draft visibility with instant revalidation,
              and monitor verified Paystack giving for {SITE_CONFIG.fullName}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => loadPortalData()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer"
            >
              <RefreshCw className={`size-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span>Refresh Data</span>
            </button>

            {activeTab !== "donations" && (
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full font-semibold text-[#051202] bg-[#f0a505] hover:bg-[#d99504] shadow-sm transition-all text-xs uppercase tracking-wider cursor-pointer"
              >
                <Plus className="size-4" />
                <span>Add New</span>
              </button>
            )}
          </div>
        </div>

        {/* Module Navigation Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4 mb-8">
          {moduleCards.map((card) => {
            const Icon = card.icon;
            const selected = activeTab === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  setActiveTab(card.id);
                  setSearchQuery("");
                }}
                className={`p-4 sm:p-5 rounded-2xl border text-left transition-all cursor-pointer ${
                  selected
                    ? "bg-[#051202] text-white shadow-lg border-[#051202]"
                    : "bg-white border-gray-200 text-gray-900 hover:border-[#180c62]/40 hover:shadow-xs"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider opacity-80 line-clamp-1">
                    {card.label}
                  </span>
                  <Icon className={`size-4 shrink-0 ${selected ? "text-[#f0a505]" : "text-gray-400"}`} />
                </div>
                <p className="text-2xl font-extrabold tracking-tight">{card.count}</p>
                <p className={`text-[11px] mt-1 line-clamp-1 ${selected ? "text-gray-300" : "text-gray-500"}`}>
                  {card.subtext}
                </p>
              </button>
            );
          })}
        </div>

        {/* Main Module Card */}
        <div className="bg-white rounded-[28px] border border-gray-200/90 shadow-xs overflow-hidden">
          {/* Subheader & Filter Controls */}
          <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="font-display font-recursive-sans font-bold text-lg sm:text-xl text-[#051202]">
                  {moduleCards.find((m) => m.id === activeTab)?.label}
                </h2>
                {activeTab !== "donations" && (
                  <div className="inline-flex p-1 bg-gray-100 rounded-full text-xs">
                    {(["all", "published", "draft"] as const).map((statusOpt) => (
                      <button
                        key={statusOpt}
                        type="button"
                        onClick={() => setPublishFilter(statusOpt)}
                        className={`px-3 py-1 rounded-full font-semibold capitalize transition-all cursor-pointer ${
                          publishFilter === statusOpt
                            ? "bg-white text-[#051202] shadow-2xs"
                            : "text-gray-500 hover:text-gray-800"
                        }`}
                      >
                        {statusOpt === "draft" ? "Unpublished / Draft" : statusOpt}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-[230px]">
                  <Search className="size-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={`Search ${activeTab}...`}
                    className="w-full pl-9 pr-3.5 py-2 bg-gray-50 border border-gray-200 rounded-full text-xs outline-none focus:border-[#180c62] focus:bg-white transition-all"
                  />
                </div>

                {activeTab !== "donations" && activeTab !== "announcements" && (
                  <Link
                    href={`/${activeTab}`}
                    target="_blank"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-[#180c62] bg-[#180c62]/5 hover:bg-[#180c62]/10 transition-colors"
                  >
                    <span>View Public Page</span>
                    <ExternalLink className="size-3.5" />
                  </Link>
                )}
              </div>
            </div>

            {/* Part 1.2: Events & Conferences Tab Categorization (All / Upcoming / Past) */}
            {activeTab === "events" && (
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-gray-100">
                {[
                  { id: "all" as const, label: "All", count: eventCounts.all },
                  { id: "upcoming" as const, label: "Upcoming", count: eventCounts.upcoming },
                  { id: "past" as const, label: "Past", count: eventCounts.past },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setEventTimeTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      eventTimeTab === tab.id
                        ? "bg-[#180c62] text-white shadow-xs"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] ${
                        eventTimeTab === tab.id
                          ? "bg-white/20 text-white"
                          : "bg-gray-200 text-gray-700"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {isLoading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-gray-500">
              <Loader2 className="size-7 animate-spin text-[#180c62]" />
              <p className="text-sm font-medium">Loading Sanity Content Lake records...</p>
            </div>
          ) : (
            <>
              {/* ─── SERMONS TABLE ─── */}
              {activeTab === "sermons" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 border-b border-gray-100">
                      <tr>
                        <th className="px-6 py-4">Sermon</th>
                        <th className="px-6 py-4">Preacher &amp; Series</th>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredSermons.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                            No sermons found matching your current filter.
                          </td>
                        </tr>
                      ) : (
                        filteredSermons.map((item) => {
                          const docId = item._sanityId || item.id;
                          const isBusy = togglingId === docId;
                          return (
                            <tr key={docId} className="hover:bg-gray-50/70 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="relative size-12 rounded-lg overflow-hidden bg-gray-200 shrink-0">
                                    <Image
                                      src={item.thumbnail}
                                      alt={item.title}
                                      fill
                                      className="object-cover"
                                    />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-[#051202] line-clamp-1">
                                      {item.title}
                                    </p>
                                    <p className="text-xs text-gray-400 font-mono">
                                      YT: {item.youtubeId}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4">
                                <p className="font-medium text-gray-800">{item.speaker}</p>
                                <p className="text-xs text-gray-500">{item.series}</p>
                              </td>
                              <td className="px-6 py-4 text-xs text-gray-600 whitespace-nowrap">
                                <p>{item.date}</p>
                                <p className="text-gray-400">{item.duration}</p>
                              </td>
                              <td className="px-6 py-4">
                                <StatusBadge isPublished={item.isPublished} />
                              </td>
                              <td className="px-6 py-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleTogglePublish(docId, item.isPublished, item.title)
                                    }
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
                                      item.isPublished !== false
                                        ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {isBusy ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : item.isPublished !== false ? (
                                      <EyeOff className="size-3.5" />
                                    ) : (
                                      <Eye className="size-3.5" />
                                    )}
                                    <span>
                                      {item.isPublished !== false ? "Unpublish" : "Republish"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditSermon(item)}
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-[#180c62] hover:bg-gray-100 transition-colors cursor-pointer"
                                    title="Edit sermon"
                                  >
                                    <Edit2 className="size-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({ sanityId: docId, title: item.title })
                                    }
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                    title="Delete sermon"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ─── EVENTS & CONFERENCES TABLE ─── */}
              {activeTab === "events" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 border-b border-gray-100">
                      <tr>
                        <th className="px-6 py-4">Event</th>
                        <th className="px-6 py-4">Date &amp; Venue</th>
                        <th className="px-6 py-4">Timeline</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredEvents.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                            No events found in the &ldquo;{eventTimeTab}&rdquo; tab.
                          </td>
                        </tr>
                      ) : (
                        filteredEvents.map((item) => {
                          const docId = item._sanityId || item.id;
                          const isBusy = togglingId === docId;
                          const upcoming = isEventUpcomingByTimestamp(item, nowMs);
                          return (
                            <tr key={docId} className="hover:bg-gray-50/70 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="relative size-12 rounded-lg overflow-hidden bg-gray-200 shrink-0">
                                    <Image
                                      src={
                                        item.posterImage ||
                                        item.image ||
                                        "/images/events/fod-2026-poster.webp"
                                      }
                                      alt={item.title}
                                      fill
                                      className="object-cover"
                                    />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-[#051202] line-clamp-1">
                                      {item.title}
                                    </p>
                                    <div className="flex items-center gap-2 text-xs text-gray-500">
                                      {item.theme && <span>Theme: {item.theme}</span>}
                                      {item.videoUrl && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-[#180c62] font-semibold">
                                          Montage Video
                                        </span>
                                      )}
                                      {item.isFeatured && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold">
                                          ★ Featured Countdown
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-xs text-gray-600">
                                <p className="font-medium text-gray-800">{item.date}</p>
                                <p className="text-gray-500 line-clamp-1">{item.location}</p>
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                    upcoming
                                      ? "bg-blue-50 text-blue-700 border border-blue-200"
                                      : "bg-gray-100 text-gray-600 border border-gray-200"
                                  }`}
                                >
                                  {upcoming ? "Upcoming" : "Past"}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <StatusBadge isPublished={item.isPublished} />
                              </td>
                              <td className="px-6 py-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleTogglePublish(docId, item.isPublished, item.title)
                                    }
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
                                      item.isPublished !== false
                                        ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {isBusy ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : item.isPublished !== false ? (
                                      <EyeOff className="size-3.5" />
                                    ) : (
                                      <Eye className="size-3.5" />
                                    )}
                                    <span>
                                      {item.isPublished !== false ? "Unpublish" : "Republish"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditEvent(item)}
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-[#180c62] hover:bg-gray-100 transition-colors cursor-pointer"
                                    title="Edit event"
                                  >
                                    <Edit2 className="size-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({ sanityId: docId, title: item.title })
                                    }
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                    title="Delete event"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ─── LEADERSHIP TABLE ─── */}
              {activeTab === "leadership" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 border-b border-gray-100">
                      <tr>
                        <th className="px-6 py-4">Leader</th>
                        <th className="px-6 py-4">Role / Position</th>
                        <th className="px-6 py-4">Tier Section</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredLeaders.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                            No leadership records found.
                          </td>
                        </tr>
                      ) : (
                        filteredLeaders.map((item) => {
                          const docId = item._sanityId || item.id;
                          const isBusy = togglingId === docId;
                          const tierLabel =
                            LEADERSHIP_CATEGORIES.find((c) => c.id === item.category)?.label ||
                            item.category;
                          return (
                            <tr key={docId} className="hover:bg-gray-50/70 transition-colors">
                              <td className="px-6 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="relative size-11 rounded-full overflow-hidden bg-gray-200 shrink-0">
                                    <Image
                                      src={item.image}
                                      alt={item.name}
                                      fill
                                      className="object-cover object-top"
                                    />
                                  </div>
                                  <div>
                                    <p className="font-semibold text-[#051202]">{item.name}</p>
                                    <p className="text-xs text-gray-400">Order #{item.order ?? 1}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-6 py-4 text-gray-700">{item.role}</td>
                              <td className="px-6 py-4">
                                <span className="inline-block px-2.5 py-1 rounded-md text-xs font-semibold bg-[#180c62]/10 text-[#180c62]">
                                  {tierLabel}
                                </span>
                              </td>
                              <td className="px-6 py-4">
                                <StatusBadge isPublished={item.isPublished} />
                              </td>
                              <td className="px-6 py-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleTogglePublish(docId, item.isPublished, item.name)
                                    }
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
                                      item.isPublished !== false
                                        ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {isBusy ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : item.isPublished !== false ? (
                                      <EyeOff className="size-3.5" />
                                    ) : (
                                      <Eye className="size-3.5" />
                                    )}
                                    <span>
                                      {item.isPublished !== false ? "Unpublish" : "Republish"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditLeader(item)}
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-[#180c62] hover:bg-gray-100 transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="size-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({ sanityId: docId, title: item.name })
                                    }
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ─── GROUPS TABLE ─── */}
              {activeTab === "groups" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 border-b border-gray-100">
                      <tr>
                        <th className="px-6 py-4">Group Name</th>
                        <th className="px-6 py-4">Schedule</th>
                        <th className="px-6 py-4">Join Link</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredGroups.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                            No groups found.
                          </td>
                        </tr>
                      ) : (
                        filteredGroups.map((item) => {
                          const docId = item._sanityId || item.id;
                          const isBusy = togglingId === docId;
                          return (
                            <tr key={docId} className="hover:bg-gray-50/70 transition-colors">
                              <td className="px-6 py-4">
                                <p className="font-semibold text-[#051202]">{item.name}</p>
                                <p className="text-xs text-gray-500 line-clamp-1">
                                  {item.description}
                                </p>
                              </td>
                              <td className="px-6 py-4 text-xs text-gray-700">{item.schedule}</td>
                              <td className="px-6 py-4 text-xs">
                                {item.link ? (
                                  <a
                                    href={item.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#180c62] hover:underline inline-flex items-center gap-1 font-medium"
                                  >
                                    <span>Active Link</span>
                                    <ExternalLink className="size-3" />
                                  </a>
                                ) : (
                                  <span className="text-gray-400 italic">No CTA Link</span>
                                )}
                              </td>
                              <td className="px-6 py-4">
                                <StatusBadge isPublished={item.isPublished} />
                              </td>
                              <td className="px-6 py-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleTogglePublish(docId, item.isPublished, item.name)
                                    }
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
                                      item.isPublished !== false
                                        ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {isBusy ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : item.isPublished !== false ? (
                                      <EyeOff className="size-3.5" />
                                    ) : (
                                      <Eye className="size-3.5" />
                                    )}
                                    <span>
                                      {item.isPublished !== false ? "Unpublish" : "Republish"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditGroup(item)}
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-[#180c62] hover:bg-gray-100 transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="size-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({ sanityId: docId, title: item.name })
                                    }
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ─── ANNOUNCEMENTS & ALERTS TABLE ─── */}
              {activeTab === "announcements" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 border-b border-gray-100">
                      <tr>
                        <th className="px-6 py-4">Announcement</th>
                        <th className="px-6 py-4">Category</th>
                        <th className="px-6 py-4">Date</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredAnnouncements.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-6 py-12 text-center text-gray-400">
                            No announcements found.
                          </td>
                        </tr>
                      ) : (
                        filteredAnnouncements.map((item) => {
                          const docId = item._sanityId || item.id;
                          const isBusy = togglingId === docId;
                          return (
                            <tr key={docId} className="hover:bg-gray-50/70 transition-colors">
                              <td className="px-6 py-4 max-w-md">
                                <p className="font-semibold text-[#051202]">{item.title}</p>
                                <p className="text-xs text-gray-500 line-clamp-2 whitespace-pre-line mt-0.5">
                                  {item.message}
                                </p>
                              </td>
                              <td className="px-6 py-4">
                                <span
                                  className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
                                    item.category === "urgent"
                                      ? "bg-red-50 text-red-700 border border-red-200"
                                      : item.category === "special"
                                      ? "bg-purple-50 text-[#180c62] border border-purple-200"
                                      : "bg-gray-100 text-gray-700"
                                  }`}
                                >
                                  {item.category}
                                </span>
                              </td>
                              <td className="px-6 py-4 text-xs text-gray-600 whitespace-nowrap">
                                {item.publishDate || "—"}
                              </td>
                              <td className="px-6 py-4">
                                <StatusBadge isPublished={item.isPublished && item.isActive} />
                              </td>
                              <td className="px-6 py-4 text-right whitespace-nowrap">
                                <div className="inline-flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() =>
                                      handleTogglePublish(docId, item.isPublished, item.title)
                                    }
                                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-50 ${
                                      item.isPublished !== false
                                        ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                                        : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {isBusy ? (
                                      <Loader2 className="size-3.5 animate-spin" />
                                    ) : item.isPublished !== false ? (
                                      <EyeOff className="size-3.5" />
                                    ) : (
                                      <Eye className="size-3.5" />
                                    )}
                                    <span>
                                      {item.isPublished !== false ? "Unpublish" : "Republish"}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditAnnouncement(item)}
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-[#180c62] hover:bg-gray-100 transition-colors cursor-pointer"
                                  >
                                    <Edit2 className="size-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDeleteTarget({ sanityId: docId, title: item.title })
                                    }
                                    className="p-1.5 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* ─── VERIFIED PAYSTACK DONATIONS TABLE ─── */}
              {activeTab === "donations" && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 border-b border-gray-100">
                      <tr>
                        <th className="px-6 py-4">Reference</th>
                        <th className="px-6 py-4">Donor</th>
                        <th className="px-6 py-4">Amount</th>
                        <th className="px-6 py-4">Category &amp; Routing</th>
                        <th className="px-6 py-4">Paid At</th>
                        <th className="px-6 py-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {filteredDonations.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                            No verified online donations recorded yet.
                          </td>
                        </tr>
                      ) : (
                        filteredDonations.map((d) => (
                          <tr key={d._id} className="hover:bg-gray-50/70 transition-colors">
                            <td className="px-6 py-4 font-mono text-xs text-gray-700">
                              {d.reference}
                            </td>
                            <td className="px-6 py-4">
                              <p className="font-semibold text-[#051202]">{d.donorName}</p>
                              <p className="text-xs text-gray-500">{d.donorEmail}</p>
                            </td>
                            <td className="px-6 py-4 font-bold text-[#051202] whitespace-nowrap">
                              {d.currency || "NGN"} {Number(d.amount || 0).toLocaleString()}
                            </td>
                            <td className="px-6 py-4 text-xs">
                              <span className="inline-block px-2.5 py-0.5 rounded-md font-semibold bg-[#180c62]/10 text-[#180c62]">
                                {d.category}
                              </span>
                              {d.subaccountCode && (
                                <p className="text-[11px] text-gray-400 font-mono mt-0.5">
                                  {d.subaccountCode}
                                </p>
                              )}
                            </td>
                            <td className="px-6 py-4 text-xs text-gray-600 whitespace-nowrap">
                              {d.paidAt ? new Date(d.paidAt).toLocaleString() : "—"}
                            </td>
                            <td className="px-6 py-4">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                {d.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        {/* ─── Add / Edit Modal ─── */}
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="font-display font-bold text-lg text-[#051202] capitalize">
                  {modalMode === "add" ? `New ${activeTab.slice(0, -1)}` : `Edit ${activeTab.slice(0, -1)}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="size-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleFormSubmit} className="p-6 overflow-y-auto space-y-4 text-sm">
                {activeTab === "sermons" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Sermon Title *</label>
                      <input
                        type="text"
                        required
                        value={sermonForm.title}
                        onChange={(e) => setSermonForm({ ...sermonForm, title: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Speaker *</label>
                        <input
                          type="text"
                          required
                          value={sermonForm.speaker}
                          onChange={(e) => setSermonForm({ ...sermonForm, speaker: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Series</label>
                        <input
                          type="text"
                          value={sermonForm.series}
                          onChange={(e) => setSermonForm({ ...sermonForm, series: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Date Preached *</label>
                        <input
                          type="date"
                          required
                          value={sermonForm.date}
                          onChange={(e) => setSermonForm({ ...sermonForm, date: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Duration</label>
                        <input
                          type="text"
                          value={sermonForm.duration}
                          onChange={(e) => setSermonForm({ ...sermonForm, duration: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Scripture</label>
                        <input
                          type="text"
                          value={sermonForm.biblePassage}
                          onChange={(e) =>
                            setSermonForm({ ...sermonForm, biblePassage: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">YouTube Video ID or URL *</label>
                        <input
                          type="text"
                          required
                          value={sermonForm.youtubeId}
                          onChange={(e) => setSermonForm({ ...sermonForm, youtubeId: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Thumbnail URL</label>
                        <input
                          type="text"
                          value={sermonForm.thumbnailUrl}
                          onChange={(e) =>
                            setSermonForm({ ...sermonForm, thumbnailUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Sermon Overview / Description (Line breaks preserved)
                      </label>
                      <textarea
                        rows={4}
                        value={sermonForm.description}
                        onChange={(e) =>
                          setSermonForm({ ...sermonForm, description: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sermonForm.isPublished}
                        onChange={(e) =>
                          setSermonForm({ ...sermonForm, isPublished: e.target.checked })
                        }
                        className="size-4 accent-[#180c62]"
                      />
                      <span className="text-xs font-semibold text-gray-800">
                        Published (Immediately visible on public website)
                      </span>
                    </label>
                  </>
                )}

                {activeTab === "events" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Event Title *</label>
                        <input
                          type="text"
                          required
                          value={eventForm.title}
                          onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Theme</label>
                        <input
                          type="text"
                          value={eventForm.theme}
                          onChange={(e) => setEventForm({ ...eventForm, theme: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Display Date Label *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. December 7th - 12th, 2026"
                          value={eventForm.date}
                          onChange={(e) => setEventForm({ ...eventForm, date: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Daily Time</label>
                        <input
                          type="text"
                          value={eventForm.time}
                          onChange={(e) => setEventForm({ ...eventForm, time: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Start Date &amp; Time *</label>
                        <input
                          type="datetime-local"
                          required
                          value={eventForm.startDateIso}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, startDateIso: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">End Date &amp; Time</label>
                        <input
                          type="datetime-local"
                          value={eventForm.endDateIso}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, endDateIso: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Venue</label>
                      <input
                        type="text"
                        value={eventForm.venue}
                        onChange={(e) => setEventForm({ ...eventForm, venue: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Poster Image URL</label>
                        <input
                          type="text"
                          value={eventForm.posterImageUrl}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, posterImageUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Montage Video URL (Optional)</label>
                        <input
                          type="text"
                          placeholder="/videos/... or https://..."
                          value={eventForm.videoUrl}
                          onChange={(e) => setEventForm({ ...eventForm, videoUrl: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        About the Event / Description (Line breaks preserved)
                      </label>
                      <textarea
                        rows={4}
                        value={eventForm.description}
                        onChange={(e) =>
                          setEventForm({ ...eventForm, description: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-5 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={eventForm.isPublished}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, isPublished: e.target.checked })
                          }
                          className="size-4 accent-[#180c62]"
                        />
                        <span className="text-xs font-semibold text-gray-800">Published</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={eventForm.isFeatured}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, isFeatured: e.target.checked })
                          }
                          className="size-4 accent-[#180c62]"
                        />
                        <span className="text-xs font-semibold text-gray-800">Featured Countdown</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={eventForm.isPast}
                          onChange={(e) =>
                            setEventForm({ ...eventForm, isPast: e.target.checked })
                          }
                          className="size-4 accent-[#180c62]"
                        />
                        <span className="text-xs font-semibold text-gray-800">Mark Concluded (Past)</span>
                      </label>
                    </div>
                  </>
                )}

                {activeTab === "leadership" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name *</label>
                        <input
                          type="text"
                          required
                          value={leaderForm.name}
                          onChange={(e) => setLeaderForm({ ...leaderForm, name: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Role / Position *</label>
                        <input
                          type="text"
                          required
                          value={leaderForm.role}
                          onChange={(e) => setLeaderForm({ ...leaderForm, role: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Leadership Section *</label>
                        <select
                          value={leaderForm.category}
                          onChange={(e) =>
                            setLeaderForm({
                              ...leaderForm,
                              category: e.target.value as LeadershipTier,
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white outline-none focus:border-[#180c62]"
                        >
                          {LEADERSHIP_CATEGORIES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Display Order</label>
                        <input
                          type="number"
                          value={leaderForm.order}
                          onChange={(e) =>
                            setLeaderForm({ ...leaderForm, order: Number(e.target.value) })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Portrait Image URL</label>
                      <input
                        type="text"
                        value={leaderForm.imageUrl}
                        onChange={(e) =>
                          setLeaderForm({ ...leaderForm, imageUrl: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Biography (Shown for Provincial &amp; Parish Leaders)
                      </label>
                      <textarea
                        rows={4}
                        value={leaderForm.bio}
                        onChange={(e) => setLeaderForm({ ...leaderForm, bio: e.target.value })}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={leaderForm.isPublished}
                        onChange={(e) =>
                          setLeaderForm({ ...leaderForm, isPublished: e.target.checked })
                        }
                        className="size-4 accent-[#180c62]"
                      />
                      <span className="text-xs font-semibold text-gray-800">Published</span>
                    </label>
                  </>
                )}

                {activeTab === "groups" && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Group Name *</label>
                        <input
                          type="text"
                          required
                          value={groupForm.name}
                          onChange={(e) => setGroupForm({ ...groupForm, name: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Schedule *</label>
                        <input
                          type="text"
                          required
                          value={groupForm.schedule}
                          onChange={(e) =>
                            setGroupForm({ ...groupForm, schedule: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Watermark Line 1</label>
                        <input
                          type="text"
                          value={groupForm.watermarkLine1}
                          onChange={(e) =>
                            setGroupForm({ ...groupForm, watermarkLine1: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Watermark Line 2</label>
                        <input
                          type="text"
                          value={groupForm.watermarkLine2}
                          onChange={(e) =>
                            setGroupForm({ ...groupForm, watermarkLine2: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Image URL / Path</label>
                        <input
                          type="text"
                          value={groupForm.imageUrl}
                          onChange={(e) =>
                            setGroupForm({ ...groupForm, imageUrl: e.target.value })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">
                          External Join URL (Leave empty to hide Join button)
                        </label>
                        <input
                          type="text"
                          placeholder="https://..."
                          value={groupForm.link}
                          onChange={(e) => setGroupForm({ ...groupForm, link: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Description *</label>
                      <textarea
                        rows={3}
                        required
                        value={groupForm.description}
                        onChange={(e) =>
                          setGroupForm({ ...groupForm, description: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-5 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={groupForm.isPublished}
                          onChange={(e) =>
                            setGroupForm({ ...groupForm, isPublished: e.target.checked })
                          }
                          className="size-4 accent-[#180c62]"
                        />
                        <span className="text-xs font-semibold text-gray-800">Published</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={groupForm.isImageLeft}
                          onChange={(e) =>
                            setGroupForm({ ...groupForm, isImageLeft: e.target.checked })
                          }
                          className="size-4 accent-[#180c62]"
                        />
                        <span className="text-xs font-semibold text-gray-800">Place Image on Left</span>
                      </label>
                    </div>
                  </>
                )}

                {activeTab === "announcements" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">Title *</label>
                      <input
                        type="text"
                        required
                        value={announcementForm.title}
                        onChange={(e) =>
                          setAnnouncementForm({ ...announcementForm, title: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Alert Type</label>
                        <select
                          value={announcementForm.category}
                          onChange={(e) =>
                            setAnnouncementForm({
                              ...announcementForm,
                              category: e.target.value as "general" | "special" | "urgent",
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white outline-none focus:border-[#180c62]"
                        >
                          <option value="general">General Church Alert</option>
                          <option value="special">Special Service / Program</option>
                          <option value="urgent">Urgent Prayer Notice</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-gray-700 mb-1">Publish Date</label>
                        <input
                          type="date"
                          value={announcementForm.publishDate}
                          onChange={(e) =>
                            setAnnouncementForm({
                              ...announcementForm,
                              publishDate: e.target.value,
                            })
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Announcement Body * (Line breaks preserved)
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={announcementForm.message}
                        onChange={(e) =>
                          setAnnouncementForm({ ...announcementForm, message: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Optional CTA Link URL
                      </label>
                      <input
                        type="url"
                        placeholder="https://... or leave blank"
                        value={announcementForm.link}
                        onChange={(e) =>
                          setAnnouncementForm({ ...announcementForm, link: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-[#180c62]"
                      />
                    </div>
                    <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={announcementForm.isPublished}
                        onChange={(e) =>
                          setAnnouncementForm({
                            ...announcementForm,
                            isPublished: e.target.checked,
                            isActive: e.target.checked,
                          })
                        }
                        className="size-4 accent-[#180c62]"
                      />
                      <span className="text-xs font-semibold text-gray-800">
                        Published &amp; Active on Floating Announcements Widget
                      </span>
                    </label>
                  </>
                )}

                <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-5 py-2.5 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-xs font-semibold text-white bg-[#180c62] hover:bg-[#251394] disabled:opacity-60 cursor-pointer shadow-sm"
                  >
                    {isSaving && <Loader2 className="size-3.5 animate-spin" />}
                    <span>{modalMode === "add" ? "Create & Publish" : "Save Changes"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ─── Delete Confirmation Modal ─── */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
              <h3 className="font-display font-bold text-lg text-[#051202]">Confirm Deletion</h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                Are you sure you want to permanently delete{" "}
                <span className="font-semibold text-black">&ldquo;{deleteTarget.title}&rdquo;</span>{" "}
                from Sanity? Tip: Use <span className="font-semibold">Unpublish</span> if you only
                want to hide it from the public website.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-full text-xs font-semibold text-gray-600 hover:bg-gray-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-5 py-2 rounded-full text-xs font-semibold bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                >
                  Delete Permanently
                </button>
              </div>
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
