// src/components/ManageResourceFolders.jsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  collection,
  query,
  where,
  getDocs,
  deleteDoc,
  doc,
  getDoc,
} from "firebase/firestore";
import { db, auth } from "../../config/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Edit2,
  Trash2,
  BookOpen,
  Award,
  FileText,
  Download,
  Zap,
  Target,
  ExternalLink,
  Loader2,
  FolderPlus,
  Search,
  Calendar,
  Files,
  RefreshCw,
  AlertTriangle,
  User,
} from "lucide-react";
import AddResourceFolderModal from "../../components/modals/AddResourceFolderModal";

const iconMap = {
  BookOpen,
  Award,
  FileText,
  Download,
  Zap,
  Target,
};

const categoryFilters = [
  "All",
  "Past Papers",
  "Marking Schemes",
  "Model Papers",
  "Notes",
  "Revision",
  "Quick Guides",
];

const ManageResourceFolders = () => {
  const [teacher, setTeacher] = useState(null);
  const [allFolders, setAllFolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [folderToDelete, setFolderToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [scopeTab, setScopeTab] = useState("mine"); // "mine" | "all"
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const navigate = useNavigate();

  // Fetch teacher profile (supports doc ID == uid OR email match)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const docRef = doc(db, "teachers", user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setTeacher({ uid: user.uid, docId: docSnap.id, ...docSnap.data() });
          } else {
            const q = query(
              collection(db, "teachers"),
              where("email", "==", user.email)
            );
            const qSnap = await getDocs(q);
            if (!qSnap.empty) {
              const first = qSnap.docs[0];
              setTeacher({ uid: user.uid, docId: first.id, ...first.data() });
            } else {
              toast.error("Teacher profile not found");
              navigate("/login");
            }
          }
        } catch (err) {
          console.error("Error loading teacher profile:", err);
          toast.error("Failed to load profile");
          navigate("/login");
        }
      } else {
        navigate("/login");
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  const isOwnedByTeacher = (folder, teacherObj) => {
    if (!teacherObj) return false;
    if (!folder.teacherId) return true; // Legacy published folders without teacherId
    return (
      folder.teacherId === teacherObj.uid ||
      folder.teacherId === teacherObj.docId ||
      (teacherObj.fullName &&
        folder.teacherName?.toLowerCase() === teacherObj.fullName.toLowerCase())
    );
  };

  // Fetch all published resource folders so nothing is ever hidden
  const fetchFolders = async (teacherObj = teacher) => {
    if (!teacherObj?.uid) return;

    setLoading(true);
    try {
      const snapshot = await getDocs(collection(db, "resourceFolders"));
      const fetchedFolders = snapshot.docs
        .map((d) => ({
          id: d.id,
          ...d.data(),
        }))
        .sort((a, b) => {
          const aTime =
            a.updatedAt?.toMillis?.() ||
            a.createdAt?.toMillis?.() ||
            0;
          const bTime =
            b.updatedAt?.toMillis?.() ||
            b.createdAt?.toMillis?.() ||
            0;
          return bTime - aTime;
        });

      setAllFolders(fetchedFolders);

      // If teacher has no folders under "mine" but published folders exist, switch to "all" automatically
      const mineCount = fetchedFolders.filter((f) =>
        isOwnedByTeacher(f, teacherObj)
      ).length;
      if (mineCount === 0 && fetchedFolders.length > 0) {
        setScopeTab("all");
      }
    } catch (error) {
      console.error("Error fetching folders:", error);
      toast.error("Failed to load resource folders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (teacher?.uid) {
      fetchFolders(teacher);
    }
  }, [teacher]);

  const myFolders = useMemo(
    () => allFolders.filter((f) => isOwnedByTeacher(f, teacher)),
    [allFolders, teacher]
  );

  const displayedFolders = useMemo(() => {
    const source = scopeTab === "mine" ? myFolders : allFolders;
    return source.filter((folder) => {
      const matchesCategory =
        selectedCategory === "All" || folder.category === selectedCategory;
      if (!matchesCategory) return false;

      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        folder.name?.toLowerCase().includes(q) ||
        folder.description?.toLowerCase().includes(q) ||
        folder.category?.toLowerCase().includes(q) ||
        folder.teacherName?.toLowerCase().includes(q)
      );
    });
  }, [scopeTab, myFolders, allFolders, selectedCategory, searchQuery]);

  const confirmDelete = async () => {
    if (!folderToDelete) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, "resourceFolders", folderToDelete.id));
      setAllFolders((prev) => prev.filter((f) => f.id !== folderToDelete.id));
      toast.success(`"${folderToDelete.name}" deleted successfully`);
      setFolderToDelete(null);
    } catch (error) {
      console.error("Error deleting folder:", error);
      toast.error("Failed to delete resource folder");
    } finally {
      setDeleting(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingFolder(null);
    setIsAddModalOpen(true);
  };

  const handleEdit = (folder) => {
    setEditingFolder(folder);
    setIsAddModalOpen(true);
  };

  const handleModalClose = () => {
    setIsAddModalOpen(false);
    setEditingFolder(null);
    fetchFolders(teacher);
  };

  const getIcon = (iconName) => iconMap[iconName] || BookOpen;

  if (!teacher) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300 rounded-2xl bg-white dark:bg-slate-900 px-5 py-4 shadow-lg border border-slate-200/70 dark:border-slate-800">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          <p className="text-sm font-semibold">Loading teacher profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-14">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-xl">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Back to Dashboard"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                Resource Folders
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                View, create, edit, and delete published study folders
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => fetchFolders(teacher)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer disabled:opacity-50"
              title="Refresh resource folders"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleOpenAdd}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white px-4 py-2.5 text-sm font-bold shadow-md shadow-indigo-500/20 active:scale-95 transition cursor-pointer"
            >
              <FolderPlus className="h-4 w-4" />
              <span>Add New Folder</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-7 space-y-6">
        {/* Controls Bar: Scope Tabs + Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Scope Switcher */}
          <div className="inline-flex items-center rounded-2xl bg-white dark:bg-slate-900 p-1 border border-slate-200/80 dark:border-slate-800 shadow-2xs self-start">
            <button
              type="button"
              onClick={() => setScopeTab("mine")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                scopeTab === "mine"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-indigo-600"
              }`}
            >
              <span>My Folders</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  scopeTab === "mine"
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                }`}
              >
                {myFolders.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setScopeTab("all")}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
                scopeTab === "all"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-indigo-600"
              }`}
            >
              <span>All Published</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  scopeTab === "all"
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                }`}
              >
                {allFolders.length}
              </span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-80">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search folders by title or category..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2.5 pl-10 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition"
            />
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {categoryFilters.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-bold border transition cursor-pointer active:scale-95 ${
                  active
                    ? "bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600 shadow-xs"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-600"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Folder Grid / States */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
            <p className="text-sm font-semibold">Loading published resource folders...</p>
          </div>
        ) : displayedFolders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-16 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-500">
              <BookOpen className="h-8 w-8" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-white">
              No resource folders found
            </h3>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {searchQuery || selectedCategory !== "All"
                ? "Try clearing your search or selecting a different category."
                : scopeTab === "mine" && allFolders.length > 0
                  ? 'You haven’t published any folders under your account yet. Switch to "All Published" to see existing resources or create a new one.'
                  : 'Click "Add New Folder" to publish your first resource folder for students.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {scopeTab === "mine" && allFolders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setScopeTab("all")}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  View All Published ({allFolders.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleOpenAdd}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:from-indigo-500 hover:to-blue-500 transition cursor-pointer"
              >
                <FolderPlus className="h-4 w-4" />
                Add New Folder
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {displayedFolders.map((folder) => {
                const IconComponent = getIcon(folder.iconName);
                const accent = folder.accent || "from-blue-600 to-indigo-600";
                return (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    key={folder.id}
                    className="flex flex-col overflow-hidden rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:shadow-lg transition-all duration-200"
                  >
                    {/* Top Gradient Accent Bar */}
                    <div className={`h-2 w-full bg-gradient-to-r ${accent}`} />

                    {/* Card Body */}
                    <div className="p-5 flex-1 flex flex-col">
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-sm`}
                        >
                          <IconComponent className="h-6 w-6" />
                        </div>
                        <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                          {folder.category || "General"}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-extrabold text-slate-900 dark:text-white leading-snug line-clamp-2">
                        {folder.name}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-3 leading-relaxed flex-1">
                        {folder.description}
                      </p>

                      {/* Meta Info */}
                      <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Files className="h-3.5 w-3.5 text-indigo-500" />
                          {folder.files || 0} files
                        </span>
                        {folder.updated && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {folder.updated}
                          </span>
                        )}
                      </div>

                      {folder.teacherName && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                          <User className="h-3 w-3" />
                          Published by {folder.teacherName}
                        </p>
                      )}
                    </div>

                    {/* Always-Visible Action Footer (Open, Edit, Delete) */}
                    <div className="border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-4 py-3 flex items-center justify-between gap-2">
                      <a
                        href={folder.driveLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-blue-400 hover:text-blue-600 transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Open</span>
                      </a>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(folder)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 px-3 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-600 hover:text-white transition cursor-pointer active:scale-95"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setFolderToDelete(folder)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-red-50 dark:bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-600 hover:text-white transition cursor-pointer active:scale-95"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </main>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {folderToDelete && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
            onClick={() => !deleting && setFolderToDelete(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Delete Resource Folder
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    This action cannot be undone
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Are you sure you want to permanently delete{" "}
                <span className="font-bold text-slate-900 dark:text-white">
                  "{folderToDelete.name}"
                </span>
                ? Students will no longer see it on the Downloads page.
              </p>

              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setFolderToDelete(null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={confirmDelete}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-bold text-white shadow-md shadow-red-500/20 transition cursor-pointer disabled:opacity-60"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Delete Folder</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add / Edit Modal */}
      <AddResourceFolderModal
        isOpen={isAddModalOpen}
        onClose={handleModalClose}
        teacher={teacher}
        initialData={editingFolder}
      />
    </div>
  );
};

export default ManageResourceFolders;
