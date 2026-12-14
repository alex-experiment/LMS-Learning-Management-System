import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../../config/firebase";
import {
  FiClock,
  FiCalendar,
  FiMapPin,
  FiUser,
  FiRadio,
  FiCheckCircle,
  FiAlertCircle,
  FiGrid,
  FiList,
} from "react-icons/fi";

const DAYS = [
  { key: "Monday", short: "Mon", si: "සඳුදා" },
  { key: "Tuesday", short: "Tue", si: "අඟහරුවාදා" },
  { key: "Wednesday", short: "Wed", si: "බදාදා" },
  { key: "Thursday", short: "Thu", si: "බ්‍රහස්පතින්දා" },
  { key: "Friday", short: "Fri", si: "සිකුරාදා" },
  { key: "Saturday", short: "Sat", si: "සෙනසුරාදා" },
  { key: "Sunday", short: "Sun", si: "ඉරිදා" },
];

const GRADE_FILTERS = [
  "All",
  "Grade 6",
  "Grade 7",
  "Grade 8",
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "O/L",
  "A/L",
  "Other",
];

function getSriLankaNow() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekday = parts.find((p) => p.type === "weekday")?.value || "Monday";
  let hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
  const minute = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
  if (hour === 24) hour = 0;

  const displayTime = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Colombo",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(now);

  return {
    todayDay: weekday,
    nowMinutes: hour * 60 + minute,
    displayTime,
  };
}

function toMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== "string" || !timeStr.includes(":")) return null;
  const [h, m] = timeStr.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

function formatTime12h(timeStr) {
  const mins = toMinutes(timeStr);
  if (mins === null) return timeStr || "";
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

function formatTimeSinhalaSlot(startStr, endStr) {
  const sMin = toMinutes(startStr);
  const eMin = toMinutes(endStr);
  if (sMin === null || eMin === null) return `${startStr} - ${endStr}`;

  const fmt = (mins, withPrefix) => {
    const h24 = Math.floor(mins / 60);
    const m = mins % 60;
    const prefix = h24 >= 12 ? "ප.ව." : "පෙ.ව.";
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    const time = `${h12}:${String(m).padStart(2, "0")}`;
    return withPrefix ? `${prefix} ${time}` : time;
  };

  const samePeriod = Math.floor(sMin / 720) === Math.floor(eMin / 720);
  return `${fmt(sMin, true)} – ${fmt(eMin, !samePeriod)}`;
}

function evaluateClassStatus(cls, slNow) {
  if (cls.isCancelled) {
    return { key: "cancelled", label: "Cancelled", minutesLeft: 0, progress: 0 };
  }
  if (cls.day !== slNow.todayDay) {
    return { key: "scheduled", label: "Scheduled", minutesLeft: 0, progress: 0 };
  }
  const startMin = toMinutes(cls.startTime);
  const endMin = toMinutes(cls.endTime);
  if (startMin === null || endMin === null) {
    return { key: "scheduled", label: "Scheduled", minutesLeft: 0, progress: 0 };
  }

  if (slNow.nowMinutes >= startMin && slNow.nowMinutes < endMin) {
    const total = Math.max(1, endMin - startMin);
    const elapsed = slNow.nowMinutes - startMin;
    return {
      key: "live",
      label: "LIVE NOW",
      minutesLeft: endMin - slNow.nowMinutes,
      progress: Math.min(100, Math.round((elapsed / total) * 100)),
    };
  }

  if (slNow.nowMinutes < startMin) {
    const diff = startMin - slNow.nowMinutes;
    if (diff <= 60) {
      return {
        key: "soon",
        label: `Starts in ${diff}m`,
        minutesLeft: diff,
        progress: 0,
      };
    }
    return { key: "upcoming", label: "Upcoming", minutesLeft: diff, progress: 0 };
  }

  return { key: "completed", label: "Completed", minutesLeft: 0, progress: 100 };
}

function getCellTone(cls) {
  const g = (cls.grade || "").toLowerCase();
  if (g.includes("a/l")) {
    return {
      bg: "bg-emerald-50/90 dark:bg-emerald-950/35",
      title: "text-emerald-800 dark:text-emerald-300",
      sub: "text-emerald-700/80 dark:text-emerald-400/90",
    };
  }
  if (g.includes("o/l") || g.includes("10") || g.includes("11")) {
    return {
      bg: "bg-amber-50/95 dark:bg-amber-950/30",
      title: "text-amber-900 dark:text-amber-300",
      sub: "text-amber-800/80 dark:text-amber-400/90",
    };
  }
  if (g.includes("other")) {
    return {
      bg: "bg-indigo-50/90 dark:bg-indigo-950/35",
      title: "text-indigo-800 dark:text-indigo-300",
      sub: "text-indigo-700/80 dark:text-indigo-400/90",
    };
  }
  return {
    bg: "bg-blue-50/90 dark:bg-blue-950/35",
    title: "text-blue-900 dark:text-blue-300",
    sub: "text-blue-700/80 dark:text-blue-400/90",
  };
}

export default function TimetableSection() {
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [slNow, setSlNow] = useState(getSriLankaNow);
  const [selectedDay, setSelectedDay] = useState(() => getSriLankaNow().todayDay);
  const [selectedGrade, setSelectedGrade] = useState("All");
  const [viewMode, setViewMode] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 1024 ? "day" : "table"
  );
  const [userToggledView, setUserToggledView] = useState(false);

  // Automatically adapt between Desktop (Matrix Table) and Mobile (Day Timeline) on resize
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e) => {
      if (!userToggledView) {
        setViewMode(e.matches ? "table" : "day");
      }
    };
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, [userToggledView]);

  // Refresh Sri Lanka time every 30s so live indicators stay accurate
  useEffect(() => {
    const timer = setInterval(() => {
      setSlNow(getSriLankaNow());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  // Real-time Firestore listener for classSchedules
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "classSchedules"),
      (snapshot) => {
        const items = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        setSchedules(items);
        setLoading(false);
      },
      (err) => {
        console.error("Failed to load timetable:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Filtered schedules by Grade
  const filteredSchedules = useMemo(() => {
    if (selectedGrade === "All") return schedules;
    return schedules.filter((s) => s.grade === selectedGrade);
  }, [schedules, selectedGrade]);

  // All classes currently LIVE right now across any grade
  const liveClassesNow = useMemo(() => {
    return schedules
      .filter((cls) => evaluateClassStatus(cls, slNow).key === "live")
      .sort((a, b) => (toMinutes(a.startTime) ?? 0) - (toMinutes(b.startTime) ?? 0));
  }, [schedules, slNow]);

  // Unique sorted time-slot rows for the Weekly Table
  const timeSlotRows = useMemo(() => {
    const slotMap = new Map();
    filteredSchedules.forEach((cls) => {
      const key = `${cls.startTime || ""}|${cls.endTime || ""}`;
      if (!slotMap.has(key)) {
        slotMap.set(key, {
          key,
          startTime: cls.startTime || "",
          endTime: cls.endTime || "",
          byDay: {},
        });
      }
      const row = slotMap.get(key);
      if (!row.byDay[cls.day]) {
        row.byDay[cls.day] = [];
      }
      row.byDay[cls.day].push(cls);
    });

    return Array.from(slotMap.values()).sort((a, b) => {
      const aMin = toMinutes(a.startTime) ?? 0;
      const bMin = toMinutes(b.startTime) ?? 0;
      if (aMin !== bMin) return aMin - bMin;
      return (toMinutes(a.endTime) ?? 0) - (toMinutes(b.endTime) ?? 0);
    });
  }, [filteredSchedules]);

  // Day counts respecting selected grade filter
  const dayCounts = useMemo(() => {
    const counts = {};
    DAYS.forEach((d) => {
      counts[d.key] = filteredSchedules.filter((s) => s.day === d.key).length;
    });
    return counts;
  }, [filteredSchedules]);

  // Classes for selected day (Day View)
  const dayClasses = useMemo(() => {
    return filteredSchedules
      .filter((s) => s.day === selectedDay)
      .sort((a, b) => (toMinutes(a.startTime) ?? 0) - (toMinutes(b.startTime) ?? 0));
  }, [filteredSchedules, selectedDay]);

  return (
    <section
      id="timetable"
      className="relative overflow-hidden bg-gradient-to-b from-slate-50 via-white to-blue-50/40 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 py-20 scroll-mt-24 transition-colors duration-300"
    >
      {/* Subtle Background Glows */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-blue-300/20 dark:bg-blue-900/20 blur-3xl" />
        <div className="absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-rose-300/15 dark:bg-rose-900/10 blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-blue-50 dark:bg-blue-500/10 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300 ring-1 ring-blue-200/80 dark:ring-blue-500/30 mb-3">
              <FiCalendar className="w-3.5 h-3.5" />
              Weekly Class Timetable
            </span>
            <h2 className="text-3xl font-extrabold text-blue-950 dark:text-white sm:text-4xl tracking-tight">
              පන්ති කාලසටහන |{" "}
              <span className="bg-gradient-to-r from-blue-600 to-indigo-600 dark:from-blue-400 dark:to-indigo-400 bg-clip-text text-transparent">
                Weekly Class Timetable
              </span>
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl">
              සතියේ සෑම දිනකම පැවැත්වෙන පන්ති වෙලාවල් සහ දැනට සජීවීව පැවැත්වෙන පන්ති මෙහිදී බලාගත හැක.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            {/* Sri Lanka Live Clock Pill */}
            <div className="inline-flex items-center gap-2.5 rounded-2xl bg-white dark:bg-slate-900 px-4 py-2.5 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-800">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <div className="text-xs">
                <span className="font-bold text-slate-900 dark:text-white">
                  {slNow.todayDay}
                </span>
                <span className="mx-1.5 text-slate-300 dark:text-slate-600">•</span>
                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                  {slNow.displayTime}
                </span>
                <span className="ml-1.5 text-[10px] font-semibold text-slate-400">
                  (SL)
                </span>
              </div>
            </div>

            {/* Table / Day View Switcher */}
            <div className="inline-flex rounded-2xl bg-white dark:bg-slate-900 p-1 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-800">
              <button
                type="button"
                onClick={() => {
                  setViewMode("table");
                  setUserToggledView(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  viewMode === "table"
                    ? "bg-blue-900 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-blue-700"
                }`}
              >
                <FiGrid className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode("day");
                  setUserToggledView(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  viewMode === "day"
                    ? "bg-blue-900 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-blue-700"
                }`}
              >
                <FiList className="w-3.5 h-3.5" />
                <span>By Day</span>
              </button>
            </div>
          </div>
        </div>

        {/* LIVE NOW SPOTLIGHT BANNER */}
        {liveClassesNow.length > 0 && (
          <div className="mb-8 rounded-3xl border border-rose-200/80 dark:border-rose-500/30 bg-gradient-to-r from-rose-50 via-white to-amber-50/60 dark:from-rose-950/40 dark:via-slate-900 dark:to-amber-950/20 p-5 shadow-lg shadow-rose-500/5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-white shadow-md shadow-rose-500/30">
                  <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                  LIVE NOW
                </span>
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  දැනට පැවැත්වෙන පන්ති ({liveClassesNow.length})
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <FiRadio className="w-3.5 h-3.5 text-rose-500" />
                Live Status Auto-Updated
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {liveClassesNow.map((cls) => {
                const status = evaluateClassStatus(cls, slNow);
                return (
                  <div
                    key={`live-${cls.id}`}
                    className="rounded-2xl bg-white dark:bg-slate-900/90 border border-rose-200/70 dark:border-rose-500/25 p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="rounded-lg bg-rose-50 dark:bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-700 dark:text-rose-300">
                        {cls.grade}
                      </span>
                      <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                        {status.minutesLeft} min left
                      </span>
                    </div>
                    <h4 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                      {cls.subject}
                    </h4>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <FiUser className="w-3.5 h-3.5 text-blue-500" />
                        {cls.teacherName}
                      </span>
                      <span className="inline-flex items-center gap-1 font-medium">
                        <FiClock className="w-3.5 h-3.5 text-rose-500" />
                        {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                      </span>
                    </div>
                    {cls.hall && (
                      <p className="mt-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
                        <FiMapPin className="w-3 h-3 text-emerald-500" />
                        {cls.hall}
                      </p>
                    )}
                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-500 transition-all duration-500"
                        style={{ width: `${status.progress}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TIMETABLE CARD CONTAINER */}
        <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
          {/* Grade Filter Pills */}
          <div className="border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-4 sm:px-6 py-3 flex items-center gap-2 overflow-x-auto custom-scrollbar">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 shrink-0 mr-1">
              Grade:
            </span>
            {GRADE_FILTERS.map((grade) => {
              const active = selectedGrade === grade;
              return (
                <button
                  key={grade}
                  type="button"
                  onClick={() => setSelectedGrade(grade)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                    active
                      ? "bg-blue-900 dark:bg-blue-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-slate-700 hover:border-blue-300"
                  }`}
                >
                  {grade}
                </button>
              );
            })}
          </div>

          {loading ? (
            <div className="py-16 text-center text-sm font-semibold text-slate-400">
              Loading timetable...
            </div>
          ) : viewMode === "table" ? (
            /* WEEKLY MATRIX TABLE VIEW (Matching User's Reference Image) */
            filteredSchedules.length === 0 ? (
              <div className="p-8 text-center">
                <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 py-14 px-4">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-500">
                    <FiCalendar className="h-6 w-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    No classes scheduled{selectedGrade !== "All" ? ` for ${selectedGrade}` : ""} yet
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Teachers can add weekly class times from the Teacher Dashboard → Timetable.
                  </p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full min-w-[920px] border-collapse text-center">
                  <thead>
                    <tr className="bg-[#1e3a8a] text-white">
                      <th className="w-[175px] border-r border-blue-800/70 px-4 py-4 text-xs sm:text-sm font-bold tracking-wide">
                        <div>වේලාව</div>
                        <div className="text-[11px] font-semibold text-blue-200 mt-0.5">
                          (Time Slot)
                        </div>
                      </th>
                      {DAYS.map((day) => {
                        const isToday = slNow.todayDay === day.key;
                        return (
                          <th
                            key={day.key}
                            className={`border-r last:border-r-0 border-blue-800/70 px-3 py-4 text-xs sm:text-sm font-bold transition-colors ${
                              isToday ? "bg-blue-800/90" : ""
                            }`}
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              <span>{day.si}</span>
                              {isToday && (
                                <span className="rounded-full bg-emerald-400 px-1.5 py-0.5 text-[9px] font-black uppercase text-slate-950">
                                  Today
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-semibold text-blue-200 mt-0.5">
                              ({day.short})
                            </div>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                    {timeSlotRows.map((row) => (
                      <tr key={row.key} className="divide-x divide-slate-200/80 dark:divide-slate-800">
                        {/* Time Slot Column */}
                        <td className="bg-slate-50/70 dark:bg-slate-950/50 px-3 py-5 text-xs sm:text-[13px] font-bold text-slate-700 dark:text-slate-200 align-middle">
                          <div className="leading-snug">
                            {formatTimeSinhalaSlot(row.startTime, row.endTime)}
                          </div>
                          <div className="mt-1 text-[10px] font-semibold text-slate-400">
                            {formatTime12h(row.startTime)} – {formatTime12h(row.endTime)}
                          </div>
                        </td>

                        {/* Monday - Sunday Cells */}
                        {DAYS.map((day) => {
                          const cellClasses = row.byDay[day.key] || [];
                          const isTodayCol = slNow.todayDay === day.key;

                          if (cellClasses.length === 0) {
                            return (
                              <td
                                key={day.key}
                                className={`px-2 py-5 text-sm font-semibold text-slate-300 dark:text-slate-700 align-middle ${
                                  isTodayCol ? "bg-blue-50/20 dark:bg-blue-950/10" : ""
                                }`}
                              >
                                -
                              </td>
                            );
                          }

                          return (
                            <td
                              key={day.key}
                              className="p-1.5 align-middle"
                            >
                              <div className="flex flex-col gap-1.5">
                                {cellClasses.map((cls) => {
                                  const status = evaluateClassStatus(cls, slNow);
                                  const tone = getCellTone(cls);
                                  const isLive = status.key === "live";
                                  const isCancelled = status.key === "cancelled";
                                  const isSoon = status.key === "soon";

                                  return (
                                    <div
                                      key={cls.id}
                                      className={`relative rounded-xl px-2.5 py-3 transition-all ${
                                        isLive
                                          ? "bg-rose-50 dark:bg-rose-950/40 ring-2 ring-rose-500 shadow-sm"
                                          : isCancelled
                                          ? "bg-slate-100/80 dark:bg-slate-800/50 opacity-75"
                                          : isSoon
                                          ? "bg-amber-50 dark:bg-amber-950/35 ring-1 ring-amber-400"
                                          : tone.bg
                                      }`}
                                    >
                                      {/* Status Pill */}
                                      {isLive && (
                                        <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-white shadow-xs">
                                          <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                                          LIVE
                                        </span>
                                      )}
                                      {isSoon && (
                                        <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-black uppercase text-white">
                                          {status.label}
                                        </span>
                                      )}
                                      {isCancelled && (
                                        <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-black uppercase text-white">
                                          Cancelled
                                        </span>
                                      )}

                                      <div
                                        className={`text-xs sm:text-[13px] font-extrabold leading-snug ${
                                          isCancelled
                                            ? "line-through text-slate-400"
                                            : isLive
                                            ? "text-rose-700 dark:text-rose-300"
                                            : tone.title
                                        }`}
                                      >
                                        {cls.grade}
                                      </div>

                                      <div
                                        className={`mt-0.5 text-[11px] font-semibold leading-tight ${
                                          isCancelled ? "text-slate-400" : tone.sub
                                        }`}
                                      >
                                        ({cls.subject})
                                      </div>

                                      {cls.teacherName && (
                                        <div className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                          {cls.teacherName}
                                        </div>
                                      )}
                                      {cls.hall && (
                                        <div className="mt-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400 truncate">
                                          {cls.hall}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            /* BY DAY CARD VIEW (Great for quick mobile browsing) */
            <div>
              {/* Day Tabs Row */}
              <div className="border-b border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 sm:p-4">
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
                  {DAYS.map((day) => {
                    const isSelected = selectedDay === day.key;
                    const isToday = slNow.todayDay === day.key;
                    const count = dayCounts[day.key] || 0;
                    const hasLive =
                      isToday &&
                      filteredSchedules.some(
                        (s) => s.day === day.key && evaluateClassStatus(s, slNow).key === "live"
                      );

                    return (
                      <button
                        key={day.key}
                        type="button"
                        onClick={() => setSelectedDay(day.key)}
                        className={`relative flex flex-col items-center justify-center rounded-2xl py-2.5 px-1 sm:px-3 transition-all duration-200 cursor-pointer active:scale-95 ${
                          isSelected
                            ? "bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/25"
                            : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 hover:border-blue-300 dark:hover:border-blue-700"
                        }`}
                      >
                        {hasLive && (
                          <span
                            className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900 animate-pulse"
                            title="Live class now"
                          />
                        )}
                        <span className="text-[11px] sm:text-xs font-extrabold tracking-wide">
                          <span className="sm:hidden">{day.short}</span>
                          <span className="hidden sm:inline">{day.key}</span>
                        </span>
                        <span
                          className={`hidden md:block text-[10px] font-semibold mt-0.5 ${
                            isSelected ? "text-blue-100" : "text-slate-400"
                          }`}
                        >
                          {day.si}
                        </span>
                        <div className="mt-1 flex items-center gap-1">
                          {isToday && (
                            <span
                              className={`rounded-full px-1.5 py-0.2 text-[9px] font-extrabold uppercase ${
                                isSelected
                                  ? "bg-white/20 text-white"
                                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              }`}
                            >
                              Today
                            </span>
                          )}
                          {count > 0 && (
                            <span
                              className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                                isSelected
                                  ? "bg-white/20 text-white"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {dayClasses.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 py-14 px-4 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-500">
                      <FiCalendar className="h-6 w-6" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      No classes scheduled for {selectedDay}
                      {selectedGrade !== "All" ? ` (${selectedGrade})` : ""}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Select another day or grade filter to view upcoming classes.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {dayClasses.map((cls) => {
                      const status = evaluateClassStatus(cls, slNow);
                      const isLive = status.key === "live";
                      const isCancelled = status.key === "cancelled";
                      const isSoon = status.key === "soon";
                      const isCompleted = status.key === "completed";

                      return (
                        <div
                          key={cls.id}
                          className={`relative flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 ${
                            isLive
                              ? "border-rose-300 dark:border-rose-500/50 bg-rose-50/40 dark:bg-rose-950/20 shadow-md ring-1 ring-rose-400/30"
                              : isCancelled
                              ? "border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 opacity-75"
                              : isSoon
                              ? "border-amber-300/80 dark:border-amber-500/40 bg-amber-50/30 dark:bg-amber-950/15 shadow-sm"
                              : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <span className="rounded-lg bg-blue-50 dark:bg-blue-500/15 border border-blue-100 dark:border-blue-500/30 px-2.5 py-1 text-[11px] font-extrabold text-blue-700 dark:text-blue-300">
                                {cls.grade}
                              </span>

                              {isLive ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-sm">
                                  <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                                  LIVE NOW
                                </span>
                              ) : isSoon ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-500/20 px-2.5 py-1 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                                  <FiClock className="w-3 h-3" />
                                  {status.label}
                                </span>
                              ) : isCancelled ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 dark:bg-red-500/20 px-2.5 py-1 text-[10px] font-extrabold text-red-600 dark:text-red-300">
                                  <FiAlertCircle className="w-3 h-3" />
                                  Cancelled
                                </span>
                              ) : isCompleted ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                                  <FiCheckCircle className="w-3 h-3" />
                                  Completed
                                </span>
                              ) : (
                                <span className="rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                  {status.label}
                                </span>
                              )}
                            </div>

                            <h3
                              className={`text-lg font-extrabold leading-snug ${
                                isCancelled
                                  ? "line-through text-slate-400 dark:text-slate-500"
                                  : "text-slate-900 dark:text-white"
                              }`}
                            >
                              {cls.subject}
                            </h3>

                            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-blue-700 dark:text-blue-400">
                              <FiClock className="w-4 h-4 shrink-0" />
                              <span>
                                {formatTime12h(cls.startTime)} – {formatTime12h(cls.endTime)}
                              </span>
                            </p>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                            <div className="flex items-center gap-2 truncate">
                              <FiUser className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{cls.teacherName}</span>
                            </div>
                            {cls.hall && (
                              <div className="flex items-center gap-2 truncate">
                                <FiMapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span className="truncate">{cls.hall}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
