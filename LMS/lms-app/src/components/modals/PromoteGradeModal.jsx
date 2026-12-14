// src/components/PromoteGradeModal.jsx
import React, { useEffect, useMemo, useState } from "react";
import { doc, writeBatch, serverTimestamp } from "firebase/firestore";
import { db } from "../../config/firebase";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ArrowRight,
  ArrowRightLeft,
  GraduationCap,
  Users,
  Check,
  Search,
  Loader2,
  AlertCircle,
} from "lucide-react";

const NEXT_GRADE_SUGGESTION = {
  "6": "7",
  "7": "8",
  "8": "9",
  "9": "10",
  "10": "11",
  "11": "a/l",
  "o/l": "a/l",
  "a/l": "other",
  other: "6",
};

export const getFirestorePayloadForGrade = (targetKey) => {
  if (["6", "7", "8", "9", "10", "11"].includes(targetKey)) {
    return { course: "6-11-classes", grade: targetKey };
  }
  if (targetKey === "o/l") {
    return { course: "ol-ict", grade: "" };
  }
  if (targetKey === "a/l") {
    return { course: "al-ict", grade: "" };
  }
  return { course: "other", grade: "" };
};

export default function PromoteGradeModal({
  isOpen,
  onClose,
  currentGradeKey,
  currentGradeLabel,
  studentsInGrade = [],
  gradeCategories = [],
  onPromoted,
}) {
  const [targetGradeKey, setTargetGradeKey] = useState("");
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Initialize defaults whenever modal opens
  useEffect(() => {
    if (!isOpen) return;
    const suggested = NEXT_GRADE_SUGGESTION[currentGradeKey] || "7";
    setTargetGradeKey(suggested === currentGradeKey ? "other" : suggested);
    setSelectedIds(studentsInGrade.map((s) => s.id));
    setSearchText("");
  }, [isOpen, currentGradeKey, studentsInGrade]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [isOpen, submitting, onClose]);

  const targetOptions = useMemo(
    () => gradeCategories.filter((c) => c.key !== currentGradeKey),
    [gradeCategories, currentGradeKey]
  );

  const targetGradeLabel = useMemo(
    () =>
      gradeCategories.find((c) => c.key === targetGradeKey)?.label ||
      targetGradeKey,
    [gradeCategories, targetGradeKey]
  );

  const visibleStudents = useMemo(() => {
    if (!searchText.trim()) return studentsInGrade;
    const q = searchText.toLowerCase();
    return studentsInGrade.filter(
      (s) =>
        s.fullName?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.studentId?.toLowerCase().includes(q)
    );
  }, [studentsInGrade, searchText]);

  const allSelected =
    studentsInGrade.length > 0 && selectedIds.length === studentsInGrade.length;

  const toggleStudent = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(studentsInGrade.map((s) => s.id));
    }
  };

  const handleConfirmShift = async () => {
    if (!targetGradeKey) {
      toast.error("Please select a target grade");
      return;
    }
    if (selectedIds.length === 0) {
      toast.error("Select at least one student to shift");
      return;
    }

    setSubmitting(true);
    try {
      const payload = getFirestorePayloadForGrade(targetGradeKey);
      const selectedStudents = studentsInGrade.filter((s) =>
        selectedIds.includes(s.id)
      );

      // Save undo snapshots before mutating
      const undoSnapshots = selectedStudents.map((s) => ({
        id: s.id,
        previousGrade: s.grade ?? "",
        previousCourse: s.course ?? "",
      }));

      // Commit in Firestore batches (max 450 ops per batch for safety)
      const chunkSize = 450;
      for (let i = 0; i < selectedStudents.length; i += chunkSize) {
        const chunk = selectedStudents.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((student) => {
          const ref = doc(db, "students", student.id);
          batch.update(ref, {
            ...payload,
            previousGrade: student.grade ?? "",
            previousCourse: student.course ?? "",
            lastPromotedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }

      onPromoted?.({
        shiftedIds: selectedIds,
        targetGradeKey,
        targetGradeLabel,
        payload,
        undoSnapshots,
      });
      onClose();
    } catch (err) {
      console.error("Failed to shift students:", err);
      toast.error("Failed to shift students. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
          onClick={() => !submitting && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800 px-6 py-4 bg-slate-50/80 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-500/20">
                  <ArrowRightLeft className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
                    Shift / Promote Students
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Move selected students from {currentGradeLabel} to a new grade
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar flex-1">
              {/* Visual Shift Summary Banner */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-100 dark:border-indigo-900/40 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-xl bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-extrabold text-slate-800 dark:text-slate-100 shadow-2xs border border-slate-200/70 dark:border-slate-700">
                    {currentGradeLabel}
                  </span>
                  <ArrowRight className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-3 py-1.5 text-xs font-extrabold text-white shadow-sm">
                    {targetGradeLabel || "Select Grade"}
                  </span>
                </div>
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  {selectedIds.length} / {studentsInGrade.length} selected
                </span>
              </div>

              {/* Target Grade Picker */}
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-indigo-500" />
                  Select Target Grade
                </label>
                <div className="flex flex-wrap gap-2">
                  {targetOptions.map((cat) => {
                    const isSelected = targetGradeKey === cat.key;
                    const isSuggested =
                      NEXT_GRADE_SUGGESTION[currentGradeKey] === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setTargetGradeKey(cat.key)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border transition-all cursor-pointer active:scale-95 ${
                          isSelected
                            ? "bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20"
                            : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-600"
                        }`}
                      >
                        <span>{cat.label}</span>
                        {isSuggested && (
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[9px] font-bold uppercase ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                            }`}
                          >
                            Next
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Student Selection List */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-indigo-500" />
                    Students to Shift ({selectedIds.length})
                  </label>
                  <button
                    type="button"
                    onClick={toggleAll}
                    className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {allSelected ? "Deselect All" : "Select All"}
                  </button>
                </div>

                {studentsInGrade.length > 5 && (
                  <div className="relative">
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Filter students in this grade..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2 pl-9 text-xs text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                )}

                <div className="max-h-[250px] overflow-y-auto custom-scrollbar rounded-2xl border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
                  {visibleStudents.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No matching students found
                    </div>
                  ) : (
                    visibleStudents.map((student) => {
                      const checked = selectedIds.includes(student.id);
                      return (
                        <label
                          key={student.id}
                          className={`flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                            checked
                              ? "bg-indigo-50/40 dark:bg-indigo-950/20"
                              : "bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                          }`}
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={checked}
                            onClick={() => toggleStudent(student.id)}
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all cursor-pointer ${
                              checked
                                ? "bg-indigo-600 border-indigo-600 text-white"
                                : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                            }`}
                          >
                            {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                          </button>

                          <img
                            src={
                              student.studentImage ||
                              "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=128"
                            }
                            alt={student.fullName}
                            className="h-8 w-8 rounded-lg object-cover shrink-0 border border-slate-200/60"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                                {student.fullName}
                              </p>
                              {student.studentId && (
                                <span className="text-[10px] font-mono font-semibold text-blue-600 dark:text-blue-400">
                                  {student.studentId}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400 truncate">
                              {student.email}
                            </p>
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>

                <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                  Uncheck any student who should stay in {currentGradeLabel}. You can also Undo immediately after shifting.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-slate-200/70 dark:border-slate-800 px-6 py-4 bg-slate-50/70 dark:bg-slate-900">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="w-full sm:w-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || selectedIds.length === 0 || !targetGradeKey}
                onClick={handleConfirmShift}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 px-6 py-2.5 text-sm font-bold text-white shadow-lg shadow-indigo-500/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Shifting...</span>
                  </>
                ) : (
                  <>
                    <ArrowRightLeft className="h-4 w-4" />
                    <span>
                      Shift {selectedIds.length} {selectedIds.length === 1 ? "Student" : "Students"} to {targetGradeLabel}
                    </span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
