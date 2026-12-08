import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, SlidersHorizontal, Sparkles } from 'lucide-react';

export default function Header({ studioAvailable }) {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');

  return (
    <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="leading-tight">
            <span className="font-bold text-slate-900 tracking-tight">PromptLog</span>
            <span className="hidden sm:inline-block ml-2 text-xs text-slate-400 font-normal">
              Antigravity &amp; Codex 对话分享站
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2">
          <Link
            to="/"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              !isAdmin
                ? 'bg-slate-100 text-slate-900'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            公开分享
          </Link>

          {studioAvailable && (
            <Link
              to="/admin"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                isAdmin
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              本地管理台
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
