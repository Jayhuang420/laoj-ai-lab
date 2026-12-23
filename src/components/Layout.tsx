import FreeGuideLink from './FreeGuideLink';
import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { Menu, X, ChevronUp } from 'lucide-react';
import { FOOTER_DEFAULTS, normalizeFooterUrl, type FooterData, type FooterLink } from '../content/footerDefaults';
import { SocialIcon, detectPlatform } from './SocialIcon';

export default function Layout() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [footer, setFooter] = useState<FooterData>(FOOTER_DEFAULTS);

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 20);
      setShowTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  useEffect(() => {
    fetch('/api/content/footer')
      .then(r => r.ok ? r.json() : null)
      .then(json => {
        if (json?.main) {
          const merged = { ...FOOTER_DEFAULTS, ...json.main };
          // Always ensure privacy link is present in footer
          const hasPrivacy = (merged.links || []).some((l: FooterLink) => l.url === '/privacy');
          if (!hasPrivacy) {
            merged.links = [...(merged.links || []), { label: '隱私權政策', url: '/privacy' }];
          }
          setFooter(merged);
        }
      })
      .catch(() => {});
  }, []);

  const navLinks = [
    { to: '/', label: '首頁' },
    { to: '/works', label: '作品展示' },
    { to: '/tools', label: 'AI 工具箱' },
    { to: '/blog', label: '部落格' },
    { to: '/about', label: '關於老 J' },
    { to: '/contact', label: '合作洽談' },
  ];

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to);

  return (
    <div className="min-h-screen bg-[#FBFAFF] text-[#1A1A1A] font-sans selection:bg-[#6D28D9] selection:text-white flex flex-col">
      {/* Scroll Progress Bar */}
      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-violet-500 to-fuchsia-500 origin-left z-[60]"
      />

      {/* Navigation */}
      <nav aria-label="主導覽列" className={`fixed w-full top-0 z-50 transition-all duration-300 ${
        scrolled ? 'bg-[#FBFAFF]/90 backdrop-blur-lg shadow-sm' : 'bg-[#FBFAFF]/80 backdrop-blur-md'
      } border-b border-gray-100`}>
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" aria-label="老J AI 實驗室 - 回到首頁" className="font-bold text-xl tracking-tight hover:text-[#6D28D9] transition-colors">
            老 J AI 實驗室
          </Link>

          {/* Desktop Nav */}
          <div role="list" className="hidden md:flex gap-8 text-sm font-medium text-gray-600">
            {navLinks.map(({ to, label }) => (
              <Link key={to} to={to} className="relative py-1 group">
                <span className={`transition-colors ${isActive(to) ? 'text-[#1A1A1A]' : 'hover:text-[#1A1A1A]'}`}>
                  {label}
                </span>
                <motion.span
                  className="absolute bottom-0 left-0 h-0.5 bg-[#6D28D9] rounded-full"
                  initial={false}
                  animate={{ width: isActive(to) ? '100%' : '0%' }}
                  transition={{ duration: 0.25 }}
                />
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <FreeGuideLink slot="header" className="hidden md:block bg-[#1A1A1A] text-white px-5 py-2.5 rounded-full text-sm font-medium hover:bg-[#6D28D9] transition-colors">
              免費領取指南
            </FreeGuideLink>
            {/* Hamburger */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="md:hidden p-2 rounded-xl hover:bg-gray-100 transition-colors"
              aria-label="選單"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              className="md:hidden overflow-hidden border-t border-gray-100 bg-[#FBFAFF]"
            >
              <div className="px-6 py-4 flex flex-col gap-2">
                {navLinks.map(({ to, label }) => (
                  <Link
                    key={to}
                    to={to}
                    className={`py-3 px-4 rounded-xl font-medium text-sm transition-colors ${
                      isActive(to)
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {label}
                  </Link>
                ))}
                <FreeGuideLink slot="mobile_menu"
                  className="mt-2 py-3 px-4 rounded-xl bg-[#6D28D9] text-white text-sm font-medium text-center"
                >
                  免費領取指南
                </FreeGuideLink>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      {/* Main Content */}
      <main className="flex-1 pt-20">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="h-full"
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Footer：社群連結一律顯示成可點的圖示，其他（站內頁、隱私權）維持文字 */}
      {(() => {
        const items = (footer.links || [])
          .filter(l => (l.url || '').trim() || (l.label || '').trim())
          .map(l => ({ ...l, href: normalizeFooterUrl(l.url), platform: detectPlatform(normalizeFooterUrl(l.url), l.icon) }));
        const socials = items.filter(l => l.platform);
        const texts = items.filter(l => !l.platform);
        return (
          <footer className="py-12 px-6 max-w-6xl mx-auto w-full border-t border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6 mt-auto">
            <div className="flex flex-col items-center md:items-start gap-1.5 text-center md:text-left">
              <div className="font-bold tracking-tight">{footer.brandName}</div>
              <p className="text-sm text-gray-500">
                {footer.copyright.replace('{year}', String(new Date().getFullYear()))}
              </p>
            </div>
            <div className="flex flex-col items-center md:items-end gap-4">
              {socials.length > 0 && (
                <nav aria-label="社群連結" className="flex flex-wrap justify-center md:justify-end gap-2.5">
                  {socials.map((link, i) => {
                    const isExternal = /^https?:\/\//.test(link.href);
                    const name = link.label || link.platform!;
                    return (
                      <a key={i} href={link.href} title={name}
                        aria-label={isExternal ? `${name}（在新視窗開啟）` : name}
                        {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                        className="w-10 h-10 rounded-full border border-gray-200 bg-white text-slate-600 flex items-center justify-center hover:text-white hover:bg-[#6D28D9] hover:border-[#6D28D9] hover:-translate-y-0.5 transition-all duration-200">
                        <SocialIcon platform={link.platform!} className="w-[18px] h-[18px]" />
                      </a>
                    );
                  })}
                </nav>
              )}
              {texts.length > 0 && (
                <nav aria-label="頁尾連結" className="flex flex-wrap justify-center md:justify-end gap-x-6 gap-y-2 text-sm font-medium text-gray-600">
                  {texts.map((link, i) => {
                    const isInternal = link.href.startsWith('/');
                    const isExternal = /^https?:\/\//.test(link.href);
                    return isInternal ? (
                      <Link key={i} to={link.href} className="hover:text-[#1A1A1A] transition-colors">
                        {link.label}
                      </Link>
                    ) : (
                      <a key={i} href={link.href}
                        {...(isExternal ? { target: '_blank', rel: 'noopener noreferrer', 'aria-label': `${link.label}（在新視窗開啟）` } : {})}
                        className="hover:text-[#1A1A1A] transition-colors">
                        {link.label}
                      </a>
                    );
                  })}
                </nav>
              )}
            </div>
          </footer>
        );
      })()}

      {/* Scroll To Top */}
      <AnimatePresence>
        {showTop && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="fixed bottom-6 left-6 z-50 w-11 h-11 bg-slate-900 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-[#6D28D9] transition-colors"
            aria-label="回到頂部"
          >
            <ChevronUp className="w-5 h-5" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
