import React, { useEffect, useRef, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import {
  BookOpen,
  Clock,
  Edit2,
  Image as ImageIcon,
  Loader2,
  Phone,
  Plus,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { db } from "../../config/firebase";
import { DEFAULT_COURSES } from "../../config/defaultCourses";

const CATEGORIES = [
  "ICT",
  "Productivity",
  "Design",
  "Media",
  "Web",
  "Content",
  "Programming",
  "Languages",
  "Other",
];

const LEVELS = [
  "Beginner",
  "Beginner → Intermediate",
  "Intermediate",
  "Advanced",
  "All Levels",
];

const EMPTY_FORM = {
  title: "",
  instructor: "",
  category: "ICT",
  badge: "Popular",
  duration: "6 weeks",
  level: "Beginner",
  students: "50",
  rating: "4.9",
  ratingCount: "20",
  contactNumber: "0740172552",
  image: "",
};

function compressImageToDataUrl(file, maxWidth = 800, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

export default function ManageCoursesModal({ open, onClose }) {
  const [courses, setCourses] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageMode, setImageMode] = useState("upload"); // "upload" | "url"
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setLoadingList(true);
    const unsub = onSnapshot(
      collection(db, "courses"),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => {
          const ta = a.createdAt?.toMillis?.() || 0;
          const tb = b.createdAt?.toMillis?.() || 0;
          return tb - ta;
        });
        setCourses(list);
        setLoadingList(false);
      },
      (err) => {
        console.error("Failed to load courses:", err);
        setLoadingList(false);
      }
    );
    return () => unsub();
  }, [open]);

  if (!open) return null;

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setEditingId(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WebP).");
      return;
    }
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, image: dataUrl }));
      toast.success("Cover image ready!");
    } catch (err) {
      console.error(err);
      toast.error("Could not process that image.");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.instructor.trim()) {
      toast.error("Course Title and Instructor are required.");
      return;
    }

    setSaving(true);
    const parsedRating = Math.min(5, Math.max(1, Number(form.rating) || 4.8));
    const payload = {
      title: form.title.trim(),
      instructor: form.instructor.trim(),
      category: form.category.trim() || "ICT",
      badge: form.badge.trim(),
      duration: form.duration.trim() || "6 weeks",
      level: form.level.trim() || "Beginner",
      students: Math.max(0, parseInt(form.students, 10) || 0),
      rating: parsedRating,
      ratingCount: Math.max(0, parseInt(form.ratingCount, 10) || 0),
      contactNumber: form.contactNumber.trim() || "0740172552",
      image:
        form.image.trim() ||
        "https://img.freepik.com/free-photo/computer-program-coding-screen_53876-138060.jpg",
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, "courses", editingId), payload);
        toast.success("Course updated!");
      } else {
        await addDoc(collection(db, "courses"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        toast.success("New course published to Landing Page!");
      }
      resetForm();
    } catch (err) {
      console.error("Save course error:", err);
      toast.error("Failed to save course. Please check permissions.");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (course) => {
    setEditingId(course.id);
    setForm({
      title: course.title || "",
      instructor: course.instructor || "",
      category: course.category || "ICT",
      badge: course.badge || "",
      duration: course.duration || "6 weeks",
      level: course.level || "Beginner",
      students: String(course.students ?? 0),
      rating: String(course.rating ?? 4.8),
      ratingCount: String(course.ratingCount ?? 0),
      contactNumber: course.contactNumber || "0740172552",
      image: course.image || "",
    });
    if (course.image && course.image.startsWith("http")) {
      setImageMode("url");
    } else {
      setImageMode("upload");
    }
  };

  const handleDelete = async (course) => {
    if (!window.confirm(`Delete "${course.title}" from the Landing Page?`)) {
      return;
    }
    try {
      await deleteDoc(doc(db, "courses", course.id));
      if (editingId === course.id) resetForm();
      toast.success("Course deleted.");
    } catch (err) {
      console.error("Delete course error:", err);
      toast.error("Failed to delete course.");
    }
  };

  const handleImportDefaults = async () => {
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      DEFAULT_COURSES.forEach((c) => {
        const ref = doc(collection(db, "courses"));
        batch.set(ref, {
          title: c.title,
          instructor: c.instructor,
          category: c.category,
          badge: c.badge,
          duration: c.duration,
          level: c.level,
          students: c.students,
          rating: c.rating,
          ratingCount: c.ratingCount,
          contactNumber: c.contactNumber || "0740172552",
          image: c.image,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
      toast.success("Default 5 courses imported! You can now edit or delete them.");
    } catch (err) {
      console.error("Seed courses error:", err);
      toast.error("Failed to import default courses.");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-6 backdrop-blur-sm">
      <div className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-amber-50 via-orange-50/60 to-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Manage Landing Page Courses
              </h2>
              <p className="text-xs text-slate-500">
                Add, edit, or remove courses displayed in &ldquo;අපගේ පාඨමාලාවන්&rdquo;
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
          {/* Left: Form */}
          <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                {editingId ? "Edit Course" : "Add New Course"}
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                Course Title *
              </label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Graphic Design Course (Photoshop & Figma)"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Instructor *
                </label>
                <input
                  type="text"
                  required
                  value={form.instructor}
                  onChange={(e) =>
                    setForm({ ...form, instructor: e.target.value })
                  }
                  placeholder="e.g. Chamindu Madushan"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Duration
                </label>
                <input
                  type="text"
                  value={form.duration}
                  onChange={(e) =>
                    setForm({ ...form, duration: e.target.value })
                  }
                  placeholder="e.g. 8 weeks"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Category
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Badge (Optional)
                </label>
                <input
                  type="text"
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  placeholder="Popular / New / Hands-On"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Level
                </label>
                <select
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs text-slate-900 outline-none focus:border-amber-500"
                >
                  {LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      {lv}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Students
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.students}
                  onChange={(e) =>
                    setForm({ ...form, students: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Rating (1-5)
                </label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  step="0.1"
                  value={form.rating}
                  onChange={(e) => setForm({ ...form, rating: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-sm text-slate-900 outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">
                WhatsApp Contact Number
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
                <input
                  type="tel"
                  value={form.contactNumber}
                  onChange={(e) =>
                    setForm({ ...form, contactNumber: e.target.value })
                  }
                  placeholder="e.g. 0740172552 or +94740172552"
                  className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                &ldquo;Enroll Now&rdquo; button eka click karama WhatsApp message eka me number ekata yanawa.
              </p>
            </div>

            {/* Cover Image */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Course Cover Image
                </span>
                <div className="flex gap-1 rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                  <button
                    type="button"
                    onClick={() => setImageMode("upload")}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      imageMode === "upload"
                        ? "bg-amber-500 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageMode("url")}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer ${
                      imageMode === "url"
                        ? "bg-amber-500 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Image URL
                  </button>
                </div>
              </div>

              {imageMode === "upload" ? (
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white px-4 py-4 text-center transition hover:border-amber-400 hover:bg-amber-50/30">
                  <UploadCloud className="h-6 w-6 text-amber-500" />
                  <span className="mt-1 text-xs font-semibold text-slate-700">
                    Click to select cover photo
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Auto-compressed for fast loading
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              ) : (
                <input
                  type="url"
                  value={form.image}
                  onChange={(e) => setForm({ ...form, image: e.target.value })}
                  placeholder="https://example.com/course-cover.jpg"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-amber-500"
                />
              )}

              {form.image && (
                <div className="relative overflow-hidden rounded-xl border border-slate-200">
                  <img
                    src={form.image}
                    alt="Preview"
                    className="h-28 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, image: "" })}
                    className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1 text-white hover:bg-red-600 cursor-pointer"
                    title="Remove image"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 py-3 text-sm font-bold text-white shadow-md transition hover:from-amber-600 hover:to-orange-700 disabled:opacity-60 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {editingId ? "Update Course" : "Publish Course"}
            </button>
          </form>

          {/* Right: Live Published Courses */}
          <div className="flex flex-col lg:col-span-7">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Published Courses ({courses.length})
              </h3>
              {courses.length === 0 && !loadingList && (
                <button
                  type="button"
                  onClick={handleImportDefaults}
                  disabled={seeding}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 ring-1 ring-blue-200 transition hover:bg-blue-100 disabled:opacity-50 cursor-pointer"
                >
                  {seeding ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Import Default 5 Courses
                </button>
              )}
            </div>

            {loadingList ? (
              <div className="flex flex-1 items-center justify-center py-16 text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin" />
              </div>
            ) : courses.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                <ImageIcon className="h-10 w-10 text-slate-300" />
                <p className="mt-3 text-sm font-semibold text-slate-700">
                  No custom courses in database yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Landing page is currently showing the 5 default courses. Add a
                  new course on the left, or click &ldquo;Import Default 5
                  Courses&rdquo; to edit them here.
                </p>
              </div>
            ) : (
              <div className="space-y-3 overflow-y-auto pr-1">
                {courses.map((c) => (
                  <div
                    key={c.id}
                    className={`flex flex-col gap-3 rounded-2xl border p-3 transition sm:flex-row sm:items-center ${
                      editingId === c.id
                        ? "border-amber-400 bg-amber-50/40 ring-2 ring-amber-200"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <img
                      src={c.image}
                      alt={c.title}
                      className="h-20 w-full shrink-0 rounded-xl object-cover sm:w-28"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          {c.category}
                        </span>
                        {c.badge && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            {c.badge}
                          </span>
                        )}
                      </div>
                      <h4 className="mt-1 truncate text-sm font-bold text-slate-900">
                        {c.title}
                      </h4>
                      <p className="text-xs text-slate-500">By {c.instructor}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3 text-blue-600" />
                          {c.duration}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3 text-blue-600" />
                          {c.students || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                          {Number(c.rating || 4.8).toFixed(1)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <Phone className="h-3 w-3" />
                          {c.contactNumber || "0740172552"}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5 sm:flex-col">
                      <button
                        type="button"
                        onClick={() => handleEdit(c)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 sm:w-full cursor-pointer"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 sm:w-full cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
