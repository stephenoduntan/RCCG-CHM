"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Volume2, VolumeX, ArrowRight } from "lucide-react";
import { motion, useMotionValue, useTransform, animate, MotionValue } from "framer-motion";
import { Container } from "@/components/layout/Container";
import { useManagedEvents } from "@/lib/content-store";
import { EventItem } from "@/lib/events-data";
import { isEventConcluded } from "@/lib/sanity/fetcher";

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

/**
 * Calculates continuous 3D transform and styling for any float offset.
 * Maintains strict 40px gap between cards, 0 border radius, and progressive blur/overlay.
 */
function getPanelStyle(effectiveOffset: number, panelW: number, gap: number = 40) {
  const step = panelW + gap;
  const off = effectiveOffset;

  let x: number;
  let rotateY: number;
  let scale: number;
  let originX: string;
  let blur: number;
  let overlay: number;
  let zIndex: number;

  if (off <= -1) {
    const t = Math.min(1, Math.max(0, -off - 1));
    x = lerp(-1 * step, -2 * step, t);
    rotateY = lerp(48, 56, t);
    scale = lerp(0.96, 0.88, t);
    originX = "100% 50%";
    blur = lerp(2.5, 5, t);
    overlay = lerp(0.55, 0.75, t);
    zIndex = Math.round(lerp(6, 2, t));
  } else if (off < 0) {
    const t = -off;
    x = lerp(0, -1 * step, t);
    rotateY = lerp(0, 48, t);
    scale = lerp(1, 0.96, t);
    originX = "100% 50%";
    blur = lerp(0, 2.5, t);
    overlay = lerp(0, 0.55, t);
    zIndex = Math.round(lerp(10, 6, t));
  } else if (off <= 1) {
    const t = off;
    x = lerp(0, 1 * step, t);
    rotateY = lerp(0, -48, t);
    scale = lerp(1, 0.96, t);
    originX = "0% 50%";
    blur = lerp(0, 2.5, t);
    overlay = lerp(0, 0.55, t);
    zIndex = Math.round(lerp(10, 6, t));
  } else {
    const t = Math.min(1, Math.max(0, off - 1));
    x = lerp(1 * step, 2 * step, t);
    rotateY = lerp(-48, -56, t);
    scale = lerp(0.96, 0.88, t);
    originX = "0% 50%";
    blur = lerp(2.5, 5, t);
    overlay = lerp(0.55, 0.75, t);
    zIndex = Math.round(lerp(6, 2, t));
  }

  return { x, rotateY, scale, originX, blur, overlay, zIndex };
}

interface PanelProps {
  offset: number;
  slide: EventItem;
  isCenter: boolean;
  panelWidth: number;
  panelHeight: number;
  gap: number;
  motionProgress: MotionValue<number>;
  isMuted: boolean;
  toggleMute: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  centerVideoRef: React.MutableRefObject<HTMLVideoElement | null>;
  onSelect: () => void;
  hasDragged: React.MutableRefObject<boolean>;
  variant?: "light" | "solid";
}

function Panel({
  offset,
  slide,
  isCenter,
  panelWidth,
  panelHeight,
  gap,
  motionProgress,
  isMuted,
  toggleMute,
  onMouseEnter,
  onMouseLeave,
  centerVideoRef,
  onSelect,
  hasDragged,
  variant = "light",
}: PanelProps) {
  const isSolid = variant === "solid";
  const x = useTransform(motionProgress, (p) => getPanelStyle(offset - p, panelWidth, gap).x);
  const rotateY = useTransform(
    motionProgress,
    (p) => getPanelStyle(offset - p, panelWidth, gap).rotateY
  );
  const scale = useTransform(
    motionProgress,
    (p) => getPanelStyle(offset - p, panelWidth, gap).scale
  );
  const transformOrigin = useTransform(
    motionProgress,
    (p) => getPanelStyle(offset - p, panelWidth, gap).originX
  );
  const filter = useTransform(
    motionProgress,
    (p) => `blur(${getPanelStyle(offset - p, panelWidth, gap).blur.toFixed(2)}px)`
  );
  const overlayOpacity = useTransform(
    motionProgress,
    (p) => getPanelStyle(offset - p, panelWidth, gap).overlay
  );
  const zIndex = useTransform(
    motionProgress,
    (p) => getPanelStyle(offset - p, panelWidth, gap).zIndex
  );

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasMontageVideo = Boolean(slide.videoUrl && slide.videoUrl.trim());
  const fallbackBanner =
    slide.posterImage || slide.image || "/images/events/fod-2026-poster.webp";

  useEffect(() => {
    if (isCenter) {
      if (hasMontageVideo && videoRef.current) {
        centerVideoRef.current = videoRef.current;
        videoRef.current.muted = isMuted;
        videoRef.current.play().catch(() => {});
      } else {
        centerVideoRef.current = null;
      }
    }
  }, [isCenter, isMuted, hasMontageVideo, centerVideoRef]);

  return (
    <motion.div
      data-panel-offset={offset}
      onMouseEnter={() => {
        if (isCenter && hasMontageVideo) onMouseEnter?.();
      }}
      onMouseLeave={() => {
        if (isCenter && hasMontageVideo) onMouseLeave?.();
      }}
      onClick={(e) => {
        if (hasDragged.current) return;
        if (!isCenter) {
          e.stopPropagation();
          onSelect();
        } else if (hasMontageVideo) {
          toggleMute();
        }
      }}
      style={{
        position: "absolute",
        width: panelWidth,
        height: panelHeight,
        left: "50%",
        top: "45%",
        marginLeft: -panelWidth / 2,
        marginTop: -panelHeight / 2,
        transformStyle: "preserve-3d",
        x,
        rotateY,
        scale,
        transformOrigin,
        zIndex,
        userSelect: "none",
        cursor: "pointer",
        pointerEvents: Math.abs(offset) > 1 ? "none" : "auto",
      }}
    >
      {/* Soft floor shadow under center card */}
      {isCenter && (
        <div
          style={{
            position: "absolute",
            inset: -20,
            background: "radial-gradient(ellipse at center, rgba(0,0,0,0.12) 0%, transparent 70%)",
            pointerEvents: "none",
            zIndex: -1,
          }}
        />
      )}

      {/* RECTANGULAR CINEMATIC MEDIA (Montage Video with Poster/Banner Fallback) */}
      <motion.div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          overflow: "hidden",
          background: "#080808",
          borderRadius: 0,
          filter,
          boxShadow: isCenter
            ? "0 25px 50px -12px rgba(0, 0, 0, 0.25)"
            : "0 10px 25px -5px rgba(0, 0, 0, 0.15)",
        }}
      >
        {hasMontageVideo ? (
          <video
            ref={videoRef}
            src={slide.videoUrl}
            poster={fallbackBanner}
            autoPlay
            loop
            muted={!isCenter || isMuted}
            playsInline
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
              pointerEvents: "none",
            }}
          />
        ) : (
          <img
            src={fallbackBanner}
            alt={slide.title}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
              pointerEvents: "none",
            }}
          />
        )}
      </motion.div>

      {/* DISTINCTIVE DARK OVERLAY ON SIDE CARDS */}
      <motion.div
        style={{
          position: "absolute",
          inset: 0,
          background: isSolid ? "#000000" : "#051202",
          opacity: overlayOpacity,
          pointerEvents: "none",
          zIndex: 1,
          borderRadius: 0,
        }}
      />

      {/* Audio Mute/Hover Pill (Center Card with Video Montage Only) */}
      {isCenter && hasMontageVideo && (
        <div className="absolute bottom-4 right-4 z-20 pointer-events-auto">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleMute();
            }}
            className="flex items-center gap-2 px-3 py-2 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md text-white border border-white/20 transition-all cursor-pointer shadow-lg group/mute"
            aria-label={isMuted ? "Hover to unmute" : "Sound on"}
            title={isMuted ? "Hover for sound" : "Sound on"}
          >
            {isMuted ? (
              <>
                <VolumeX className="size-4 text-white/80 group-hover/mute:text-white" />
                <span className="text-xs font-medium tracking-wide text-white/90 pr-0.5">
                  Hover for sound
                </span>
              </>
            ) : (
              <>
                <Volume2 className="size-4 text-[#c8a96e] animate-pulse" />
                <span className="text-xs font-medium tracking-wide text-[#c8a96e] pr-0.5">
                  Sound on
                </span>
              </>
            )}
          </button>
        </div>
      )}
    </motion.div>
  );
}

export interface EventsSectionProps {
  variant?: "light" | "solid";
  showSectionHeader?: boolean;
  className?: string;
}

export function EventsSection({
  variant = "light",
  showSectionHeader,
  className,
}: EventsSectionProps = {}) {
  const isSolid = variant === "solid";
  const shouldShowHeader = showSectionHeader !== undefined ? showSectionHeader : !isSolid;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isReflectionVisible, setIsReflectionVisible] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [windowWidth, setWindowWidth] = useState(1440);

  const motionProgress = useMotionValue(0);
  const isAnimatingRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragStartX = useRef(0);
  const hasDragged = useRef(false);
  const centerVideoRef = useRef<HTMLVideoElement | null>(null);

  const [managedEvents, , isLoaded] = useManagedEvents();

  // Strictly filter to UPCOMING published events only (date >= now() and !isPast).
  const slides = useMemo(() => {
    return managedEvents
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
  }, [managedEvents]);

  const total = slides.length;
  const safeIndex = total > 0 ? ((currentIndex % total) + total) % total : 0;
  const currentEvent = slides[safeIndex];

  useEffect(() => {
    if (currentIndex >= total && total > 0) {
      setCurrentIndex(0);
    }
  }, [total, currentIndex]);

  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isMobile = windowWidth < 640;
  const panelWidth = useMemo(() => {
    if (windowWidth < 640) return Math.min(520, windowWidth * 0.82);
    if (windowWidth < 1024) return Math.min(720, windowWidth * 0.68);
    return Math.min(840, windowWidth * 0.62);
  }, [windowWidth]);

  const panelHeight = useMemo(() => panelWidth * (9 / 16), [panelWidth]);
  const panelGap = isMobile ? 24 : 40;

  const springConfig = {
    type: "spring" as const,
    stiffness: 240,
    damping: 30,
    mass: 0.9,
  };

  const snapSpringConfig = {
    type: "spring" as const,
    stiffness: 300,
    damping: 32,
    mass: 0.8,
  };

  const handleNext = useCallback(() => {
    if (isAnimatingRef.current || total <= 1) return;
    isAnimatingRef.current = true;
    setIsMuted(true);
    setIsReflectionVisible(false);

    animate(motionProgress, 1, springConfig).then(() => {
      flushSync(() => {
        setCurrentIndex((prev) => (prev + 1) % total);
        motionProgress.set(0);
      });
      isAnimatingRef.current = false;
      setTimeout(() => setIsReflectionVisible(true), 60);
    });
  }, [motionProgress, total]);

  const handlePrev = useCallback(() => {
    if (isAnimatingRef.current || total <= 1) return;
    isAnimatingRef.current = true;
    setIsMuted(true);
    setIsReflectionVisible(false);

    animate(motionProgress, -1, springConfig).then(() => {
      flushSync(() => {
        setCurrentIndex((prev) => (prev - 1 + total) % total);
        motionProgress.set(0);
      });
      isAnimatingRef.current = false;
      setTimeout(() => setIsReflectionVisible(true), 60);
    });
  }, [motionProgress, total]);

  const handleMouseEnterCard = useCallback(() => {
    setIsMuted(false);
    if (centerVideoRef.current) {
      centerVideoRef.current.muted = false;
      centerVideoRef.current.volume = 1;
      centerVideoRef.current.play()?.catch(() => {});
    }
  }, []);

  const handleMouseLeaveCard = useCallback(() => {
    setIsMuted(true);
    if (centerVideoRef.current) {
      centerVideoRef.current.muted = true;
    }
  }, []);

  const handleGlobalMouseLeave = useCallback(() => {
    setIsMuted(true);
    if (centerVideoRef.current) {
      centerVideoRef.current.muted = true;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (centerVideoRef.current) {
        centerVideoRef.current.muted = nextMuted;
        if (!nextMuted) {
          centerVideoRef.current.volume = 1;
          centerVideoRef.current.play().catch(() => {});
        }
      }
      return nextMuted;
    });
  }, []);

  useEffect(() => {
    if (total <= 1) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePrev, handleNext, total]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (isAnimatingRef.current || total <= 1) return;
    dragStartX.current = e.clientX;
    hasDragged.current = false;
    isDraggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current || total <= 1) return;
    const deltaX = e.clientX - dragStartX.current;
    if (Math.abs(deltaX) > 6) {
      hasDragged.current = true;
      setIsReflectionVisible(false);
    }
    const step = panelWidth + panelGap;
    const progress = -deltaX / step;
    motionProgress.set(Math.max(-1.2, Math.min(1.2, progress)));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;

    const deltaX = e.clientX - dragStartX.current;
    const threshold = Math.min(80, panelWidth * 0.15);

    if (deltaX < -threshold && total > 1) {
      isAnimatingRef.current = true;
      animate(motionProgress, 1, springConfig).then(() => {
        flushSync(() => {
          setCurrentIndex((prev) => (prev + 1) % total);
          motionProgress.set(0);
        });
        isAnimatingRef.current = false;
        setTimeout(() => setIsReflectionVisible(true), 60);
      });
    } else if (deltaX > threshold && total > 1) {
      isAnimatingRef.current = true;
      animate(motionProgress, -1, springConfig).then(() => {
        flushSync(() => {
          setCurrentIndex((prev) => (prev - 1 + total) % total);
          motionProgress.set(0);
        });
        isAnimatingRef.current = false;
        setTimeout(() => setIsReflectionVisible(true), 60);
      });
    } else {
      isAnimatingRef.current = true;
      animate(motionProgress, 0, snapSpringConfig).then(() => {
        isAnimatingRef.current = false;
        setIsReflectionVisible(true);
      });
    }
  };

  const handlePointerCancel = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    isAnimatingRef.current = true;
    animate(motionProgress, 0, snapSpringConfig).then(() => {
      isAnimatingRef.current = false;
      setIsReflectionVisible(true);
    });
  };

  // Adapt visible 3D offsets cleanly to total upcoming events count
  const visibleOffsets = useMemo(() => {
    if (total <= 1) return [0];
    if (total < 5) return [-1, 0, 1];
    return [-2, -1, 0, 1, 2];
  }, [total]);

  if (!isLoaded && total === 0) {
    return (
      <section
        className={`w-full relative overflow-hidden select-none ${
          isSolid
            ? "bg-black text-white pt-28 sm:pt-36 lg:pt-40 pb-16 lg:pb-24"
            : "py-16 lg:py-24 bg-white text-[#0a0a0a]"
        } ${className || ""}`}
      >
        <Container className="max-w-[1440px]">
          <div className="w-full h-[380px] md:h-[512px] rounded-2xl bg-neutral-900/10 animate-pulse" />
        </Container>
      </section>
    );
  }

  if (total === 0 || !currentEvent) {
    if (!isSolid) return null;
    return (
      <section className="w-full bg-black text-white pt-36 pb-20 text-center">
        <Container className="max-w-3xl">
          <h1 className="font-display font-recursive-sans font-bold text-3xl sm:text-5xl tracking-tight mb-4">
            Events &amp; Conferences
          </h1>
          <p className="text-gray-400 text-base sm:text-lg">
            New upcoming programs and church gatherings will be announced soon. Explore our recent
            gatherings below.
          </p>
        </Container>
      </section>
    );
  }

  const currentHasVideo = Boolean(currentEvent.videoUrl && currentEvent.videoUrl.trim());
  const currentFallbackImg =
    currentEvent.posterImage || currentEvent.image || "/images/events/fod-2026-poster.webp";

  return (
    <section
      onMouseLeave={handleGlobalMouseLeave}
      className={`w-full relative overflow-hidden select-none ${
        isSolid
          ? "bg-black text-white pt-28 sm:pt-36 lg:pt-40 pb-16 lg:pb-24"
          : "py-16 lg:py-24 bg-white text-[#0a0a0a]"
      } ${className || ""}`}
      data-node-id={isSolid ? "2086:1269" : "2110:11239"}
      data-name={isSolid ? "upcoming" : "events"}
    >
      {shouldShowHeader && (
        <Container className="max-w-[1440px] mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display font-recursive-sans font-semibold text-2xl sm:text-3xl md:text-[40px] text-[#0a0a0a] tracking-tight">
                Upcoming Events
              </h2>
            </div>

            <Link
              href="/events"
              className="inline-flex items-center gap-2 font-sans italic font-medium text-base sm:text-xl lg:text-[24px] text-[#180C62] hover:text-[#c8a96e] transition-colors group"
            >
              <span>see all events</span>
              <span className="font-sans not-italic font-bold tracking-tighter text-lg sm:text-xl group-hover:translate-x-1.5 transition-transform duration-200">
                →
              </span>
            </Link>
          </div>
        </Container>
      )}

      <div
        className={`w-full relative overflow-hidden ${isSolid ? "bg-black" : "bg-white"}`}
        data-node-id={isSolid ? "2111:11976" : "2111:11848"}
        data-name="event carousel"
      >
        <div
          className={`relative w-full ${
            isSolid
              ? "h-[440px] md:h-[560px] lg:h-[760px]"
              : "h-[400px] md:h-[512px] lg:h-[720px]"
          } flex items-center justify-center overflow-hidden`}
          data-node-id={isSolid ? "2086:1270" : undefined}
          style={{
            perspective: "1400px",
            perspectiveOrigin: "50% 48%",
          }}
        >
          {/* FLOOR REFLECTION (Video Montage or Fallback Poster Image) */}
          <div
            aria-hidden="true"
            className="absolute left-0 right-0 pointer-events-none"
            style={{
              top: `calc(45% + ${panelHeight / 2}px + 4px)`,
              height: "240px",
              zIndex: 0,
              maskImage:
                "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.6) 22%, rgba(0,0,0,0.15) 55%, transparent 85%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.6) 22%, rgba(0,0,0,0.15) 55%, transparent 85%)",
              opacity: isReflectionVisible ? 0.85 : 0,
              transition: isReflectionVisible
                ? "opacity 700ms cubic-bezier(0.2, 0.8, 0.2, 1)"
                : "opacity 300ms ease",
            }}
            data-name="reflection"
          >
            <div
              style={{
                position: "absolute",
                top: 0,
                left: "50%",
                width: panelWidth,
                height: panelHeight,
                marginLeft: -panelWidth / 2,
                transformOrigin: "top center",
                transform: "perspective(900px) rotateX(60deg)",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "4px",
                  background:
                    "radial-gradient(ellipse at center, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0.2) 60%, transparent 100%)",
                  zIndex: 2,
                }}
              />

              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  transform: "scaleY(-1)",
                  filter: "blur(3px)",
                  opacity: 0.85,
                }}
              >
                {currentHasVideo ? (
                  <video
                    key={`refl-vid-${currentEvent.id}`}
                    src={currentEvent.videoUrl}
                    poster={currentFallbackImg}
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    key={`refl-img-${currentEvent.id}`}
                    src={currentFallbackImg}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>

          <div
            className={`panels-container w-full h-full absolute inset-0 ${
              total > 1 ? "cursor-grab active:cursor-grabbing" : ""
            }`}
            style={{
              position: "absolute",
              inset: 0,
              zIndex: 1,
              touchAction: "pan-y",
              perspective: "1400px",
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
          >
            {visibleOffsets.map((offset) => {
              const slideIdx = ((safeIndex + offset) % total + total) % total;
              const slide = slides[slideIdx];
              const isCenter = offset === 0;

              return (
                <Panel
                  key={`offset-${offset}-${slide.id}`}
                  offset={offset}
                  slide={slide}
                  isCenter={isCenter}
                  variant={variant}
                  panelWidth={panelWidth}
                  panelHeight={panelHeight}
                  gap={panelGap}
                  motionProgress={motionProgress}
                  isMuted={isMuted}
                  toggleMute={toggleMute}
                  onMouseEnter={handleMouseEnterCard}
                  onMouseLeave={handleMouseLeaveCard}
                  centerVideoRef={centerVideoRef}
                  hasDragged={hasDragged}
                  onSelect={() => {
                    if (offset === -1) handlePrev();
                    if (offset === 1) handleNext();
                  }}
                />
              );
            })}
          </div>

          {/* Navigation Controls (Shown when 2+ upcoming events exist) */}
          {total > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                className={`absolute left-0 top-1/2 -translate-y-1/2 z-30 flex items-center gap-2 px-4 py-3 transition-all cursor-pointer group ${
                  isSolid
                    ? "text-[#f5f5f5] hover:text-white"
                    : "px-4 sm:px-5 py-3 rounded-full bg-white/95 hover:bg-white text-gray-900 border border-gray-200/90 shadow-xl backdrop-blur-md left-4 lg:left-10"
                }`}
                aria-label="Previous Event"
              >
                <ChevronLeft
                  className={`size-5 sm:size-6 transition-transform duration-200 group-hover:-translate-x-1 ${
                    isSolid ? "text-white" : ""
                  }`}
                />
                <span className="font-sans font-bold text-sm sm:text-base md:text-[18px] tracking-wide hidden sm:inline">
                  Previous
                </span>
              </button>

              <button
                type="button"
                onClick={handleNext}
                className={`absolute right-0 top-1/2 -translate-y-1/2 z-30 flex items-center gap-2 px-4 py-3 transition-all cursor-pointer group ${
                  isSolid
                    ? "text-[#f5f5f5] hover:text-white"
                    : "px-4 sm:px-5 py-3 rounded-full bg-white/95 hover:bg-white text-gray-900 border border-gray-200/90 shadow-xl backdrop-blur-md right-4 lg:right-10"
                }`}
                aria-label="Next Event"
              >
                <span className="font-sans font-bold text-sm sm:text-base md:text-[18px] tracking-wide hidden sm:inline">
                  Next
                </span>
                <ChevronRight
                  className={`size-5 sm:size-6 transition-transform duration-200 group-hover:translate-x-1 ${
                    isSolid ? "text-white" : ""
                  }`}
                />
              </button>
            </>
          )}
        </div>

        {/* ACTIVE EVENT TITLE & DATE */}
        <div
          className="w-full flex flex-col items-center justify-center text-center gap-1.5 sm:gap-2 pt-4 pb-2 px-4 transition-all duration-500 absolute bottom-0 sm:bottom-[20px] z-20 pointer-events-auto"
          data-node-id={isSolid ? "I2111:11976;2115:12622" : "2115:12622"}
          data-name="Frame 16"
        >
          <h3
            key={`title-${currentEvent.id}`}
            className={`font-display font-recursive-sans font-semibold text-xl sm:text-2xl md:text-3xl lg:text-[36px] tracking-tight animate-fade-in ${
              isSolid ? "text-white" : "text-[#D61812]"
            }`}
          >
            {currentEvent.title}
          </h3>

          <p
            key={`date-${currentEvent.id}`}
            className={`font-sans font-medium text-sm sm:text-base md:text-[18px] tracking-normal ${
              isSolid ? "text-[#e8e8e8]" : "text-[#444444]"
            }`}
          >
            {currentEvent.date}
          </p>

          <Link
            href={`/events/${currentEvent.id}`}
            className={`mt-1 inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold uppercase tracking-wider transition-colors ${
              isSolid ? "text-[#c8a96e] hover:text-white" : "text-[#180C62] hover:text-[#c8a96e]"
            }`}
          >
            <span>View Details</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
