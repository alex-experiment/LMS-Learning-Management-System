// src/App.jsx
import React, { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner"; // 👈 ADD THIS

import ThemeToggle from "./components/common/ThemeToggle"; // 👈 ADD THIS
import LanguageToggle from "./components/common/LanguageToggle";
import ScrollToTop from "./components/common/ScrollToTop";

import { useAuth } from "./context/AuthContext";

// Lazy-loaded page components for Code Splitting & Performance
const LandingPage = lazy(() => import("./pages/public/LandingPage"));
const Signup = lazy(() => import("./pages/auth/Signup"));
const Login = lazy(() => import("./pages/auth/Login"));
const ForgotPassword = lazy(() => import("./pages/auth/ForgotPassword"));
const Home = lazy(() => import("./pages/student/Home"));
const Dashboard = lazy(() => import("./pages/teacher/Dashboard"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const Notices = lazy(() => import("./pages/teacher/Notices"));
const AllNotices = lazy(() => import("./pages/public/AllNotices"));
const Materials = lazy(() => import("./pages/teacher/Materials"));
const Homework = lazy(() => import("./pages/teacher/Homework"));
const FeedbackPage = lazy(() => import("./pages/public/FeedbackPage"));
const AskQuestion = lazy(() => import("./pages/student/AskQuestion"));
const Questions = lazy(() => import("./pages/teacher/TeacherQuestions"));
const TeacherFeedback = lazy(() => import("./pages/teacher/TeacherFeedback"));
const TeacherProfile = lazy(() => import("./pages/public/TeacherProfile"));
const TeacherNotes = lazy(() => import("./pages/public/TeacherNotes"));
const Downloads = lazy(() => import("./pages/public/Downloads"));
const StudentDetail = lazy(() => import("./pages/teacher/StudentDetail"));
const ManageResourceFolders = lazy(() => import("./pages/teacher/ManageResourceFolders"));
const UnderConstruction = lazy(() => import("./pages/public/UnderConstruction"));

// Fallback Loader for Page Transitions
const PageLoader = () => (
  <div className="flex min-h-[60vh] items-center justify-center font-sans">
    <div className="flex flex-col items-center gap-3">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      <p className="text-sm font-semibold text-slate-400">Loading page...</p>
    </div>
  </div>
);

// Protected Route with role restriction & initial session verification
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { currentUser, userEmail, role, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <p className="text-sm font-semibold text-slate-400">Verifying session...</p>
        </div>
      </div>
    );
  }

  const isAuthed = currentUser !== null || Boolean(userEmail);

  if (!isAuthed) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      {/* Global Toast Provider — sleek bottom-right, non-intrusive */}
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        duration={2500}
        visibleToasts={2}
        toastOptions={{
          style: {
            borderRadius: "16px",
            fontSize: "13px",
            fontWeight: 600,
            boxShadow: "0 12px 30px -8px rgba(15, 23, 42, 0.25)",
          },
        }}
      />
      {/* Global Dark Mode Switcher */}
      <ThemeToggle />
      {/* Global Language Switcher */}
      <LanguageToggle />

      <div className="flex-1">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Default page */}
            <Route path="/" element={<LandingPage />} />

            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/feedback" element={<FeedbackPage />} />
            <Route path="/teacher-feedback" element={<TeacherFeedback />} />
            <Route path="/ask" element={<AskQuestion />} />
            <Route path="/questions" element={<Questions />} />
            <Route path="/teachers/:id" element={<TeacherProfile />} />
            <Route path="/teachers/:id/notes" element={<TeacherNotes />} />
            <Route path="/downloads" element={<Downloads />} />
            {/* NEW: Manage Resources - Protected Route */}
            <Route
              path="/manage-resources"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <ManageResourceFolders />
                </ProtectedRoute>
              }
            />
            {/* Student details page - Protected Route */}
            <Route
              path="/students/:id"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <StudentDetail />
                </ProtectedRoute>
              }
            />
            {/* Protected Routes */}
            <Route
              path="/home"
              element={
                <ProtectedRoute allowedRoles={["student"]}>
                  <Home />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRoles={["teacher"]}>
                  <Dashboard />
                </ProtectedRoute>
              }
            />

            <Route path="/notices" element={<Notices />} />
            <Route path="/all-notices" element={<AllNotices />} />
            <Route path="/materials" element={<Materials />} />
            <Route path="/homework" element={<Homework />} />

            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={["admin"]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />

            {/* Still Building / Fallback Page */}
            <Route path="*" element={<UnderConstruction />} />
          </Routes>
        </Suspense>
      </div>
    </div>
  );
}

export default App;
