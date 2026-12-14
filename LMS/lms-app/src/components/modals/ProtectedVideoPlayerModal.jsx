import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ShieldCheck, X, PlayCircle, BookOpen, User } from "lucide-react";

const WATERMARK_POSITIONS = [
  "top-14 left-6",
  "top-14 right-6",
  "bottom-16 left-6",
  "bottom-16 right-10",
  "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2",
];

export default function ProtectedVideoPlayerModal({
  open,
  lesson,
  studentName,
  studentId,
  onClose,
}) {
  const [wmIndex, setWmIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKey);

    const interval = setInterval(() => {
      setWmIndex((prev) => (prev + 1) % WATERMARK_POSITIONS.length);
    }, 7000);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKey);
      clearInterval(interval);
    };
  }, [open, onClose]);

  if (!open || !lesson?.youtubeId) return null;

  const embedUrl = `https://www.youtube-nocookie.com/embed/${lesson.youtubeId}?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&autoplay=1`;
  const watermarkLabel = [studentName, studentId].filter(Boolean).join(" • ") || "EZone LMS Protected";

  const content = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 p-3 sm:p-6 backdrop-blur-md"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="relative flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 text-white shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800/90 bg-slate-900/90 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/30">
              <PlayCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-white sm:text-base">
                {lesson.title}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                {lesson.grade && (
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="h-3 w-3 text-blue-400" />
                    {lesson.grade}
                  </span>
                )}
                {lesson.subject && <span>• {lesson.subject}</span>}
                {lesson.teacherName && (
                  <span className="inline-flex items-center gap-1">
                    • <User className="h-3 w-3 text-sky-400" /> {lesson.teacherName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-800 text-slate-300 transition hover:bg-red-600 hover:text-white cursor-pointer"
            aria-label="Close video player"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Protected 16:9 Player Container */}
        <div
          className="relative aspect-video w-full bg-black select-none overflow-hidden"
          onContextMenu={(e) => e.preventDefault()}
        >
          <iframe
            src={embedUrl}
            title={lesson.title}
            className="h-full w-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />

          {/* Protective Top Shield — blocks YouTube Title / Share / Copy Link clicks */}
          <div
            className="absolute inset-x-0 top-0 z-10 h-14 bg-transparent"
            onContextMenu={(e) => e.preventDefault()}
          />

          {/* Protective Bottom-Right Shield — blocks "Watch on YouTube" logo while leaving fullscreen button accessible */}
          <div
            className="absolute bottom-0 right-11 z-10 h-12 w-28 bg-transparent"
            onContextMenu={(e) => e.preventDefault()}
          />

          {/* Floating Dynamic Student Watermark */}
          <div
            className={`pointer-events-none absolute z-20 rounded-lg bg-black/35 px-3 py-1 text-[11px] font-bold tracking-wider text-white/45 backdrop-blur-[1px] transition-all duration-1000 ${WATERMARK_POSITIONS[wmIndex]}`}
          >
            {watermarkLabel}
          </div>
        </div>

        {/* Bottom Info & Security Notice */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/90 bg-slate-900/80 px-5 py-3 text-xs text-slate-400">
          <div className="flex items-center gap-2 text-emerald-400">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Protected EZone Lesson • Playing inside LMS ({watermarkLabel})
            </span>
          </div>
          {lesson.description && (
            <p className="max-w-xl truncate text-slate-400" title={lesson.description}>
              {lesson.description}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(content, document.body)
    : null;
}
