import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  arrayUnion,
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import {
  BookOpen,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  PlayCircle,
  Search,
  ShieldCheck,
  Unlock,
  User,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { db } from "../../config/firebase";
import {
  getYouTubeThumbnail,
  normalizeVoucherCode,
} from "../../utils/videoUtils";
import ProtectedVideoPlayerModal from "../modals/ProtectedVideoPlayerModal";

export default function StudentVideoLessonsSection({
  studentUid,
  studentName,
  studentId,
  studentGrade,
}) {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterMode, setFilterMode] = useState("all"); // "all" | "unlocked" | "locked"

  // Unlock modal state
  const [unlockTarget, setUnlockTarget] = useState(null);
  const [voucherInput, setVoucherInput] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemError, setRedeemError] = useState("");

  // Active playing lesson
  const [playingLesson, setPlayingLesson] = useState(null);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      collection(db, "videoLessons"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAt?.toMillis?.() || 0;
            return tb - ta;
          });
        setLessons(list);
        setLoading(false);
      },
      (err) => {
        console.error("Failed to fetch video lessons:", err);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const isLessonUnlocked = (lesson) => {
    if (!studentUid) return false;
    return Array.isArray(lesson.unlockedStudentIds)
      ? lesson.unlockedStudentIds.includes(studentUid)
      : false;
  };

  // Match student's grade (or All Grades), or any lesson already unlocked by them
  const visibleLessons = useMemo(() => {
    const normalizedStudentGrade = String(studentGrade || "")
      .trim()
      .toLowerCase();

    return lessons.filter((l) => {
      const unlocked = isLessonUnlocked(l);
      const lGrade = String(l.grade || "").trim().toLowerCase();
      const gradeMatch =
        !normalizedStudentGrade ||
        !lGrade ||
        lGrade === "all grades" ||
        lGrade === normalizedStudentGrade ||
        unlocked;

      if (!gradeMatch) return false;
      if (filterMode === "unlocked" && !unlocked) return false;
      if (filterMode === "locked" && unlocked) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const hay = `${l.title || ""} ${l.subject || ""} ${l.teacherName || ""} ${l.month || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [lessons, studentGrade, studentUid, filterMode, searchTerm]);

  const handleRedeem = async (e) => {
    e.preventDefault();
    if (!unlockTarget || !studentUid) return;

    const code = normalizeVoucherCode(voucherInput);
    if (!code || code.length < 4) {
      setRedeemError("Please enter your valid single-use unlock code.");
      return;
    }

    setRedeeming(true);
    setRedeemError("");

    try {
      const codeRef = doc(db, "videoLessons", unlockTarget.id, "codes", code);
      const lessonRef = doc(db, "videoLessons", unlockTarget.id);

      await runTransaction(db, async (tx) => {
        const codeSnap = await tx.get(codeRef);
        if (!codeSnap.exists()) {
          throw new Error("INVALID_CODE");
        }
        const codeData = codeSnap.data();
        if (codeData.used) {
          if (codeData.usedByUid === studentUid) {
            // Already redeemed by this same student — ensure lesson doc has UID
            tx.update(lessonRef, {
              unlockedStudentIds: arrayUnion(studentUid),
            });
            return;
          }
          throw new Error("ALREADY_USED");
        }

        tx.update(codeRef, {
          used: true,
          usedByUid: studentUid,
          usedByName: studentName || "Student",
          usedByStudentId: studentId || "",
          usedAt: serverTimestamp(),
        });

        tx.update(lessonRef, {
          unlockedStudentIds: arrayUnion(studentUid),
        });
      });

      toast.success("Video lesson unlocked! Playing now...");
      const unlockedLesson = unlockTarget;
      setUnlockTarget(null);
      setVoucherInput("");
      setPlayingLesson(unlockedLesson);
    } catch (err) {
      console.error("Redeem error:", err);
      if (err?.message === "INVALID_CODE") {
        setRedeemError(
          "වැරදි Code එකකි. කරුණාකර ගුරුවරයා දුන් Code එක නිවැරදිව ඇතුළත් කරන්න."
        );
      } else if (err?.message === "ALREADY_USED") {
        setRedeemError(
          "මෙම Single-Use Code එක දැනටමත් වෙනත් සිසුවෙකු විසින් භාවිතා කර ඇත."
        );
      } else {
        setRedeemError("Code එක පරීක්ෂා කිරීමේදී දෝෂයක් ඇතිවිය. නැවත උත්සාහ කරන්න.");
      }
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/20">
              <Video className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Online Video Lessons
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                ගුරුවරයා දුන් Single-Use Code එක ඇතුළත් කර LMS එක ඇතුළේම පාඩම් නරඹන්න
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search lessons..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 py-2 pl-9 pr-3 text-xs sm:text-sm outline-none focus:border-blue-500"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex gap-1 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {[
                { id: "all", label: "All" },
                { id: "unlocked", label: "Unlocked" },
                { id: "locked", label: "Locked" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                    filterMode === f.id
                      ? "bg-white dark:bg-slate-900 text-blue-600 shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Lessons Grid */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <Loader2 className="h-7 w-7 animate-spin" />
        </div>
      ) : visibleLessons.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-12 text-center">
          <PlayCircle className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600" />
          <h3 className="mt-3 text-base font-bold text-slate-800 dark:text-slate-200">
            No Video Lessons Available
          </h3>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Your teachers haven&apos;t published any video lessons for your grade yet.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleLessons.map((lesson) => {
            const unlocked = isLessonUnlocked(lesson);
            return (
              <article
                key={lesson.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm transition hover:shadow-lg"
              >
                {/* Thumbnail */}
                <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                  <img
                    src={getYouTubeThumbnail(lesson.youtubeId)}
                    alt={lesson.title}
                    className={`h-full w-full object-cover transition duration-500 ${
                      unlocked
                        ? "group-hover:scale-105"
                        : "opacity-55 blur-[1.5px] scale-105"
                    }`}
                    loading="lazy"
                  />

                  {/* Top Badges */}
                  <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                    {lesson.grade && (
                      <span className="rounded-full bg-blue-600/90 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                        {lesson.grade}
                      </span>
                    )}
                    {lesson.subject && (
                      <span className="rounded-full bg-slate-900/75 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-sm">
                        {lesson.subject}
                      </span>
                    )}
                  </div>

                  {/* Lock / Unlock Status Badge */}
                  <div className="absolute right-3 top-3">
                    {unlocked ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/95 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                        <CheckCircle2 className="h-3 w-3" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/95 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                        <Lock className="h-3 w-3" />
                        Locked
                      </span>
                    )}
                  </div>

                  {/* Center Play / Lock Icon */}
                  <button
                    type="button"
                    onClick={() =>
                      unlocked
                        ? setPlayingLesson(lesson)
                        : setUnlockTarget(lesson)
                    }
                    className="absolute inset-0 flex items-center justify-center bg-black/20 transition hover:bg-black/35 cursor-pointer"
                    aria-label={unlocked ? "Watch lesson" : "Unlock lesson"}
                  >
                    <span
                      className={`flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl transition group-hover:scale-110 ${
                        unlocked
                          ? "bg-blue-600/95 shadow-blue-600/40"
                          : "bg-slate-900/85 ring-2 ring-amber-400/70"
                      }`}
                    >
                      {unlocked ? (
                        <PlayCircle className="h-7 w-7" />
                      ) : (
                        <Lock className="h-6 w-6 text-amber-400" />
                      )}
                    </span>
                  </button>
                </div>

                {/* Details */}
                <div className="flex flex-1 flex-col p-4">
                  {lesson.month && (
                    <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      {lesson.month}
                    </span>
                  )}
                  <h3 className="mt-0.5 line-clamp-2 text-base font-bold text-slate-900 dark:text-white">
                    {lesson.title}
                  </h3>
                  {lesson.teacherName && (
                    <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <User className="h-3.5 w-3.5 text-blue-500" />
                      {lesson.teacherName}
                    </p>
                  )}
                  {lesson.description && (
                    <p className="mt-2 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {lesson.description}
                    </p>
                  )}

                  <div className="mt-auto pt-4">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => setPlayingLesson(lesson)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-blue-700 hover:to-indigo-700 active:scale-[0.98] cursor-pointer"
                      >
                        <PlayCircle className="h-4 w-4" />
                        Watch Lesson Now
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setUnlockTarget(lesson);
                          setVoucherInput("");
                          setRedeemError("");
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-2.5 text-xs font-bold text-white shadow-sm transition hover:from-amber-600 hover:to-orange-700 active:scale-[0.98] cursor-pointer"
                      >
                        <KeyRound className="h-4 w-4" />
                        Enter Unlock Code
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Unlock Code Modal (Portaled to document.body) */}
      {unlockTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
            <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500">
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Unlock Video Lesson
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Single-use voucher code required
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUnlockTarget(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleRedeem} className="space-y-4 p-5">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                    <BookOpen className="h-4 w-4 text-blue-600 shrink-0" />
                    <span className="line-clamp-2">{unlockTarget.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    {unlockTarget.grade} • {unlockTarget.teacherName}
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Enter Single-Use Code
                  </label>
                  <input
                    type="text"
                    value={voucherInput}
                    onChange={(e) => {
                      setVoucherInput(e.target.value.toUpperCase());
                      setRedeemError("");
                    }}
                    placeholder="EZ-XXXX-XXXX"
                    autoFocus
                    required
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-center font-mono text-base font-extrabold tracking-widest uppercase outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                {redeemError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {redeemError}
                  </div>
                )}

                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span>
                    Once unlocked, this lesson stays permanently unlocked for your account.
                  </span>
                </div>

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setUnlockTarget(null)}
                    className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={redeeming}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-2.5 text-xs font-bold text-white shadow-md hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 cursor-pointer"
                  >
                    {redeeming ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Unlock className="h-4 w-4" />
                    )}
                    Unlock & Watch
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Protected In-App Video Player */}
      <ProtectedVideoPlayerModal
        open={Boolean(playingLesson)}
        lesson={playingLesson}
        studentName={studentName}
        studentId={studentId}
        onClose={() => setPlayingLesson(null)}
      />
    </div>
  );
}
