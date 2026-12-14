import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../config/firebase";
import { toast } from "sonner";
import { MdEmail } from "react-icons/md";
import { FaWhatsapp } from "react-icons/fa";
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import logo from "../../assets/logo.jpg";

const emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const location = useLocation();
  const [email, setEmail] = useState(() => location.state?.email || "");
  const [loading, setLoading] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const sendReset = async (targetEmail) => {
    const cleaned = targetEmail.trim().toLowerCase();
    setErrorMsg("");

    if (!cleaned || !emailRx.test(cleaned)) {
      setErrorMsg("Please enter a valid registered email address.");
      return;
    }

    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleaned);
      setSentTo(cleaned);
      setCooldown(60);
      toast.success("Password reset link sent! Please check your email.");
    } catch (err) {
      console.error("Password reset error:", err);
      const code = err?.code || "";
      if (code === "auth/user-not-found") {
        setErrorMsg(
          "No account found with this email address. Please check the email or contact support."
        );
      } else if (code === "auth/invalid-email") {
        setErrorMsg("Invalid email address format.");
      } else if (code === "auth/too-many-requests") {
        setErrorMsg(
          "Too many reset attempts. Please wait a few minutes and try again."
        );
      } else if (code === "auth/network-request-failed") {
        setErrorMsg("Network error. Please check your internet connection.");
      } else {
        setErrorMsg(err?.message || "Failed to send password reset email.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (cooldown > 0) return;
    sendReset(email);
  };

  return (
    <main className="relative min-h-screen flex items-center justify-center font-sans selection:bg-blue-600/30 selection:text-white bg-slate-950 overflow-hidden px-4 py-12">
      {/* Ambient Background Glows */}
      <div className="absolute inset-0 -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-blue-500/10 blur-[140px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-500/10 blur-[140px]" />
      </div>

      <div className="w-full max-w-[460px] z-10">
        {/* Branding Header */}
        <div className="mb-8 text-center flex flex-col items-center">
          <Link
            to="/"
            className="inline-flex items-center gap-3 mb-6 group transition-transform hover:scale-[1.02]"
          >
            <img
              src={logo}
              alt="EZone Logo"
              className="h-11 w-auto rounded-xl object-contain border border-slate-800/80 shadow-xl shadow-blue-950/20"
            />
            <span className="text-2xl font-black tracking-tight text-white flex items-center">
              EZone<span className="text-blue-500">.</span>
            </span>
          </Link>

          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/15 border border-blue-500/30 text-blue-400">
            {sentTo ? (
              <MailCheck className="h-6 w-6 text-emerald-400" />
            ) : (
              <KeyRound className="h-6 w-6" />
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {sentTo ? "Check Your Email" : "Reset Password"}
          </h1>
          <p className="text-slate-400 mt-2 text-sm max-w-sm">
            {sentTo
              ? "ඔබගේ Email ලිපිනයට Password Reset Link එක යවා ඇත."
              : "ඔබ ලියාපදිංචි වූ Email ලිපිනය ඇතුළත් කරන්න — අපි Reset Link එක එවන්නෙමු."}
          </p>
        </div>

        {/* Glassmorphic Card */}
        <div className="bg-slate-900/50 backdrop-blur-2xl rounded-3xl p-7 sm:p-8 shadow-[0_20px_50px_rgba(0,0,0,0.5)] border border-white/10">
          {sentTo ? (
            <div className="space-y-5 text-center">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-left space-y-2">
                <div className="flex items-center gap-2 text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Reset Link Sent</span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">
                  We sent a password reset link to{" "}
                  <span className="font-bold text-white break-all">{sentTo}</span>.
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Inbox එකේ නැතිනම් කරුණාකර{" "}
                  <span className="font-semibold text-amber-300">
                    Spam / Junk folder
                  </span>{" "}
                  එකත් පරීක්ෂා කරන්න. Link එක click කර අලුත් password එකක් සකසා ගන්න.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <Link
                  to="/login"
                  className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-blue-500/15 transition active:scale-[0.99]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Sign In</span>
                </Link>

                <button
                  type="button"
                  disabled={loading || cooldown > 0}
                  onClick={() => sendReset(sentTo)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 hover:bg-slate-800 text-slate-300 font-semibold py-2.5 text-xs transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {cooldown > 0
                      ? `Resend available in ${cooldown}s`
                      : "Didn't receive it? Resend Email"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSentTo("");
                    setErrorMsg("");
                  }}
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 hover:underline pt-1 cursor-pointer"
                >
                  Try a different email address
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {errorMsg && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs font-semibold text-red-300">
                  {errorMsg}
                </div>
              )}

              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 ml-1">
                  Registered Email Address
                </label>
                <div className="relative group">
                  <MdEmail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-500 transition-colors duration-200" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@example.com"
                    required
                    autoFocus
                    className="w-full bg-slate-950/60 border border-slate-800 rounded-xl py-3.5 pl-12 pr-4 text-white placeholder-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none transition-all text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3.5 rounded-xl shadow-lg shadow-blue-500/15 transition active:scale-[0.99] disabled:opacity-60 cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending Reset Link...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    <span>Send Password Reset Link</span>
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white transition"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </form>
          )}

          {/* WhatsApp Fallback for students who forgot or mistyped their email */}
          <div className="mt-6 pt-5 border-t border-slate-800/80 text-center">
            <p className="text-[11px] text-slate-500 mb-2">
              Email එක අමතක නම් හෝ Reset Link එක නොලැබේ නම්:
            </p>
            <a
              href="https://wa.me/94740172552?text=Hello%2C%20I%20forgot%20my%20EZone%20LMS%20account%20password%20and%20need%20help."
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition"
            >
              <FaWhatsapp className="h-4 w-4" />
              <span>Contact Admin on WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </main>
  );
}
