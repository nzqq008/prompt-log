import React, { useEffect, useState } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import Header from './components/Header';
import HomePage from './pages/HomePage';
import SessionPage from './pages/SessionPage';
import AdminPage from './pages/AdminPage';

export default function App() {
  const [studioAvailable, setStudioAvailable] = useState(false);

  useEffect(() => {
    // Only probe local studio API when running in dev or on localhost
    const isLocalHost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!import.meta.env.DEV && !isLocalHost) return;

    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.ok) setStudioAvailable(true);
      })
      .catch(() => {
        setStudioAvailable(false);
      });
  }, []);

  return (
    <HashRouter>
      <div className="min-h-screen flex flex-col">
        <Header studioAvailable={studioAvailable} />
        <div className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage studioAvailable={studioAvailable} />} />
            <Route path="/session/:id" element={<SessionPage />} />
            <Route path="/admin" element={<AdminPage studioAvailable={studioAvailable} />} />
          </Routes>
        </div>
        <footer className="py-6 text-center text-xs text-slate-400 border-t border-slate-200/60 mt-12">
          Powered by PromptLog · Static GitHub Pages Showcase
        </footer>
      </div>
    </HashRouter>
  );
}
