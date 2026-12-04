"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { Search, RotateCcw, ChevronLeft, ChevronRight } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Sermon } from "@/lib/sermons-data";
import { fetchSanitySermons } from "@/lib/sanity/fetcher";
import { SYNC_EVENT_NAME } from "@/lib/content-store";
import { scrollToElementSmoothly } from "@/lib/smooth-scroll";

const SERMONS_PER_PAGE = 9;

type PageToken = number | "ellipsis";

function buildPaginationTokens(currentPage: number, totalPages: number): PageToken[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    tokens.push("ellipsis");
  }

  for (let p = windowStart; p <= windowEnd; p++) {
    tokens.push(p);
  }

  if (windowEnd < totalPages - 1) {
    tokens.push("ellipsis");
  }

  tokens.push(totalPages);
  return tokens;
}

interface SermonsViewProps {
  initialSermons: Sermon[];
}

export function SermonsView({ initialSermons }: SermonsViewProps) {
  const [sermons, setSermons] = useState<Sermon[]>(initialSermons);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "title">("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const exploreRef = useRef<HTMLElement>(null);

  // Sync if admin updates sermons in the same browser session
  useEffect(() => {
    const handleSync = async (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail || detail.type === "sermons" || detail.type === "all") {
        const fresh = await fetchSanitySermons();
        if (fresh.length > 0) {
          setSermons(fresh);
        }
      }
    };

    window.addEventListener(SYNC_EVENT_NAME, handleSync);
    return () => window.removeEventListener(SYNC_EVENT_NAME, handleSync);
  }, []);

  const publishedSermons = useMemo(() => {
    return sermons.filter((s) => s.isPublished !== false);
  }, [sermons]);

  // Derive unique categories from managed sermons
  const categories = useMemo(() => {
    const set = new Set<string>();
    publishedSermons.forEach((s) => {
      if (s.series) set.add(s.series);
    });
    return Array.from(set);
  }, [publishedSermons]);

  // Filter and sort sermons in real-time
  const filteredSermons = useMemo(() => {
    return publishedSermons
      .filter((sermon) => {
        const query = searchQuery.trim().toLowerCase();
        const matchesSearch =
          !query ||
          sermon.title.toLowerCase().includes(query) ||
          sermon.speaker.toLowerCase().includes(query) ||
          sermon.series.toLowerCase().includes(query) ||
          sermon.description.toLowerCase().includes(query) ||
          (sermon.biblePassage && sermon.biblePassage.toLowerCase().includes(query));

        const matchesCategory =
          selectedCategory === "All" ||
          sermon.series.toLowerCase() === selectedCategory.toLowerCase();

        return matchesSearch && matchesCategory;
      })
      .sort((a, b) => {
        if (sortBy === "newest") {
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        }
        if (sortBy === "oldest") {
          return new Date(a.date).getTime() - new Date(b.date).getTime();
        }
        if (sortBy === "title") {
          return a.title.localeCompare(b.title);
        }
        return 0;
      });
  }, [publishedSermons, searchQuery, selectedCategory, sortBy]);

  // Reset to page 1 whenever filters or sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedCategory, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredSermons.length / SERMONS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * SERMONS_PER_PAGE;
  const endIdx = Math.min(startIdx + SERMONS_PER_PAGE, filteredSermons.length);
  const paginatedSermons = useMemo(
    () => filteredSermons.slice(startIdx, startIdx + SERMONS_PER_PAGE),
    [filteredSermons, startIdx]
  );

  const pageTokens = useMemo(
    () => buildPaginationTokens(safePage, totalPages),
    [safePage, totalPages]
  );

  const handleReset = () => {
    setSearchQuery("");
    setSelectedCategory("All");
    setSortBy("newest");
    setCurrentPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    if (clamped === safePage) return;
    setCurrentPage(clamped);
    if (exploreRef.current) {
      scrollToElementSmoothly(exploreRef.current);
    }
  };

  const isFiltered =
    searchQuery.trim() !== "" || selectedCategory !== "All" || sortBy !== "newest";

  return (
    <div className="w-full bg-white pb-24">
      {/* ─── Hero Section (Figma node 2086:1095) ───────────────────── */}
      <section
        className="relative h-auto pt-[140px] pb-12 sm:pb-16 bg-white text-[#0a0a0a] flex items-center justify-center overflow-hidden"
        data-node-id="2086:1095"
        data-name="hero"
      >
        <Container className="relative z-10 text-center w-full">
          <div className="max-w-3xl mx-auto mb-8 sm:mb-10 py-14">
            <h1
              className="font-display font-recursive-sans text-4xl sm:text-5xl lg:text-[56px] font-bold text-[#0a0a0a] mb-4 uppercase tracking-tight text-center"
              data-node-id="2086:1098"
            >
              Sermons
            </h1>
            <p className="text-gray-600 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
              Faith comes by hearing, and hearing by the Word of God. Catch up on our latest Sunday messages, spiritual foundations, and sermon series.
            </p>
          </div>

          {/* ─── Sermons Filter Feature (Figma node 2086:1099) ───────── */}
          <div
            className="w-full max-w-[1024px] mx-auto flex flex-col gap-8 sm:gap-[40px] items-center"
            data-node-id="2086:1099"
            data-name="Frame 2085668978"
          >
            {/* 3 Form Fields Grid (Figma node 2086:1100) */}
            <div
              className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-[24px] w-full text-left"
              data-node-id="2086:1100"
              data-name="Frame 2085668979"
            >
              {/* Search Field (Figma node 2111:12270) */}
              <div
                className="flex flex-col gap-2.5 sm:gap-[10px] items-start w-full"
                data-node-id="2111:12270"
                data-name="Form field"
              >
                <label
                  htmlFor="sermon-search-input"
                  className="font-sans font-normal text-base sm:text-[18px] text-[#0a0a0a]"
                  data-node-id="2111:12271"
                >
                  Search
                </label>
                <div
                  className="bg-white border border-[#d0d2d6] rounded-[8px] h-[56px] sm:h-[60px] p-3 sm:p-[16px] w-full flex items-center shadow-sm focus-within:border-[#180c62] focus-within:ring-2 focus-within:ring-[#180c62]/10 transition-all"
                  data-node-id="2111:12272"
                  data-name="Input"
                >
                  <input
                    id="sermon-search-input"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search sermon by keyword"
                    className="w-full bg-transparent font-sans font-normal text-sm sm:text-base lg:text-[18px] text-[#0a0a0a] placeholder:text-[#858585] outline-none"
                    data-node-id="2111:12273"
                  />
                </div>
              </div>

              {/* Category Field (Figma node 2111:12274) */}
              <div
                className="flex flex-col gap-2.5 sm:gap-[10px] items-start w-full"
                data-node-id="2111:12274"
                data-name="Form field"
              >
                <label
                  htmlFor="sermon-category-select"
                  className="font-sans font-normal text-base sm:text-[18px] text-[#0a0a0a]"
                  data-node-id="2111:12275"
                >
                  Category
                </label>
                <div
                  className="bg-white border border-[#d0d2d6] rounded-[8px] h-[56px] sm:h-[60px] p-3 sm:p-[16px] w-full relative flex items-center shadow-sm focus-within:border-[#180c62] focus-within:ring-2 focus-within:ring-[#180c62]/10 transition-all"
                  data-node-id="2111:12276"
                  data-name="Input"
                >
                  <select
                    id="sermon-category-select"
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full bg-transparent font-sans font-normal text-sm sm:text-base lg:text-[18px] text-[#0a0a0a] outline-none appearance-none pr-8 cursor-pointer"
                    data-node-id="2111:12277"
                  >
                    <option value="All">All categories</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <div
                    className="pointer-events-none absolute right-4 size-5 flex items-center justify-center text-gray-500"
                    data-node-id="2111:12278"
                    data-name="chevron-down"
                  >
                    <Image
                      src="/images/fluent-chevron-down.svg"
                      alt=""
                      width={20}
                      height={20}
                      className="size-5"
                    />
                  </div>
                </div>
              </div>

              {/* Sort by Field (Figma node 2111:12280) */}
              <div
                className="flex flex-col gap-2.5 sm:gap-[10px] items-start w-full"
                data-node-id="2111:12280"
                data-name="Form field"
              >
                <label
                  htmlFor="sermon-sort-select"
                  className="font-sans font-normal text-base sm:text-[18px] text-[#0a0a0a]"
                  data-node-id="2111:12281"
                >
                  Sort by
                </label>
                <div
                  className="bg-white border border-[#d0d2d6] rounded-[8px] h-[56px] sm:h-[60px] p-3 sm:p-[16px] w-full relative flex items-center shadow-sm focus-within:border-[#180c62] focus-within:ring-2 focus-within:ring-[#180c62]/10 transition-all"
                  data-node-id="2111:12282"
                  data-name="Input"
                >
                  <select
                    id="sermon-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as "newest" | "oldest" | "title")}
                    className="w-full bg-transparent font-sans font-normal text-sm sm:text-base lg:text-[18px] text-[#0a0a0a] outline-none appearance-none pr-8 cursor-pointer"
                    data-node-id="2111:12283"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="title">Title (A-Z)</option>
                  </select>
                  <div
                    className="pointer-events-none absolute right-4 size-5 flex items-center justify-center text-gray-500"
                    data-node-id="2111:12284"
                    data-name="chevron-down"
                  >
                    <Image
                      src="/images/fluent-chevron-down.svg"
                      alt=""
                      width={20}
                      height={20}
                      className="size-5"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Reset Filter Button (Figma node 2086:1125) */}
            <button
              type="button"
              onClick={handleReset}
              className={`bg-[rgba(178,161,237,0.1)] border border-[#b2a1ed] hover:bg-[rgba(178,161,237,0.2)] rounded-[28px] px-6 sm:px-[21px] py-2.5 sm:py-[13px] text-[#180c62] font-sans font-medium text-sm sm:text-[16px] transition-all cursor-pointer shadow-sm active:scale-95 flex items-center gap-2 ${
                isFiltered ? "opacity-100 ring-2 ring-[#b2a1ed]/30" : "opacity-90"
              }`}
              data-node-id="2086:1125"
              data-name="Button"
            >
              <RotateCcw className="size-4" />
              <span data-node-id="2086:1127">Reset filter</span>
            </button>
          </div>
        </Container>
      </section>

      {/* ─── Sermons Grid Section (Figma node 2086:1129) ─────────────── */}
      <section
        id="sermons-explore"
        ref={exploreRef}
        className="py-12 lg:py-16 bg-white"
        data-node-id="2086:1129"
        data-name="explore"
      >
        <Container>
          {/* Results Count Header */}
          <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-100 gap-4 flex-wrap">
            <p className="text-sm sm:text-base text-gray-600 font-medium">
              {filteredSermons.length > 0 ? (
                <>
                  Showing{" "}
                  <span className="font-bold text-[#0a0a0a]">
                    {startIdx + 1}–{endIdx}
                  </span>{" "}
                  of{" "}
                  <span className="font-bold text-[#0a0a0a]">
                    {filteredSermons.length}
                  </span>{" "}
                  {filteredSermons.length === 1 ? "sermon" : "sermons"}
                </>
              ) : (
                <>
                  Showing <span className="font-bold text-[#0a0a0a]">0</span> sermons
                </>
              )}
              {selectedCategory !== "All" && (
                <>
                  {" "}
                  in <span className="text-[#180c62] font-semibold">{selectedCategory}</span>
                </>
              )}
            </p>

            {isFiltered && (
              <button
                type="button"
                onClick={handleReset}
                className="text-xs sm:text-sm font-semibold text-[#180c62] hover:underline cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>

          {paginatedSermons.length > 0 ? (
            <>
              <div
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-[24px]"
                data-node-id="2086:1130"
                data-name="How it works row"
              >
                {paginatedSermons.map((sermon, idx) => (
                  <Link
                    key={sermon.id}
                    href={`/sermons/${sermon.id}`}
                    className="border border-[#d0d2d6] rounded-[16px] overflow-hidden bg-white hover:border-[#180c62]/40 hover:shadow-xl transition-all duration-300 flex flex-col justify-between group cursor-pointer"
                    data-name="sermon-card"
                  >
                    {/* Thumbnail with Play Icon */}
                    <div className="relative w-full h-[220px] sm:h-[260px] lg:h-[280px] rounded-t-[16px] overflow-hidden bg-gray-900 flex flex-col justify-end p-4 sm:p-[24px]">
                      <Image
                        src={sermon.thumbnail}
                        alt={sermon.title}
                        fill
                        priority={idx < 3}
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                      <div className="relative z-10 size-10 sm:size-[48px] rounded-full drop-shadow-lg group-hover:scale-110 transition-transform">
                        <Image
                          src="/images/sermons/play-sermon.svg"
                          alt="Play"
                          fill
                          className="object-contain"
                        />
                      </div>

                      <span className="absolute bottom-4 right-4 text-xs bg-black/75 backdrop-blur-sm px-2.5 py-1 rounded-md text-white font-medium z-10">
                        {sermon.duration}
                      </span>
                    </div>

                    {/* Card Body */}
                    <div className="p-5 sm:p-[24px] flex flex-col gap-3 sm:gap-[16px] w-full flex-1 justify-between">
                      <div className="flex flex-col gap-3 sm:gap-[16px] w-full">
                        {/* Date */}
                        <span className="font-sans font-normal text-sm uppercase tracking-wider text-[#616161]">
                          {sermon.date}
                        </span>

                        {/* Title & Convener */}
                        <div className="pb-2 flex flex-col gap-2 min-h-[136px] sm:gap-[16px] w-full">
                          <h2 className="font-display font-recursive-sans font-medium text-lg sm:text-[22px] lg:text-[24px] text-[#0a0a0a] leading-snug line-clamp-2 group-hover:text-[#D61812] transition-colors">
                            {sermon.title}
                          </h2>
                          <p className="font-sans font-medium text-sm sm:text-base lg:text-[18px] text-[#404040]">
                            {sermon.speaker}
                          </p>
                        </div>
                      </div>

                      {/* Watch CTA */}
                      <div className="pt-2 border-t border-[#d0d2d6] flex items-center justify-between text-xs sm:text-sm">
                        <span className="font-semibold uppercase tracking-wider text-[#D61812] group-hover:underline">
                          Watch Sermon →
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              {/* ─── Pagination Controls (9 Sermons Per Page) ────────── */}
              {totalPages > 1 && (
                <nav
                  aria-label="Sermons pagination"
                  className="mt-12 sm:mt-16 pt-8 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-5"
                >
                  <p className="font-sans text-sm sm:text-base text-[#616161]">
                    Page <span className="font-semibold text-[#0a0a0a]">{safePage}</span> of{" "}
                    <span className="font-semibold text-[#0a0a0a]">{totalPages}</span>
                  </p>

                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    <button
                      type="button"
                      onClick={() => handlePageChange(safePage - 1)}
                      disabled={safePage === 1}
                      aria-label="Previous page"
                      className="inline-flex items-center gap-1.5 px-4 h-10 sm:h-11 rounded-full border border-[#d0d2d6] bg-white text-sm font-medium text-[#0a0a0a] hover:border-[#051202] hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                    >
                      <ChevronLeft className="size-4" />
                      <span>Previous</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      {pageTokens.map((token, idx) =>
                        token === "ellipsis" ? (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-2 text-sm text-[#616161] select-none"
                            aria-hidden="true"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={token}
                            type="button"
                            onClick={() => handlePageChange(token)}
                            aria-label={`Page ${token}`}
                            aria-current={token === safePage ? "page" : undefined}
                            className={`size-10 sm:size-11 rounded-full flex items-center justify-center text-sm sm:text-base transition-all cursor-pointer ${
                              token === safePage
                                ? "bg-[#051202] text-white font-semibold shadow-sm"
                                : "bg-white border border-[#d0d2d6] text-[#0a0a0a] hover:border-[#051202] hover:bg-gray-50"
                            }`}
                          >
                            {token}
                          </button>
                        )
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePageChange(safePage + 1)}
                      disabled={safePage === totalPages}
                      aria-label="Next page"
                      className="inline-flex items-center gap-1.5 px-4 h-10 sm:h-11 rounded-full border border-[#d0d2d6] bg-white text-sm font-medium text-[#0a0a0a] hover:border-[#051202] hover:bg-gray-50 disabled:opacity-40 disabled:pointer-events-none transition-all cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                </nav>
              )}
            </>
          ) : (
            /* Empty State */
            <div className="py-20 text-center flex flex-col items-center justify-center max-w-md mx-auto">
              <div className="size-16 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 mb-4">
                <Search className="size-8" />
              </div>
              <h3 className="font-display font-recursive-sans font-bold text-xl text-[#0a0a0a] mb-2">
                No sermons found
              </h3>
              <p className="text-gray-500 text-sm mb-6">
                We couldn&apos;t find any sermons matching &ldquo;{searchQuery}&rdquo;. Try clearing your search keyword or selecting a different category.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="px-6 py-2.5 rounded-full bg-[#180c62] text-white text-sm font-semibold hover:bg-[#251394] transition-colors cursor-pointer shadow-md"
              >
                Reset filters
              </button>
            </div>
          )}
        </Container>
      </section>
    </div>
  );
}
