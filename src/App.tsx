import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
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
    const scrollToEl = (smooth = true) => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      return !!el;
    };
    let tries = 0;
    // 內容/動畫可能還沒渲染，輪詢直到找到目標元素並捲過去
    const timer = setInterval(() => {
      if (scrollToEl() || ++tries > 25) clearInterval(timer);
    }, 100);
    // 圖片/字體晚載入會造成版面位移 → 全部載完與延遲後再校正幾次，確保精準貼齊
    const onLoad = () => scrollToEl();
    window.addEventListener('load', onLoad);
    const t1 = setTimeout(() => scrollToEl(), 700);
    const t2 = setTimeout(() => scrollToEl(), 1600);
    return () => {
      clearInterval(timer);
      window.removeEventListener('load', onLoad);
      clearTimeout(t1);
      clearTimeout(t2);
    };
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
