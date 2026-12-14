import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { auth, db } from "../../config/firebase";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
  limit,
  startAfter,
  getCountFromServer,
  updateDoc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { toast } from "sonner";
import AddResourceFolderModal from "../../components/modals/AddResourceFolderModal";
import PromoteGradeModal from "../../components/modals/PromoteGradeModal";
import ChangePasswordModal from "../../components/modals/ChangePasswordModal";
import TimetableModal from "../../components/modals/TimetableModal";
import VideoLessonsModal from "../../components/modals/VideoLessonsModal";
import UpdateTeacherForm from "../../components/modals/UpdateTeacherForm";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import logo from "../../assets/logo.jpg";

import MarkModal from "../../components/modals/MarkModal";
import {
  LayoutDashboard,
  Bell,
  BookOpen,
  NotebookPen,
  MessageSquare,
  Mail,
  User,
  Users,
  CheckCircle2,
  Clock3,
  ExternalLink,
  GraduationCap,
  BadgeCheck,
  Loader2,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  FileText,
  FolderPlus,
  LogOut,
  Search,
  ChevronLeft,
  ChevronRight,
  Trash2,
  MessageCircle,
  Menu,
  X,
  Pencil,
  Grid,
  List,
  Download,
  RefreshCw,
  KeyRound,
  CalendarClock,
  Video,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";


const mergeUniqueById = (existing, incoming) => {
  const map = new Map(existing.map((item) => [item.id, item]));
  incoming.forEach((item) => map.set(item.id, item));
  return Array.from(map.values());
};

const buildTeacherBaseConstraints = (teacherUid) => [
  where("preferredTeachers", "array-contains-any", [
    { preferredTeacherId: teacherUid, status: "active" },
    { preferredTeacherId: teacherUid, status: "pending" },
    teacherUid,
  ]),
];

const buildGradeConstraint = (gradeKey) => {
  if (["6", "7", "8", "9", "10", "11"].includes(gradeKey)) {
    return where("grade", "==", gradeKey);
  }
  if (gradeKey === "o/l") return where("course", "==", "ol-ict");
  if (gradeKey === "a/l") return where("course", "==", "al-ict");
  if (gradeKey === "other") return where("course", "==", "other");
  return null;
};

function Dashboard() {
  const [teacher, setTeacher] = useState(null);
  const [totalStudentCount, setTotalStudentCount] = useState(0);
  const [serverGradeCounts, setServerGradeCounts] = useState({});
  const [gradeCache, setGradeCache] = useState({});
  const [loadingData, setLoadingData] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingAllForAction, setLoadingAllForAction] = useState(false);
  const [homework, setHomework] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [notices, setNotices] = useState([]);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedGrade, setSelectedGrade] = useState(null);
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [isAddFolderModalOpen, setIsAddFolderModalOpen] = useState(false);
  const [isPromoteModalOpen, setIsPromoteModalOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [isTimetableModalOpen, setIsTimetableModalOpen] = useState(false);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [studentViewMode, setStudentViewMode] = useState("list");

  // Sidebar grade filters
  const [selectedGradeNotices, setSelectedGradeNotices] = useState("all");
  const [selectedGradeMaterials, setSelectedGradeMaterials] = useState("all");
  const [selectedGradeHomework, setSelectedGradeHomework] = useState("all");

  const studentsPerPage = 6;
  const navigate = useNavigate();

  // Grade category definitions for "My Students"
  const gradeCategories = useMemo(
    () => [
      { key: "6", label: "Grade 6" },
      { key: "7", label: "Grade 7" },
      { key: "8", label: "Grade 8" },
      { key: "9", label: "Grade 9" },
      { key: "10", label: "Grade 10" },
      { key: "11", label: "Grade 11" },
      { key: "o/l", label: "O/L" },
      { key: "a/l", label: "A/L" },
      { key: "other", label: "Other" },
    ],
    []
  );

  const matchesGradeCategory = (student, categoryKey) => {
    if (categoryKey === "all") return true;
    const gradeVal = (student.grade || "").toString().trim().toLowerCase();
    const courseVal = (student.course || "").toString().trim().toLowerCase();

    if (categoryKey === "o/l") {
      return courseVal === "ol-ict" || gradeVal === "o/l" || gradeVal === "ol";
    }
    if (categoryKey === "a/l") {
      return courseVal === "al-ict" || gradeVal === "a/l" || gradeVal === "al";
    }
    if (categoryKey === "other") {
      return (
        courseVal === "other" ||
        gradeVal === "other" ||
        (!["6", "7", "8", "9", "10", "11", "o/l", "ol", "a/l", "al"].includes(gradeVal) &&
          courseVal !== "ol-ict" &&
          courseVal !== "al-ict")
      );
    }
    return gradeVal === categoryKey || gradeVal === `grade ${categoryKey}`;
  };

  const activeCategoryLabel = useMemo(() => {
    if (!selectedGrade) return "";
    if (selectedGrade === "all") return "All Students";
    return gradeCategories.find((c) => c.key === selectedGrade)?.label || selectedGrade;
  }, [selectedGrade, gradeCategories]);

  const activeCache = useMemo(() => {
    if (!selectedGrade) {
      return { items: [], cursor: null, hasMore: false, initialized: false, mode: "direct" };
    }
    return (
      gradeCache[selectedGrade] || {
        items: [],
        cursor: null,
        hasMore: true,
        initialized: false,
        mode: "direct",
      }
    );
  }, [selectedGrade, gradeCache]);

  const studentsInSelectedGrade = useMemo(() => {
    if (!selectedGrade || selectedGrade === "all") return [];
    return activeCache.items;
  }, [selectedGrade, activeCache.items]);

  const filteredStudents = useMemo(() => {
    const list = activeCache.items;
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (s) =>
        s.fullName?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.studentId?.toLowerCase().includes(q)
    );
  }, [activeCache.items, searchQuery]);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success("Logged out successfully");
      navigate("/login");
    } catch (e) {
      console.error("Logout failed:", e);
      toast.error("Failed to log out. Please try again.");
    }
  };

  // Fetch teacher profile
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const docRef = doc(db, "teachers", user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            setTeacher({ uid: user.uid, ...docSnap.data() });
          } else {
            toast.error("Teacher profile not found");
            navigate("/login");
          }
        } catch (err) {
          console.error("Failed to load teacher profile:", err);
          toast.error("Failed to load profile");
          navigate("/login");
        }
      } else {
        navigate("/login");
      }
    });
    return () => unsubscribe();
  }, [navigate]);

  // Fetch lightweight server counts (0 student documents downloaded on initial load!)
  const fetchStudentCounts = async (teacherUid) => {
    const baseConstraints = buildTeacherBaseConstraints(teacherUid);
    try {
      const totalSnap = await getCountFromServer(
        query(collection(db, "students"), ...baseConstraints)
      );
      setTotalStudentCount(totalSnap.data().count);
    } catch (err) {
      console.error("Error fetching total student count:", err);
    }

    // Opportunistically fetch per-grade server counts if composite indexes are deployed
    try {
      const countResults = await Promise.allSettled(
        gradeCategories.map(async (cat) => {
          const gradeConstraint = buildGradeConstraint(cat.key);
          if (!gradeConstraint) return null;
          const snap = await getCountFromServer(
            query(collection(db, "students"), ...baseConstraints, gradeConstraint)
          );
          return [cat.key, snap.data().count];
        })
      );
      const nextCounts = {};
      countResults.forEach((res) => {
        if (res.status === "fulfilled" && res.value) {
          const [key, count] = res.value;
          nextCounts[key] = count;
        }
      });
      if (Object.keys(nextCounts).length > 0) {
        setServerGradeCounts((prev) => ({ ...prev, ...nextCounts }));
      }
    } catch {
      // Composite indexes not created yet; counts will populate lazily as grades are opened
    }
  };

  // Fetch initial dashboard data (teacher content + lightweight server count only)
  const fetchAllData = async () => {
    if (!teacher?.uid) return;

    setLoadingData(true);

    try {
      const [hwSnap, matSnap, noticeSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, "homework"),
            where("teacherId", "==", teacher.uid)
          )
        ),
        getDocs(
          query(
            collection(db, "materials"),
            where("teacherId", "==", teacher.uid)
          )
        ),
        getDocs(
          query(
            collection(db, "notices"),
            where("teacherId", "==", teacher.uid)
          )
        ),
        fetchStudentCounts(teacher.uid),
      ]);

      setHomework(hwSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setMaterials(matSnap.docs.map((d) => ({ id: d.id, ...d.data() })));

      const noticeList = noticeSnap.docs
        .map((d) => {
          const data = d.data();
          const createdAtMs = data.createdAt?.toMillis?.() ?? 0;
          return { id: d.id, ...data, _createdAtMs: createdAtMs };
        })
        .sort((a, b) => b._createdAtMs - a._createdAtMs);

      setNotices(noticeList);
      setLoadingData(false);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
      setLoadingData(false);
      toast.error("Failed to load dashboard data");
    }
  };

  useEffect(() => {
    fetchAllData();
  }, [teacher]);

  // True Server-Side Paginated Fetch (loads ONLY 1 page of students at a time!)
  const fetchStudentsPage = async (gradeKey, { reset = false } = {}) => {
    if (!teacher?.uid || !gradeKey) return null;

    const existing = reset
      ? { items: [], cursor: null, hasMore: true, initialized: false, mode: "direct" }
      : gradeCache[gradeKey] || {
          items: [],
          cursor: null,
          hasMore: true,
          initialized: false,
          mode: "direct",
        };

    if (!reset && existing.initialized && !existing.hasMore) {
      return existing;
    }

    setLoadingStudents(true);
    try {
      const baseConstraints = buildTeacherBaseConstraints(teacher.uid);

      // 1. "all" -> Pure single-field server-side cursor pagination (zero composite index needed!)
      if (gradeKey === "all") {
        const q = query(
          collection(db, "students"),
          ...baseConstraints,
          ...(existing.cursor ? [startAfter(existing.cursor)] : []),
          limit(studentsPerPage)
        );
        const snap = await getDocs(q);
        const fetched = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const nextCursor = snap.docs[snap.docs.length - 1] || existing.cursor;
        const hasMore = snap.docs.length === studentsPerPage;
        const merged = reset ? fetched : mergeUniqueById(existing.items, fetched);

        const nextEntry = {
          items: merged,
          cursor: nextCursor,
          hasMore,
          initialized: true,
          mode: "direct",
        };
        setGradeCache((prev) => ({ ...prev, [gradeKey]: nextEntry }));
        if (!hasMore) setTotalStudentCount(merged.length);
        return nextEntry;
      }

      // 2. Specific grade -> Try direct server-side query first (uses composite index if deployed)
      const gradeConstraint = buildGradeConstraint(gradeKey);
      if (existing.mode !== "scan" && gradeConstraint) {
        try {
          const q = query(
            collection(db, "students"),
            ...baseConstraints,
            gradeConstraint,
            ...(existing.cursor ? [startAfter(existing.cursor)] : []),
            limit(studentsPerPage)
          );
          const snap = await getDocs(q);
          const fetched = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          const nextCursor = snap.docs[snap.docs.length - 1] || existing.cursor;
          const hasMore = snap.docs.length === studentsPerPage;
          const merged = reset ? fetched : mergeUniqueById(existing.items, fetched);

          const nextEntry = {
            items: merged,
            cursor: nextCursor,
            hasMore,
            initialized: true,
            mode: "direct",
          };
          setGradeCache((prev) => ({ ...prev, [gradeKey]: nextEntry }));
          if (!hasMore) {
            setServerGradeCounts((prev) => ({ ...prev, [gradeKey]: merged.length }));
          }
          return nextEntry;
        } catch (err) {
          if (err?.code !== "failed-precondition") {
            throw err;
          }
          // Composite index not yet created; gracefully fall back to chunked teacher-only cursor scan
        }
      }

      // 3. Fallback: Chunked server-side cursor pagination scoped strictly to THIS teacher's students
      const SCAN_BATCH = 15;
      let scanCursor = existing.mode === "scan" ? existing.cursor : null;
      let collected = [];
      let serverHasMore = true;

      while (collected.length < studentsPerPage && serverHasMore) {
        const q = query(
          collection(db, "students"),
          ...baseConstraints,
          ...(scanCursor ? [startAfter(scanCursor)] : []),
          limit(SCAN_BATCH)
        );
        const snap = await getDocs(q);
        if (snap.empty) {
          serverHasMore = false;
          break;
        }
        scanCursor = snap.docs[snap.docs.length - 1];
        serverHasMore = snap.docs.length === SCAN_BATCH;

        const batchDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        const matched = batchDocs.filter((s) => matchesGradeCategory(s, gradeKey));
        collected = [...collected, ...matched];
      }

      const merged = reset ? collected : mergeUniqueById(existing.items, collected);
      const nextEntry = {
        items: merged,
        cursor: scanCursor,
        hasMore: serverHasMore,
        initialized: true,
        mode: "scan",
      };
      setGradeCache((prev) => ({ ...prev, [gradeKey]: nextEntry }));
      if (!serverHasMore) {
        setServerGradeCounts((prev) => ({ ...prev, [gradeKey]: merged.length }));
      }
      return nextEntry;
    } catch (error) {
      console.error("Error loading paginated students:", error);
      toast.error("Failed to load students");
      return existing;
    } finally {
      setLoadingStudents(false);
    }
  };

  // Fetch all remaining server pages for a specific grade (used on-demand for Shift Grade, CSV Report, or full search)
  const fetchAllRemainingForGrade = async (gradeKey) => {
    if (!teacher?.uid || !gradeKey) return [];

    let entry = gradeCache[gradeKey] || {
      items: [],
      cursor: null,
      hasMore: true,
      initialized: false,
      mode: "direct",
    };

    if (entry.initialized && !entry.hasMore) {
      return entry.items;
    }

    setLoadingAllForAction(true);
    try {
      const baseConstraints = buildTeacherBaseConstraints(teacher.uid);
      const gradeConstraint = gradeKey !== "all" ? buildGradeConstraint(gradeKey) : null;
      let items = [...entry.items];
      let cursor = entry.cursor;
      let hasMore = true;
      let mode = entry.mode || "direct";

      while (hasMore) {
        if (gradeKey === "all") {
          const q = query(
            collection(db, "students"),
            ...baseConstraints,
            ...(cursor ? [startAfter(cursor)] : []),
            limit(50)
          );
          const snap = await getDocs(q);
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          items = mergeUniqueById(items, docs);
          cursor = snap.docs[snap.docs.length - 1] || cursor;
          hasMore = snap.docs.length === 50;
        } else if (mode !== "scan" && gradeConstraint) {
          try {
            const q = query(
              collection(db, "students"),
              ...baseConstraints,
              gradeConstraint,
              ...(cursor ? [startAfter(cursor)] : []),
              limit(50)
            );
            const snap = await getDocs(q);
            const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
            items = mergeUniqueById(items, docs);
            cursor = snap.docs[snap.docs.length - 1] || cursor;
            hasMore = snap.docs.length === 50;
          } catch (err) {
            if (err?.code === "failed-precondition") {
              mode = "scan";
              cursor = null;
            } else {
              throw err;
            }
          }
        } else {
          const q = query(
            collection(db, "students"),
            ...baseConstraints,
            ...(cursor ? [startAfter(cursor)] : []),
            limit(50)
          );
          const snap = await getDocs(q);
          if (snap.empty) {
            hasMore = false;
            break;
          }
          const docs = snap.docs
            .map((d) => ({ id: d.id, ...d.data() }))
            .filter((s) => matchesGradeCategory(s, gradeKey));
          items = mergeUniqueById(items, docs);
          cursor = snap.docs[snap.docs.length - 1];
          hasMore = snap.docs.length === 50;
        }
      }

      const finalEntry = {
        items,
        cursor,
        hasMore: false,
        initialized: true,
        mode,
      };
      setGradeCache((prev) => ({ ...prev, [gradeKey]: finalEntry }));
      if (gradeKey === "all") {
        setTotalStudentCount(items.length);
      } else {
        setServerGradeCounts((prev) => ({ ...prev, [gradeKey]: items.length }));
      }
      return items;
    } catch (err) {
      console.error("Failed to fetch remaining students:", err);
      toast.error("Failed to load remaining students");
      return entry.items;
    } finally {
      setLoadingAllForAction(false);
    }
  };

  // Lazily load page 1 whenever the teacher selects a grade (if not already cached)
  useEffect(() => {
    if (!teacher?.uid || !selectedGrade) return;
    setCurrentPage(1);
    const cached = gradeCache[selectedGrade];
    if (!cached || !cached.initialized) {
      fetchStudentsPage(selectedGrade, { reset: true });
    }
  }, [selectedGrade, teacher?.uid]);

  // Reset to page 1 when search text changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  // Helper to update a single student across every cached grade view
  const updateStudentInCache = (studentId, updater) => {
    setGradeCache((prev) => {
      const next = {};
      Object.entries(prev).forEach(([key, entry]) => {
        next[key] = {
          ...entry,
          items: entry.items.map((s) => (s.id === studentId ? updater(s) : s)),
        };
      });
      return next;
    });
  };

  // Helper to remove a student from every cached grade view
  const removeStudentFromCache = (studentId) => {
    setGradeCache((prev) => {
      const next = {};
      Object.entries(prev).forEach(([key, entry]) => {
        next[key] = {
          ...entry,
          items: entry.items.filter((s) => s.id !== studentId),
        };
      });
      return next;
    });
  };

  const downloadStudentReport = async () => {
    const targetGradeKey = selectedGrade || "all";
    toast.loading("Preparing complete student report...");
    try {
      const reportList = await fetchAllRemainingForGrade(targetGradeKey);
      toast.dismiss();

      const finalList = searchQuery.trim()
        ? reportList.filter((s) => {
            const q = searchQuery.toLowerCase();
            return (
              s.fullName?.toLowerCase().includes(q) ||
              s.email?.toLowerCase().includes(q) ||
              s.studentId?.toLowerCase().includes(q)
            );
          })
        : reportList;

      if (finalList.length === 0) {
        toast.error("No students available to generate report.");
        return;
      }

      const headers = ["Student ID", "Student Name", "Email Address", "Grade/Course", "Status", "Academic Marks & Scores"];

      const rows = finalList.map((student) => {
        const gradeText = student.grade
          ? `Grade ${student.grade}`
          : student.course === "al-ict"
            ? "A/L"
            : student.course === "ol-ict"
              ? "O/L"
              : student.course === "other"
                ? "Other"
                : "General";

        const isActive = (student.preferredTeachers || []).some(
          (pt) => pt.preferredTeacherId === teacher?.uid && pt.status === "active"
        );
        const statusText = isActive ? "Active" : "Pending";

        const marksText = student.marks && student.marks.length > 0
          ? student.marks.map((m) => `${m.subject}: ${m.score}`).join(" | ")
          : "No records";

        const cleanVal = (val) => {
          const stringVal = String(val || "").replace(/"/g, '""');
          return `"${stringVal}"`;
        };

        return [
          cleanVal(student.studentId || "N/A"),
          cleanVal(student.fullName),
          cleanVal(student.email),
          cleanVal(gradeText),
          cleanVal(statusText),
          cleanVal(marksText),
        ].join(",");
      });

      const summaryHeader = `EZone Student Report - Generated on ${new Date().toLocaleDateString()} - Total Students: ${finalList.length}\n`;
      const csvContent = summaryHeader + [headers.join(","), ...rows].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `ezone_student_report_${teacher?.fullName ? teacher.fullName.replace(/\s+/g, "_").toLowerCase() : "teacher"}_${new Date().toISOString().slice(0, 10)}.csv`
      );
      link.style.visibility = "hidden";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast.success("Student report downloaded successfully!");
    } catch (err) {
      console.error("Error generating report:", err);
      toast.dismiss();
      toast.error("Failed to generate report.");
    }
  };

  // Refresh ONLY the single updated student after marks are added (1 read instead of fetching all!)
  const refreshSingleStudent = async (studentId) => {
    if (!studentId) return;
    try {
      const snap = await getDoc(doc(db, "students", studentId));
      if (snap.exists()) {
        const updated = { id: snap.id, ...snap.data() };
        updateStudentInCache(studentId, () => updated);
      }
      toast.success("Marks updated successfully");
    } catch (error) {
      console.error("Error refreshing student:", error);
      toast.error("Failed to refresh student data");
    }
  };

  // Delete student
  const handleDeleteStudent = async (student) => {
    setStudentToDelete(null);

    const currentAssociation = (student.preferredTeachers || []).find(
      (pt) => pt.preferredTeacherId === teacher?.uid
    );
    if (!currentAssociation || currentAssociation.status !== "active") {
      toast.error("You do not have permission to delete this student (not approved yet).");
      return;
    }

    toast.loading(`Removing ${student.fullName}...`);

    try {
      const studentRef = doc(db, "students", student.id);
      const updatedPreferredTeachers = (student.preferredTeachers || []).filter(
        (pt) => pt.preferredTeacherId !== teacher.uid
      );

      if (updatedPreferredTeachers.length === 0) {
        await deleteDoc(studentRef);
        toast.dismiss();
        toast.success(`${student.fullName} completely removed from the system.`);
      } else {
        const updatedPreferredTeacherIds = updatedPreferredTeachers
          .map((pt) => (typeof pt === "string" ? pt : pt?.preferredTeacherId))
          .filter(Boolean);
        await updateDoc(studentRef, {
          preferredTeachers: updatedPreferredTeachers,
          preferredTeacherIds: updatedPreferredTeacherIds,
        });
        toast.dismiss();
        toast.success(`${student.fullName} removed from your panel.`);
      }

      removeStudentFromCache(student.id);
      setTotalStudentCount((prev) => Math.max(0, prev - 1));
      if (selectedGrade && selectedGrade !== "all") {
        setServerGradeCounts((prev) =>
          prev[selectedGrade] !== undefined
            ? { ...prev, [selectedGrade]: Math.max(0, prev[selectedGrade] - 1) }
            : prev
        );
      }
    } catch (error) {
      console.error("Error deleting student association:", error);
      toast.dismiss();
      toast.error("Failed to delete student");
    }
  };

  // Update student status
  const updateStudentStatus = async (studentId, newStatus) => {
    toast.loading("Updating status...");

    try {
      const studentRef = doc(db, "students", studentId);
      const studentSnap = await getDoc(studentRef);
      if (!studentSnap.exists()) {
        toast.dismiss();
        toast.error("Student not found");
        return;
      }

      const studentData = studentSnap.data();
      const preferredTeachers = studentData.preferredTeachers || [];

      const updatedPreferredTeachers = preferredTeachers.map((pt) => {
        if (pt.preferredTeacherId === teacher.uid) {
          return { ...pt, status: newStatus };
        }
        return pt;
      });

      await updateDoc(studentRef, {
        preferredTeachers: updatedPreferredTeachers,
      });

      updateStudentInCache(studentId, (s) => ({
        ...s,
        preferredTeachers: updatedPreferredTeachers,
      }));

      toast.dismiss();
      toast.success(
        `Student status updated to ${newStatus === "active" ? "Active" : "Pending"}`
      );
    } catch (error) {
      console.error("Error updating status:", error);
      toast.dismiss();
      toast.error("Failed to update status");
    }
  };

  // Open Shift Grade modal — ensures all students in the selected grade are loaded first
  const handleOpenPromoteModal = async () => {
    if (!selectedGrade || selectedGrade === "all") return;
    if (activeCache.hasMore) {
      toast.loading(`Loading all ${activeCategoryLabel} students...`);
      await fetchAllRemainingForGrade(selectedGrade);
      toast.dismiss();
    }
    setIsPromoteModalOpen(true);
  };

  const handleUndoPromotion = async (undoSnapshots, fromGradeKey, toGradeKey) => {
    if (!undoSnapshots || undoSnapshots.length === 0) return;
    toast.loading("Undoing grade shift...");
    try {
      const chunkSize = 450;
      for (let i = 0; i < undoSnapshots.length; i += chunkSize) {
        const chunk = undoSnapshots.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((snap) => {
          batch.update(doc(db, "students", snap.id), {
            grade: snap.previousGrade,
            course: snap.previousCourse,
          });
        });
        await batch.commit();
      }

      // Clear affected caches so fresh data is loaded on next view
      setGradeCache((prev) => {
        const next = { ...prev };
        delete next[fromGradeKey];
        delete next[toGradeKey];
        delete next.all;
        return next;
      });
      if (teacher?.uid) fetchStudentCounts(teacher.uid);
      if (selectedGrade === fromGradeKey || selectedGrade === toGradeKey || selectedGrade === "all") {
        fetchStudentsPage(selectedGrade, { reset: true });
      }

      toast.dismiss();
      toast.success("Grade shift undone successfully!");
    } catch (err) {
      console.error("Failed to undo promotion:", err);
      toast.dismiss();
      toast.error("Failed to undo grade shift.");
    }
  };

  const handleStudentsPromoted = ({
    shiftedIds,
    targetGradeKey,
    targetGradeLabel,
    undoSnapshots,
  }) => {
    const fromGradeKey = selectedGrade;
    const idSet = new Set(shiftedIds);

    // Update current grade cache immediately & invalidate target/all caches so they refresh cleanly
    setGradeCache((prev) => {
      const next = { ...prev };
      if (next[fromGradeKey]) {
        next[fromGradeKey] = {
          ...next[fromGradeKey],
          items: next[fromGradeKey].items.filter((s) => !idSet.has(s.id)),
        };
      }
      delete next[targetGradeKey];
      delete next.all;
      return next;
    });

    setServerGradeCounts((prev) => {
      const next = { ...prev };
      if (next[fromGradeKey] !== undefined) {
        next[fromGradeKey] = Math.max(0, next[fromGradeKey] - shiftedIds.length);
      }
      if (next[targetGradeKey] !== undefined) {
        next[targetGradeKey] = next[targetGradeKey] + shiftedIds.length;
      }
      return next;
    });

    toast.success(
      `Shifted ${shiftedIds.length} ${shiftedIds.length === 1 ? "student" : "students"} to ${targetGradeLabel}`,
      {
        duration: 10000,
        action: {
          label: "Undo",
          onClick: () => handleUndoPromotion(undoSnapshots, fromGradeKey, targetGradeKey),
        },
      }
    );
  };

  // Sidebar filtering
  const filterByGrade = (items, selectedFilter) => {
    if (selectedFilter === "all") return items;
    const target = selectedFilter.toLowerCase();
    return items.filter(
      (item) =>
        item.grades &&
        Array.isArray(item.grades) &&
        item.grades.some((g) => {
          const val = String(g || "").trim().toLowerCase();
          return val === target || val === "all grades" || val.includes(target);
        })
    );
  };

  const formatItemDate = (timestamp) => {
    if (!timestamp) return "";
    try {
      const date = timestamp?.toDate
        ? timestamp.toDate()
        : timestamp instanceof Date
          ? timestamp
          : new Date(timestamp);
      if (isNaN(date.getTime())) return "";
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
    } catch {
      return "";
    }
  };

  const filteredNotices = filterByGrade(notices, selectedGradeNotices);
  const filteredMaterials = filterByGrade(materials, selectedGradeMaterials);
  const filteredHomework = filterByGrade(homework, selectedGradeHomework);

  // Server-Side Pagination Calculations
  const totalLoadedPages = Math.max(1, Math.ceil(filteredStudents.length / studentsPerPage));
  const indexOfLastStudent = currentPage * studentsPerPage;
  const indexOfFirstStudent = indexOfLastStudent - studentsPerPage;
  const currentStudents = filteredStudents.slice(
    indexOfFirstStudent,
    indexOfLastStudent
  );

  const hasMoreOnServer = activeCache.hasMore;
  const canGoNext = currentPage < totalLoadedPages || (!searchQuery.trim() && hasMoreOnServer);

  const handlePrevPage = () => {
    if (currentPage > 1) setCurrentPage((p) => p - 1);
  };

  const handleNextPage = async () => {
    if (currentPage < totalLoadedPages) {
      setCurrentPage((p) => p + 1);
      return;
    }
    if (hasMoreOnServer && selectedGrade) {
      const updatedEntry = await fetchStudentsPage(selectedGrade);
      if (updatedEntry && updatedEntry.items.length > currentPage * studentsPerPage) {
        setCurrentPage((p) => p + 1);
      }
    }
  };

  const handlePageChange = (page) => {
    if (page >= 1 && page <= totalLoadedPages) setCurrentPage(page);
  };

  const handleRefreshCurrentGrade = () => {
    if (!selectedGrade) return;
    setCurrentPage(1);
    fetchStudentsPage(selectedGrade, { reset: true });
    if (teacher?.uid) fetchStudentCounts(teacher.uid);
  };

  const openModal = (student) => {
    setSelectedStudent(student);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setSelectedStudent(null);
    setIsModalOpen(false);
  };

  // Called from MarkModal after successful mark submission
  const handleMarkAdded = () => {
    const updatedId = selectedStudent?.id;
    closeModal();
    refreshSingleStudent(updatedId);
  };

  if (!teacher) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 relative overflow-hidden">
        <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-blue-400/10 blur-[120px] pointer-events-none" />
        <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-indigo-400/10 blur-[120px] pointer-events-none" />
        <div className="relative flex flex-col items-center gap-4 text-slate-600 rounded-2xl bg-white/70 backdrop-blur-md px-8 py-8 shadow-xl border border-slate-100/50 max-w-sm w-full text-center">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-blue-500/20 blur-md animate-pulse" />
            <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          </div>
          <div>
            <h3 className="font-semibold text-slate-800 text-lg">Initializing Session</h3>
            <p className="text-sm text-slate-500 mt-1">Loading teacher dashboard...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-slate-50/50 font-sans text-slate-900 antialiased pb-12">
      {/* Ambient background decoration */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
        <div className="absolute top-0 left-1/4 w-[40%] h-[30%] rounded-full bg-gradient-to-tr from-blue-300/10 to-indigo-300/10 blur-[130px] pointer-events-none -z-10" />
        <div className="absolute top-1/3 right-10 w-[30%] h-[35%] rounded-full bg-gradient-to-br from-indigo-300/10 to-purple-300/10 blur-[150px] pointer-events-none -z-10" />
        <div className="absolute bottom-10 left-10 w-[35%] h-[30%] rounded-full bg-gradient-to-tr from-sky-300/10 to-blue-300/10 blur-[140px] pointer-events-none -z-10" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-xl border-b border-slate-200/60 transition-all">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3 shrink-0">
            <img
              src={logo}
              alt="EZone Logo"
              className="h-10 w-auto object-contain drop-shadow-sm"
            />
            <div className="hidden sm:block border-l border-slate-200 dark:border-slate-700 pl-3">
              <h1 className="text-[14px] font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
                Teacher Space
              </h1>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                Instructor Portal
              </p>
            </div>
          </div>

          {/* Desktop Navigation — Clean Icon + Name */}
          <nav className="hidden lg:flex items-center gap-1">
            <TopLink
              onClick={() => navigate("/notices")}
              icon={<Bell className="h-4 w-4 text-amber-500" />}
              label="Notices"
              accent="hover:text-amber-600 dark:hover:text-amber-400"
            />
            <TopLink
              onClick={() => navigate("/materials")}
              icon={<BookOpen className="h-4 w-4 text-indigo-500" />}
              label="Materials"
              accent="hover:text-indigo-600 dark:hover:text-indigo-400"
            />
            <TopLink
              onClick={() => navigate("/homework")}
              icon={<NotebookPen className="h-4 w-4 text-sky-500" />}
              label="Homework"
              accent="hover:text-sky-600 dark:hover:text-sky-400"
            />
            <TopLink
              onClick={() => navigate("/questions")}
              icon={<MessageSquare className="h-4 w-4 text-blue-500" />}
              label="Questions"
              accent="hover:text-blue-600 dark:hover:text-blue-400"
            />
            <TopLink
              onClick={() => navigate("/teacher-feedback")}
              icon={<MessageCircle className="h-4 w-4 text-violet-500" />}
              label="Feedback"
              accent="hover:text-violet-600 dark:hover:text-violet-400"
            />
            <TopLink
              onClick={() => navigate("/manage-resources")}
              icon={<FolderPlus className="h-4 w-4 text-emerald-500" />}
              label="Resources"
              accent="hover:text-emerald-600 dark:hover:text-emerald-400"
            />
            <TopLink
              onClick={() => setIsTimetableModalOpen(true)}
              icon={<CalendarClock className="h-4 w-4 text-rose-500" />}
              label="Timetable"
              accent="hover:text-rose-600 dark:hover:text-rose-400"
            />
            <TopLink
              onClick={() => setIsVideoModalOpen(true)}
              icon={<Video className="h-4 w-4 text-blue-600" />}
              label="Videos"
              accent="hover:text-blue-600 dark:hover:text-blue-400"
            />

            <div className="mx-1.5 h-5 w-px bg-slate-200 dark:bg-slate-700/80" />

            <button
              type="button"
              onClick={handleLogout}
              className="group inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold text-red-600 dark:text-red-400 transition-all duration-200 hover:bg-red-50 dark:hover:bg-red-950/40 active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              <span>Logout</span>
            </button>
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 transition hover:bg-slate-100/80 dark:hover:bg-slate-800/70 active:scale-90 cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Navigation Menu */}
        <AnimatePresence>
          {isMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: "easeInOut" }}
              className="overflow-hidden lg:hidden border-t border-slate-200/70 bg-white/95 backdrop-blur-xl shadow-xl"
            >
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 p-4">
                <MobileLink
                  onClick={() => { navigate("/notices"); setIsMenuOpen(false); }}
                  icon={<Bell className="h-4.5 w-4.5 text-amber-500" />}
                  iconBg="bg-amber-50"
                  label="Notices"
                />
                <MobileLink
                  onClick={() => { navigate("/materials"); setIsMenuOpen(false); }}
                  icon={<BookOpen className="h-4.5 w-4.5 text-indigo-500" />}
                  iconBg="bg-indigo-50"
                  label="Materials"
                />
                <MobileLink
                  onClick={() => { navigate("/homework"); setIsMenuOpen(false); }}
                  icon={<NotebookPen className="h-4.5 w-4.5 text-sky-500" />}
                  iconBg="bg-sky-50"
                  label="Homework"
                />
                <MobileLink
                  onClick={() => { navigate("/questions"); setIsMenuOpen(false); }}
                  icon={<MessageSquare className="h-4.5 w-4.5 text-blue-500" />}
                  iconBg="bg-blue-50"
                  label="Questions"
                />
                <MobileLink
                  onClick={() => { navigate("/teacher-feedback"); setIsMenuOpen(false); }}
                  icon={<MessageCircle className="h-4.5 w-4.5 text-violet-500" />}
                  iconBg="bg-indigo-50"
                  label="Feedback"
                />
                <MobileLink
                  onClick={() => { navigate("/manage-resources"); setIsMenuOpen(false); }}
                  icon={<FolderPlus className="h-4.5 w-4.5 text-emerald-500" />}
                  iconBg="bg-emerald-50"
                  label="Resources"
                />
                <MobileLink
                  onClick={() => { setIsTimetableModalOpen(true); setIsMenuOpen(false); }}
                  icon={<CalendarClock className="h-4.5 w-4.5 text-rose-500" />}
                  iconBg="bg-rose-50"
                  label="Timetable"
                />
                <MobileLink
                  onClick={() => { setIsVideoModalOpen(true); setIsMenuOpen(false); }}
                  icon={<Video className="h-4.5 w-4.5 text-blue-600" />}
                  iconBg="bg-blue-50"
                  label="Video Lessons"
                />
              </div>
              <div className="border-t border-slate-100 px-4 py-3">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-red-600 dark:text-red-400 transition hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        {loadingData ? (
          <LoadingSpinner text="Fetching dashboard data..." />
        ) : (
          <>
            {/* Header Cards */}
            <section className="grid gap-6 md:grid-cols-3">
              {/* Profile Card */}
              <div className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white/70 backdrop-blur-md p-6 shadow-sm shadow-slate-100 hover:shadow-md transition-all duration-300">
                {/* Background design accents */}
                <div className="absolute top-0 right-0 w-24 h-24 rounded-full bg-blue-500/5 -mr-4 -mt-4 blur-xl" />
                <div className="absolute bottom-0 left-0 w-16 h-16 rounded-full bg-indigo-500/5 -ml-4 -mb-4 blur-lg" />

                <div className="relative mb-5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <User className="h-4.5 w-4.5" />
                    </div>
                    <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                      Instructor Profile
                    </h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsChangePasswordOpen(true)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-500 border border-slate-200 shadow-2xs hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 transition-all cursor-pointer active:scale-90"
                      title="Change Password"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditProfileOpen(true)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-500 border border-slate-200 shadow-2xs hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all cursor-pointer active:scale-90"
                      title="Edit Profile"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <span className="flex h-2 w-2 relative ml-1">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                  </div>
                </div>


                <div className="relative flex items-start gap-4">
                  <div className="relative flex-shrink-0">
                    <div className="h-16 w-16 rounded-2xl bg-gradient-to-tr from-blue-500 to-indigo-600 p-[2px] shadow-md shadow-blue-500/10">
                      <div className="h-full w-full rounded-2xl bg-white overflow-hidden flex items-center justify-center">
                        {teacher?.imageUrl ? (
                          <img
                            src={teacher.imageUrl}
                            alt="Teacher profile"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <GraduationCap className="h-7 w-7 text-indigo-500" />
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-lg font-bold text-slate-900">
                      {teacher.fullName}
                    </p>
                    <span className="inline-block px-2 py-0.5 mt-1 rounded-md bg-blue-50 text-[11px] font-semibold text-blue-600 border border-blue-100">
                      {teacher.role || "Instructor"}
                    </span>

                    <div className="mt-4 space-y-2 text-xs font-medium text-slate-600">
                      <div className="flex items-center gap-2.5">
                        <Mail className="h-4 w-4 text-slate-400" />
                        <span className="truncate">{teacher.email}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <BookOpen className="h-4 w-4 text-slate-400" />
                        <span className="truncate">{teacher.subjects || "Subjects not set"}</span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <Users className="h-4 w-4 text-slate-400" />
                        <span className="truncate">Grades: {teacher.grades?.join(", ") || "—"}</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsChangePasswordOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-600 px-3 py-1.5 text-[11px] font-bold transition active:scale-95 cursor-pointer"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Change Password</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Overview Card */}
              <div className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white/70 backdrop-blur-md p-6 shadow-sm shadow-slate-100 hover:shadow-md transition-all duration-300">
                <div className="mb-5 flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <LayoutDashboard className="h-4.5 w-4.5" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                    Overview
                  </h2>
                </div>
                <div className="grid grid-cols-3 gap-3 h-[calc(100%-2.5rem)]">
                  <StatCard label="Students" value={totalStudentCount} icon={<Users className="h-4 w-4 text-blue-500" />} />
                  <StatCard label="Homework" value={homework.length} icon={<NotebookPen className="h-4 w-4 text-sky-500" />} />
                  <StatCard label="Notices" value={notices.length} icon={<Bell className="h-4 w-4 text-amber-500" />} />
                </div>
              </div>

              {/* Shortcuts Card */}
              <div className="relative overflow-hidden rounded-2xl border border-slate-200/60 bg-white/70 backdrop-blur-md p-6 shadow-sm shadow-slate-100 hover:shadow-md transition-all duration-300">
                <div className="mb-4 flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                    <ExternalLink className="h-4.5 w-4.5" />
                  </div>
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
                    Quick Actions
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Shortcut
                    icon={<Bell className="h-4 w-4 text-amber-500" />}
                    label="New Notice"
                    onClick={() => navigate("/notices")}
                  />
                  <Shortcut
                    icon={<BookOpen className="h-4 w-4 text-indigo-500" />}
                    label="Upload Material"
                    onClick={() => navigate("/materials")}
                  />
                  <Shortcut
                    icon={<NotebookPen className="h-4 w-4 text-sky-500" />}
                    label="Assign HW"
                    onClick={() => navigate("/homework")}
                  />
                  <Shortcut
                    icon={<FileText className="h-4 w-4 text-emerald-500" />}
                    label="Resource Folders"
                    onClick={() => navigate("/manage-resources")}
                  />
                </div>
              </div>
            </section>


            {/* Students + Sidebar */}
            <section className="mt-8 grid gap-8 lg:grid-cols-3">
              {/* Students List */}
              <div className="lg:col-span-2 rounded-2xl border border-slate-200/60 bg-white/70 backdrop-blur-md shadow-sm shadow-slate-100 flex flex-col overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/50 bg-slate-50/50 px-6 py-4">
                  <div className="flex items-center gap-2.5">
                    {selectedGrade && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGrade(null);
                          setSearchQuery("");
                        }}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-200 transition cursor-pointer"
                        title="Back to Grade Categories"
                      >
                        <ArrowLeft className="h-4 w-4" />
                      </button>
                    )}
                    <Users className="h-5 w-5 text-indigo-600" />
                    <h3 className="text-md font-bold text-slate-800 flex items-center gap-2">
                      <span>My Students</span>
                      {selectedGrade && (
                        <span className="rounded-lg bg-indigo-50 border border-indigo-100 px-2 py-0.5 text-xs font-bold text-indigo-700">
                          {activeCategoryLabel}
                        </span>
                      )}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Shift / Promote Grade Button (shown inside any specific grade with students) */}
                    {selectedGrade && selectedGrade !== "all" && (studentsInSelectedGrade.length > 0 || serverGradeCounts[selectedGrade] > 0) && (
                      <button
                        type="button"
                        disabled={loadingAllForAction}
                        onClick={handleOpenPromoteModal}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 text-white px-3 py-1.5 text-xs font-bold shadow-sm shadow-indigo-500/20 transition active:scale-95 cursor-pointer disabled:opacity-60"
                        title={`Shift ${activeCategoryLabel} students to another grade`}
                      >
                        {loadingAllForAction ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                        )}
                        <span>Shift Grade</span>
                      </button>
                    )}

                    {/* Refresh current grade button */}
                    {selectedGrade && (
                      <button
                        type="button"
                        disabled={loadingStudents}
                        onClick={handleRefreshCurrentGrade}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200/70 bg-white text-slate-500 hover:text-indigo-600 hover:border-indigo-200 transition active:scale-95 cursor-pointer disabled:opacity-50"
                        title="Refresh students from server"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${loadingStudents ? "animate-spin" : ""}`} />
                      </button>
                    )}

                    {/* Download Report Button */}
                    <button
                      type="button"
                      disabled={loadingAllForAction}
                      onClick={downloadStudentReport}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:hover:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 px-3 py-1.5 text-xs font-bold border border-indigo-100/50 dark:border-indigo-900/30 transition active:scale-95 cursor-pointer disabled:opacity-60"
                      title="Download CSV Report of My Students"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Report</span>
                    </button>

                    {/* View Switcher Button Group */}
                    {selectedGrade && (
                      <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/80 p-0.5 border border-slate-200/40 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => setStudentViewMode("grid")}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-200 cursor-pointer ${studentViewMode === "grid"
                            ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs font-bold"
                            : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                            }`}
                          title="Grid View"
                        >
                          <Grid className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudentViewMode("list")}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-200 cursor-pointer ${studentViewMode === "list"
                            ? "bg-white dark:bg-slate-900 text-blue-600 shadow-xs font-bold"
                            : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                            }`}
                          title="List View"
                        >
                          <List className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 border border-blue-100">
                      {selectedGrade
                        ? selectedGrade === "all"
                          ? `Total ${totalStudentCount}`
                          : serverGradeCounts[selectedGrade] !== undefined
                            ? `Total ${serverGradeCounts[selectedGrade]}`
                            : `Loaded ${filteredStudents.length}${hasMoreOnServer ? "+" : ""}`
                        : `Total ${totalStudentCount}`}
                    </span>
                  </div>
                </div>
                <div className="p-6 flex-1 flex flex-col">
                  {!selectedGrade ? (
                    /* Grade Category Selection Buttons (Lazy-loaded on click) */
                    <div className="flex-1 flex flex-col">
                      <div className="mb-5">
                        <h4 className="text-sm font-bold text-slate-800">
                          Select a Grade Category
                        </h4>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Students load page-by-page on demand when you choose a grade, or click All Students at the end.
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                        {gradeCategories.map((cat) => {
                          const knownCount = serverGradeCounts[cat.key];
                          const hasKnownCount = knownCount !== undefined;
                          const isPopulated = !hasKnownCount || knownCount > 0;
                          return (
                            <button
                              key={cat.key}
                              type="button"
                              onClick={() => setSelectedGrade(cat.key)}
                              className={`group flex items-center justify-between rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer active:scale-[0.98] ${isPopulated
                                ? "border-slate-200/80 bg-white hover:border-indigo-400 hover:bg-indigo-50/40 shadow-xs hover:shadow-md"
                                : "border-slate-200/60 bg-slate-50/60 hover:border-slate-300 hover:bg-white"
                                }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${isPopulated
                                    ? "bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white"
                                    : "bg-slate-100 text-slate-400 group-hover:bg-slate-200 group-hover:text-slate-600"
                                    }`}
                                >
                                  <GraduationCap className="h-5 w-5" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-slate-800 truncate group-hover:text-indigo-700 transition-colors">
                                    {cat.label}
                                  </p>
                                  <p
                                    className={`text-xs font-medium mt-0.5 ${isPopulated ? "text-indigo-600" : "text-slate-400"
                                      }`}
                                  >
                                    {hasKnownCount
                                      ? `${knownCount} ${knownCount === 1 ? "Student" : "Students"}`
                                      : "Tap to view"}
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-indigo-500 group-hover:translate-x-0.5 transition-all" />
                            </button>
                          );
                        })}

                        {/* All Students Button at the very end */}
                        <button
                          type="button"
                          onClick={() => setSelectedGrade("all")}
                          className="col-span-2 sm:col-span-3 mt-1 group flex items-center justify-between rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-600 to-blue-600 p-4 text-left text-white shadow-md shadow-indigo-500/15 hover:from-indigo-500 hover:to-blue-500 hover:shadow-lg transition-all duration-200 cursor-pointer active:scale-[0.99]"
                        >
                          <div className="flex items-center gap-3.5">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs border border-white/20">
                              <Users className="h-5 w-5 text-white" />
                            </div>
                            <div>
                              <p className="text-sm font-extrabold tracking-wide">
                                All Students
                              </p>
                              <p className="text-xs text-indigo-100 mt-0.5">
                                Browse all {totalStudentCount} registered {totalStudentCount === 1 ? "student" : "students"} with server pagination
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur-xs">
                              {totalStudentCount}
                            </span>
                            <ArrowRight className="h-4 w-4 text-white/90 group-hover:translate-x-1 transition-transform" />
                          </div>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Quick-Switch Grade Category Buttons */}
                      <div className="mb-4 flex flex-wrap items-center gap-2">
                        {gradeCategories.map((cat) => {
                          const isSelected = selectedGrade === cat.key;
                          const knownCount = serverGradeCounts[cat.key];
                          return (
                            <button
                              key={cat.key}
                              type="button"
                              onClick={() => setSelectedGrade(cat.key)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition-all cursor-pointer active:scale-95 ${isSelected
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/20"
                                : "bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/40"
                                }`}
                            >
                              <span>{cat.label}</span>
                              {knownCount !== undefined && (
                                <span
                                  className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${isSelected
                                    ? "bg-white/20 text-white"
                                    : "bg-slate-100 text-slate-500"
                                    }`}
                                >
                                  {knownCount}
                                </span>
                              )}
                            </button>
                          );
                        })}

                        {/* All Students Button at the end */}
                        <button
                          type="button"
                          onClick={() => setSelectedGrade("all")}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold border transition-all cursor-pointer active:scale-95 ${selectedGrade === "all"
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-500/20"
                            : "bg-blue-50/70 text-blue-700 border-blue-200 hover:bg-blue-100"
                            }`}
                        >
                          <Users className="h-3.5 w-3.5" />
                          <span>All Students</span>
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${selectedGrade === "all"
                              ? "bg-white/20 text-white"
                              : "bg-blue-100 text-blue-700"
                              }`}
                          >
                            {totalStudentCount}
                          </span>
                        </button>
                      </div>

                      {/* Search Bar */}
                      <div className="mb-6 flex flex-col sm:flex-row gap-2.5">
                        <div className="relative flex-1">
                          <input
                            type="text"
                            placeholder={`Search in ${activeCategoryLabel} by name, email or ID...`}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-2.5 pl-10 text-sm text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                          />
                          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        </div>
                        {searchQuery.trim() && hasMoreOnServer && (
                          <button
                            type="button"
                            disabled={loadingAllForAction}
                            onClick={() => fetchAllRemainingForGrade(selectedGrade)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 px-3.5 py-2 text-xs font-bold border border-blue-200/70 transition cursor-pointer shrink-0 disabled:opacity-60"
                          >
                            {loadingAllForAction ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Search className="h-3.5 w-3.5" />
                            )}
                            <span>Search All Pages</span>
                          </button>
                        )}
                      </div>

                      {loadingStudents && activeCache.items.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/40 px-4 py-14 text-slate-500 text-center flex-1">
                          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                          <p className="text-xs font-semibold text-slate-500">
                            Loading {activeCategoryLabel} students...
                          </p>
                        </div>
                      ) : filteredStudents.length === 0 ? (
                        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-4 py-12 text-slate-500 text-center flex-1">
                          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                            <Users className="h-6 w-6" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-700">No students found in {activeCategoryLabel}</p>
                            <p className="text-xs text-slate-400 mt-1">
                              {searchQuery
                                ? hasMoreOnServer
                                  ? 'Not found on loaded pages — click "Search All Pages" above to check the rest'
                                  : "Try modifying your search query"
                                : "No students are currently registered under this grade"}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          <motion.div
                            layout
                            className={studentViewMode === "list" ? "flex flex-col gap-3" : "grid gap-4 sm:grid-cols-2"}
                          >
                            <AnimatePresence mode="popLayout">
                              {currentStudents.map((student) => {
                                const isApproved = (student.preferredTeachers || []).some(
                                  (pt) => pt.preferredTeacherId === teacher?.uid && pt.status === "active"
                                );

                                if (studentViewMode === "list") {
                                  return (
                                    <motion.div
                                      layout
                                      initial={{ opacity: 0, y: 12 }}
                                      animate={{ opacity: 1, y: 0 }}
                                      exit={{ opacity: 0, scale: 0.95 }}
                                      transition={{ duration: 0.2 }}
                                      key={student.id}
                                      className="group relative flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-slate-200/60 bg-white p-4 shadow-sm hover:shadow-md transition-all duration-300 hover:border-blue-300/60"
                                    >
                                      {/* Left profile/info */}
                                      <div className="flex items-center gap-4 min-w-0 flex-1">
                                        <div className="relative flex-shrink-0">
                                          <Link to={`/students/${student.id}`} className="hover:opacity-85 transition-opacity">
                                            <img
                                              src={
                                                student.studentImage ||
                                                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256"
                                              }
                                              alt={student.fullName}
                                              className="h-12 w-12 rounded-xl object-cover border border-slate-100 shadow-sm"
                                            />
                                          </Link>
                                          <span
                                            className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-white text-[7px] font-bold text-white shadow-sm ${isApproved ? "bg-emerald-500" : "bg-amber-500"
                                              }`}
                                          >
                                            {isApproved ? "A" : "P"}
                                          </span>
                                        </div>

                                        <div className="min-w-0 flex-1 grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-4 md:items-center">
                                          <div className="min-w-0">
                                            <Link
                                              to={`/students/${student.id}`}
                                              className="text-sm font-bold text-slate-900 truncate hover:text-blue-600 transition-colors block"
                                            >
                                              {student.fullName}
                                            </Link>
                                            <div className="flex items-center gap-2 mt-0.5">
                                              <p className="text-xs text-slate-400 truncate flex items-center gap-1">
                                                <Mail className="h-3 w-3" />
                                                {student.email}
                                              </p>
                                              {student.studentId && (
                                                <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-100/80">
                                                  {student.studentId}
                                                </span>
                                              )}
                                            </div>
                                          </div>

                                          <div className="flex flex-wrap items-center gap-2">
                                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 border border-slate-100 px-2 py-0.5 text-[9px] font-semibold text-slate-650">
                                              <GraduationCap className="h-2.5 w-2.5 text-indigo-500" />
                                              {student.grade
                                                ? `Grade ${student.grade}`
                                                : student.course === "al-ict"
                                                  ? "A/L"
                                                  : student.course === "ol-ict"
                                                    ? "O/L"
                                                    : student.course === "other"
                                                      ? "Other"
                                                      : "General"}
                                            </span>
                                            <span
                                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[9px] font-semibold ${isApproved
                                                ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                                                : "bg-amber-50 text-amber-700 border border-amber-100"
                                                }`}
                                            >
                                              {isApproved ? "Active" : "Pending"}
                                            </span>
                                          </div>

                                          <div className="min-w-0 hidden md:block text-xs font-semibold text-slate-500">
                                            {student.marks && student.marks.length > 0 ? (
                                              <span className="truncate block">
                                                Last: <strong className="text-blue-600">{student.marks[student.marks.length - 1].subject}:</strong> {student.marks[student.marks.length - 1].score}
                                              </span>
                                            ) : (
                                              <span className="text-slate-400 italic">No marks logged</span>
                                            )}
                                          </div>
                                        </div>
                                      </div>

                                      {/* Right Actions */}
                                      <div className="flex items-center gap-2 shrink-0 md:border-l md:border-slate-100 md:pl-4">
                                        <button
                                          onClick={() => openModal(student)}
                                          className="inline-flex items-center justify-center gap-1 rounded-lg bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-600 px-3 py-1.5 text-xs font-semibold border border-blue-100 cursor-pointer active:scale-95 duration-150 animate-all"
                                        >
                                          <NotebookPen className="h-3 w-3" />
                                          Marks
                                        </button>

                                        {!isApproved ? (
                                          <button
                                            onClick={() => updateStudentStatus(student.id, "active")}
                                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-600 px-3 py-1.5 text-xs font-semibold border border-emerald-100 cursor-pointer active:scale-95 duration-150 animate-all"
                                          >
                                            <CheckCircle2 className="h-3 w-3" />
                                            Activate
                                          </button>
                                        ) : (
                                          <button
                                            onClick={() => updateStudentStatus(student.id, "pending")}
                                            className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-50 hover:bg-amber-600 hover:text-white text-amber-600 px-3 py-1.5 text-xs font-semibold border border-amber-100 cursor-pointer active:scale-95 duration-150 animate-all"
                                          >
                                            <Clock3 className="h-3 w-3" />
                                            Suspend
                                          </button>
                                        )}

                                        <button
                                          disabled={!isApproved}
                                          onClick={() => isApproved && setStudentToDelete(student)}
                                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition duration-150 ${isApproved
                                            ? "bg-red-50 hover:bg-red-600 hover:text-white text-red-600 border-red-100 active:scale-95 cursor-pointer"
                                            : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-50"
                                            }`}
                                          title={isApproved ? "Delete Student" : "Cannot delete student before approval"}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </button>
                                      </div>
                                    </motion.div>
                                  );
                                }

                                return (
                                  <motion.div
                                    layout
                                    initial={{ opacity: 0, y: 12 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    transition={{ duration: 0.2 }}
                                    key={student.id}
                                    className="group relative flex flex-col rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm hover:shadow-md transition-all duration-300 hover:border-blue-300/60"
                                  >
                                    <div className="flex items-start gap-4">
                                      <div className="relative flex-shrink-0">
                                        <Link to={`/students/${student.id}`} className="hover:opacity-85 transition-opacity">
                                          <img
                                            src={
                                              student.studentImage ||
                                              "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256"
                                            }
                                            alt={student.fullName}
                                            className="h-16 w-16 rounded-2xl object-cover border-2 border-slate-100 shadow-sm group-hover:border-blue-200 transition-colors"
                                          />
                                        </Link>
                                        <span
                                          className={`absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border-2 border-white text-[8px] font-bold text-white shadow-sm ${isApproved ? "bg-emerald-500" : "bg-amber-500"
                                            }`}
                                        >
                                          {isApproved ? "A" : "P"}
                                        </span>
                                      </div>

                                      <div className="min-w-0 flex-1">
                                        <Link
                                          to={`/students/${student.id}`}
                                          className="text-md font-bold text-slate-900 truncate hover:text-blue-600 transition-colors block"
                                        >
                                          {student.fullName}
                                        </Link>

                                        <div className="flex items-center gap-2 mt-1">
                                          <p className="text-xs text-slate-500 truncate flex items-center gap-1.5 font-medium">
                                            <Mail className="h-3.5 w-3.5 text-slate-400" />
                                            {student.email}
                                          </p>
                                          {student.studentId && (
                                            <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded border border-blue-100/80">
                                              {student.studentId}
                                            </span>
                                          )}
                                        </div>

                                        <div className="flex items-center gap-2 mt-2">
                                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-50 border border-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-660">
                                            <GraduationCap className="h-3 w-3 text-indigo-500" />
                                            {student.grade
                                              ? `Grade ${student.grade}`
                                              : student.course === "al-ict"
                                                ? "A/L"
                                                : student.course === "ol-ict"
                                                  ? "O/L"
                                                  : student.course === "other"
                                                    ? "Other"
                                                    : "General"}
                                          </span>
                                          <span
                                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ${isApproved
                                              ? "bg-emerald-50 text-emerald-700 border border-emerald-100"
                                              : "bg-amber-50 text-amber-700 border border-amber-100"
                                              }`}
                                          >
                                            {isApproved ? "Active" : "Pending"}
                                          </span>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Student Marks Showcase */}
                                    <div className="mt-4 pt-3 border-t border-slate-100/80 flex-1">
                                      <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                                        Academic Marks
                                      </p>
                                      {student.marks && student.marks.length > 0 ? (
                                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                                          {student.marks.map((mark, index) => (
                                            <div
                                              key={index}
                                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50/50 border border-blue-100/50 px-2 py-1 text-xs text-slate-700"
                                            >
                                              <span className="font-semibold text-blue-600">{mark.subject}:</span>
                                              <span className="font-bold text-slate-800">{mark.score}</span>
                                              <span className="text-[9px] text-slate-400">({new Date(mark.date).toLocaleDateString()})</span>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <p className="text-xs text-slate-400 italic">
                                          No records submitted yet.
                                        </p>
                                      )}
                                    </div>

                                    {/* Quick Student Actions */}
                                    <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-1 flex-wrap">
                                      <button
                                        onClick={() => openModal(student)}
                                        className="inline-flex flex-1 min-w-[70px] items-center justify-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-600 border border-blue-100 transition hover:bg-blue-600 hover:text-white cursor-pointer active:scale-95 duration-150"
                                      >
                                        <NotebookPen className="h-3.5 w-3.5" />
                                        Marks
                                      </button>

                                      {!isApproved ? (
                                        <button
                                          onClick={() => updateStudentStatus(student.id, "active")}
                                          className="inline-flex flex-1 min-w-[70px] items-center justify-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-600 border border-emerald-100 transition hover:bg-emerald-600 hover:text-white cursor-pointer active:scale-95 duration-150"
                                        >
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                          Activate
                                        </button>
                                      ) : (
                                        <button
                                          onClick={() => updateStudentStatus(student.id, "pending")}
                                          className="inline-flex flex-1 min-w-[70px] items-center justify-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-600 border border-amber-100 transition hover:bg-amber-600 hover:text-white cursor-pointer active:scale-95 duration-150"
                                        >
                                          <Clock3 className="h-3.5 w-3.5" />
                                          Suspend
                                        </button>
                                      )}

                                      <button
                                        disabled={!isApproved}
                                        onClick={() => isApproved && setStudentToDelete(student)}
                                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition duration-150 ${isApproved
                                          ? "bg-red-50 hover:bg-red-600 hover:text-white text-red-600 border-red-100 active:scale-95 cursor-pointer"
                                          : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-50"
                                          }`}
                                        title={isApproved ? "Delete Student" : "Cannot delete student before approval"}
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </motion.div>
                                );
                              })}
                            </AnimatePresence>
                          </motion.div>

                          {/* Delete Confirmation Modal */}
                          {studentToDelete && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
                              <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-100">
                                <h3 className="text-lg font-bold text-slate-900">
                                  Remove Student Association
                                </h3>
                                <p className="mt-2 text-sm text-slate-500 leading-relaxed">
                                  Are you sure you want to remove <span className="font-semibold text-slate-800">{studentToDelete.fullName}</span> from your panel? This will dissociate the student from your account. If this student has no other associated teachers, their record will be deleted from the system.
                                </p>

                                <div className="mt-6 flex justify-end gap-3">
                                  <button
                                    onClick={() => setStudentToDelete(null)}
                                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer transition"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    onClick={() => handleDeleteStudent(studentToDelete)}
                                    className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 cursor-pointer shadow-md shadow-red-500/10 transition"
                                  >
                                    Remove Student
                                  </button>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* Server-Side Pagination control */}
                          {(totalLoadedPages > 1 || (!searchQuery.trim() && hasMoreOnServer)) && (
                            <div className="mt-8 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                              <div className="text-xs font-semibold text-slate-500">
                                Page {currentPage} • Showing {indexOfFirstStudent + 1} to{" "}
                                {Math.min(indexOfLastStudent, filteredStudents.length)}
                                {!searchQuery.trim() && hasMoreOnServer
                                  ? " (more on server)"
                                  : ` of ${filteredStudents.length} students`}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={handlePrevPage}
                                  disabled={currentPage === 1 || loadingStudents}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                                >
                                  <ChevronLeft className="h-4 w-4" />
                                  Previous
                                </button>
                                <div className="flex items-center gap-1">
                                  {[...Array(totalLoadedPages)].map((_, i) => (
                                    <button
                                      key={i + 1}
                                      type="button"
                                      disabled={loadingStudents}
                                      onClick={() => handlePageChange(i + 1)}
                                      className={`h-8 w-8 rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer ${currentPage === i + 1
                                        ? "bg-blue-600 text-white shadow-md shadow-blue-500/10"
                                        : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                                        }`}
                                    >
                                      {i + 1}
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={handleNextPage}
                                  disabled={!canGoNext || loadingStudents}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
                                >
                                  {loadingStudents ? (
                                    <>
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      <span>Loading...</span>
                                    </>
                                  ) : (
                                    <>
                                      <span>Next</span>
                                      <ChevronRight className="h-4 w-4" />
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Right Sidebar */}
              <div className="space-y-6">
                {/* Homework */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                        <NotebookPen className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            Homework
                          </h3>
                          <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                            {filteredHomework.length}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <select
                          value={selectedGradeHomework}
                          onChange={(e) => setSelectedGradeHomework(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 pr-6 text-[11px] font-semibold text-slate-700 appearance-none focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 cursor-pointer"
                        >
                          <option value="all">All Grades</option>
                          <option value="Grade 6">Grade 6</option>
                          <option value="Grade 7">Grade 7</option>
                          <option value="Grade 8">Grade 8</option>
                          <option value="Grade 9">Grade 9</option>
                          <option value="Grade 10">Grade 10</option>
                          <option value="Grade 11">Grade 11</option>
                          <option value="O/L">O/L</option>
                          <option value="A/L">A/L</option>
                          <option value="Other">Other</option>
                        </select>
                        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          <ChevronRight className="h-3 w-3 rotate-90" />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate("/homework")}
                        className="text-[11px] font-bold text-sky-600 hover:underline cursor-pointer"
                        title="Manage Homework"
                      >
                        Manage
                      </button>
                    </div>
                  </div>
                  <div className="p-2">
                    {filteredHomework.length === 0 ? (
                      <div className="p-3">
                        <EmptyState label="No homework for this grade" />
                      </div>
                    ) : (
                      <ul className="max-h-[300px] overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/80">
                        {filteredHomework.map((hw) => {
                          const dateStr = formatItemDate(hw.createdAt);
                          return (
                            <li
                              key={hw.id}
                              className="px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl transition-colors"
                            >
                              <div className="flex items-start gap-3">
                                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-sky-500" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-[13px] font-medium text-slate-800 leading-relaxed break-words">
                                    {hw.task}
                                  </p>
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    {hw.grades &&
                                      hw.grades.map((g, idx) => (
                                        <span
                                          key={idx}
                                          className="rounded-md bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700"
                                        >
                                          {g}
                                        </span>
                                      ))}
                                    {dateStr && (
                                      <span className="ml-auto text-[10px] font-medium text-slate-400">
                                        {dateStr}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Materials */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <BookOpen className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            Materials
                          </h3>
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                            {filteredMaterials.length}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <select
                          value={selectedGradeMaterials}
                          onChange={(e) => setSelectedGradeMaterials(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 pr-6 text-[11px] font-semibold text-slate-700 appearance-none focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer"
                        >
                          <option value="all">All Grades</option>
                          <option value="Grade 6">Grade 6</option>
                          <option value="Grade 7">Grade 7</option>
                          <option value="Grade 8">Grade 8</option>
                          <option value="Grade 9">Grade 9</option>
                          <option value="Grade 10">Grade 10</option>
                          <option value="Grade 11">Grade 11</option>
                          <option value="O/L">O/L</option>
                          <option value="A/L">A/L</option>
                          <option value="Other">Other</option>
                        </select>
                        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          <ChevronRight className="h-3 w-3 rotate-90" />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate("/materials")}
                        className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer"
                        title="Manage Materials"
                      >
                        Manage
                      </button>
                    </div>
                  </div>
                  <div className="p-2">
                    {filteredMaterials.length === 0 ? (
                      <div className="p-3">
                        <EmptyState label="No materials for this grade" />
                      </div>
                    ) : (
                      <ul className="max-h-[320px] overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/80">
                        {filteredMaterials.map((mat) => {
                          const dateStr = formatItemDate(mat.createdAt);
                          return (
                            <li key={mat.id}>
                              <a
                                href={mat.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group flex items-start justify-between gap-3 rounded-xl px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                              >
                                <div className="flex items-start gap-3 min-w-0 flex-1">
                                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 group-hover:scale-105 transition-transform">
                                    <FileText className="h-4 w-4" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <p className="text-[13px] font-semibold text-slate-900 group-hover:text-indigo-600 leading-snug transition-colors break-words">
                                      {mat.title}
                                    </p>
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                      {mat.grades &&
                                        mat.grades.map((g, idx) => (
                                          <span
                                            key={idx}
                                            className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                                          >
                                            {g}
                                          </span>
                                        ))}
                                      {dateStr && (
                                        <span className="text-[10px] font-medium text-slate-400">
                                          • {dateStr}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <ExternalLink className="mt-1 h-4 w-4 shrink-0 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                              </a>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Notices */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                        <Bell className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            Notices
                          </h3>
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            {filteredNotices.length}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="relative">
                        <select
                          value={selectedGradeNotices}
                          onChange={(e) => setSelectedGradeNotices(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 pr-6 text-[11px] font-semibold text-slate-700 appearance-none focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 cursor-pointer"
                        >
                          <option value="all">All Grades</option>
                          <option value="Grade 6">Grade 6</option>
                          <option value="Grade 7">Grade 7</option>
                          <option value="Grade 8">Grade 8</option>
                          <option value="Grade 9">Grade 9</option>
                          <option value="Grade 10">Grade 10</option>
                          <option value="Grade 11">Grade 11</option>
                          <option value="O/L">O/L</option>
                          <option value="A/L">A/L</option>
                          <option value="Other">Other</option>
                        </select>
                        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                          <ChevronRight className="h-3 w-3 rotate-90" />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate("/notices")}
                        className="text-[11px] font-bold text-amber-600 hover:underline cursor-pointer"
                        title="Manage Notices"
                      >
                        Manage
                      </button>
                    </div>
                  </div>
                  <div className="p-2">
                    {filteredNotices.length === 0 ? (
                      <div className="p-3">
                        <EmptyState label="No notices for this grade" />
                      </div>
                    ) : (
                      <ul className="max-h-[340px] overflow-y-auto custom-scrollbar divide-y divide-slate-100 dark:divide-slate-800/80">
                        {filteredNotices.map((notice) => {
                          const dateStr = formatItemDate(notice.createdAt);
                          return (
                            <li
                              key={notice.id}
                              className="px-3.5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded-xl transition-colors"
                            >
                              <div className="flex items-start gap-3">
                                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                                <div className="min-w-0 flex-1">
                                  <p className="text-[13px] font-medium text-slate-800 leading-relaxed whitespace-pre-line break-words">
                                    {notice.content}
                                  </p>
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    {notice.grades &&
                                      notice.grades.map((g, idx) => (
                                        <span
                                          key={idx}
                                          className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700"
                                        >
                                          {g}
                                        </span>
                                      ))}
                                    {dateStr && (
                                      <span className="ml-auto text-[10px] font-medium text-slate-400">
                                        {dateStr}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <MarkModal
        isOpen={isModalOpen}
        onClose={closeModal}
        student={selectedStudent}
        teacherId={teacher?.uid}
        onMarkAdded={handleMarkAdded}
      />
      {/* Add Resource Folder Modal */}
      <AddResourceFolderModal
        isOpen={isAddFolderModalOpen}
        onClose={() => setIsAddFolderModalOpen(false)}
        teacher={teacher}
      />
      {/* Shift / Promote Students Modal */}
      <PromoteGradeModal
        isOpen={isPromoteModalOpen}
        onClose={() => setIsPromoteModalOpen(false)}
        currentGradeKey={selectedGrade}
        currentGradeLabel={activeCategoryLabel}
        studentsInGrade={studentsInSelectedGrade}
        gradeCategories={gradeCategories}
        onPromoted={handleStudentsPromoted}
      />
      {/* Teacher Change Password Modal */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
      {/* Teacher Timetable Manager Modal */}
      <TimetableModal
        isOpen={isTimetableModalOpen}
        onClose={() => setIsTimetableModalOpen(false)}
        teacher={teacher}
      />
      {/* Teacher Online Video Lessons & Single-Use Codes Modal */}
      <VideoLessonsModal
        open={isVideoModalOpen}
        onClose={() => setIsVideoModalOpen(false)}
        teacher={teacher}
      />
      {isEditProfileOpen && (
        <UpdateTeacherForm
          teacher={{ id: teacher.uid, ...teacher }}
          onClose={() => setIsEditProfileOpen(false)}
          onTeacherUpdated={async () => {
            try {
              const docRef = doc(db, "teachers", teacher.uid);
              const docSnap = await getDoc(docRef);
              if (docSnap.exists()) {
                setTeacher({ uid: teacher.uid, ...docSnap.data() });
              }
            } catch (err) {
              console.error("Failed to reload profile after edit:", err);
            }
          }}
        />
      )}
    </div>

  );
}

/* Helper Components */
function TopLink({ onClick, icon, label, accent = "hover:text-blue-600" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold text-slate-600 dark:text-slate-300 transition-all duration-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 ${accent} active:scale-95 cursor-pointer whitespace-nowrap`}
    >
      <span className="transition-transform duration-200 group-hover:scale-110">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  );
}

function MobileLink({ onClick, icon, iconBg = "bg-slate-100", label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 transition hover:bg-slate-100/80 dark:hover:bg-slate-800/70 active:scale-[0.99] cursor-pointer"
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
        {icon}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function StatCard({ label, value, icon }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-100 bg-slate-50/50 p-4 text-center shadow-xs transition hover:bg-slate-50 hover:shadow-sm">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-slate-100 shadow-sm mb-2 text-slate-600">
        {icon}
      </div>
      <div className="text-xl font-extrabold text-slate-900 tracking-tight">{value}</div>
      <div className="mt-1 text-[11px] font-bold text-slate-400 uppercase tracking-wider">{label}</div>
    </div>
  );
}

function Shortcut({ icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className="group flex w-full items-center justify-between rounded-xl border border-slate-200/60 bg-white px-3.5 py-2.5 text-left transition-all hover:bg-blue-50/30 hover:border-blue-200/50 active:scale-[0.98] cursor-pointer"
    >
      <span className="inline-flex items-center gap-2.5 text-xs font-bold text-slate-700">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 border border-slate-100 group-hover:bg-white group-hover:border-blue-100 transition-colors">
          {icon}
        </span>
        {label}
      </span>
      <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1" />
    </button>
  );
}

function EmptyState({ label }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/30 px-4 py-8 text-center text-slate-500">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
        <MessageSquare className="h-4 w-4" />
      </div>
      <p className="text-xs font-semibold text-slate-400">{label}</p>
    </div>
  );
}

export default Dashboard;

