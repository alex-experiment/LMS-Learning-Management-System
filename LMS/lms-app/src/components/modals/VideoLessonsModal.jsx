import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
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
  writeBatch,
} from "firebase/firestore";
import {
  Check,
  Copy,
  Edit2,
  Eye,
  KeyRound,
  Loader2,
  PlayCircle,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  Users,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { db } from "../../config/firebase";
import {
  extractYouTubeId,
  generateSingleUseCode,
  getYouTubeThumbnail,
} from "../../utils/videoUtils";
import ProtectedVideoPlayerModal from "./ProtectedVideoPlayerModal";

const GRADES = [
  "Grade 6",
  "Grade 7",
  "Grade 8",
  "Grade 9",
  "Grade 10",
  "Grade 11",
  "O/L",
  "A/L",
  "All Grades",
];

const EMPTY_FORM = {
  title: "",
  youtubeUrl: "",
  grade: "Grade 10",
  subject: "ICT",
  month: "",
  description: "",
  initialCodeCount: "10",
};

export default function VideoLessonsModal({ open, onClose, teacher }) {
  const [lessons, setLessons] = useState([]);
  const [loadingLessons, setLoadingLessons] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  // Selected lesson for managing single-use codes
  const [selectedLessonId, setSelectedLessonId] = useState(null);
  const [codes, setCodes] = useState([]);
  const [loadingCodes, setLoadingCodes] = useState(false);
  const [generatingCodes, setGeneratingCodes] = useState(false);
  const [batchCount, setBatchCount] = useState("10");
  const [codeFilter, setCodeFilter] = useState("available"); // "available" | "used" | "all"
  const [copiedCode, setCopiedCode] = useState("");
  const [previewLesson, setPreviewLesson] = useState(null);

  const teacherId = teacher?.uid || teacher?.id || "";
  const teacherName = teacher?.fullName || teacher?.name || "Teacher";

  // Load teacher's published video lessons
  useEffect(() => {
    if (!open || !teacherId) return;
    setLoadingLessons(true);
    const q = query(
      collection(db, "videoLessons"),
      where("teacherId", "==", teacherId)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            const ta = a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAt?.toMillis?.() || 0;
            return tb - ta;
          });
        setLessons(list);
        setLoadingLessons(false);
      },
      (err) => {
        console.error("Failed to fetch video lessons:", err);
        setLoadingLessons(false);
      }
    );
    return () => unsub();
  }, [open, teacherId]);

  // Load single-use codes for the selected lesson
  useEffect(() => {
    if (!open || !selectedLessonId) {
      setCodes([]);
      return;
    }
    setLoadingCodes(true);
    const unsub = onSnapshot(
      collection(db, "videoLessons", selectedLessonId, "codes"),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => {
            if (Boolean(a.used) !== Boolean(b.used)) return a.used ? 1 : -1;
            const ta = a.createdAt?.toMillis?.() || 0;
            const tb = b.createdAt?.toMillis?.() || 0;
            return tb - ta;
          });
        setCodes(list);
        setLoadingCodes(false);
      },
      (err) => {
        console.error("Failed to fetch codes:", err);
        setLoadingCodes(false);
      }
    );
    return () => unsub();
  }, [open, selectedLessonId]);

  const selectedLesson = useMemo(
    () => lessons.find((l) => l.id === selectedLessonId) || null,
    [lessons, selectedLessonId]
  );

  const previewYoutubeId = useMemo(
    () => extractYouTubeId(form.youtubeUrl),
    [form.youtubeUrl]
  );

  const filteredCodes = useMemo(() => {
    if (codeFilter === "available") return codes.filter((c) => !c.used);
    if (codeFilter === "used") return codes.filter((c) => c.used);
    return codes;
  }, [codes, codeFilter]);

  const availableCount = useMemo(
    () => codes.filter((c) => !c.used).length,
    [codes]
  );
  const usedCount = codes.length - availableCount;

  if (!open) return null;

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
  };

  const createCodesBatch = async (lessonId, count, prefix = "EZ") => {
    const qty = Math.min(50, Math.max(1, parseInt(count, 10) || 1));
    const batch = writeBatch(db);
    const generated = new Set();
    while (generated.size < qty) {
      generated.add(generateSingleUseCode(prefix));
    }
    generated.forEach((code) => {
      const ref = doc(db, "videoLessons", lessonId, "codes", code);
      batch.set(ref, {
        code,
        used: false,
        usedByUid: null,
        usedByName: null,
        usedByStudentId: null,
        usedAt: null,
        createdAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return qty;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const ytId = extractYouTubeId(form.youtubeUrl);
    if (!form.title.trim()) {
      toast.error("Please enter a lesson title.");
      return;
    }
    if (!ytId) {
      toast.error("Please paste a valid YouTube Unlisted video link.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        youtubeId: ytId,
        grade: form.grade,
        subject: form.subject.trim() || "ICT",
        month: form.month.trim(),
        description: form.description.trim(),
        teacherId,
        teacherName,
        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(doc(db, "videoLessons", editingId), payload);
        toast.success("Video lesson updated!");
        resetForm();
      } else {
        const docRef = await addDoc(collection(db, "videoLessons"), {
          ...payload,
          unlockedStudentIds: [],
          createdAt: serverTimestamp(),
        });

        const initQty = parseInt(form.initialCodeCount, 10) || 0;
        if (initQty > 0) {
          await createCodesBatch(docRef.id, initQty, "EZ");
        }

        toast.success(
          initQty > 0
            ? `Lesson published with ${initQty} single-use codes!`
            : "Lesson published!"
        );
        setSelectedLessonId(docRef.id);
        resetForm();
      }
    } catch (err) {
      console.error("Save video lesson error:", err);
      toast.error("Failed to save video lesson.");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (lesson) => {
    setEditingId(lesson.id);
    setForm({
      title: lesson.title || "",
      youtubeUrl: lesson.youtubeId
        ? `https://youtu.be/${lesson.youtubeId}`
        : "",
      grade: lesson.grade || "Grade 10",
      subject: lesson.subject || "ICT",
      month: lesson.month || "",
      description: lesson.description || "",
      initialCodeCount: "0",
    });
  };

  const handleDeleteLesson = async (lesson) => {
    if (!window.confirm(`Delete video lesson "${lesson.title}"?`)) return;
    try {
      await deleteDoc(doc(db, "videoLessons", lesson.id));
      if (selectedLessonId === lesson.id) setSelectedLessonId(null);
      if (editingId === lesson.id) resetForm();
      toast.success("Video lesson deleted.");
    } catch (err) {
      console.error("Delete lesson error:", err);
      toast.error("Failed to delete lesson.");
    }
  };

  const handleGenerateMoreCodes = async () => {
    if (!selectedLessonId) return;
    setGeneratingCodes(true);
    try {
      const qty = await createCodesBatch(selectedLessonId, batchCount, "EZ");
      toast.success(`Generated ${qty} new single-use codes!`);
    } catch (err) {
      console.error("Generate codes error:", err);
      toast.error("Failed to generate codes.");
    } finally {
      setGeneratingCodes(false);
    }
  };

  const handleDeleteCode = async (codeId) => {
    if (!selectedLessonId) return;
    try {
      await deleteDoc(doc(db, "videoLessons", selectedLessonId, "codes", codeId));
      toast.success("Code removed.");
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete code.");
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`Copied ${code}`);
      setTimeout(() => setCopiedCode(""), 1800);
    } catch {
      toast.error("Copy failed");
    }
  };

  const handleCopyAllAvailable = async () => {
    const avail = codes.filter((c) => !c.used).map((c) => c.code);
    if (avail.length === 0) {
      toast.error("No available codes to copy.");
      return;
    }
    const header = selectedLesson
      ? `EZone LMS Unlock Codes — ${selectedLesson.title} (${selectedLesson.grade})\n`
      : "";
    try {
      await navigator.clipboard.writeText(header + avail.join("\n"));
      toast.success(`Copied ${avail.length} available codes!`);
    } catch {
      toast.error("Copy failed");
    }
  };

  const handleShareWhatsApp = (code) => {
    const msg = `🎬 *EZone LMS Video Lesson*\n📚 Lesson: ${selectedLesson?.title || ""}\n🎓 Grade: ${selectedLesson?.grade || ""}\n🔑 Single-Use Unlock Code: *${code}*\n\n(මෙම Code එක එක් සිසුවෙකුට පමණක් භාවිතා කළ හැක. LMS Student Hub → Video Lessons වෙත ගොස් Code එක ඇතුළත් කරන්න.)`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-5 backdrop-blur-sm">
      <div className="relative flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl bg-white dark:bg-slate-900 shadow-2xl ring-1 ring-slate-200 dark:ring-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-blue-50 via-indigo-50/60 to-white dark:from-slate-900 dark:to-slate-900 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-md">
              <Video className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Online Video Lessons & Single-Use Codes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Publish YouTube Unlisted lessons & generate one-time unlock codes for paid students
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-5 sm:p-6 lg:grid-cols-12">
          {/* Left: Publish / Edit Lesson Form */}
          <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {editingId ? "Edit Video Lesson" : "Publish New Video Lesson"}
              </h3>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Lesson Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Grade 10 ICT — Logic Gates Lesson 01"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                YouTube Unlisted Video Link *
              </label>
              <input
                type="text"
                required
                value={form.youtubeUrl}
                onChange={(e) =>
                  setForm({ ...form, youtubeUrl: e.target.value })
                }
                placeholder="https://youtu.be/... or https://www.youtube.com/watch?v=..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
              {previewYoutubeId && (
                <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950">
                  <div className="relative aspect-video">
                    <img
                      src={getYouTubeThumbnail(previewYoutubeId)}
                      alt="YouTube thumbnail preview"
                      className="h-full w-full object-cover opacity-90"
                    />
                    <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                      Valid YouTube ID: {previewYoutubeId}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Grade
                </label>
                <select
                  value={form.grade}
                  onChange={(e) => setForm({ ...form, grade: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Subject
                </label>
                <input
                  type="text"
                  value={form.subject}
                  onChange={(e) =>
                    setForm({ ...form, subject: e.target.value })
                  }
                  placeholder="e.g. ICT"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Month / Unit (Optional)
                </label>
                <input
                  type="text"
                  value={form.month}
                  onChange={(e) => setForm({ ...form, month: e.target.value })}
                  placeholder="e.g. January / Unit 03"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm outline-none focus:border-blue-500"
                />
              </div>

              {!editingId && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Initial Single-Use Codes
                  </label>
                  <select
                    value={form.initialCodeCount}
                    onChange={(e) =>
                      setForm({ ...form, initialCodeCount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm outline-none focus:border-blue-500"
                  >
                    <option value="5">Generate 5 codes</option>
                    <option value="10">Generate 10 codes</option>
                    <option value="20">Generate 20 codes</option>
                    <option value="30">Generate 30 codes</option>
                    <option value="50">Generate 50 codes</option>
                    <option value="0">Generate later</option>
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Short Note / Description (Optional)
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Lesson notes, homework reminder, etc."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-sm outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 py-3 text-sm font-bold text-white shadow-md transition hover:from-blue-700 hover:to-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editingId ? "Update Video Lesson" : "Publish Video Lesson"}
            </button>
          </form>

          {/* Right: Published Lessons & Single-Use Codes Panel */}
          <div className="flex flex-col gap-4 lg:col-span-7">
            {/* Lessons List */}
            <div>
              <h3 className="mb-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Your Published Video Lessons ({lessons.length})
              </h3>

              {loadingLessons ? (
                <div className="flex justify-center py-10 text-slate-400">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ) : lessons.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-6 text-center">
                  <PlayCircle className="mx-auto h-9 w-9 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    No video lessons published yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Paste a YouTube Unlisted link on the left to publish your first protected lesson.
                  </p>
                </div>
              ) : (
                <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1 custom-scrollbar">
                  {lessons.map((l) => {
                    const isSelected = selectedLessonId === l.id;
                    const unlockedCount = Array.isArray(l.unlockedStudentIds)
                      ? l.unlockedStudentIds.length
                      : 0;
                    return (
                      <div
                        key={l.id}
                        className={`flex flex-col gap-2.5 rounded-2xl border p-3 transition sm:flex-row sm:items-center ${
                          isSelected
                            ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 ring-2 ring-blue-500/20"
                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 hover:border-slate-300"
                        }`}
                      >
                        <img
                          src={getYouTubeThumbnail(l.youtubeId)}
                          alt={l.title}
                          className="h-16 w-full shrink-0 rounded-xl object-cover sm:w-28"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                              {l.grade}
                            </span>
                            {l.subject && (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                                {l.subject}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                              <Users className="h-3 w-3" /> {unlockedCount} unlocked
                            </span>
                          </div>
                          <h4 className="mt-1 truncate text-sm font-bold text-slate-900 dark:text-white">
                            {l.title}
                          </h4>
                          {l.month && (
                            <p className="text-[11px] text-slate-500">{l.month}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setSelectedLessonId(l.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                              isSelected
                                ? "bg-blue-600 text-white"
                                : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                            }`}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            Codes
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewLesson(l)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                            title="Preview in protected player"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEdit(l)}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 cursor-pointer"
                            title="Edit lesson"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteLesson(l)}
                            className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
                            title="Delete lesson"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Single-Use Voucher Codes Manager */}
            <div className="flex-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4">
              {!selectedLesson ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <KeyRound className="h-8 w-8 text-amber-500/80" />
                  <p className="mt-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                    Select a lesson &rarr; click &ldquo;Codes&rdquo;
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Generate single-use voucher codes, share via WhatsApp, and track which student used each code.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                        🔑 Codes: {selectedLesson.title}
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        {availableCount} available • {usedCount} used (Single-use per student)
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={batchCount}
                        onChange={(e) => setBatchCount(e.target.value)}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs font-semibold"
                      >
                        <option value="1">+1 code</option>
                        <option value="5">+5 codes</option>
                        <option value="10">+10 codes</option>
                        <option value="20">+20 codes</option>
                        <option value="50">+50 codes</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleGenerateMoreCodes}
                        disabled={generatingCodes}
                        className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-amber-500 to-orange-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:from-amber-600 hover:to-orange-700 disabled:opacity-60 cursor-pointer"
                      >
                        {generatingCodes ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        Generate
                      </button>
                    </div>
                  </div>

                  {/* Filter + Copy All */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex gap-1 rounded-xl bg-white dark:bg-slate-900 p-1 ring-1 ring-slate-200 dark:ring-slate-800">
                      {[
                        { id: "available", label: `Available (${availableCount})` },
                        { id: "used", label: `Used (${usedCount})` },
                        { id: "all", label: `All (${codes.length})` },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setCodeFilter(tab.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            codeFilter === tab.id
                              ? "bg-blue-600 text-white"
                              : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {availableCount > 0 && (
                      <button
                        type="button"
                        onClick={handleCopyAllAvailable}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        Copy All Available
                      </button>
                    )}
                  </div>

                  {/* Codes Table / Grid */}
                  {loadingCodes ? (
                    <div className="flex justify-center py-6 text-slate-400">
                      <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                  ) : filteredCodes.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No codes in this view. Click &ldquo;Generate&rdquo; to create single-use codes.
                    </p>
                  ) : (
                    <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1 custom-scrollbar">
                      {filteredCodes.map((c) => (
                        <div
                          key={c.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                            c.used
                              ? "border-slate-200/70 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/50 opacity-80"
                              : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <code className="font-mono text-xs font-extrabold tracking-wider text-slate-900 dark:text-white">
                              {c.code}
                            </code>
                            {c.used ? (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                Used by {c.usedByName || "Student"}
                                {c.usedByStudentId ? ` (${c.usedByStudentId})` : ""}
                              </span>
                            ) : (
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                                Unused
                              </span>
                            )}
                          </div>

                          {!c.used && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopyCode(c.code)}
                                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                                title="Copy code"
                              >
                                {copiedCode === c.code ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                Copy
                              </button>
                              <button
                                type="button"
                                onClick={() => handleShareWhatsApp(c.code)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                title="Send via WhatsApp"
                              >
                                <Share2 className="h-3 w-3" />
                                WhatsApp
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCode(c.id)}
                                className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                title="Delete code"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Teacher Preview Player */}
      <ProtectedVideoPlayerModal
        open={Boolean(previewLesson)}
        lesson={previewLesson}
        studentName={`${teacherName} (Preview)`}
        studentId="TEACHER"
        onClose={() => setPreviewLesson(null)}
      />
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : null;
}
