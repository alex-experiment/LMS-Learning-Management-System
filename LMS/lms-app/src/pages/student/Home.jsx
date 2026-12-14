// src/pages/Home.jsx
// Redesigned: Modern aesthetic, tabbed layout, gamification widgets (Pomodoro & Notepad), interactive performance chart

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { auth, db } from "../../config/firebase";
import {
  onAuthStateChanged,
  signOut,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updateEmail,
  updatePassword,
} from "firebase/auth";
import {
  doc,
  getDoc,
  collection,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  where,
  documentId,
  limit,
  updateDoc,
} from "firebase/firestore";
import { useNavigate } from "react-router-dom";
import TeacherModal from "../../components/modals/TeacherModal.jsx";
import StudentVideoLessonsSection from "../../components/student/StudentVideoLessonsSection.jsx";
import LoadingSpinner from "../../components/common/LoadingSpinner.jsx";
import logo from "../../assets/logo.jpg";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

// Icons
import {
  User,
  School,
  Cake,
  Phone,
  MapPin,
  Users,
  Megaphone,
  NotebookPen,
  BookOpen,
  Bell,
  Mail,
  X,
  Link as LinkIcon,
  LogOut,
  ExternalLink,
  Award,
  ChevronRight,
  Calendar,
  TrendingUp,
  Play,
  Pause,
  RotateCcw,
  CheckCircle,
  Clock,
  Sparkles,
  AlertCircle,
  FileText,
  ChevronDown,
  Check,
  BookOpenText,
  Edit3,
  Camera,
  Video,
  UploadCloud,
  Eye,
  EyeOff,
} from "lucide-react";



const subjectHue = (s = "") => {
  const t = s.toLowerCase();
  if (t.includes("math")) return "indigo";
  if (t.includes("science") || t.includes("biology") || t.includes("physics"))
    return "emerald";
  if (t.includes("english")) return "violet";
  if (t.includes("history")) return "amber";
  if (t.includes("ict") || t.includes("it") || t.includes("computer"))
    return "cyan";
  if (t.includes("music")) return "rose";
  return "sky";
};

const badgeByHue = {
  indigo: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  cyan: "bg-cyan-50 text-cyan-700 ring-cyan-200",
  rose: "bg-rose-50 text-rose-700 ring-rose-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
};

const getPerformanceBadge = (score) => {
  if (score >= 90) return "bg-emerald-100 text-emerald-800 ring-emerald-300";
  if (score >= 75) return "bg-blue-100 text-blue-800 ring-blue-300";
  if (score >= 60) return "bg-amber-100 text-amber-800 ring-amber-300";
  return "bg-red-100 text-red-800 ring-red-300";
};

const getPerformanceLabel = (score) => {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 60) return "Average";
  return "Needs Improvement";
};

const quotes = [
  "The expert in anything was once a beginner. Keep learning! 🌟",
  "Believe you can and you're halfway there. 💪",
  "Education is the most powerful weapon which you can use to change the world. 🌍",
  "Success is the sum of small efforts, repeated day in and day out. 🎯",
  "Your focus determines your reality. Stay focused! 🚀",
  "Mistakes are proof that you are trying. Don't give up! 🌱",
  "The beautiful thing about learning is that no one can take it away from you. 📚",
];

function Home() {
  const [profile, setProfile] = useState(null);
  const [teachers, setTeachers] = useState([]);
  const [notices, setNotices] = useState({});
  const [homework, setHomework] = useState({});
  const [materials, setMaterials] = useState({});
  const [marks, setMarks] = useState([]);

  // Navigation State
  const [activeTab, setActiveTab] = useState("overview"); // "overview", "teachers", "grades"

  // Widget States
  const [currentTime, setCurrentTime] = useState(new Date());
  const [quote, setQuote] = useState("");
  const [notes, setNotes] = useState(() => {
    return localStorage.getItem("student_notes") || "";
  });

  // Pomodoro Focus Timer
  const [pomodoroTime, setPomodoroTime] = useState(25 * 60);
  const [pomodoroActive, setPomodoroActive] = useState(false);
  const [pomodoroMode, setPomodoroMode] = useState("focus"); // "focus", "short", "long"
  const [pomodoroTotal, setPomodoroTotal] = useState(25 * 60);

  const [selectedTeacher, setSelectedTeacher] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [marksModalOpen, setMarksModalOpen] = useState(false);

  // Per-Teacher Active Category inside My Teachers
  // maps teacherId -> "materials" | "homework" | "notices"
  const [teacherInnerTabs, setTeacherInnerTabs] = useState({});

  // Real-time Notice & Announcement Popup States
  const [specialNotices, setSpecialNotices] = useState([]);
  const [activeNoticePopup, setActiveNoticePopup] = useState(null);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [readNoticeIds, setReadNoticeIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("read_notice_ids") || "[]");
    } catch {
      return [];
    }
  });

  const markNoticeAsRead = (id) => {
    if (!id) return;
    setReadNoticeIds((prev) => {
      if (prev.includes(id)) return prev;
      const updated = [...prev, id];
      localStorage.setItem("read_notice_ids", JSON.stringify(updated));
      return updated;
    });
  };

  const navigate = useNavigate();

  // Live Clock effect
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Quotes rotation
  useEffect(() => {
    const randomIdx = Math.floor(Math.random() * quotes.length);
    setQuote(quotes[randomIdx]);
  }, []);

  const refreshQuote = () => {
    const randomIdx = Math.floor(Math.random() * quotes.length);
    setQuote(quotes[randomIdx]);
  };

  // Notes update
  const handleNotesChange = (e) => {
    setNotes(e.target.value);
    localStorage.setItem("student_notes", e.target.value);
  };

  // Edit Profile Modal States
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [changePassword, setChangePassword] = useState(false);
  const [profilePhotoMode, setProfilePhotoMode] = useState("upload"); // "upload" | "url"
  const [showProfilePasswords, setShowProfilePasswords] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: "",
    school: "",
    address: "",
    contactNumber: "",
    birthday: "",
    guardianName: "",
    email: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    studentImage: "",
  });

  const handleProfilePhotoFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file (JPG, PNG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 500;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/jpeg", 0.8);
        setEditForm((prev) => ({ ...prev, studentImage: compressed }));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const startEditing = () => {
    setEditForm({
      fullName: profile?.fullName || "",
      school: profile?.school || "",
      address: profile?.address || "",
      contactNumber: profile?.contactNumber || "",
      birthday: profile?.birthday || "",
      guardianName: profile?.guardianName || "",
      email: auth.currentUser?.email || profile?.email || "",
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
      studentImage: profile?.studentImage || "",
    });
    setChangePassword(false);
    setShowProfilePasswords(false);
    setProfilePhotoMode("upload");
    setIsProfileModalOpen(true);
  };

  const saveProfile = async () => {
    if (!editForm.fullName.trim()) {
      toast.error("Full name cannot be empty.");
      return;
    }

    // Basic verification
    const emailChanged = editForm.email.trim() !== (auth.currentUser?.email || profile.email || "");
    const passwordChanged = changePassword && editForm.newPassword.length > 0;

    if (emailChanged || passwordChanged) {
      if (!editForm.currentPassword) {
        toast.error("Current password is required to update email or password.");
        return;
      }
      if (passwordChanged) {
        if (editForm.newPassword !== editForm.confirmPassword) {
          toast.error("New password and confirmation password do not match.");
          return;
        }
        if (editForm.newPassword.length < 6) {
          toast.error("New password must be at least 6 characters.");
          return;
        }
      }
    }

    toast.loading("Saving changes...", { id: "saving-profile" });
    try {
      const user = auth.currentUser;

      // If email or password is being changed, re-authenticate first
      if (emailChanged || passwordChanged) {
        const credential = EmailAuthProvider.credential(user.email, editForm.currentPassword);
        await reauthenticateWithCredential(user, credential);

        if (emailChanged) {
          await updateEmail(user, editForm.email.trim());
        }
        if (passwordChanged) {
          await updatePassword(user, editForm.newPassword);
        }
      }

      // Update Firestore document
      const studentDocRef = doc(db, "students", user.uid);
      const updates = {
        fullName: editForm.fullName.trim(),
        school: editForm.school.trim(),
        address: editForm.address.trim(),
        contactNumber: editForm.contactNumber.trim(),
        birthday: editForm.birthday,
        guardianName: editForm.guardianName.trim(),
        studentImage: editForm.studentImage,
      };

      if (profile.email !== undefined || emailChanged) {
        updates.email = editForm.email.trim();
      }

      await updateDoc(studentDocRef, updates);

      setProfile((prev) => ({
        ...prev,
        ...updates,
      }));
      setIsProfileModalOpen(false);
      toast.dismiss("saving-profile");
      toast.success("Profile updated successfully!");
    } catch (e) {
      console.error("Failed to update profile:", e);
      toast.dismiss("saving-profile");

      let errMsg = "Failed to update profile. Please try again.";
      if (e.code === "auth/wrong-password" || e.code === "auth/invalid-credential") {
        errMsg = "Incorrect current password.";
      } else if (e.code === "auth/invalid-email") {
        errMsg = "Invalid email format.";
      } else if (e.code === "auth/email-already-in-use") {
        errMsg = "This email is already in use by another account.";
      } else if (e.code === "auth/requires-recent-login") {
        errMsg = "Please log out and log in again to change email/password.";
      } else if (e.message) {
        errMsg = e.message;
      }
      toast.error(errMsg);
    }
  };

  // Synthesize Alarm audio via Web Audio API (no external file dependencies)
  const playAlarm = () => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime); // A5 note
      gain.gain.setValueAtTime(0.35, ctx.currentTime);
      osc.start();

      // Second note chime
      setTimeout(() => {
        osc.frequency.setValueAtTime(1046.5, ctx.currentTime); // C6 note
      }, 250);

      setTimeout(() => {
        osc.stop();
        ctx.close();
      }, 600);
    } catch (e) {
      console.error("Audio Context failed", e);
    }
  };

  // Pomodoro Focus Timer effect
  useEffect(() => {
    let timer = null;
    if (pomodoroActive && pomodoroTime > 0) {
      timer = setInterval(() => {
        setPomodoroTime((prev) => prev - 1);
      }, 1000);
    } else if (pomodoroActive && pomodoroTime === 0) {
      setPomodoroActive(false);
      playAlarm();
      if (pomodoroMode === "focus") {
        toast.success("Focus session complete! Time for a short break. ☕");
        changePomodoroMode("short");
      } else {
        toast.success("Break finished! Let's resume studying. 💪");
        changePomodoroMode("focus");
      }
    }
    return () => clearInterval(timer);
  }, [pomodoroActive, pomodoroTime, pomodoroMode]);

  const changePomodoroMode = (mode) => {
    setPomodoroActive(false);
    setPomodoroMode(mode);
    let duration = 25 * 60;
    if (mode === "short") duration = 5 * 60;
    if (mode === "long") duration = 15 * 60;
    setPomodoroTime(duration);
    setPomodoroTotal(duration);
  };

  const togglePomodoro = () => {
    setPomodoroActive(!pomodoroActive);
  };

  const resetPomodoro = () => {
    setPomodoroActive(false);
    let duration = 25 * 60;
    if (pomodoroMode === "short") duration = 5 * 60;
    if (pomodoroMode === "long") duration = 15 * 60;
    setPomodoroTime(duration);
  };

  const openModal = useCallback((t) => {
    setSelectedTeacher(t);
    setIsModalOpen(true);
    document.body.style.overflow = "hidden";
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedTeacher(null);
    document.body.style.overflow = "";
  }, []);

  const openAllMarksModal = () => {
    setMarksModalOpen(true);
    document.body.style.overflow = "hidden";
  };

  const closeMarksModal = () => {
    setMarksModalOpen(false);
    document.body.style.overflow = "";
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      toast.success("Logged out successfully!");
      navigate("/login");
    } catch (e) {
      console.error("Logout failed:", e);
      toast.error("Logout failed. Please try again.");
    }
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        closeModal();
        closeMarksModal();
      }
    };
    if (isModalOpen || marksModalOpen)
      window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isModalOpen, marksModalOpen]);

  const formatDate = (dateStr) => {
    if (!dateStr) return "N/A";
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  useEffect(() => {
    let isMounted = true;

    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        navigate("/login");
        return;
      }

      try {
        const studentSnap = await getDoc(doc(db, "students", user.uid));
        if (!studentSnap.exists()) {
          toast.error("No student profile found.");
          return;
        }

        const studentData = studentSnap.data();
        if (isMounted) {
          setProfile(studentData);
          setMarks(studentData.marks || []);
        }

        const gradeVal = studentData.grade || "";
        const courseVal = studentData.course || "";
        let studentGrade = "";

        if (courseVal === "al-ict" || gradeVal === "al-ict" || gradeVal === "A/L") {
          studentGrade = "A/L";
        } else if (courseVal === "ol-ict" || gradeVal === "ol-ict" || gradeVal === "O/L") {
          studentGrade = "O/L";
        } else if (courseVal === "other" || gradeVal === "other" || gradeVal === "Other") {
          studentGrade = "Other";
        } else if (gradeVal) {
          const gradeStr = gradeVal.toString();
          studentGrade = gradeStr.startsWith("Grade ") ? gradeStr : `Grade ${gradeStr}`;
        }

        const isPending =
          (studentData.status || "").toLowerCase() === "pending";

        const rawTeachers = Array.isArray(studentData.preferredTeachers)
          ? studentData.preferredTeachers
          : [];
        const preferredTeacherIds = rawTeachers
          .map((t) => (typeof t === "string" ? t : t?.preferredTeacherId))
          .filter(Boolean);

        const marksTeacherIds = (studentData.marks || [])
          .map((m) => m.teacherId)
          .filter(Boolean);

        const teacherIds = Array.from(
          new Set([...preferredTeacherIds, ...marksTeacherIds])
        );

        if (teacherIds.length === 0) {
          if (isMounted) setTeachers([]);
          return;
        }

        let fetchedTeachers = [];
        const chunks = [];
        for (let i = 0; i < teacherIds.length; i += 10) {
          chunks.push(teacherIds.slice(i, i + 10));
        }

        const results = await Promise.all(
          chunks.map(async (ids) => {
            const q = query(
              collection(db, "teachers"),
              where(documentId(), "in", ids)
            );
            const snap = await getDocs(q);
            return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          })
        );
        fetchedTeachers = results.flat();

        if (isMounted) {
          setTeachers(fetchedTeachers);
          // Initialize local inner tab state for each teacher
          const initialInnerTabs = {};
          fetchedTeachers.forEach((t) => {
            initialInnerTabs[t.id] = "homework";
          });
          setTeacherInnerTabs(initialInnerTabs);
        }

        if (!isPending) {
          // Real-time listener for Admin Special Notices
          const qSpecial = query(collection(db, "SpecialNotices"), orderBy("postedAt", "desc"));
          const unsubSpecial = onSnapshot(qSpecial, (snap) => {
            if (!isMounted) return;
            const list = snap.docs.map((d) => ({
              id: d.id,
              type: "special",
              authorName: "EZone Admin",
              title: d.data().title || "Special Notice",
              description: d.data().description || "",
              ...d.data(),
            }));
            setSpecialNotices(list);
          });

          const fetchAndFilterStatic = async (colName, setter, teacherId) => {
            try {
              const q = query(
                collection(db, colName),
                where("teacherId", "==", teacherId),
                limit(50)
              );
              const snap = await getDocs(q);
              if (!isMounted) return;

              let list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
              list.sort(
                (a, b) =>
                  (b.createdAt?.toMillis?.() ?? 0) -
                  (a.createdAt?.toMillis?.() ?? 0)
              );

              // Filter list according to student's registered target audience
              const filteredList = list.filter((item) => {
                if (!item.grades || !Array.isArray(item.grades) || item.grades.length === 0 || item.grades.includes("All Grades")) {
                  return true;
                }
                return item.grades.includes(studentGrade);
              });

              setter((prev) => ({ ...prev, [teacherId]: filteredList }));
            } catch (e) {
              console.error(`Failed to load ${colName}:`, e);
              setter((prev) => ({ ...prev, [teacherId]: [] }));
            }
          };

          const listenToTeacherNotices = (teacherId, teacherName) => {
            const q = query(
              collection(db, "notices"),
              where("teacherId", "==", teacherId),
              limit(50)
            );
            return onSnapshot(q, (snap) => {
              if (!isMounted) return;
              let list = snap.docs.map((d) => ({
                id: d.id,
                type: "teacher",
                teacherId: teacherId,
                authorName: teacherName || "Instructor",
                title: d.data().title || "Class Notice",
                description: d.data().description || d.data().content || d.data().details || "",
                ...d.data(),
              }));
              list.sort(
                (a, b) =>
                  (b.createdAt?.toMillis?.() ?? 0) -
                  (a.createdAt?.toMillis?.() ?? 0)
              );

              const filteredList = list.filter((item) => {
                if (!item.grades || !Array.isArray(item.grades) || item.grades.length === 0 || item.grades.includes("All Grades")) {
                  return true;
                }
                return item.grades.includes(studentGrade);
              });

              setNotices((prev) => ({ ...prev, [teacherId]: filteredList }));
            });
          };

          await Promise.all(
            fetchedTeachers.map((t) =>
              Promise.all([
                fetchAndFilterStatic("homework", setHomework, t.id),
                fetchAndFilterStatic("materials", setMaterials, t.id),
                listenToTeacherNotices(t.id, t.fullName),
              ])
            )
          );
        } else {
          setHomework({});
          setMaterials({});
          setNotices({});
        }
      } catch (err) {
        console.error("Error loading student dashboard:", err);
        toast.error("Failed to load dashboard data.");
      }
    });

    return () => {
      isMounted = false;
      unsub();
    };
  }, [navigate]);

  // Combined notices & unread calculation
  const allCombinedNotices = useMemo(() => {
    const teacherList = Object.values(notices).flat();
    const combined = [...specialNotices, ...teacherList];
    return combined.sort((a, b) => {
      const timeA = a.postedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
      const timeB = b.postedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
      return timeB - timeA;
    });
  }, [specialNotices, notices]);

  const unreadCount = useMemo(() => {
    return allCombinedNotices.filter((n) => !readNoticeIds.includes(n.id)).length;
  }, [allCombinedNotices, readNoticeIds]);

  // Auto-trigger announcement pop-up for unread notices
  useEffect(() => {
    if (allCombinedNotices.length === 0) return;
    const unreadNotice = allCombinedNotices.find((n) => !readNoticeIds.includes(n.id));
    if (unreadNotice && !activeNoticePopup) {
      setActiveNoticePopup(unreadNotice);
    }
  }, [allCombinedNotices, readNoticeIds]);

  // Calculations for Widgets
  const totalHomework = Object.values(homework).flat().length;
  const totalMaterials = Object.values(materials).flat().length;
  const totalNotices = Object.values(notices).flat().length;

  const averageGrade =
    marks.length > 0
      ? Math.round(marks.reduce((acc, m) => acc + m.score, 0) / marks.length)
      : 0;

  const getGPAColor = (avg) => {
    if (avg >= 90) return "text-emerald-500 stroke-emerald-500";
    if (avg >= 75) return "text-blue-500 stroke-blue-500";
    if (avg >= 60) return "text-amber-500 stroke-amber-500";
    return "text-red-500 stroke-red-500";
  };

  const getGreeting = () => {
    const hr = currentTime.getHours();
    if (hr >= 5 && hr < 12) return "Good morning 🌅";
    if (hr >= 12 && hr < 17) return "Good afternoon ⚡";
    return "Good evening 🌙";
  };

  const getGreetingEmoji = () => {
    const hr = currentTime.getHours();
    if (hr >= 5 && hr < 12) return "☀️";
    if (hr >= 12 && hr < 17) return "🔥";
    return "✨";
  };

  if (!profile)
    return <LoadingSpinner text="Setting up your study space..." fullScreen={true} />;

  const isPending = (profile.status || "").toLowerCase() === "pending";

  return (
    <div className="min-h-screen relative bg-slate-50 font-sans text-slate-800 flex flex-col">
      {/* Background Animated Blobs for Atmosphere */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-[-1]">
        <div className="absolute top-[-10%] left-[-10%] h-[50%] w-[50%] rounded-full bg-indigo-200/40 blur-[120px] animate-float-slow" />
        <div className="absolute bottom-[-10%] right-[-10%] h-[50%] w-[50%] rounded-full bg-rose-100/40 blur-[120px] animate-float-medium" />
        <div className="absolute top-[40%] right-[10%] h-[40%] w-[40%] rounded-full bg-sky-200/30 blur-[120px] animate-float-fast" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b bg-white/75 backdrop-blur-md transition-all">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex items-center gap-3 shrink-0">
            <img
              src={logo}
              alt="EZone Logo"
              className="h-10 w-auto object-contain drop-shadow-sm shrink-0"
            />
            <div className="hidden sm:block border-l border-slate-200 dark:border-slate-700 pl-3 whitespace-nowrap">
              <span className="text-[11px] uppercase font-bold tracking-widest text-blue-600 dark:text-blue-400 block leading-tight whitespace-nowrap">
                Student Hub
              </span>
              <span className="text-[10px] font-medium text-slate-500 block whitespace-nowrap">
                Learning Portal
              </span>
            </div>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl shrink-0">
            {[
              { id: "overview", label: "Dashboard", icon: School },
              { id: "videos", label: "Video Lessons", icon: Video },
              { id: "teachers", label: "My Teachers", icon: Users },
              { id: "grades", label: "Grades & Progress", icon: Award },
            ].map((tab) => {
              const TabIcon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 whitespace-nowrap shrink-0 px-3.5 lg:px-4 py-2 text-sm font-semibold rounded-lg transition-all cursor-pointer ${isActive
                    ? "bg-white text-blue-600 shadow-sm"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/40"
                    }`}
                >
                  <TabIcon className="h-4 w-4 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Notification Bell Dropdown */}
            <div className="relative">
              <button
                onClick={() => setIsBellOpen(!isBellOpen)}
                className="relative p-2.5 rounded-full bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-slate-700 dark:text-slate-200 cursor-pointer shadow-sm"
                title="Notices & Announcements"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-black text-white shadow-md animate-pulse">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>

              {/* Bell Dropdown Menu */}
              {isBellOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 z-50 p-4 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                      <Bell className="h-4 w-4 text-blue-500" />
                      Announcements ({allCombinedNotices.length})
                    </h4>
                    {unreadCount > 0 && (
                      <span className="text-[10px] font-bold bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 px-2.5 py-0.5 rounded-full">
                        {unreadCount} Unread
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto custom-scrollbar">
                    {allCombinedNotices.length === 0 ? (
                      <p className="text-center text-slate-400 text-xs py-6">No notices at this time</p>
                    ) : (
                      allCombinedNotices.map((n) => {
                        const isRead = readNoticeIds.includes(n.id);
                        return (
                          <button
                            key={n.id}
                            onClick={() => {
                              setActiveNoticePopup(n);
                              setIsBellOpen(false);
                              document.body.style.overflow = "hidden";
                            }}
                            className={`w-full text-left p-3 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer ${
                              !isRead
                                ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800"
                                : "bg-slate-50/50 dark:bg-slate-950/20 border-slate-100 dark:border-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800/40"
                            }`}
                          >
                            <div className={`p-2 rounded-xl shrink-0 ${n.type === "special" ? "bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400" : "bg-blue-100 text-blue-600 dark:bg-blue-950 dark:text-blue-400"}`}>
                              <Megaphone className="h-4 w-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={`text-xs font-bold truncate ${!isRead ? "text-blue-900 dark:text-blue-200" : "text-slate-800 dark:text-slate-200"}`}>
                                {n.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {n.authorName || "Instructor"}
                              </p>
                            </div>
                            {!isRead && <span className="h-2 w-2 rounded-full bg-blue-600 shrink-0 mt-1" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => navigate("/ask")}
              className="relative p-2.5 rounded-full bg-white dark:bg-slate-900 ring-1 ring-slate-200 dark:ring-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-slate-700 dark:text-slate-200 shadow-sm cursor-pointer"
              title="Ask Teacher"
              aria-label="Ask Teacher"
            >
              <Mail className="h-4 w-4" />
            </button>

            {/* Profile Avatar Button */}
            <button
              onClick={startEditing}
              className="flex items-center gap-2 p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition group cursor-pointer"
              title="Edit Student Profile"
            >
              <img
                src={profile.studentImage || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200"}
                alt="Profile Avatar"
                className="h-9 w-9 rounded-full object-cover ring-2 ring-blue-500/80 group-hover:scale-105 transition-transform"
              />
            </button>

            <button
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-sm font-medium transition shadow-md shadow-slate-950/10 cursor-pointer"
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Page Area */}
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 md:py-8 z-10">
        {/* Mobile Tab Switcher */}
        <div className="mb-5 flex md:hidden items-center gap-1.5 overflow-x-auto rounded-2xl bg-slate-100/90 dark:bg-slate-900 p-1.5 ring-1 ring-slate-200/80 dark:ring-slate-800">
          {[
            { id: "overview", label: "Home", icon: School },
            { id: "videos", label: "Videos", icon: Video },
            { id: "teachers", label: "Teachers", icon: Users },
            { id: "grades", label: "Grades", icon: Award },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition ${
                  isActive
                    ? "bg-white dark:bg-slate-800 text-blue-600 shadow-sm"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                <TabIcon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          {/* Tab contents wrapper */}
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.25 }}
            className="space-y-8"
          >
            {/* OVERVIEW / DASHBOARD TAB */}
            {activeTab === "overview" && (
              <div className="grid gap-8">
                {/* Dynamic greeting banner */}
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-blue-950 px-8 py-8 text-white shadow-xl shadow-indigo-950/20">
                  <div className="absolute right-0 top-0 h-full w-1/3 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-500/20 via-transparent to-transparent pointer-events-none" />

                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="space-y-3">
                      <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-semibold backdrop-blur-sm">
                        <Clock className="h-3.5 w-3.5 text-blue-400" />
                        <span>
                          {currentTime.toLocaleDateString("en-US", {
                            weekday: "long",
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        <span className="text-white/40">•</span>
                        <span className="text-blue-200">
                          {currentTime.toLocaleTimeString("en-US", {
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </span>
                      </div>
                      <h2 className="text-3xl font-bold tracking-tight">
                        {getGreeting()}, {profile.fullName.split(" ")[0]}! {getGreetingEmoji()}
                      </h2>
                      <p className="text-slate-300 text-sm max-w-xl italic leading-relaxed">
                        "{quote}"
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      <button
                        onClick={refreshQuote}
                        className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                        title="New quote"
                      >
                        <Sparkles className="h-4 w-4" />
                      </button>

                      {/* Clickable Profile Avatar */}
                      <button
                        onClick={startEditing}
                        className="relative group shrink-0 cursor-pointer"
                        title="Click to edit profile"
                      >
                        <img
                          src={profile.studentImage || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200"}
                          alt="Profile avatar"
                          className="h-16 w-16 rounded-2xl border-2 border-blue-500 object-cover shadow-lg group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Camera className="h-5 w-5 text-white" />
                        </div>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quick Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    {
                      label: "Assigned Teachers",
                      value: teachers.length,
                      icon: Users,
                      color: "from-violet-500 to-purple-600",
                      lightColor: "bg-purple-50 text-purple-700 ring-purple-100",
                      action: () => setActiveTab("teachers"),
                    },
                    {
                      label: "Pending Homework",
                      value: totalHomework,
                      icon: NotebookPen,
                      color: "from-sky-500 to-blue-600",
                      lightColor: "bg-sky-50 text-sky-700 ring-sky-100",
                      action: () => setActiveTab("teachers"),
                    },
                    {
                      label: "Shared Materials",
                      value: totalMaterials,
                      icon: BookOpen,
                      color: "from-emerald-500 to-teal-600",
                      lightColor: "bg-emerald-50 text-emerald-700 ring-emerald-100",
                      action: () => setActiveTab("teachers"),
                    },
                    {
                      label: "Average Grade",
                      value: `${averageGrade}%`,
                      icon: Award,
                      color: "from-amber-500 to-orange-600",
                      lightColor: "bg-amber-50 text-amber-700 ring-amber-100",
                      action: () => setActiveTab("grades"),
                    },
                  ].map((stat, i) => {
                    const Icon = stat.icon;
                    return (
                      <button
                        key={i}
                        onClick={stat.action}
                        className="group flex flex-col justify-between p-5 text-left bg-white border border-slate-200/80 rounded-2xl shadow-sm hover:shadow-md hover:border-slate-300 transition-all active:scale-[0.98]"
                      >
                        <div className={`p-2.5 rounded-xl w-fit ${stat.lightColor} group-hover:scale-110 transition-transform`}>
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="mt-4">
                          <p className="text-2xl font-extrabold text-slate-900 group-hover:text-blue-600 transition-colors">
                            {stat.value}
                          </p>
                          <p className="text-xs text-slate-500 font-medium mt-1">
                            {stat.label}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Dashboard Tools Grid (Pomodoro, Notepad) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                  {/* Column 1: Pomodoro Timer */}
                  <div className="lg:col-span-1 flex flex-col bg-white border border-slate-200 rounded-3xl p-6 shadow-sm relative overflow-hidden">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <Clock className="h-5 w-5 text-red-500 animate-pulse" />
                        Pomodoro Timer
                      </h3>
                      <div className="flex gap-1.5 bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
                        {[
                          { id: "focus", label: "Focus" },
                          { id: "short", label: "Short" },
                          { id: "long", label: "Long" },
                        ].map((btn) => (
                          <button
                            key={btn.id}
                            onClick={() => changePomodoroMode(btn.id)}
                            className={`px-2 py-1 rounded-md transition ${pomodoroMode === btn.id
                              ? "bg-white text-red-600 shadow-sm"
                              : "text-slate-500 hover:text-slate-800"
                              }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex-1 flex flex-col items-center justify-center py-6">
                      {/* SVG Visual Timer Circle */}
                      <div className="relative w-44 h-44 flex items-center justify-center">
                        <svg className="absolute w-full h-full transform -rotate-90">
                          {/* Track */}
                          <circle
                            cx="88"
                            cy="88"
                            r="80"
                            className="stroke-slate-100"
                            strokeWidth="8"
                            fill="transparent"
                          />
                          {/* Value */}
                          <circle
                            cx="88"
                            cy="88"
                            r="80"
                            className="stroke-red-500 transition-all duration-1000"
                            strokeWidth="8"
                            fill="transparent"
                            strokeDasharray={2 * Math.PI * 80}
                            strokeDashoffset={
                              2 * Math.PI * 80 * (1 - pomodoroTime / pomodoroTotal)
                            }
                            strokeLinecap="round"
                          />
                        </svg>

                        <div className="text-center z-10">
                          <span className="text-3xl font-black text-slate-900 tracking-tight">
                            {String(Math.floor(pomodoroTime / 60)).padStart(2, "0")}
                            :
                            {String(pomodoroTime % 60).padStart(2, "0")}
                          </span>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">
                            {pomodoroActive ? "Time to focus!" : "Paused"}
                          </p>
                        </div>
                      </div>

                      {/* Timer Controls */}
                      <div className="flex items-center gap-4 mt-8">
                        <button
                          onClick={resetPomodoro}
                          className="p-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 transition"
                          title="Reset Timer"
                        >
                          <RotateCcw className="h-5 w-5" />
                        </button>
                        <button
                          onClick={togglePomodoro}
                          className={`flex items-center gap-2 px-6 py-3 rounded-full font-bold text-white shadow-md transition transform hover:scale-105 active:scale-95 ${pomodoroActive
                            ? "bg-slate-800 shadow-slate-900/10"
                            : "bg-red-500 shadow-red-500/20"
                            }`}
                        >
                          {pomodoroActive ? (
                            <>
                              <Pause className="h-5 w-5 fill-white" />
                              <span>Pause</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-5 w-5 fill-white" />
                              <span>Start</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Column 2: Personal Study Notes */}
                  <div className="lg:col-span-1 flex flex-col bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <FileText className="h-5 w-5 text-indigo-500" />
                        Quick Notepad
                      </h3>
                      <span className="inline-flex items-center gap-1 text-[10px] bg-slate-100 text-slate-500 font-semibold px-2 py-0.5 rounded-full">
                        <Check className="h-3 w-3 text-emerald-500" />
                        Auto-saves
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mb-3">
                      Jot down formulas, reminders, or questions to ask your teachers.
                    </p>
                    <textarea
                      value={notes}
                      onChange={handleNotesChange}
                      placeholder="Write your study notes here..."
                      className="flex-1 w-full bg-slate-50/50 border border-slate-100 rounded-2xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:bg-white resize-none min-h-[180px] custom-scrollbar text-slate-700"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* MY TEACHERS TAB */}
            {activeTab === "teachers" && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-900">Your Study Materials & Instructors</h2>
                    <p className="text-slate-600 text-sm mt-1">
                      Check specific teacher posts, downloaded resources, and homework instructions.
                    </p>
                  </div>
                </div>

                {teachers.length === 0 ? (
                  <div className="rounded-3xl border border-dashed bg-white p-12 text-center shadow-sm">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 border shadow-sm">
                      <Users className="h-6 w-6 text-slate-400" />
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-800">
                      No Assigned Teachers
                    </h3>
                    <p className="mt-2 text-slate-600 text-sm max-w-sm mx-auto">
                      Once administrators link teachers to your profile or record scores, they will show up here.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-8">
                    {teachers.map((teacher) => {
                      const teacherId = teacher.id;
                      const teacherMarks = marks.filter(
                        (mark) => mark.teacherId === teacherId
                      );

                      const highestMark =
                        teacherMarks.length > 0
                          ? teacherMarks.reduce((max, mark) =>
                            mark.score > max.score ? mark : max
                          )
                          : null;

                      const hue = subjectHue(
                        teacher.subjects || teacher.courseName || ""
                      );
                      const badge = badgeByHue[hue] || badgeByHue.sky;
                      const currentInnerTab = teacherInnerTabs[teacherId] || "homework";

                      return (
                        <div
                          key={teacherId}
                          className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden flex flex-col md:grid md:grid-cols-3 hover:shadow-md transition-shadow"
                        >
                          {/* Left Column: Teacher profile info */}
                          <div className="p-6 md:p-8 bg-slate-50/50 border-b md:border-b-0 md:border-r border-slate-100 flex flex-col justify-between col-span-1">
                            <div>
                              <div className="flex items-center gap-4">
                                <button
                                  onClick={() => openModal(teacher)}
                                  className="group relative h-16 w-16 overflow-hidden rounded-2xl border-2 border-blue-500 shadow-sm ring-offset-2 transition hover:scale-105"
                                  title="Click to view bio/details"
                                >
                                  <img
                                    src={teacher.imageUrl || "https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=200"}
                                    alt={teacher.fullName}
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                                <div>
                                  <h4 className="font-bold text-slate-900 leading-tight">
                                    {teacher.fullName}
                                  </h4>
                                  <span className={`inline-block mt-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ${badge}`}>
                                    {teacher.subjects || teacher.courseName || "Instructor"}
                                  </span>
                                </div>
                              </div>

                              <div className="mt-6 space-y-3 text-xs text-slate-600">
                                <div className="flex items-center gap-2">
                                  <Mail className="h-4 w-4 text-slate-400 flex-shrink-0" />
                                  <span className="truncate">{teacher.email}</span>
                                </div>
                                {teacher.contact && (
                                  <div className="flex items-center gap-2">
                                    <Phone className="h-4 w-4 text-slate-400 flex-shrink-0" />
                                    <span>{teacher.contact}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="mt-8 pt-6 border-t border-slate-100">
                              <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                                Best Subject Mark
                              </p>
                              {highestMark ? (
                                <div className="flex items-center gap-3 mt-2">
                                  <span className="text-3xl font-black text-blue-600">
                                    {highestMark.score}
                                    <span className="text-xs text-slate-400 font-normal">/100</span>
                                  </span>
                                  <span className={`text-xs px-2.5 py-1 rounded-full font-bold ring-1 ${getPerformanceBadge(highestMark.score)}`}>
                                    {getPerformanceLabel(highestMark.score)}
                                  </span>
                                </div>
                              ) : (
                                <p className="text-xs text-slate-500 italic mt-1.5">
                                  No marks submitted yet
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Right Column: Teacher contents with switchable categories */}
                          <div className="p-6 md:p-8 col-span-2 flex flex-col justify-between">
                            <div>
                              {/* Inner Tabs for category */}
                              <div className="flex border-b border-slate-100 pb-3 mb-6">
                                {[
                                  { id: "homework", label: "Homework", icon: NotebookPen, count: homework[teacherId]?.length || 0 },
                                  { id: "materials", label: "Materials", icon: BookOpen, count: materials[teacherId]?.length || 0 },
                                  { id: "notices", label: "Notices", icon: Bell, count: notices[teacherId]?.length || 0 },
                                ].map((cat) => {
                                  const CatIcon = cat.icon;
                                  const isCatActive = currentInnerTab === cat.id;
                                  return (
                                    <button
                                      key={cat.id}
                                      onClick={() =>
                                        setTeacherInnerTabs((prev) => ({
                                          ...prev,
                                          [teacherId]: cat.id,
                                        }))
                                      }
                                      className={`mr-4 flex items-center gap-1.5 pb-2 text-sm font-semibold relative transition ${isCatActive
                                        ? "text-blue-600 border-b-2 border-blue-600"
                                        : "text-slate-500 hover:text-slate-800"
                                        }`}
                                    >
                                      <CatIcon className="h-4 w-4" />
                                      <span>{cat.label}</span>
                                      {cat.count > 0 && (
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold leading-none ${isCatActive ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-600"
                                          }`}>
                                          {cat.count}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Content Display */}
                              <div className="min-h-[160px]">
                                {!(profile?.preferredTeachers || []).some(
                                  (pt) => pt.preferredTeacherId === teacherId && pt.status === "active"
                                ) ? (
                                  <div className="flex flex-col items-center justify-center py-6 text-center">
                                    <AlertCircle className="h-8 w-8 text-amber-500" />
                                    <h5 className="font-semibold text-slate-800 mt-2">Approval Pending</h5>
                                    <p className="text-xs text-slate-500 mt-1 max-w-[280px]">
                                      Documents are locked until teacher or admin confirms enrollment.
                                    </p>
                                  </div>
                                ) : (
                                  <>
                                    {/* Homework */}
                                    {currentInnerTab === "homework" && (
                                      <div className="space-y-3">
                                        {homework[teacherId]?.length > 0 ? (
                                          homework[teacherId].map((hw) => (
                                            <div
                                              key={hw.id}
                                              className="p-4 rounded-2xl bg-sky-50/50 border border-sky-100/50 text-slate-700 hover:bg-sky-50 transition"
                                            >
                                              <p className="text-sm font-medium">{hw.task}</p>
                                              {hw.dueDate && (
                                                <div className="flex items-center gap-1 mt-2 text-[10px] text-slate-500">
                                                  <Calendar className="h-3 w-3" />
                                                  <span>Due: {formatDate(hw.dueDate)}</span>
                                                </div>
                                              )}
                                            </div>
                                          ))
                                        ) : (
                                          <EmptyState
                                            icon={<NotebookPen className="h-5 w-5 text-sky-600" />}
                                            label="No homework assigned"
                                          />
                                        )}
                                      </div>
                                    )}

                                    {/* Materials */}
                                    {currentInnerTab === "materials" && (
                                      <div className="space-y-3">
                                        {materials[teacherId]?.length > 0 ? (
                                          materials[teacherId].map((mat) => (
                                            <a
                                              key={mat.id}
                                              href={mat.link}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="flex items-center justify-between p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100/50 text-slate-700 hover:bg-indigo-50 hover:border-indigo-200 transition"
                                            >
                                              <div className="flex items-center gap-3 min-w-0">
                                                <div className="p-2 rounded-lg bg-indigo-100/60 text-indigo-700">
                                                  <LinkIcon className="h-4 w-4" />
                                                </div>
                                                <div className="min-w-0">
                                                  <p className="text-sm font-semibold truncate">{mat.title}</p>
                                                  <p className="text-[10px] text-slate-400 mt-0.5">Click to access file</p>
                                                </div>
                                              </div>
                                              <ExternalLink className="h-4 w-4 text-slate-400 flex-shrink-0" />
                                            </a>
                                          ))
                                        ) : (
                                          <EmptyState
                                            icon={<BookOpen className="h-5 w-5 text-indigo-600" />}
                                            label="No materials published"
                                          />
                                        )}
                                      </div>
                                    )}

                                    {/* Notices */}
                                    {currentInnerTab === "notices" && (
                                      <div className="space-y-3">
                                        {notices[teacherId]?.length > 0 ? (
                                          notices[teacherId].map((notice) => (
                                            <div
                                              key={notice.id}
                                              className="group relative overflow-hidden p-5 rounded-2xl border border-amber-100/60 bg-gradient-to-r from-amber-50/20 to-yellow-50/10 dark:from-yellow-950/10 dark:to-amber-950/5 dark:border-yellow-900/10 hover:border-amber-300/60 dark:hover:border-amber-500/20 transition-all duration-300 shadow-2xs hover:shadow-xs"
                                            >
                                              {/* Left vertical amber gradient indicator line */}
                                              <div className="absolute left-0 top-0 bottom-0 w-[4.5px] bg-gradient-to-b from-amber-500 to-yellow-450 rounded-r-md" />
                                              
                                              <div className="flex items-start gap-3 pl-2">
                                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100/70 dark:bg-amber-950/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 animate-pulse">
                                                  <Megaphone className="h-4.5 w-4.5" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                  <p className="text-sm font-medium leading-relaxed text-slate-800 dark:text-slate-200">
                                                    {notice.content}
                                                  </p>
                                                  {notice.createdAt && (
                                                    <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500 font-semibold">
                                                      <Calendar className="h-3.5 w-3.5 text-amber-500/70" />
                                                      <span>Posted {formatDate(notice.createdAt.toDate ? notice.createdAt.toDate() : notice.createdAt)}</span>
                                                    </div>
                                                  )}
                                                </div>
                                              </div>
                                            </div>
                                          ))
                                        ) : (
                                          <EmptyState
                                            icon={<Megaphone className="h-5 w-5 text-amber-600" />}
                                            label="No notifications from teacher"
                                          />
                                        )}
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-between mt-6 pt-4 border-t border-slate-100 text-xs">
                              <span className="text-slate-400">Questions? Use the AI Tutor tool or ask email directly.</span>
                              <button
                                onClick={() => openModal(teacher)}
                                className="font-semibold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-0.5"
                              >
                                View Biography <ChevronRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* GRADES & PROGRESS TAB */}
            {activeTab === "grades" && (
              <div className="space-y-8">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900">Academic Analytics & Grades</h2>
                  <p className="text-slate-600 text-sm mt-1">
                    Visual tracker representing your marks, GPA rating, and subject performance.
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Overall GPA Radial Gauge */}
                  <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col items-center justify-center text-center">
                    <h3 className="font-bold text-slate-800 mb-6 w-full text-left flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-emerald-500" />
                      Academic Summary
                    </h3>

                    <div className="relative w-40 h-40 flex items-center justify-center">
                      <svg className="absolute w-full h-full transform -rotate-90">
                        <circle
                          cx="80"
                          cy="80"
                          r="70"
                          className="stroke-slate-100"
                          strokeWidth="12"
                          fill="transparent"
                        />
                        <circle
                          cx="80"
                          cy="80"
                          r="70"
                          className={`transition-all duration-1000 ${getGPAColor(averageGrade)}`}
                          strokeWidth="12"
                          fill="transparent"
                          strokeDasharray={2 * Math.PI * 70}
                          strokeDashoffset={
                            2 * Math.PI * 70 * (1 - averageGrade / 100)
                          }
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="text-center z-10">
                        <span className="text-4xl font-black text-slate-900 tracking-tight">
                          {averageGrade}%
                        </span>
                        <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">
                          Average Grade
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 space-y-2">
                      <p className="font-bold text-slate-800 text-lg">
                        {averageGrade >= 90
                          ? "Academic Excellence! 🏆"
                          : averageGrade >= 75
                            ? "Great Standing! 🌟"
                            : averageGrade >= 60
                              ? "Steady Competency! 🌱"
                              : "Room to grow! 💪"}
                      </p>
                      <p className="text-xs text-slate-500 max-w-[220px]">
                        {averageGrade >= 75
                          ? "Your progress shows exemplary understanding. Keep this consistency!"
                          : "Review your study materials and homework regularly to build confidence."}
                      </p>
                    </div>
                  </div>

                  {/* SVG Bar Chart Comparing Subjects */}
                  <div className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
                        <Award className="h-5 w-5 text-indigo-500" />
                        Grade Comparison By Subject
                      </h3>
                      <p className="text-xs text-slate-400 mb-6">
                        Compares your highest score recorded for each distinct subject.
                      </p>

                      {marks.length === 0 ? (
                        <div className="py-12 text-center flex flex-col items-center">
                          <AlertCircle className="h-10 w-10 text-slate-300" />
                          <p className="text-sm text-slate-500 mt-2 font-medium">No assessment history found.</p>
                        </div>
                      ) : (
                        <div className="space-y-5">
                          {/* Subject Rows */}
                          {Array.from(new Set(marks.map((m) => m.subject))).map((subj, i) => {
                            const subjMarks = marks.filter((m) => m.subject === subj);
                            const topScore = Math.max(...subjMarks.map((m) => m.score));

                            // Visual color tag based on subject
                            const hue = subjectHue(subj);
                            const accentColors = {
                              indigo: "bg-indigo-500",
                              emerald: "bg-emerald-500",
                              violet: "bg-violet-500",
                              amber: "bg-amber-500",
                              cyan: "bg-cyan-500",
                              rose: "bg-rose-500",
                              sky: "bg-sky-500",
                            };
                            const colorClass = accentColors[hue] || accentColors.sky;

                            return (
                              <div key={i} className="space-y-1">
                                <div className="flex justify-between items-center text-xs font-semibold">
                                  <span className="text-slate-700">{subj}</span>
                                  <span className="text-slate-900">{topScore}/100</span>
                                </div>
                                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                                  <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${topScore}%` }}
                                    transition={{ duration: 0.8, delay: i * 0.1 }}
                                    className={`h-full rounded-full ${colorClass}`}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <button
                      onClick={openAllMarksModal}
                      disabled={marks.length === 0}
                      className="mt-8 flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-sm transition disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <FileText className="h-4 w-4" />
                      <span>View All Assessment History</span>
                    </button>
                  </div>
                </div>

                {/* Grade History Quick Feed */}
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                  <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                    <Calendar className="h-5 w-5 text-purple-500" />
                    Recent Assessments
                  </h3>

                  {marks.length === 0 ? (
                    <p className="text-sm text-slate-500 text-center py-6">No records yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {[...marks]
                        .sort((a, b) => new Date(b.date) - new Date(a.date))
                        .slice(0, 5)
                        .map((mark, idx) => (
                          <div key={idx} className="flex justify-between items-center py-4 first:pt-0 last:pb-0">
                            <div>
                              <p className="font-bold text-slate-800 text-sm">{mark.subject}</p>
                              <div className="flex items-center gap-2 text-slate-500 text-xs mt-1">
                                <Calendar className="h-3.5 w-3.5" />
                                <span>{formatDate(mark.date)}</span>
                                <span>•</span>
                                <span>
                                  Instructor:{" "}
                                  {teachers.find((t) => t.id === mark.teacherId)?.fullName ||
                                    "Administrator"}
                                </span>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-lg font-black text-slate-900">{mark.score}</span>
                              <span className="text-xs text-slate-400">/100</span>
                              <span className={`block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mt-1 ${getPerformanceBadge(mark.score)}`}>
                                {getPerformanceLabel(mark.score)}
                              </span>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ONLINE VIDEO LESSONS TAB */}
            {activeTab === "videos" && (
              <StudentVideoLessonsSection
                studentUid={auth.currentUser?.uid || profile.uid}
                studentName={profile.fullName}
                studentId={profile.studentId}
                studentGrade={profile.grade}
              />
            )}

          </motion.div>
        </AnimatePresence>
      </main>



      {/* Teacher Modal */}
      {isModalOpen && selectedTeacher && (
        <TeacherModal teacher={selectedTeacher} onClose={closeModal} />
      )}

      {/* Global All Marks Modal (shows marks from ALL teachers) */}
      {marksModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm px-4 overflow-y-auto">
          <div className="my-8 w-full max-w-4xl rounded-3xl bg-white shadow-2xl overflow-hidden border border-slate-150">
            <div className="flex items-center justify-between bg-gradient-to-r from-indigo-900 to-blue-900 px-8 py-6 text-white">
              <div>
                <h3 className="text-xl font-bold">Academic Assessment History</h3>
                <p className="mt-1 text-xs opacity-80 font-medium">
                  {profile.fullName} • Grade {profile.grade || profile.course || "Enrollment"}
                </p>
              </div>
              <button
                onClick={closeMarksModal}
                className="rounded-xl p-2.5 hover:bg-white/10 transition text-white"
              >
                <X className="h-5.5 w-5.5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
              {marks.length > 0 ? (
                <>
                  {/* Desktop Table - Hidden on Mobile */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider">
                          <th className="pb-4 pr-8">Subject</th>
                          <th className="pb-4 pr-8 text-center">Score</th>
                          <th className="pb-4 pr-8 text-center">Performance</th>
                          <th className="pb-4">Date</th>
                          <th className="pb-4">Teacher</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {[...marks]
                          .sort((a, b) => new Date(b.date) - new Date(a.date))
                          .map((mark, index) => (
                            <tr
                              key={index}
                              className="hover:bg-slate-50/60 transition"
                            >
                              <td className="py-4 pr-8 font-bold text-slate-900 text-sm">
                                {mark.subject}
                              </td>
                              <td className="py-4 pr-8 text-center">
                                <span className="text-lg font-black text-slate-800">
                                  {mark.score}
                                </span>
                                <span className="ml-1 text-xs text-slate-400">
                                  /100
                                </span>
                              </td>
                              <td className="py-4 pr-8 text-center">
                                <span
                                  className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ring-1 ${getPerformanceBadge(
                                    mark.score
                                  )}`}
                                >
                                  {getPerformanceLabel(mark.score)}
                                </span>
                              </td>
                              <td className="py-4 text-xs text-slate-500">
                                <span className="inline-flex items-center gap-1.5">
                                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                  {formatDate(mark.date)}
                                </span>
                              </td>
                              <td className="py-4 text-xs text-slate-600 font-medium">
                                {teachers.find((t) => t.id === mark.teacherId)
                                  ?.fullName ||
                                  "Administrator"}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Cards - Hidden on Desktop */}
                  <div className="grid gap-4 md:hidden">
                    {[...marks]
                      .sort((a, b) => new Date(b.date) - new Date(a.date))
                      .map((mark, index) => (
                        <div
                          key={index}
                          className="rounded-2xl border border-slate-150 bg-white p-5 shadow-sm"
                        >
                          <div className="flex items-center justify-between mb-3">
                            <h4 className="font-bold text-slate-950 text-sm">
                              {mark.subject}
                            </h4>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${getPerformanceBadge(
                                mark.score
                              )}`}
                            >
                              {getPerformanceLabel(mark.score)}
                            </span>
                          </div>
                          <div className="flex items-baseline gap-1 mb-4">
                            <span className="text-2xl font-black text-slate-900">
                              {mark.score}
                            </span>
                            <span className="text-xs font-medium text-slate-400">
                              / 100
                            </span>
                          </div>
                          <div className="flex flex-col gap-2 pt-3 border-t border-slate-100">
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <Calendar className="h-3.5 w-3.5 text-slate-400" />
                              {formatDate(mark.date)}
                            </div>
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                              <User className="h-3.5 w-3.5 text-slate-400" />
                              {teachers.find((t) => t.id === mark.teacherId)
                                ?.fullName || "Instructor"}
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                </>
              ) : (
                <div className="py-16 text-center">
                  <Award className="mx-auto h-16 w-16 text-slate-300" />
                  <h4 className="mt-4 text-lg font-bold text-slate-700">
                    No Marks Recorded
                  </h4>
                  <p className="mt-2 text-xs text-slate-500 max-w-xs mx-auto">
                    Your assessment reports will show here once teachers issue ratings and record feedback.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL (Portaled to document.body for crisp Light/Dark centering) */}
      {isProfileModalOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[92vh]"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 rounded-xl">
                    <User className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                      Edit Student Profile
                    </h2>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                      {profile?.studentId && (
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700 font-mono">
                          {profile.studentId}
                        </span>
                      )}
                      {profile?.grade && (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">
                          {profile.grade}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => setIsProfileModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Content Body */}
              <div className="p-6 overflow-y-auto space-y-5 custom-scrollbar">
                {/* Profile Photo Picker (Upload or URL) */}
                <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800">
                  <label className="relative group shrink-0 cursor-pointer">
                    <img
                      src={editForm.studentImage || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200"}
                      alt="Preview"
                      className="h-20 w-20 rounded-2xl object-cover border-2 border-blue-500 shadow-md"
                    />
                    <div className="absolute inset-0 bg-black/50 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Camera className="h-6 w-6 text-white" />
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProfilePhotoFile}
                      className="hidden"
                    />
                  </label>

                  <div className="flex-1 w-full space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Profile Photo
                      </span>
                      <div className="flex gap-1 rounded-lg bg-white dark:bg-slate-900 p-0.5 ring-1 ring-slate-200 dark:ring-slate-700">
                        <button
                          type="button"
                          onClick={() => setProfilePhotoMode("upload")}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                            profilePhotoMode === "upload"
                              ? "bg-blue-600 text-white"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          Upload
                        </button>
                        <button
                          type="button"
                          onClick={() => setProfilePhotoMode("url")}
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold cursor-pointer ${
                            profilePhotoMode === "url"
                              ? "bg-blue-600 text-white"
                              : "text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          URL
                        </button>
                      </div>
                    </div>

                    {profilePhotoMode === "upload" ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer">
                          <UploadCloud className="h-3.5 w-3.5" />
                          Choose Photo
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleProfilePhotoFile}
                            className="hidden"
                          />
                        </label>
                        {editForm.studentImage && (
                          <button
                            type="button"
                            onClick={() => setEditForm({ ...editForm, studentImage: "" })}
                            className="rounded-xl bg-red-50 px-2.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    ) : (
                      <input
                        type="text"
                        placeholder="https://example.com/my-photo.jpg"
                        value={editForm.studentImage}
                        onChange={(e) => setEditForm({ ...editForm, studentImage: e.target.value })}
                        className="w-full text-xs p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    )}
                  </div>
                </div>

                {/* Input Fields Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      value={editForm.fullName}
                      onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                      placeholder="Your full name"
                      className="w-full text-sm p-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      School
                    </label>
                    <input
                      type="text"
                      value={editForm.school}
                      onChange={(e) => setEditForm({ ...editForm, school: e.target.value })}
                      placeholder="Your school name"
                      className="w-full text-sm p-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Contact Number
                    </label>
                    <input
                      type="tel"
                      value={editForm.contactNumber}
                      onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })}
                      placeholder="07XXXXXXXX"
                      className="w-full text-sm p-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Address
                    </label>
                    <input
                      type="text"
                      value={editForm.address}
                      onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                      placeholder="Home address"
                      className="w-full text-sm p-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Guardian Name
                    </label>
                    <input
                      type="text"
                      value={editForm.guardianName}
                      onChange={(e) => setEditForm({ ...editForm, guardianName: e.target.value })}
                      className="w-full text-sm p-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Birthday
                    </label>
                    <input
                      type="date"
                      value={editForm.birthday}
                      onChange={(e) => setEditForm({ ...editForm, birthday: e.target.value })}
                      className="w-full text-sm p-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                      className="w-full text-sm p-2.5 bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {/* Password Security Section */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={changePassword}
                        onChange={(e) => setChangePassword(e.target.checked)}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span>Change Password</span>
                    </label>

                    {(changePassword || editForm.email.trim() !== (auth.currentUser?.email || profile.email || "")) && (
                      <button
                        type="button"
                        onClick={() => setShowProfilePasswords((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        {showProfilePasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {showProfilePasswords ? "Hide" : "Show"}
                      </button>
                    )}
                  </div>

                  {(changePassword || editForm.email.trim() !== (auth.currentUser?.email || profile.email || "")) && (
                    <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-900/40 space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                          Current Password *
                        </label>
                        <input
                          type={showProfilePasswords ? "text" : "password"}
                          placeholder="Required to save email or password changes"
                          value={editForm.currentPassword}
                          onChange={(e) => setEditForm({ ...editForm, currentPassword: e.target.value })}
                          className="w-full text-sm p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      {changePassword && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                              New Password *
                            </label>
                            <input
                              type={showProfilePasswords ? "text" : "password"}
                              placeholder="Min 6 characters"
                              value={editForm.newPassword}
                              onChange={(e) => setEditForm({ ...editForm, newPassword: e.target.value })}
                              className="w-full text-sm p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                              Confirm New Password *
                            </label>
                            <input
                              type={showProfilePasswords ? "text" : "password"}
                              placeholder="Re-type new password"
                              value={editForm.confirmPassword}
                              onChange={(e) => setEditForm({ ...editForm, confirmPassword: e.target.value })}
                              className="w-full text-sm p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="px-5 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveProfile}
                  className="px-6 py-2.5 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-lg shadow-blue-500/20 transition active:scale-95 cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </motion.div>
          </div>,
          document.body
        )}

      {/* REAL-TIME NOTICE ANNOUNCEMENT POP-UP MODAL */}
      <AnimatePresence>
        {activeNoticePopup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 30 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 30 }}
              className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
            >
              {/* Header Banner */}
              <div className="relative p-6 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-white/10 backdrop-blur-md rounded-2xl">
                    <Megaphone className="h-6 w-6 text-yellow-300 animate-bounce" />
                  </div>
                  <div>
                    <span className="text-[11px] font-black uppercase tracking-widest text-blue-200 bg-white/10 px-2.5 py-0.5 rounded-full">
                      {activeNoticePopup.type === "special" ? "✨ Special Announcement" : "📢 Class Notice"}
                    </span>
                    <h3 className="text-xl font-black mt-1 text-white leading-snug">
                      {activeNoticePopup.title}
                    </h3>
                  </div>
                </div>
                <button
                  onClick={() => {
                    markNoticeAsRead(activeNoticePopup.id);
                    setActiveNoticePopup(null);
                    document.body.style.overflow = "";
                  }}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Notice Body */}
              <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto custom-scrollbar">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-blue-500" />
                    {activeNoticePopup.authorName || activeNoticePopup.teacherName || "Instructor"}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" />
                    {activeNoticePopup.postedAt?.toDate
                      ? activeNoticePopup.postedAt.toDate().toLocaleString()
                      : activeNoticePopup.createdAt?.toDate
                      ? activeNoticePopup.createdAt.toDate().toLocaleString()
                      : "Recently posted"}
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-200 font-medium whitespace-pre-wrap leading-relaxed">
                  {activeNoticePopup.description || activeNoticePopup.content || activeNoticePopup.details || "No details provided."}
                </div>
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
                <button
                  onClick={() => {
                    markNoticeAsRead(activeNoticePopup.id);
                    setActiveNoticePopup(null);
                    document.body.style.overflow = "";
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-blue-500/20 transition cursor-pointer"
                >
                  Mark as Read & Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

function InfoRow({ icon, text, clamp = false }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span className={`text-sm ${clamp ? "truncate" : ""}`}>
        {text || "—"}
      </span>
    </div>
  );
}

function EmptyState({ icon, label }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-8 text-center text-slate-600">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border shadow-sm">
        {icon}
      </div>
      <p className="text-xs text-slate-500 font-medium">{label}</p>
    </div>
  );
}

export default Home;
