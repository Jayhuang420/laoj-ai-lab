import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Works from './pages/Works';
import Tools from './pages/Tools';
import About from './pages/About';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import Admin from './pages/Admin';
import Contact from './pages/Contact';
import Privacy from './pages/Privacy';
import NotFound from './pages/NotFound';
import { ToastProvider } from './context/ToastContext';

/* Track page views */
function PageTracker() {
  const location = useLocation();
  useEffect(() => {
    fetch('/api/analytics/pageview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ page: location.pathname }),
    }).catch(() => {});
  }, [location.pathname]);
  return null;
}

/* 帶 #錨點 的連結（如 /#lead-magnet）自動平滑捲到該區塊。
   SPA 預設不會處理 hash 捲動，跨頁或同頁進來都靠這裡。 */
function HashScroll() {
  const location = useLocation();
  useEffect(() => {
    if (!location.hash) return;
    const id = decodeURIComponent(location.hash.slice(1));
    // 穩健的即時校正迴圈：每次對齊目標區塊，並追蹤它在文件中的絕對位置；
    // 一旦位置連續數次不再變動（圖片/字體已載入、版面穩定）就停止。
    // 用即時(auto)捲動，避免多個 smooth 捲動互相取消，也能壓過載入時的捲動還原。
    let lastTop = -1;
    let stable = 0;
    let ticks = 0;
    const timer = setInterval(() => {
      ticks++;
      const el = document.getElementById(id);
      if (el) {
        const absTop = Math.round(el.getBoundingClientRect().top + window.scrollY);
        el.scrollIntoView({ behavior: 'auto', block: 'start' }); // 尊重 section 的 scroll-mt
        if (absTop === lastTop) stable++;
        else { stable = 0; lastTop = absTop; }
      }
      if (stable >= 3 || ticks > 30) clearInterval(timer); // 穩定 ~360ms 或最多 ~3.6s
    }, 120);
    return () => clearInterval(timer);
  }, [location.pathname, location.hash, location.key]);
  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <PageTracker />
        <HashScroll />
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="works" element={<Works />} />
            <Route path="tools" element={<Tools />} />
            <Route path="blog" element={<Blog />} />
            <Route path="blog/:slug" element={<BlogPost />} />
            <Route path="about" element={<About />} />
            <Route path="contact" element={<Contact />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="admin" element={<Admin />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
