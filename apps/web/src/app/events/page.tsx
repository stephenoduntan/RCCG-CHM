"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Clock,
  MapPin,
  ArrowRight,
  Search,
  ChevronDown,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { EventsSection } from "@/components/sections/EventsSection";
import { useManagedEvents } from "@/lib/content-store";
import { isEventConcluded } from "@/lib/sanity/fetcher";

const MAX_PAST_EVENTS = 7;

export default function EventsPage() {
  const [events] = useManagedEvents();
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleUpcomingCount, setVisibleUpcomingCount] = useState(3);
  const [visiblePastCount, setVisiblePastCount] = useState(MAX_PAST_EVENTS);

  // 1. Filter Upcoming Published Events: date >= now() and !isPast, sorted chronologically ascending
  const allUpcomingEvents = useMemo(() => {
    return events
      .filter(
        (e) =>
          e.isPublished !== false &&
          !isEventConcluded({
            isPast: e.isPast,
            startDateIso: e.startDateIso,
            endDateIso: e.endDateIso,
          })
      )
      .sort((a, b) => {
        const ta = new Date(a.startDateIso || 0).getTime() || 0;
        const tb = new Date(b.startDateIso || 0).getTime() || 0;
        return ta - tb;
      });
  }, [events]);

  // 2. Past Events: date < now() or isPast, sorted strictly descending (`order(date desc)`) and capped at 7 (`[0...7]`)
  const allPastLatestEvents = useMemo(() => {
    return events
      .filter(
        (e) =>
          e.isPublished !== false &&
          isEventConcluded({
            isPast: e.isPast,
            startDateIso: e.startDateIso,
            endDateIso: e.endDateIso,
          })
      )
      .sort((a, b) => {
        const ta = new Date(a.endDateIso || a.startDateIso || 0).getTime() || 0;
        const tb = new Date(b.endDateIso || b.startDateIso || 0).getTime() || 0;
        return tb - ta;
      })
      .slice(0, MAX_PAST_EVENTS);
  }, [events]);

  const filteredUpcoming = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return allUpcomingEvents;
    return allUpcomingEvents.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.theme && e.theme.toLowerCase().includes(q)) ||
        (e.location && e.location.toLowerCase().includes(q)) ||
        e.date.toLowerCase().includes(q) ||
        (e.badge && e.badge.toLowerCase().includes(q))
    );
  }, [allUpcomingEvents, searchQuery]);

  const filteredPast = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return allPastLatestEvents;
    return allPastLatestEvents.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        (e.theme && e.theme.toLowerCase().includes(q)) ||
        (e.location && e.location.toLowerCase().includes(q)) ||
        e.date.toLowerCase().includes(q) ||
        (e.badge && e.badge.toLowerCase().includes(q))
    );
  }, [allPastLatestEvents, searchQuery]);

  const displayedUpcoming = filteredUpcoming.slice(0, visibleUpcomingCount);
  const displayedPast = filteredPast.slice(0, Math.min(visiblePastCount, MAX_PAST_EVENTS));

  const hasMoreUpcoming = filteredUpcoming.length > visibleUpcomingCount;
  const hasMorePast = filteredPast.length > displayedPast.length;

  return (
    <div className="w-full bg-white pb-24">
      {/* ─── Hero: Cinematic Upcoming Event Carousel (Strictly Upcoming Only) ─── */}
      <EventsSection variant="solid" />

      {/* ─── UPCOMING EVENTS SECTION ──────── */}
      <section
        id="upcoming-events"
        className="w-full pt-16 sm:pt-20 lg:pt-[84px] pb-16 lg:pb-20 bg-white scroll-mt-24"
        data-node-id="2086:1292"
        data-name="explore"
      >
        <Container className="max-w-[1440px]">
          {/* Header & Search Bar */}
          <div
            className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12 sm:mb-16 lg:mb-20 pb-4"
            data-node-id="2086:1293"
          >
            <div data-node-id="2086:1294">
              <h2
                className="font-display font-recursive-sans font-semibold text-3xl sm:text-4xl lg:text-[48px] text-[#0a0a0a] tracking-tight leading-tight"
                data-node-id="2086:1295"
                style={{ fontVariationSettings: '"CASL" 0, "CRSV" 0.5, "MONO" 0' }}
              >
                Upcoming Events
              </h2>
            </div>

            {/* Search Input */}
            <div
              className="border border-[#d0d2d6] rounded-[8px] px-4 py-3 sm:py-3.5 w-full md:w-[414px] flex items-center gap-3 bg-white focus-within:border-[#180C62] focus-within:ring-2 focus-within:ring-[#180C62]/10 transition-all shadow-sm"
              data-node-id="2086:1296"
            >
              <Search className="size-5 text-[#696369] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleUpcomingCount(3);
                  setVisiblePastCount(MAX_PAST_EVENTS);
                }}
                placeholder="Search for event"
                className="w-full bg-transparent text-base sm:text-[18px] text-[#0a0a0a] placeholder:text-[#696369] outline-none font-sans"
                data-node-id="2086:1298"
                aria-label="Search for event"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setVisibleUpcomingCount(3);
                    setVisiblePastCount(MAX_PAST_EVENTS);
                  }}
                  className="text-xs font-semibold text-gray-400 hover:text-gray-700 uppercase tracking-wider px-1 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Upcoming Events Cards Container */}
          <div
            className="w-full flex flex-col gap-12 sm:gap-16 lg:gap-[64px]"
            data-node-id="2086:1300"
          >
            {filteredUpcoming.length === 0 ? (
              <div className="py-16 text-center flex flex-col items-center justify-center bg-gray-50/50 rounded-2xl border border-gray-100 p-8">
                <p className="font-sans text-lg sm:text-xl text-[#606060] mb-4">
                  {searchQuery
                    ? `No upcoming events found matching "${searchQuery}"`
                    : "No upcoming events are currently scheduled. Check back soon!"}
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="px-6 py-2.5 rounded-full bg-[#180C62] text-white text-sm font-semibold hover:bg-[#c8a96e] transition-colors cursor-pointer"
                  >
                    Clear Search
                  </button>
                )}
              </div>
            ) : (
              displayedUpcoming.map((event, index) => (
                <article
                  key={event.id}
                  id={event.id}
                  className="scroll-mt-32 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-[40px] items-stretch min-h-[380px] lg:h-[400px] border border-gray-100 rounded-[20px] p-4 sm:p-6 lg:p-0 lg:border-none shadow-sm lg:shadow-none hover:shadow-md lg:hover:shadow-none transition-shadow"
                  data-node-id={`2086:1302-${index}`}
                  data-name={`upcoming-card-${index + 1}`}
                >
                  {/* Left Column: Watermark + Event Info */}
                  <div
                    className="lg:col-span-6 relative flex flex-col justify-between overflow-hidden rounded-[16px] lg:bg-transparent"
                    data-node-id="2086:1303"
                  >
                    <div
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 opacity-15 pointer-events-none select-none z-0 max-w-[500px]"
                      data-node-id="2086:1304"
                    >
                      <div
                        className="font-display font-black text-[#d61812] text-5xl sm:text-7xl lg:text-[96px] leading-[0.92] tracking-tighter uppercase"
                        data-node-id="2086:1305"
                        style={{ fontVariationSettings: '"CASL" 0, "CRSV" 0.5, "MONO" 0' }}
                      >
                        <p className="leading-none mb-0">
                          {event.watermark?.[0] ||
                            (event.theme ? event.theme.slice(0, 10) : "CHURCH")}
                        </p>
                        <p className="leading-none">{event.watermark?.[1] || "ENCOUNTER"}</p>
                      </div>
                    </div>

                    <div
                      className="relative z-10 flex flex-col items-start lg:items-end justify-center h-full text-left lg:text-right gap-3.5 sm:gap-4 lg:pb-[24px] lg:pr-6"
                      data-node-id="2086:1306"
                    >
                      <h3
                        className="font-display font-recursive-sans font-semibold text-2xl sm:text-3xl lg:text-[28px] text-[#0a0a0a] tracking-tight leading-snug"
                        data-node-id="2086:1307"
                      >
                        {event.title}
                      </h3>

                      <div
                        className="flex items-center gap-2 text-base sm:text-lg lg:text-[22px] font-medium text-[#0a0a0a]"
                        data-node-id="2086:1308"
                      >
                        <Calendar className="size-5 text-[#d61812] shrink-0" />
                        <span>{event.date}</span>
                      </div>

                      <div
                        className="flex items-center gap-2 text-base sm:text-lg lg:text-[22px] font-medium text-[#0a0a0a]"
                        data-node-id="2086:1309"
                      >
                        <MapPin className="size-5 text-[#d61812] shrink-0" />
                        <span>{event.location}</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
                        <Clock className="size-4 text-[#d61812] shrink-0" />
                        <span>{event.time}</span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <Link
                          href={`/events/${event.id}`}
                          className="inline-flex items-center justify-center rounded-full gap-2 px-7 py-3 bg-[#b2a1ed]/10 hover:bg-[#b2a1ed]/20 border border-[#b2a1ed] text-[#180c62] font-sans font-medium text-[16px] transition-all shadow-sm hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                        >
                          <span>View event details</span>
                          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Poster Image */}
                  <div
                    className="lg:col-span-6 relative w-full h-[280px] sm:h-[340px] lg:h-full min-h-[340px] lg:min-h-[400px] rounded-[16px] overflow-hidden shadow-lg border border-gray-100 group"
                    data-node-id="2086:1310"
                  >
                    <Image
                      src={
                        event.image ||
                        event.posterImage ||
                        "/images/events/fod-2026-poster.webp"
                      }
                      alt={event.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 1024px) 100vw, 700px"
                    />
                  </div>
                </article>
              ))
            )}
          </div>

          {hasMoreUpcoming && (
            <div className="flex flex-col items-center justify-center mt-12 sm:mt-16 pt-4">
              <button
                type="button"
                onClick={() => setVisibleUpcomingCount((prev) => prev + 3)}
                className="inline-flex items-center gap-3 px-8 sm:px-10 py-3.5 sm:py-4 rounded-full font-semibold text-sm sm:text-base text-[#180C62] bg-[#180C62]/5 hover:bg-[#180C62] hover:text-white border border-[#180C62]/20 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md active:scale-95 group"
                aria-label="Load more upcoming events"
              >
                <span>Load More Upcoming Events</span>
                <ChevronDown className="size-4 sm:size-5 group-hover:translate-y-0.5 transition-transform" />
              </button>
              <p className="text-xs text-gray-400 mt-3">
                Showing {displayedUpcoming.length} of {filteredUpcoming.length} upcoming events
              </p>
            </div>
          )}
        </Container>
      </section>

      {/* ─── Subtle Section Divider ────────────────────────────────────────── */}
      <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="border-t border-gray-200/80" />
      </div>

      {/* ─── PAST EVENTS SECTION (Sorted Descending, Strictly Capped at 7) ─── */}
      <section
        id="past-events"
        className="w-full pt-16 sm:pt-20 lg:pt-[84px] pb-16 lg:pb-24 bg-white scroll-mt-24"
      >
        <Container className="max-w-[1440px]">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-16 lg:mb-20 pb-4">
            <div>
              <h2 className="font-display font-recursive-sans font-semibold text-3xl sm:text-4xl lg:text-[48px] text-[#0a0a0a] tracking-tight leading-tight">
                Past Events
              </h2>
              <p className="text-[#606060] text-sm sm:text-base max-w-2xl mt-2 font-sans">
                Explore highlights, themes, and recordings from our most recently concluded
                gatherings and conferences.
              </p>
            </div>

            <div className="text-left md:text-right">
              <span className="text-xs font-medium text-gray-400">
                Showing {displayedPast.length} recent concluded{" "}
                {displayedPast.length === 1 ? "gathering" : "gatherings"}
              </span>
            </div>
          </div>

          <div className="w-full flex flex-col gap-12 sm:gap-16 lg:gap-[64px]">
            {displayedPast.length === 0 ? (
              <div className="py-16 text-center flex flex-col items-center justify-center bg-gray-50/50 rounded-2xl border border-gray-100 p-8">
                <p className="font-sans text-lg sm:text-xl text-[#606060] mb-4">
                  No past events found{searchQuery ? ` matching "${searchQuery}"` : ""}.
                </p>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className="px-6 py-2.5 rounded-full bg-[#180C62] text-white text-sm font-semibold hover:bg-[#c8a96e] transition-colors cursor-pointer"
                  >
                    View Past Events
                  </button>
                )}
              </div>
            ) : (
              displayedPast.map((event) => (
                <article
                  key={event.id}
                  id={event.id}
                  className="scroll-mt-32 w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-[40px] items-stretch min-h-[380px] lg:h-[400px] border border-gray-100 rounded-[20px] p-4 sm:p-6 lg:p-0 lg:border-none shadow-sm lg:shadow-none hover:shadow-md lg:hover:shadow-none transition-shadow"
                >
                  <div className="lg:col-span-6 relative flex flex-col justify-between overflow-hidden rounded-[16px] lg:bg-transparent">
                    <div
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 opacity-15 sm:opacity-20 pointer-events-none select-none z-0 max-w-[500px]"
                    >
                      <div
                        className="font-display font-black text-gray-500 text-5xl sm:text-7xl lg:text-[96px] leading-[0.92] tracking-tighter uppercase"
                        style={{ fontVariationSettings: '"CASL" 0, "CRSV" 0.5, "MONO" 0' }}
                      >
                        <p className="leading-none mb-0">
                          {event.watermark?.[0] ||
                            (event.theme ? event.theme.slice(0, 10) : "CHURCH")}
                        </p>
                        <p className="leading-none">{event.watermark?.[1] || "ENCOUNTER"}</p>
                      </div>
                    </div>

                    <div className="relative z-10 flex flex-col items-start lg:items-end justify-center h-full text-left lg:text-right gap-3.5 sm:gap-4 lg:pb-[24px] lg:pr-6">
                      <h3 className="font-display font-recursive-sans font-semibold text-2xl sm:text-3xl lg:text-[28px] text-[#0a0a0a] tracking-tight leading-snug">
                        {event.title}
                      </h3>

                      <div className="flex items-center gap-2 text-base sm:text-lg lg:text-[22px] font-medium text-[#0a0a0a]">
                        <Calendar className="size-5 text-gray-400 shrink-0" />
                        <span>{event.date}</span>
                      </div>

                      <div className="flex items-center gap-2 text-base sm:text-lg lg:text-[22px] font-medium text-[#0a0a0a]">
                        <MapPin className="size-5 text-gray-400 shrink-0" />
                        <span>{event.location}</span>
                      </div>

                      <div className="flex items-center gap-2 text-xs sm:text-sm text-gray-600">
                        <Clock className="size-4 text-gray-400 shrink-0" />
                        <span>{event.time}</span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <Link
                          href={`/events/${event.id}`}
                          className="inline-flex items-center justify-center rounded-full gap-2 px-7 py-3 bg-[#b2a1ed]/10 hover:bg-[#b2a1ed]/20 border border-[#b2a1ed] text-[#180c62] font-sans font-medium text-[16px] transition-all shadow-sm hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                        >
                          <span>View recap &amp; details</span>
                          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-6 relative w-full h-[280px] sm:h-[340px] lg:h-full min-h-[340px] lg:min-h-[400px] rounded-[16px] overflow-hidden shadow-lg border border-gray-100 group">
                    <Image
                      src={
                        event.image ||
                        event.posterImage ||
                        "/images/events/fod-2026-poster.webp"
                      }
                      alt={event.title}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-500"
                      sizes="(max-width: 1024px) 100vw, 700px"
                    />
                    <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md text-white text-xs font-semibold px-3 py-1 rounded-full border border-white/20">
                      Archive
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>

          {hasMorePast && (
            <div className="flex flex-col items-center justify-center mt-12 sm:mt-16 pt-4">
              <button
                type="button"
                onClick={() =>
                  setVisiblePastCount((prev) => Math.min(prev + 3, MAX_PAST_EVENTS))
                }
                className="inline-flex items-center gap-3 px-8 sm:px-10 py-3.5 sm:py-4 rounded-full font-semibold text-sm sm:text-base text-[#180C62] bg-[#180C62]/5 hover:bg-[#180C62] hover:text-white border border-[#180C62]/20 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md active:scale-95 group"
                aria-label="Load more past events"
              >
                <span>Load More Past Events</span>
                <ChevronDown className="size-4 sm:size-5 group-hover:translate-y-0.5 transition-transform" />
              </button>
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
