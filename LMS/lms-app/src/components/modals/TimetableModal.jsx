// src/components/TimetableModal.jsx
import React, { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../../config/firebase";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  CalendarClock,
  Plus,
  Edit2,
  Trash2,
  Clock,
  MapPin,
  Loader2,
  Ban,
  CheckCircle2,
} from "lucide-react";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const GRADE_OPTIONS = [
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

function formatTime12h(timeStr) {
  if (!timeStr || !timeStr.includes(":")) return timeStr || "";
  const [h, m] = timeStr.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export default function TimetableModal({ isOpen, onClose, teacher }) {
  const [schedules, setSchedules] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [day, setDay] = useState("Saturday");
  const [grade, setGrade] = useState("A/L");
  const [subject, setSubject] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");
  const [hall, setHall] = useState("");
  const [isCancelled, setIsCancelled] = useState(false);

  // Pre-fill subject from teacher profile when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (!editingId) {
      setSubject(teacher?.subjects || "");
    }
  }, [isOpen, teacher?.subjects, editingId]);

  // Listen to this teacher's schedules
  useEffect(() => {
    if (!isOpen || !teacher?.uid) return;
    setLoadingList(true);
    const q = query(
      collection(db, "classSchedules"),
      where("teacherId", "==", teacher.uid)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const dayDiff = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
            if (dayDiff !== 0) return dayDiff;
            return (a.startTime || "").localeCompare(b.startTime || "");
          });
        setSchedules(list);
        setLoadingList(false);
      },
      (err) => {
        console.error("Failed to fetch teacher schedules:", err);
        setLoadingList(false);
      }
    );
    return () => unsub();
  }, [isOpen, teacher?.uid]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, saving, onClose]);

  const resetForm = () => {
    setEditingId(null);
    setDay("Saturday");
    setGrade("A/L");
    setSubject(teacher?.subjects || "");
    setStartTime("08:00");
    setEndTime("10:00");
    setHall("");
    setIsCancelled(false);
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setDay(item.day || "Saturday");
    setGrade(item.grade || "A/L");
    setSubject(item.subject || "");
    setStartTime(item.startTime || "08:00");
    setEndTime(item.endTime || "10:00");
    setHall(item.hall || "");
    setIsCancelled(Boolean(item.isCancelled));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!subject.trim()) {
      toast.error("Please enter the subject or class name.");
      return;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      toast.error("End time must be after start time.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        teacherId: teacher.uid,
        teacherName: teacher.fullName || teacher.name || "Teacher",
        day,
        grade,
        subject: subject.trim(),
        startTime,
        endTime,
        hall: hall.trim(),
        isCancelled,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, "classSchedules", editingId), payload);
        toast.success("Class schedule updated!");
      } else {
        await addDoc(collection(db, "classSchedules"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        toast.success("Class added to timetable!");
      }
      resetForm();
    } catch (err) {
      console.error("Failed to save schedule:", err);
      toast.error("Failed to save schedule.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCancel = async (item) => {
    try {
      await updateDoc(doc(db, "classSchedules", item.id), {
        isCancelled: !item.isCancelled,
        updatedAt: serverTimestamp(),
      });
      toast.success(
        item.isCancelled
          ? `${item.subject} (${item.day}) restored!`
          : `${item.subject} (${item.day}) marked as cancelled.`
      );
    } catch (err) {
      console.error(err);
      toast.error("Failed to update class status.");
    }
  };

  const handleDelete = async (item) => {
    try {
      await deleteDoc(doc(db, "classSchedules", item.id));
      if (editingId === item.id) resetForm();
      toast.success("Class removed from timetable.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete class.");
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
          onClick={() => !saving && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800 px-6 py-4 bg-slate-50/80 dark:bg-slate-900">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/20">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                    Manage Class Timetable
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Add or update your weekly class times (shown live on the homepage)
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 overflow-y-auto custom-scrollbar flex-1">
              {/* Left: Add / Edit Form */}
              <form
                onSubmit={handleSubmit}
                className="lg:col-span-5 space-y-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4 self-start"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-800 dark:text-white">
                    {editingId ? "Edit Class Slot" : "Add New Class Slot"}
                  </h3>
                  {editingId && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      + New Slot
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Day
                    </label>
                    <select
                      value={day}
                      onChange={(e) => setDay(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
                    >
                      {DAYS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Grade / Class
                    </label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500"
                    >
                      {GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Subject / Class Title *
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    required
                    placeholder="e.g. A/L ICT Theory"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Start Time *
                    </label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      End Time *
                    </label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-slate-100 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Hall / Location (Optional)
                  </label>
                  <input
                    type="text"
                    value={hall}
                    onChange={(e) => setHall(e.target.value)}
                    placeholder="e.g. Hall 01 • Morawaka or Online"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-blue-500"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={isCancelled}
                    onChange={(e) => setIsCancelled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                  />
                  <span>Mark this session as Cancelled</span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-500/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      <span>{editingId ? "Update Schedule" : "Add to Timetable"}</span>
                    </>
                  )}
                </button>
              </form>

              {/* Right: Teacher's Existing Class List */}
              <div className="lg:col-span-7 flex flex-col">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-800 dark:text-white">
                    Your Weekly Classes ({schedules.length})
                  </h3>
                </div>

                {loadingList ? (
                  <div className="flex flex-1 items-center justify-center py-12 text-slate-400">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-600 mr-2" />
                    <span className="text-xs font-semibold">Loading schedules...</span>
                  </div>
                ) : schedules.length === 0 ? (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 p-8 text-center">
                    <CalendarClock className="h-10 w-10 text-slate-300 dark:text-slate-700 mb-2" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                      No classes scheduled yet
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Use the form on the left to add your class times.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[430px] overflow-y-auto custom-scrollbar pr-1">
                    {schedules.map((item) => (
                      <div
                        key={item.id}
                        className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border p-3.5 transition ${
                          item.isCancelled
                            ? "border-rose-200/70 dark:border-rose-900/40 bg-rose-50/40 dark:bg-rose-950/20"
                            : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span className="rounded-md bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 text-[10px] font-extrabold text-blue-700 dark:text-blue-300">
                              {item.day}
                            </span>
                            <span className="rounded-md bg-indigo-50 dark:bg-indigo-500/15 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                              {item.grade}
                            </span>
                            {item.isCancelled && (
                              <span className="rounded-md bg-rose-100 dark:bg-rose-500/20 px-2 py-0.5 text-[10px] font-extrabold text-rose-700 dark:text-rose-300">
                                Cancelled
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-sm font-bold truncate ${
                              item.isCancelled
                                ? "line-through text-slate-400"
                                : "text-slate-900 dark:text-white"
                            }`}
                          >
                            {item.subject}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3 text-blue-500" />
                              {formatTime12h(item.startTime)} – {formatTime12h(item.endTime)}
                            </span>
                            {item.hall && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3 text-emerald-500" />
                                {item.hall}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleCancel(item)}
                            title={item.isCancelled ? "Restore Class" : "Mark Cancelled"}
                            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                              item.isCancelled
                                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300"
                                : "bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-500/15 dark:text-amber-300"
                            }`}
                          >
                            {item.isCancelled ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Restore</span>
                              </>
                            ) : (
                              <>
                                <Ban className="h-3.5 w-3.5" />
                                <span>Cancel</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            title="Edit"
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white transition cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item)}
                            title="Delete"
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white transition cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
