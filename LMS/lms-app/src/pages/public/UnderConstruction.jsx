import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Wrench, ArrowLeft, Home, Sparkles, Clock } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import logo from "../../assets/logo.jpg";

export default function UnderConstruction() {
  const navigate = useNavigate();

  return (
    <main className="relative min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/60 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 px-4 py-12 overflow-hidden">
      {/* Subtle Background Glows */}
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-blue-400/15 dark:bg-blue-600/10 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-amber-400/15 dark:bg-amber-500/10 blur-3xl" />
      </div>

      <div className="relative z-10 w-full max-w-xl rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-8 sm:p-10 text-center shadow-2xl backdrop-blur-xl">
        {/* Brand */}
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 mb-6 group"
        >
          <img
            src={logo}
            alt="EZone Logo"
            className="h-10 w-auto rounded-xl object-contain border border-slate-200 dark:border-slate-700 shadow-sm"
          />
          <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
            EZone<span className="text-blue-600">.</span>
          </span>
        </Link>

        {/* Animated Construction Icon */}
        <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25">
          <Wrench className="h-9 w-9 animate-bounce" />
          <span className="absolute -top-2 -right-2 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-md">
            <Sparkles className="h-4 w-4" />
          </span>
        </div>

        {/* Status Pill */}
        <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 dark:bg-amber-500/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30 mb-4">
          <Clock className="h-3.5 w-3.5" />
          <span>Still Building • Coming Soon</span>
        </div>

        {/* Headings */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          මෙම පිටුව තවමත් සකසමින් පවතී
        </h1>
        <p className="mt-2 text-sm sm:text-base font-semibold text-blue-600 dark:text-blue-400">
          We’re still building this page for you!
        </p>

        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
          ඔබට වඩාත් හොඳ අධ්‍යාපන අත්දැකීමක් ලබා දීම සඳහා අපි මෙම කොටස නවීකරණය කරමින් සිටිමු. ඉතා ඉක්මනින් මෙය ඔබ වෙත ලබා දෙනු ඇත.
        </p>

        {/* Progress Bar */}
        <div className="mt-6 max-w-xs mx-auto">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
            <span>Development in progress</span>
            <span className="text-blue-600 dark:text-blue-400">75%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-amber-400 animate-pulse" />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 px-6 py-3 text-sm font-bold text-white shadow-md shadow-blue-500/20 active:scale-95 transition"
          >
            <Home className="h-4 w-4" />
            <span>Back to Home</span>
          </Link>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-5 py-3 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 active:scale-95 transition cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Go Back</span>
          </button>
        </div>

        {/* WhatsApp Quick Help */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
          <a
            href="https://wa.me/94740172552?text=Hello%2C%20I%20need%20help%20with%20EZone%20LMS"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition"
          >
            <FaWhatsapp className="h-4 w-4 text-emerald-500" />
            <span>Need help right now? Contact us on WhatsApp</span>
          </a>
        </div>
      </div>
    </main>
  );
}
