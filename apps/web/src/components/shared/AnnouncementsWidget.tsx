"use client";

import { useState, useEffect, useMemo } from "react";
import { usePathname } from "next/navigation";
import { Megaphone, X, ExternalLink, Calendar, BellRing, Sparkles, AlertTriangle } from "lucide-react";
import { useManagedAnnouncements } from "@/lib/content-store";

const SEEN_STORAGE_KEY = "chm_seen_announcements_v1";

export function AnnouncementsWidget() {
  const pathname = usePathname();
  const [announcements] = useManagedAnnouncements();
  const [isOpen, setIsOpen] = useState(false);
  const [seenIds, setSeenIds] = useState<string[]>([]);

  // Filter strictly to active & published announcements
  const activeAnnouncements = useMemo(() => {
    return announcements.filter((a) => a.isPublished !== false && a.isActive !== false);
  }, [announcements]);

  // Load seen announcement IDs from localStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(SEEN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSeenIds(parsed);
      }
    } catch {
      // Ignore invalid localStorage state
    }
  }, []);

  // Compute unread count
  const unreadCount = useMemo(() => {
    return activeAnnouncements.filter((a) => !seenIds.includes(a.id)).length;
  }, [activeAnnouncements, seenIds]);

  const badgeCount = unreadCount > 0 ? unreadCount : activeAnnouncements.length;

  // Mark announcements as seen when modal opens, and manage Escape / scroll lock
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    if (isOpen) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);

      if (activeAnnouncements.length > 0 && typeof window !== "undefined") {
        const updatedSeen = Array.from(
          new Set([...seenIds, ...activeAnnouncements.map((a) => a.id)])
        );
        setSeenIds(updatedSeen);
        try {
          localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(updatedSeen));
        } catch {
          // Ignore storage quota errors
        }
      }
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Do not render on the Admin Management Portal
  if (pathname?.startsWith("/management")) {
    return null;
  }

  return (
    <>
      {/* ─── Persistent Bottom-Right Floating Action Button ─── */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`Open Announcements & Alerts${badgeCount > 0 ? ` (${badgeCount} active)` : ""}`}
        className="fixed bottom-6 right-6 z-40 group flex items-center gap-2.5 pl-4 pr-4 sm:pr-5 py-3.5 rounded-full bg-[#180c62] hover:bg-[#051202] text-white shadow-2xl border border-[#b2a1ed]/40 transition-all duration-300 hover:scale-105 active:scale-95 cursor-pointer"
      >
        <div className="relative flex items-center justify-center">
          <Megaphone className="size-5 text-[#f0a505] group-hover:rotate-[-10deg] transition-transform" />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 size-2.5 rounded-full bg-[#d61812] animate-ping" />
          )}
        </div>
        <span className="hidden sm:inline font-sans font-semibold text-xs tracking-wide uppercase">
          Announcements
        </span>
        {badgeCount > 0 && (
          <span
            className={`inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold ${
              unreadCount > 0
                ? "bg-[#d61812] text-white"
                : "bg-[#f0a505] text-[#051202]"
            }`}
          >
            {badgeCount}
          </span>
        )}
      </button>

      {/* ─── Announcements & Alerts Modal (z-50) ─── */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="announcements-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-gray-100 flex items-start justify-between gap-4 bg-gradient-to-r from-[#180c62]/5 via-white to-amber-50/40">
              <div className="space-y-1">
                {/* <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#180c62]/10 text-[#180c62] text-[11px] font-semibold uppercase tracking-wider">
                  <BellRing className="size-3" />
                  <span>Church Updates</span>
                </div> */}
                <h2
                  id="announcements-modal-title"
                  className="font-display font-recursive-sans font-bold text-xl sm:text-2xl text-[#0a0a0a]"
                >
                  Announcements &amp; Alerts
                </h2>
                <p className="text-xs sm:text-sm text-gray-500">
                  Stay informed with the latest notices, services, and upcoming gatherings.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close announcements modal"
                className="size-9 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Announcements Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {activeAnnouncements.length === 0 ? (
                <div className="py-12 text-center flex flex-col items-center justify-center gap-2 text-gray-500">
                  <Megaphone className="size-10 text-gray-300 mb-1" />
                  <p className="font-semibold text-base text-[#0a0a0a]">
                    No active announcements right now
                  </p>
                  <p className="text-sm text-gray-500 max-w-xs">
                    Check back soon for new updates from RCCG Court of His Majesty.
                  </p>
                </div>
              ) : (
                activeAnnouncements.map((item) => {
                  const isUrgent = item.category === "urgent";
                  const isSpecial = item.category === "special";
                  const isInternal = item.link?.startsWith("/");

                  return (
                    <article
                      key={item.id}
                      className={`p-5 rounded-2xl border transition-all ${
                        isUrgent
                          ? "bg-red-50/60 border-red-200"
                          : isSpecial
                          ? "bg-purple-50/50 border-[#b2a1ed]/50"
                          : "bg-gray-50/80 border-gray-200"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wider ${
                            isUrgent
                              ? "bg-[#d61812] text-white"
                              : isSpecial
                              ? "bg-[#180c62] text-white"
                              : "bg-gray-200 text-gray-800"
                          }`}
                        >
                          {isUrgent ? (
                            <AlertTriangle className="size-3" />
                          ) : isSpecial ? (
                            <Sparkles className="size-3" />
                          ) : null}
                          <span>
                            {isUrgent
                              ? "Urgent Notice"
                              : isSpecial
                              ? "Special Program"
                              : "Church Alert"}
                          </span>
                        </span>

                        {item.publishDate && (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-500">
                            <Calendar className="size-3" />
                            <span>{item.publishDate}</span>
                          </span>
                        )}
                      </div>

                      <h3 className="font-display font-recursive-sans font-bold text-lg text-[#0a0a0a] mb-2">
                        {item.title}
                      </h3>

                      <p className="font-sans text-sm sm:text-[15px] text-[#404040] leading-relaxed whitespace-pre-line">
                        {item.message}
                      </p>

                      {item.link && (
                        <div className="mt-4 pt-3 border-t border-black/5">
                          <a
                            href={item.link}
                            // target={isInternal ? undefined : "_blank"}
                            rel={isInternal ? undefined : "noopener noreferrer"}
                            onClick={isInternal ? () => setIsOpen(false) : undefined}
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#180c62] hover:text-[#d61812] transition-colors"
                          >
                            <span>Learn More</span>
                            <ExternalLink className="size-3.5" />
                          </a>
                        </div>
                      )}
                    </article>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
