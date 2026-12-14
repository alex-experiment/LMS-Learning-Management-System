import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";

const SECTIONS = [
  { id: "home", en: "Home", si: "මුල් පිටුව" },
  { id: "timetable", en: "Timetable", si: "කාලසටහන" },
  { id: "top-students", en: "Top Students", si: "විශිෂ්ටතම සිසුන්" },
  { id: "tutors", en: "Our Tutors", si: "අපේ ඇදුරු මඩුල්ල" },
  { id: "about", en: "About Us", si: "අපි ගැන විස්තර" },
  { id: "courses", en: "Courses", si: "අපගේ පාඨමාලාවන්" },
  { id: "testimonials", en: "Testimonials", si: "ප්‍රතිචාර" },
];

export default function SideDotNav() {
  const { language } = useLanguage();
  const [activeId, setActiveId] = useState("home");
  const [hoveredId, setHoveredId] = useState(null);
  const [showBackTop, setShowBackTop] = useState(false);

  const activeIndex = useMemo(
    () => Math.max(0, SECTIONS.findIndex((s) => s.id === activeId)),
    [activeId]
  );

  useEffect(() => {
    let rafId = null;

    const updateActiveSection = () => {
      rafId = null;
      const scrollY = window.scrollY;
      setShowBackTop(scrollY > 360);

      // If near the very bottom of the page, highlight the last section
      const docHeight = document.documentElement.scrollHeight;
      if (window.innerHeight + scrollY >= docHeight - 80) {
        setActiveId(SECTIONS[SECTIONS.length - 1].id);
        return;
      }

      // Trigger line at 35% of viewport height for natural top-to-bottom tracking
      const triggerY = window.innerHeight * 0.35;
      let current = SECTIONS[0].id;

      for (const sec of SECTIONS) {
        const el = document.getElementById(sec.id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY) {
          current = sec.id;
        }
      }

      setActiveId(current);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveId(id);
    }
  };

  const progressPct =
    SECTIONS.length > 1 ? (activeIndex / (SECTIONS.length - 1)) * 100 : 0;

  const navContent = (
    <aside
      aria-label="Page section navigation"
      className="fixed right-3 lg:right-5 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col items-center gap-2.5 select-none"
    >
      {/* Glass Pill Container */}
      <nav className="relative flex flex-col items-center gap-3 rounded-full border border-slate-200/80 dark:border-slate-700/80 bg-white/85 dark:bg-slate-900/90 px-2.5 py-4 shadow-xl shadow-slate-900/10 dark:shadow-black/50 backdrop-blur-xl">
        {/* Step counter at top */}
        <span className="text-[10px] font-black tracking-tight text-blue-600 dark:text-sky-400 tabular-nums">
          0{activeIndex + 1}
        </span>

        {/* Dots + Vertical Progress Track */}
        <div className="relative flex flex-col items-center gap-3 py-0.5">
          {/* Background track line */}
          <div className="pointer-events-none absolute top-2 bottom-2 left-1/2 w-[2px] -translate-x-1/2 rounded-full bg-slate-200 dark:bg-slate-600/80" />
          {/* Active progress fill line */}
          <div
            className="pointer-events-none absolute top-2 left-1/2 w-[2px] -translate-x-1/2 rounded-full transition-all duration-300 ease-out"
            style={{
              height: `calc((100% - 16px) * ${progressPct / 100})`,
              background: "linear-gradient(to bottom, #38bdf8, #3b82f6, #6366f1)",
            }}
          />

          {SECTIONS.map((sec, idx) => {
            const isActive = sec.id === activeId;
            const isPassed = idx < activeIndex;
            const isHovered = hoveredId === sec.id;
            const label = language === "si" ? sec.si : sec.en;

            return (
              <div
                key={sec.id}
                className="relative flex items-center justify-center"
                onMouseEnter={() => setHoveredId(sec.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                {/* Floating Tooltip Label (left of dot) */}
                <button
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  tabIndex={-1}
                  className={`pointer-events-none absolute right-7 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold shadow-lg transition-all duration-200 cursor-pointer ${
                    isHovered
                      ? "opacity-100 translate-x-0 pointer-events-auto"
                      : "opacity-0 translate-x-2"
                  } ${
                    isActive
                      ? "bg-blue-600 text-white shadow-blue-500/30"
                      : "bg-slate-900 dark:bg-slate-800 text-white ring-1 ring-slate-700/60"
                  }`}
                >
                  <span className="mr-1.5 opacity-70 text-[10px] font-mono">
                    0{idx + 1}
                  </span>
                  {label}
                </button>

                {/* Dot Button */}
                <button
                  type="button"
                  onClick={() => scrollToSection(sec.id)}
                  aria-label={label}
                  aria-current={isActive ? "true" : undefined}
                  className="group relative flex h-5 w-5 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
                >
                  {/* Soft pulse halo on active dot */}
                  {isActive && (
                    <span className="absolute h-5 w-5 rounded-full bg-sky-400/35 animate-ping" />
                  )}

                  <span
                    className={`relative block rounded-full transition-all duration-300 ${
                      isActive
                        ? "h-5 w-2.5 shadow-md shadow-blue-500/60 ring-2 ring-white dark:ring-slate-900"
                        : isPassed
                          ? "h-2.5 w-2.5 bg-blue-500 dark:bg-sky-400 group-hover:scale-125"
                          : "h-2.5 w-2.5 bg-slate-300 dark:bg-slate-500 group-hover:scale-125 group-hover:bg-blue-500 dark:group-hover:bg-sky-400"
                    }`}
                    style={
                      isActive
                        ? {
                            background:
                              "linear-gradient(to bottom, #38bdf8, #2563eb)",
                          }
                        : undefined
                    }
                  />
                </button>
              </div>
            );
          })}
        </div>

        {/* Total count at bottom */}
        <span className="text-[9px] font-bold text-slate-400 dark:text-slate-400 tabular-nums">
          0{SECTIONS.length}
        </span>
      </nav>

      {/* Quick Back-to-Top Button */}
      <button
        type="button"
        onClick={() => scrollToSection("home")}
        aria-label="Back to top"
        title="Back to top"
        className={`flex h-9 w-9 items-center justify-center rounded-full border border-slate-200/80 dark:border-slate-700/80 bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-sky-300 shadow-lg backdrop-blur-xl transition-all duration-300 hover:bg-blue-600 hover:text-white hover:border-blue-600 hover:scale-105 active:scale-95 cursor-pointer ${
          showBackTop
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-2 pointer-events-none"
        }`}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
    </aside>
  );

  return typeof document !== "undefined"
    ? createPortal(navContent, document.body)
    : null;
}
