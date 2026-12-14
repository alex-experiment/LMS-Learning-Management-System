// src/components/AddResourceFolderModal.jsx
import React, { useState, useEffect, useMemo } from "react";
import { addDoc, collection, serverTimestamp, updateDoc, doc } from "firebase/firestore";
import { db } from "../../config/firebase";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Upload,
  Calendar,
  Link2,
  BookOpen,
  Award,
  FileText,
  Download,
  Zap,
  Target,
  Check,
  ExternalLink,
  FolderPlus,
  Sparkles,
  Files,
  Loader2,
  CheckCircle2,
} from "lucide-react";

const iconOptions = [
  { name: "BookOpen", component: BookOpen, label: "Book" },
  { name: "Award", component: Award, label: "Award" },
  { name: "FileText", component: FileText, label: "Notes" },
  { name: "Download", component: Download, label: "Files" },
  { name: "Zap", component: Zap, label: "Quick" },
  { name: "Target", component: Target, label: "Exam" },
];

const accentOptions = [
  {
    value: "from-blue-600 to-indigo-600",
    label: "Ocean Blue",
    swatch: "bg-gradient-to-br from-blue-600 to-indigo-600",
  },
  {
    value: "from-indigo-500 to-violet-600",
    label: "Royal Indigo",
    swatch: "bg-gradient-to-br from-indigo-500 to-violet-600",
  },
  {
    value: "from-emerald-500 to-teal-600",
    label: "Emerald",
    swatch: "bg-gradient-to-br from-emerald-500 to-teal-600",
  },
  {
    value: "from-amber-500 to-orange-600",
    label: "Sunset Amber",
    swatch: "bg-gradient-to-br from-amber-500 to-orange-600",
  },
  {
    value: "from-rose-500 to-pink-600",
    label: "Coral Rose",
    swatch: "bg-gradient-to-br from-rose-500 to-pink-600",
  },
  {
    value: "from-purple-600 to-fuchsia-600",
    label: "Vivid Purple",
    swatch: "bg-gradient-to-br from-purple-600 to-fuchsia-600",
  },
];

const categories = [
  "Past Papers",
  "Marking Schemes",
  "Model Papers",
  "Notes",
  "Revision",
  "Quick Guides",
];

const getDefaultUpdatedDate = () =>
  new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

const detectLinkSource = (url) => {
  if (!url) return null;
  const trimmed = url.trim();
  if (!/^https?:\/\/.+/i.test(trimmed)) return { valid: false, label: "Enter a valid https:// link" };
  const lower = trimmed.toLowerCase();
  if (lower.includes("drive.google.com") || lower.includes("docs.google.com")) {
    return { valid: true, label: "Google Drive Ready" };
  }
  if (lower.includes("dropbox.com")) {
    return { valid: true, label: "Dropbox Ready" };
  }
  if (lower.includes("onedrive.live.com") || lower.includes("sharepoint.com")) {
    return { valid: true, label: "OneDrive Ready" };
  }
  if (lower.includes("youtube.com") || lower.includes("youtu.be")) {
    return { valid: true, label: "YouTube Resource" };
  }
  return { valid: true, label: "Valid Resource Link" };
};

const AddResourceFolderModal = ({ isOpen, onClose, teacher, initialData }) => {
  const [formData, setFormData] = useState({
    name: initialData?.name || "",
    description: initialData?.description || "",
    category: initialData?.category || "Past Papers",
    filesCount: initialData?.files ?? "",
    updated: initialData?.updated || getDefaultUpdatedDate(),
    driveLink: initialData?.driveLink || "",
    accent: initialData?.accent || "from-blue-600 to-indigo-600",
    iconName: initialData?.iconName || "BookOpen",
  });

  const [loading, setLoading] = useState(false);

  // Sync form state whenever modal opens or initialData changes
  useEffect(() => {
    if (!isOpen) return;
    if (initialData) {
      setFormData({
        name: initialData.name || "",
        description: initialData.description || "",
        category: initialData.category || "Past Papers",
        filesCount: initialData.files ?? "",
        updated: initialData.updated || getDefaultUpdatedDate(),
        driveLink: initialData.driveLink || "",
        accent: initialData.accent || "from-blue-600 to-indigo-600",
        iconName: initialData.iconName || "BookOpen",
      });
    } else {
      setFormData({
        name: "",
        description: "",
        category: "Past Papers",
        filesCount: "",
        updated: getDefaultUpdatedDate(),
        driveLink: "",
        accent: "from-blue-600 to-indigo-600",
        iconName: "BookOpen",
      });
    }
  }, [initialData, isOpen]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !loading) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, loading, onClose]);

  const linkStatus = useMemo(() => detectLinkSource(formData.driveLink), [formData.driveLink]);

  const SelectedIconComponent = useMemo(() => {
    return iconOptions.find((i) => i.name === formData.iconName)?.component || BookOpen;
  }, [formData.iconName]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.description.trim() || !formData.driveLink.trim()) {
      toast.error("Please fill all required fields");
      return;
    }

    if (linkStatus && !linkStatus.valid) {
      toast.error("Please enter a valid resource URL starting with https://");
      return;
    }

    setLoading(true);

    try {
      const folderData = {
        name: formData.name.trim(),
        description: formData.description.trim(),
        category: formData.category,
        files: parseInt(formData.filesCount, 10) || 0,
        updated: formData.updated.trim() || getDefaultUpdatedDate(),
        driveLink: formData.driveLink.trim(),
        accent: formData.accent,
        iconName: formData.iconName,
        teacherId: teacher.uid,
        teacherName: teacher.fullName || teacher.name || "Teacher",
        updatedAt: serverTimestamp(),
      };

      if (initialData) {
        await updateDoc(doc(db, "resourceFolders", initialData.id), folderData);
        toast.success("Resource folder updated successfully!");
      } else {
        await addDoc(collection(db, "resourceFolders"), {
          ...folderData,
          createdAt: serverTimestamp(),
        });
        toast.success("Resource folder published successfully!");
      }

      onClose();
    } catch (error) {
      console.error(error);
      toast.error("Failed to save resource folder. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-3 sm:p-5 overflow-y-auto"
          onClick={() => !loading && onClose()}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 border-b border-slate-200/70 dark:border-slate-800 px-6 py-4 bg-slate-50/80 dark:bg-slate-900">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${formData.accent} text-white shadow-md`}
                >
                  <FolderPlus className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                    {initialData ? "Edit Resource Folder" : "Create Resource Folder"}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {initialData
                      ? "Update folder details, link, and appearance"
                      : "Organize and share study folders with your students"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form Body — 2 Column Studio Layout */}
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 overflow-y-auto custom-scrollbar flex-1">
                {/* Left Column: Inputs */}
                <div className="lg:col-span-7 space-y-5">
                  {/* Folder Title */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Folder Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      placeholder="e.g. 2026 A/L ICT Past Papers & Marking Schemes"
                      className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                    />
                  </div>

                  {/* Category Pills */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Category
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {categories.map((cat) => {
                        const active = formData.category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, category: cat }))}
                            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                              active
                                ? `bg-gradient-to-r ${formData.accent} text-white shadow-sm`
                                : "bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                            }`}
                          >
                            {cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Description */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Description <span className="text-red-500">*</span>
                      </label>
                      <span className="text-[11px] font-medium text-slate-400">
                        {formData.description.length} chars
                      </span>
                    </div>
                    <textarea
                      name="description"
                      value={formData.description}
                      onChange={handleChange}
                      required
                      rows={3}
                      placeholder="Briefly describe what students will find inside this folder..."
                      className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-4 py-3 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none resize-none transition"
                    />
                  </div>

                  {/* Resource / Google Drive Link (Full Width, Prominent) */}
                  <div className="space-y-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Link2 className="h-3.5 w-3.5 text-blue-500" />
                        Resource / Google Drive Link <span className="text-red-500">*</span>
                      </label>
                      {linkStatus && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            linkStatus.valid
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300"
                          }`}
                        >
                          {linkStatus.valid && <CheckCircle2 className="h-3 w-3" />}
                          {linkStatus.label}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        name="driveLink"
                        value={formData.driveLink}
                        onChange={handleChange}
                        required
                        placeholder="https://drive.google.com/drive/folders/..."
                        className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                      />
                      {linkStatus?.valid && (
                        <a
                          href={formData.driveLink.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Test resource link in new tab"
                          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 px-3 text-xs font-bold text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Test</span>
                        </a>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Supports Google Drive, OneDrive, Dropbox, or any public PDF / study folder link.
                    </p>
                  </div>

                  {/* Files Count & Updated Date */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Files className="h-3.5 w-3.5 text-slate-400" />
                        Number of Files
                      </label>
                      <input
                        type="number"
                        min="0"
                        name="filesCount"
                        value={formData.filesCount}
                        onChange={handleChange}
                        placeholder="e.g. 24"
                        className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        Last Updated
                      </label>
                      <input
                        type="text"
                        name="updated"
                        value={formData.updated}
                        onChange={handleChange}
                        placeholder="e.g. November 2026"
                        className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/60 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none transition"
                      />
                    </div>
                  </div>
                </div>

                {/* Right Column: Live Student Card Preview + Style Studio */}
                <div className="lg:col-span-5 flex flex-col gap-5">
                  {/* Live Card Preview */}
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        <Sparkles className="h-3.5 w-3.5 text-blue-500" />
                        Student Card Preview
                      </span>
                      <span className="rounded-full bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                        Live
                      </span>
                    </div>

                    {/* Preview Card */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-md">
                      <div className={`h-2 w-full bg-gradient-to-r ${formData.accent}`} />
                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div
                            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${formData.accent} text-white shadow-sm`}
                          >
                            <SelectedIconComponent className="h-5 w-5" />
                          </div>
                          <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                            {formData.category}
                          </span>
                        </div>

                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
                            {formData.name.trim() || "Your Resource Folder Title"}
                          </h4>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {formData.description.trim() ||
                              "A short description of the papers, notes, or study files included in this folder."}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Files className="h-3.5 w-3.5" />
                            {parseInt(formData.filesCount, 10) || 0} files
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" />
                            {formData.updated || getDefaultUpdatedDate()}
                          </span>
                        </div>

                        <div
                          className={`flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r ${formData.accent} py-2 text-xs font-bold text-white opacity-95`}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open Folder
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Icon Picker */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Folder Icon
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {iconOptions.map((icon) => {
                        const IconComponent = icon.component;
                        const isSelected = formData.iconName === icon.name;
                        return (
                          <button
                            key={icon.name}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({ ...prev, iconName: icon.name }))
                            }
                            className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                              isSelected
                                ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300 shadow-xs"
                                : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                            }`}
                          >
                            <IconComponent className="h-4 w-4 shrink-0" />
                            <span>{icon.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Theme Color Swatches */}
                  <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      Card Theme Color
                    </label>
                    <div className="flex flex-wrap items-center gap-2.5">
                      {accentOptions.map((option) => {
                        const isSelected = formData.accent === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({ ...prev, accent: option.value }))
                            }
                            title={option.label}
                            className={`relative flex h-9 w-9 items-center justify-center rounded-xl ${option.swatch} text-white shadow-sm transition-transform hover:scale-110 active:scale-95 cursor-pointer ${
                              isSelected
                                ? "ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-slate-900 scale-105"
                                : "opacity-85 hover:opacity-100"
                            }`}
                          >
                            {isSelected && <Check className="h-4 w-4 stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Sticky Footer Action Buttons */}
              <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-3 border-t border-slate-200/70 dark:border-slate-800 px-6 py-4 bg-slate-50/70 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={loading}
                  className="w-full sm:w-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${formData.accent} px-6 py-2.5 text-sm font-bold text-white shadow-lg hover:brightness-110 active:scale-[0.98] transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>{initialData ? "Update Resource Folder" : "Publish Resource Folder"}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default AddResourceFolderModal;
