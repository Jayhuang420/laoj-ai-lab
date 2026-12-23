import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Youtube, ShoppingBag, Mail, CheckCircle2, Play,
         Zap, Target, TrendingUp, Users, MousePointer, Cpu, Rocket,
         Music, Dices, Hash, Sparkles, Utensils, BookOpen, Lightbulb, Wrench,
         Clock, Folder, Eye, ChevronDown, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useInView, animate } from 'motion/react';
import { useToast } from '../context/ToastContext';
import SEO from '../components/SEO';
import EbookBanner from '../components/EbookBanner';
import EventBanner from '../components/EventBanner';
import { DEFAULTS } from '../content/homeDefaults';
import { fetchJsonSafe } from '../lib/fetchJson';
import { trackEvent } from '../lib/analytics';
import FreeGuideLink from '../components/FreeGuideLink';
import { currentTier, isEventBannerVisible } from '../lib/eventBanner';

/* Shared cubic-bezier easing (typed as a tuple so motion's Easing type accepts it) */
const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

/* 從使用者貼的任何格式抽出乾淨的 11 碼 YouTube 影片 ID：
   支援 純ID、watch?v=、youtu.be/、/shorts/、/embed/、/live/，以及「ID&t=123s」這種帶參數的。
   讓後台貼錯格式（整條網址或帶時間戳）也能正確顯示縮圖與連結。 */
function ytId(raw: any): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const m = s.match(/(?:[?&]v=|\/shorts\/|youtu\.be\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  const m2 = s.match(/^[A-Za-z0-9_-]{11}/); // 純 ID 或「ID&t=…」取前 11 碼
  return m2 ? m2[0] : s;
}

/* 唯夏 VXYA 作品展示資料已移至 homeDefaults（vxyaWorks），改由後台管理 */

const TOOL_ICON_MAP: Record<string, React.ReactNode> = {
  Music: <Music className="w-6 h-6" />,
  Youtube: <Youtube className="w-6 h-6" />,
  Dices: <Dices className="w-6 h-6" />,
  Hash: <Hash className="w-6 h-6" />,
  Sparkles: <Sparkles className="w-6 h-6" />,
  Utensils: <Utensils className="w-6 h-6" />,
  BookOpen: <BookOpen className="w-6 h-6" />,
  Lightbulb: <Lightbulb className="w-6 h-6" />,
  Wrench: <Wrench className="w-6 h-6" />,
  ShoppingBag: <ShoppingBag className="w-6 h-6" />,
};

/* 首頁區塊預設值已抽離至 ../content/homeDefaults（與後台共用）*/

/* 依項目數決定欄數（後台可自由增減項目） */
const MD_COLS: Record<number, string> = { 1: 'md:grid-cols-1 max-w-md mx-auto w-full', 2: 'md:grid-cols-2', 3: 'md:grid-cols-3', 4: 'md:grid-cols-2 lg:grid-cols-4' };
const SM_COLS: Record<number, string> = { 1: 'sm:grid-cols-1 max-w-md', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' };

const ICON_MAP: Record<string, React.ReactNode> = {
  Target: <Target className="w-7 h-7" />,
  Cpu: <Cpu className="w-7 h-7" />,
  TrendingUp: <TrendingUp className="w-7 h-7" />,
};

/* ── Hero MV 輪播素材（唯夏 VXYA 原創 MV 靜音精華段，檔案在 public/videos/hero/）
   holdMs = 該支停留毫秒數（含 1s 淡出），未設定則用預設 8 秒 ── */
const HERO_VIDEOS: { src: string; title: string; holdMs?: number }[] = [
  { src: '/videos/hero/yiwuluanchangan.mp4', title: '《一舞亂長安》LIVE', holdMs: 29000 },
  { src: '/videos/hero/sanshishu2.mp4', title: '《三世書前世今生》' },
  { src: '/videos/hero/fushengmeng.mp4', title: '《浮生夢》' },
  { src: '/videos/hero/wushuang.mp4', title: '《無雙》' },
  { src: '/videos/hero/sanshishu3.mp4', title: '《三世書前世今生》' },
];
const HERO_POSTER = '/videos/hero/hero-poster.jpg';

/* ── Animated Counter ───────────────────────────────────────────────────────── */
function Counter({ to, suffix = '' }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-80px' });
  useEffect(() => {
    if (!inView || !ref.current) return;
    const controls = animate(0, to, {
      duration: 1.8,
      ease: EASE,
      onUpdate: v => { if (ref.current) ref.current.textContent = Math.round(v).toString(); },
    });
    return controls.stop;
  }, [inView, to]);
  return <><span ref={ref}>0</span>{suffix}</>;
}

/* ── Main ───────────────────────────────────────────────────────────────────── */
export default function Home() {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [leadName, setLeadName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [activeMv, setActiveMv] = useState(0);
  const heroVideoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const reducedMotion = useRef(
    typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ).current;
  const [content, setContent] = useState<Record<string, any>>({});
  const [apiTools, setApiTools] = useState<any[]>([]);
  const [latestPosts, setLatestPosts] = useState<any[]>([]);
  const [showBar, setShowBar] = useState(false);
  const [barDismissed, setBarDismissed] = useState(false);

  /* Fetch dynamic content + tools + blog posts */
  useEffect(() => {
    fetchJsonSafe<Record<string, any>>('/api/content/home', {}).then(setContent);
    fetchJsonSafe<any[]>('/api/tools', []).then(data => { if (data.length) setApiTools(data); });
    fetchJsonSafe<any[]>('/api/blog', []).then(data => setLatestPosts(data.slice(0, 3)));
  }, []);

  /* Sticky course CTA visibility（在作品展示區與活動 Banner 自動收起，避免擋住串流卡、票價與報名按鈕）*/
  useEffect(() => {
    const onScroll = () => {
      const covering = ['vxya-works', 'live-event'].some(id => {
        const el = document.getElementById(id);
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.top < window.innerHeight && r.bottom > window.innerHeight * 0.5;
      });
      setShowBar(window.scrollY > 700 && !covering);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const hero = { ...DEFAULTS.hero, ...content.hero };
  const eventBanner = {
    ...DEFAULTS.eventBanner, ...content.eventBanner,
    items: content.eventBanner?.items || DEFAULTS.eventBanner.items,
    tiers: content.eventBanner?.tiers || DEFAULTS.eventBanner.tiers,
  };
  const channels = { ...DEFAULTS.channels, ...content.channels, items: content.channels?.items || DEFAULTS.channels.items };
  const cleanIds = (arr: any[]) => (arr || []).map((x: any) => ({ ...x, id: ytId(x.id) }));
  const works = {
    ...DEFAULTS.works, ...content.works,
    featuredId: ytId(content.works?.featuredId ?? DEFAULTS.works.featuredId),
    items: cleanIds(content.works?.items || DEFAULTS.works.items),
  };
  const vxyaWorks = {
    ...DEFAULTS.vxyaWorks, ...content.vxyaWorks,
    hotVideos: cleanIds(content.vxyaWorks?.hotVideos || DEFAULTS.vxyaWorks.hotVideos),
    hotMVs: cleanIds(content.vxyaWorks?.hotMVs || DEFAULTS.vxyaWorks.hotMVs),
    streams: content.vxyaWorks?.streams || DEFAULTS.vxyaWorks.streams,
  };
  const students = { ...DEFAULTS.students, ...content.students, items: content.students?.items || DEFAULTS.students.items };
  const brandCourse = { ...DEFAULTS.brandCourse, ...content.brandCourse };
  const revenueProof = { ...DEFAULTS.revenueProof, ...content.revenueProof, items: content.revenueProof?.items || DEFAULTS.revenueProof.items };
  const faq = { ...DEFAULTS.faq, ...content.faq, items: content.faq?.items || DEFAULTS.faq.items };
  const howItWorks = { ...DEFAULTS.howItWorks, ...content.howItWorks, steps: content.howItWorks?.steps || DEFAULTS.howItWorks.steps };
  const leadMagnet = { ...DEFAULTS.leadMagnet, ...content.leadMagnet, bullets: content.leadMagnet?.bullets || DEFAULTS.leadMagnet.bullets };
  const featuredTools = { ...DEFAULTS.featuredTools, ...content.featuredTools };
  const statsData = { ...DEFAULTS.stats, ...content.stats, items: content.stats?.items || DEFAULTS.stats.items };
  const ctaBanner = { ...DEFAULTS.ctaBanner, ...content.ctaBanner };
  const painPoints = { ...DEFAULTS.painPoints, ...content.painPoints, pains: content.painPoints?.pains || DEFAULTS.painPoints.pains, fits: content.painPoints?.fits || DEFAULTS.painPoints.fits };
  const guarantee = { ...DEFAULTS.guarantee, ...content.guarantee, items: content.guarantee?.items || DEFAULTS.guarantee.items };
  const stickyBar = { ...DEFAULTS.stickyBar, ...content.stickyBar };

  /* Hero MV 輪播：每支停留 holdMs（預設 8 秒）後交叉淡切到下一支；
     使用者偏好減少動態時停用自動播放 */
  useEffect(() => {
    if (reducedMotion) return;
    const holdMs = HERO_VIDEOS[activeMv].holdMs ?? 8000;
    const id = setTimeout(() => setActiveMv(i => (i + 1) % HERO_VIDEOS.length), holdMs);
    return () => clearTimeout(id);
  }, [activeMv, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;
    const cur = heroVideoRefs.current[activeMv];
    if (cur) {
      try { cur.currentTime = 0; } catch { /* 尚未載入 metadata 時忽略 */ }
      cur.play().catch(() => { /* 行動裝置省電模式可能擋 autoplay */ });
    }
    // 淡出動畫（1s）結束後再暫停其他影片，交叉期間兩支都在播
    const t = setTimeout(() => {
      heroVideoRefs.current.forEach((v, i) => { if (v && i !== activeMv) v.pause(); });
    }, 1100);
    return () => clearTimeout(t);
  }, [activeMv, reducedMotion]);

  /* Email subscribe */
  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim()) { showToast('請填寫你的稱呼。', 'error'); return; }
    if (!email.trim()) { showToast('請填寫你的 Email。', 'error'); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { showToast('Email 格式不正確，請再確認。', 'error'); return; }
    setSubmitting(true);
    try {
      const res = await fetch('/api/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name: leadName, source: '2026變現指南' }),
      });
      const data = await res.json();
      if (res.ok) {
        trackEvent('generate_lead', { form_name: 'free_guide', lead_source: '2026變現指南' });
        showToast(data.message, 'success'); setEmail(''); setLeadName('');
      }
      else showToast(data.error, 'error');
    } catch { showToast('網路錯誤，請稍後再試。', 'error'); }
    finally { setSubmitting(false); }
  };

  const fadeInUp = {
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: '-50px' },
    transition: { duration: 0.55, ease: EASE },
  };

  /* Parse hero title into lines + highlight */
  const titleLines = (hero.title || '').split('\n');
  const highlightText = hero.titleHighlight || '高獲利 AI 事業';

  /* Trust badges */
  const trustBadges = (hero.trustBadges || '').split(',').map((s: string) => s.trim()).filter(Boolean);

  /* 活動 Banner 顯示中才輸出 Event 結構化資料（票價帶目前階段） */
  const absUrl = (p: string) => (/^https?:\/\//.test(p) ? p : `https://www.oldjailab.com${p.startsWith('/') ? '' : '/'}${p}`);
  const eventTier = currentTier(eventBanner.tiers).current;
  const eventJsonLd = isEventBannerVisible(eventBanner) && eventBanner.startsAt ? [{
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: eventBanner.eventName || eventBanner.title,
    description: eventBanner.subtitle,
    startDate: eventBanner.startsAt,
    endDate: eventBanner.endsAt,
    eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'VirtualLocation', url: eventBanner.url },
    ...(eventBanner.cover ? { image: [absUrl(eventBanner.cover)] } : {}),
    organizer: { '@type': 'Organization', name: '老J AI 實驗室', url: 'https://www.oldjailab.com' },
    performer: { '@type': 'Person', name: '老J' },
    ...(eventTier ? {
      offers: {
        '@type': 'Offer',
        url: eventBanner.url,
        price: String(eventTier.price),
        priceCurrency: 'TWD',
        availability: 'https://schema.org/InStock',
      },
    } : {}),
  }] : [];

  /* JSON-LD: HomePage + Lead Magnet Offer + FAQPage（+ 進行中的活動） */
  const homeJsonLd = [
    ...eventJsonLd,
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: '老J AI 實驗室 — 教你用 AI 打造不露臉音樂頻道變現',
      description: '不露臉、不唱歌、不懂樂理，也能用 AI 打造會自動賺錢的 YouTube 音樂頻道。老J 親手養出 2 個營利頻道：虛擬歌手唯夏 VXYA 與 ChillNight AI Music，分享完整可複製的變現 SOP。',
      url: 'https://www.oldjailab.com/',
      inLanguage: 'zh-TW',
      isPartOf: { '@type': 'WebSite', name: '老J AI 實驗室', url: 'https://www.oldjailab.com' },
      about: {
        '@type': 'Thing',
        name: 'AI 音樂頻道變現',
        description: '用 AI 打造不露臉 YouTube 音樂頻道並開通營利的可複製方法',
      },
      mainEntity: {
        '@type': 'ItemList',
        name: howItWorks.sectionTitle,
        itemListElement: howItWorks.steps.map((s: any, i: number) => ({
          '@type': 'ListItem', position: i + 1, name: s.title, description: s.description,
        })),
      },
      speakable: {
        '@type': 'SpeakableSpecification',
        cssSelector: ['h1', '.hero-subtitle'],
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Offer',
      name: '2026 不露臉 AI 音樂頻道變現指南',
      description: leadMagnet.subtitle,
      price: '0',
      priceCurrency: 'TWD',
      availability: 'https://schema.org/InStock',
      url: 'https://www.oldjailab.com/#lead-magnet',
      offeredBy: { '@type': 'Organization', name: '老J AI 實驗室' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.items.map((f: any) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: { '@type': 'Answer', text: f.a },
      })),
    },
  ];

  return (
    <>
      <SEO
        path="/"
        description="不露臉、不唱歌、不懂樂理，也能用 AI 打造會自動賺錢的 YouTube 音樂頻道。老J 親手養出 2 個營利頻道（唯夏 VXYA、ChillNight AI Music），教你完整可複製的不露臉音樂頻道變現 SOP。"
        jsonLd={homeJsonLd}
      />

      {/* ── Hero ─ MV Cinema（唯夏原創 MV 靜音輪播為背景，uninn 式全幅影片牆）──── */}
      <section
        aria-label="品牌主視覺"
        className="relative min-h-[88vh] lg:min-h-[94vh] flex flex-col justify-center pt-28 pb-24 lg:pt-32 px-6 overflow-hidden bg-[#0E0A1F] text-white"
      >
        {/* MV 影片輪播層 */}
        <div className="absolute inset-0" aria-hidden="true">
          {HERO_VIDEOS.map((v, i) => (
            <video
              key={v.src}
              ref={el => { heroVideoRefs.current[i] = el; }}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ease-in-out ${i === activeMv ? 'opacity-100' : 'opacity-0'}`}
              src={v.src}
              poster={i === 0 ? HERO_POSTER : undefined}
              muted
              loop
              playsInline
              autoPlay={i === 0 && !reducedMotion}
              preload={i === 0 ? 'auto' : 'metadata'}
              tabIndex={-1}
            />
          ))}
          {/* 壓字漸層：整體壓暗 + 四周暗角 + 上下收邊，維持標題可讀性 */}
          <div className="absolute inset-0 bg-[#0E0A1F]/40" />
          <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_45%,transparent_0%,rgba(14,10,31,0.62)_100%)]" />
          <div className="absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-[#0E0A1F]/85 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#0E0A1F] via-[#0E0A1F]/55 to-transparent" />
        </div>

        <style>{`
          @keyframes heroFadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
          @keyframes heroUnderline { from { transform: scaleX(0) rotate(-1deg); } to { transform: scaleX(1) rotate(-1deg); } }
          .hero-fade { animation: heroFadeIn 0.6s ease-out both; }
        `}</style>

        <div className="max-w-4xl mx-auto flex flex-col items-center text-center relative z-10">
          <div className="hero-fade inline-flex items-center gap-2 border border-white/15 bg-white/10 backdrop-blur-md rounded-full px-5 py-2 text-xs font-bold tracking-wider text-slate-200 mb-8"
            style={{ animationDelay: '0.1s' }}>
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-fuchsia-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-fuchsia-500" />
            </span>
            {hero.badgeText}
          </div>

          <h1 className="hero-fade text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.15] mb-8 text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.45)]"
            style={{ animationDelay: '0.25s' }}>
            {titleLines.map((line: string, i: number) => (
              <React.Fragment key={i}>
                {line}
                {i < titleLines.length - 1 && <br />}
              </React.Fragment>
            ))}
            <span className="relative whitespace-nowrap inline-block mt-2 md:mt-0 ml-2">
              <span className="relative z-10 text-transparent bg-clip-text bg-gradient-to-r from-violet-300 to-fuchsia-300">{highlightText}</span>
              <span className="absolute bottom-2 left-0 w-full h-3 md:h-4 bg-fuchsia-500/40 -z-10 origin-left"
                style={{ animation: 'heroUnderline 0.8s ease-out 0.8s both' }} />
            </span>
          </h1>

          <p className="hero-fade text-lg md:text-xl text-slate-200 mb-10 max-w-2xl leading-relaxed font-medium [text-shadow:0_1px_12px_rgba(0,0,0,0.5)]"
            style={{ animationDelay: '0.4s' }}>
            {hero.subtitle}
          </p>

          <div className="hero-fade flex flex-wrap justify-center gap-4 items-center"
            style={{ animationDelay: '0.55s' }}>
            <FreeGuideLink slot="home_hero" className="group bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white px-8 py-4 rounded-full font-semibold flex items-center gap-2 shadow-lg shadow-fuchsia-500/25 hover:shadow-xl hover:shadow-fuchsia-500/40 hover:-translate-y-1 transition-all duration-300">
              {hero.ctaText} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </FreeGuideLink>
            <a href="#works" className="bg-white/10 backdrop-blur-md border border-white/20 text-white px-8 py-4 rounded-full font-medium flex items-center gap-2 hover:bg-white/15 hover:-translate-y-1 transition-all duration-300">
              <Play className="w-4 h-4 fill-current text-fuchsia-300" /> {hero.ctaSecondary}
            </a>
          </div>

          <div className="hero-fade mt-10 lg:mt-12 flex flex-wrap justify-center gap-x-8 gap-y-2 text-xs text-slate-300 font-medium"
            style={{ animationDelay: '1s' }}>
            {trustBadges.map((t: string) => (
              <span key={t}>{t}</span>
            ))}
          </div>
        </div>

        {/* 正在播放的 MV 名稱（桌機顯示，連到作品區） */}
        <a href="#works"
          className="absolute bottom-7 right-6 md:right-10 z-10 hidden sm:flex items-center gap-2 text-[11px] md:text-xs text-white/60 hover:text-white/90 font-medium tracking-wider transition-colors">
          <span className="inline-block w-1.5 h-1.5 rounded-full bg-fuchsia-400 animate-pulse" />
          正在播放｜唯夏 VXYA 原創 MV {HERO_VIDEOS[activeMv].title}
        </a>

        {/* Equalizer motif */}
        <div className="absolute bottom-0 left-0 right-0 flex items-end justify-center gap-1 h-20 opacity-25 pointer-events-none" aria-hidden="true">
          {Array.from({ length: 56 }).map((_, i) => (
            <span
              key={i}
              className="eq-bar w-1.5 rounded-t bg-gradient-to-t from-violet-500 to-fuchsia-400"
              style={{
                height: `${20 + ((i * 37) % 80)}%`,
                animationDelay: `${(i % 12) * 0.11}s`,
                animationDuration: `${0.8 + (i % 5) * 0.18}s`,
              }}
            />
          ))}
        </div>
      </section>

      {/* ── 活動 Banner（直播售票；後台可改，活動結束後自動隱藏）──────────────── */}
      <EventBanner data={eventBanner} />

      {/* ── 痛點 / 適合誰 ─────────────────────────────────────────────────────── */}
      {(painPoints.pains.length > 0 || painPoints.fits.length > 0) && (
      <section aria-labelledby="fit-title" className="py-16 px-6 max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <p className="text-xs font-bold tracking-widest text-fuchsia-600 uppercase mb-2">{painPoints.label}</p>
          <h2 id="fit-title" className="text-2xl md:text-3xl font-bold tracking-tight">{painPoints.sectionTitle}</h2>
        </div>
        <div className={`grid gap-6 ${painPoints.pains.length > 0 && painPoints.fits.length > 0 ? 'md:grid-cols-2' : 'max-w-2xl mx-auto'}`}>
          {painPoints.pains.length > 0 && (
          <div className="rounded-2xl border border-gray-100 bg-white p-7 shadow-sm">
            <div className="text-sm font-bold text-slate-400 mb-4">{painPoints.painsTitle}</div>
            <ul className="space-y-3 text-[15px] text-slate-700 leading-relaxed">
              {painPoints.pains.map((t: string, i: number) => (
                <li key={i} className="flex gap-3"><span className="text-rose-400 font-bold">✕</span><span>{t}</span></li>
              ))}
            </ul>
          </div>
          )}
          {painPoints.fits.length > 0 && (
          <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-fuchsia-50 p-7">
            <div className="text-sm font-bold text-violet-600 mb-4">{painPoints.fitTitle}</div>
            <ul className="space-y-3 text-[15px] text-slate-700 leading-relaxed">
              {painPoints.fits.map((t: string, i: number) => (
                <li key={i} className="flex gap-3"><span className="text-violet-500 font-bold">✓</span><span>{t}</span></li>
              ))}
            </ul>
          </div>
          )}
        </div>
      </section>
      )}

      {/* ── Works Wall ─ continues night studio ───────────────────────────────── */}
      {(!!works.featuredId || works.items.length > 0) && (
      <section id="works" aria-labelledby="works-title" className="relative bg-[#0E0A1F] text-white px-6 py-16 overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(90%_60%_at_50%_0%,#1d1240_0%,#0E0A1F_70%)]" />
        <div className="relative z-10 max-w-6xl mx-auto">
          <motion.div {...fadeInUp} className="mb-10 text-center">
            <p className="text-xs font-bold tracking-widest text-fuchsia-400 uppercase mb-3">{works.label}</p>
            <h2 id="works-title" className="text-3xl md:text-4xl font-bold tracking-tight mb-4 text-white">{works.sectionTitle}</h2>
            <p className="text-slate-400 max-w-xl mx-auto">{works.sectionSubtitle}</p>
          </motion.div>

          {/* Featured player */}
          {works.featuredId && (
          <motion.div {...fadeInUp} className="max-w-3xl mx-auto mb-8">
            <div className="rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-fuchsia-900/30 aspect-video bg-black">
              <iframe
                className="w-full h-full"
                src={`https://www.youtube-nocookie.com/embed/${works.featuredId}`}
                title={works.featuredTitle}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="text-center text-sm text-slate-400 mt-3">{works.featuredTitle}</p>
          </motion.div>
          )}

          {/* Cover grid */}
          {works.items.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {works.items.map((w: any, i: number) => (
              <motion.a
                key={i}
                href={`https://www.youtube.com/watch?v=${w.id}`}
                target="_blank"
                rel="noopener noreferrer"
                {...fadeInUp}
                transition={{ duration: 0.5, delay: i * 0.08, ease: EASE }}
                className="group relative rounded-2xl overflow-hidden border border-white/10 bg-white/5 hover:-translate-y-1 hover:border-fuchsia-400/40 transition-all duration-300"
              >
                <div className="aspect-video overflow-hidden">
                  <img src={`https://i.ytimg.com/vi/${w.id}/hqdefault.jpg`} alt={w.title} loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                </div>
                <div className="absolute inset-x-0 top-0 aspect-video flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                  <span className="w-11 h-11 rounded-full bg-white/90 text-slate-900 flex items-center justify-center">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </span>
                </div>
                <div className="p-3">
                  <div className="text-sm font-semibold truncate text-white">{w.title}</div>
                  <div className="text-xs text-slate-400">{w.tag}</div>
                </div>
              </motion.a>
            ))}
          </div>
          )}
        </div>
      </section>
      )}

      {/* ── 唯夏 VXYA 作品展示 ──────────────────────────────────────────────── */}
      {(vxyaWorks.hotVideos.length > 0 || vxyaWorks.hotMVs.length > 0 || vxyaWorks.streams.length > 0) && (
      <section id="vxya-works" aria-label="唯夏 VXYA 作品展示" className="scroll-mt-24 py-12 px-6 max-w-6xl mx-auto space-y-16">
        <motion.div {...fadeInUp} className="text-center">
          <p className="text-violet-500 text-xs font-bold tracking-widest uppercase mb-2">{vxyaWorks.label}</p>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">{vxyaWorks.sectionTitle}</h2>
          <p className="text-slate-500 text-sm mt-3 max-w-2xl mx-auto leading-relaxed">{vxyaWorks.sectionSubtitle}</p>
        </motion.div>

        {/* 熱門影片 */}
        {vxyaWorks.hotVideos.length > 0 && (
        <div>
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-5">
            <Youtube className="w-5 h-5 text-red-500" />
            <h3 className="text-lg font-bold">{vxyaWorks.videosLabel}</h3>
            <span className="text-xs text-slate-400">{vxyaWorks.videosTag}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {vxyaWorks.hotVideos.map((v: any, i: number) => (
              <a key={i} href={`https://youtu.be/${v.id}`} target="_blank" rel="noopener noreferrer" className="group block">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-200">
                  <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt={v.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/25 transition-colors">
                    <div className="w-11 h-11 rounded-full bg-white/95 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Play className="w-5 h-5 text-[#6D28D9] ml-0.5" fill="currentColor" /></div>
                  </div>
                  <span className="absolute bottom-1.5 right-1.5 bg-black/75 text-white text-[11px] font-medium px-1.5 py-0.5 rounded flex items-center gap-1"><Eye className="w-3 h-3" />{v.views}</span>
                </div>
                <div className="mt-2 text-sm font-semibold text-slate-800 group-hover:text-[#6D28D9] transition-colors">{v.title}</div>
              </a>
            ))}
          </div>
        </div>
        )}

        {/* 熱門 MV */}
        {vxyaWorks.hotMVs.length > 0 && (
        <div>
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-5">
            <Play className="w-5 h-5 text-[#6D28D9]" fill="currentColor" />
            <h3 className="text-lg font-bold">{vxyaWorks.mvsLabel}</h3>
            <span className="text-xs text-slate-400">{vxyaWorks.mvsTag}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {vxyaWorks.hotMVs.map((v: any, i: number) => (
              <a key={i} href={`https://youtu.be/${v.id}`} target="_blank" rel="noopener noreferrer" className="group block">
                <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-200">
                  <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt={v.title} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/0 group-hover:bg-black/25 transition-colors">
                    <div className="w-11 h-11 rounded-full bg-white/95 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><Play className="w-5 h-5 text-[#6D28D9] ml-0.5" fill="currentColor" /></div>
                  </div>
                </div>
                <div className="mt-2 text-sm font-semibold text-slate-800 group-hover:text-[#6D28D9] transition-colors">{v.title}</div>
              </a>
            ))}
          </div>
        </div>
        )}

        {/* 串流平台 */}
        {vxyaWorks.streams.length > 0 && (
        <div>
          <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-5">
            <Music className="w-5 h-5 text-fuchsia-500" />
            <h3 className="text-lg font-bold">{vxyaWorks.streamsLabel}</h3>
            <span className="text-xs text-slate-400">{vxyaWorks.streamsTag}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {vxyaWorks.streams.map((s: any, i: number) => (
              <a key={i} href={s.url} target="_blank" rel="noopener noreferrer" className="group block rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 p-5 text-center text-white hover:shadow-xl hover:shadow-fuchsia-500/30 hover:-translate-y-1 transition-all duration-300">
                <Music className="w-7 h-7 mx-auto mb-2 opacity-90" />
                <div className="font-bold text-lg mb-1">{s.title}</div>
                <div className="text-xs text-white/85 flex items-center justify-center gap-1">串流收聽 <ArrowRight className="w-3 h-3" /></div>
              </a>
            ))}
          </div>
        </div>
        )}
      </section>
      )}

      {/* ── Proof Channels ────────────────────────────────────────────────────── */}
      {channels.items.length > 0 && (
      <section id="channels" aria-labelledby="channels-title" className="py-14 px-6 max-w-6xl mx-auto border-t border-gray-100">
        <motion.div {...fadeInUp} className="mb-10 text-center">
          <p className="text-xs font-bold tracking-widest text-violet-600 uppercase mb-3">{channels.label}</p>
          <h2 id="channels-title" className="text-3xl md:text-4xl font-bold tracking-tight mb-4">{channels.sectionTitle}</h2>
          <p className="text-gray-500 max-w-xl mx-auto">{channels.sectionSubtitle}</p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {channels.items.map((c: any, i: number) => (
            <motion.a
              key={i}
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
              {...fadeInUp}
              transition={{ duration: 0.55, delay: i * 0.12, ease: EASE }}
              className="group relative flex flex-col p-8 rounded-3xl bg-white border border-gray-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden"
            >
              <div className={`absolute -right-16 -top-16 w-48 h-48 rounded-full blur-3xl opacity-20 transition-opacity duration-300 group-hover:opacity-40 ${c.accent === 'fuchsia' ? 'bg-fuchsia-400' : 'bg-violet-400'}`} />
              <div className="relative z-10 flex items-center gap-3 mb-5">
                <div className="relative shrink-0">
                  <img src={c.avatar} alt={c.name} className="w-14 h-14 rounded-2xl object-cover shadow-sm" loading="lazy" />
                  <span className={`absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center text-white ${c.accent === 'fuchsia' ? 'bg-fuchsia-500' : 'bg-violet-500'}`}>
                    <Youtube className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div>
                  <div className="font-bold text-lg text-slate-900">{c.name}</div>
                  <div className="text-xs font-medium text-gray-500">{c.tag}</div>
                </div>
              </div>
              <p className="relative z-10 text-sm text-gray-600 leading-relaxed mb-6 flex-1">{c.desc}</p>
              <div className="relative z-10 flex items-end justify-between">
                <div>
                  <div className="text-3xl font-extrabold tracking-tight text-amber-500">{c.metric}</div>
                  <div className="text-xs font-medium text-gray-500">{c.metricLabel}</div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 group-hover:gap-2.5 transition-all">
                  前往頻道 <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </motion.a>
          ))}
        </div>
      </section>
      )}

      {/* ── Student Results ───────────────────────────────────────────────────── */}
      {students.items.length > 0 && (
      <section id="students" aria-labelledby="students-title" className="py-14 px-6 max-w-6xl mx-auto border-t border-gray-100">
        <motion.div {...fadeInUp} className="mb-10 text-center">
          <p className="text-xs font-bold tracking-widest text-violet-600 uppercase mb-3">{students.label}</p>
          <h2 id="students-title" className="text-3xl md:text-4xl font-bold tracking-tight mb-4">{students.sectionTitle}</h2>
          <p className="text-gray-500 max-w-xl mx-auto">{students.sectionSubtitle}</p>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {students.items.map((s: any, i: number) => (
            <motion.div
              key={i}
              {...fadeInUp}
              transition={{ duration: 0.55, delay: i * 0.12, ease: EASE }}
              className="group flex flex-col p-7 rounded-3xl bg-white border border-gray-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="relative shrink-0">
                  <img src={s.avatar} alt={s.name} className={`w-16 h-16 rounded-full object-cover ring-2 ${s.accent === 'fuchsia' ? 'ring-fuchsia-100' : 'ring-violet-100'}`} loading="lazy" />
                  <span className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center text-white ${s.accent === 'fuchsia' ? 'bg-fuchsia-500' : 'bg-violet-500'}`}>
                    <Youtube className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-lg text-slate-900 truncate">{s.name}</div>
                  <div className="text-xs font-medium text-gray-500">{s.handle} · {s.niche}</div>
                  <div className="text-xs text-gray-400 mt-0.5">{s.stat}</div>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-2xl bg-violet-50/70 border border-violet-100 px-4 py-3 mb-5">
                <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                <p className="text-sm text-slate-700 leading-relaxed font-medium">{s.result}</p>
              </div>
              <a href={s.url} target="_blank" rel="noopener noreferrer"
                className="mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 group-hover:gap-2.5 transition-all">
                看學員頻道 <ArrowRight className="w-4 h-4" />
              </a>
            </motion.div>
          ))}
        </div>
        <motion.p {...fadeInUp} className="text-center text-xs text-gray-400 mt-6 max-w-2xl mx-auto">
          ※ 以上為實際學員頻道，成果因個人投入時間與執行程度而異，非保證收益。
        </motion.p>
      </section>
      )}

      {/* ── How It Works ──────────────────────────────────────────────────────── */}
      {howItWorks.steps.length > 0 && (
      <section aria-labelledby="how-it-works-title" className="py-14 px-6 max-w-6xl mx-auto border-t border-gray-100">
        <motion.div {...fadeInUp} className="mb-10 text-center">
          <p className="text-xs font-bold tracking-widest text-violet-600 uppercase mb-3">{howItWorks.label}</p>
          <h2 id="how-it-works-title" className="text-3xl md:text-4xl font-bold tracking-tight mb-4">{howItWorks.sectionTitle}</h2>
          <p className="text-gray-500 max-w-xl mx-auto">{howItWorks.sectionSubtitle}</p>
        </motion.div>

        <div className={`grid ${MD_COLS[Math.min(howItWorks.steps.length, 4)]} gap-8 relative`}>
          {howItWorks.steps.length > 1 && howItWorks.steps.length <= 3 && (
            <div className="hidden md:block absolute top-10 h-px bg-gradient-to-r from-transparent via-gray-200 to-transparent"
              style={{ left: `calc(${50 / howItWorks.steps.length}% + 2rem)`, right: `calc(${50 / howItWorks.steps.length}% + 2rem)` }} />
          )}
          {howItWorks.steps.map((s: any, i: number) => (
            <motion.div key={i} {...fadeInUp} transition={{ duration: 0.55, delay: i * 0.12, ease:EASE }}
              className="relative flex flex-col items-center text-center p-8 rounded-3xl bg-white border border-gray-100 hover:border-slate-300 hover:shadow-md transition-all group">
              <div className="absolute -top-4 left-8 text-[10px] font-black tracking-widest text-gray-300 group-hover:text-violet-500 transition-colors">{String(i + 1).padStart(2, '0')}</div>
              <div className="w-14 h-14 rounded-2xl bg-slate-900 text-white flex items-center justify-center mb-5 group-hover:bg-gradient-to-br group-hover:from-violet-500 group-hover:to-fuchsia-500 transition-all duration-300 shadow-sm">
                {ICON_MAP[s.icon] || <Target className="w-7 h-7" />}
              </div>
              <h3 className="text-lg font-bold mb-3">{s.title}</h3>
              <p className="text-sm text-gray-500 leading-relaxed">{s.description}</p>
            </motion.div>
          ))}
        </div>
      </section>
      )}

      {/* ── Revenue Proof ─────────────────────────────────────────────────────── */}
      {revenueProof.items.length > 0 && (
      <section id="revenue" aria-labelledby="revenue-title" className="py-14 px-6 max-w-6xl mx-auto border-t border-gray-100">
        <motion.div {...fadeInUp} className="mb-10 text-center">
          <p className="text-xs font-bold tracking-widest text-fuchsia-600 uppercase mb-3">{revenueProof.label}</p>
          <h2 id="revenue-title" className="text-3xl md:text-4xl font-bold tracking-tight mb-4 break-keep wrap-anywhere">{revenueProof.sectionTitle}</h2>
          <p className="text-gray-500 max-w-xl mx-auto whitespace-pre-line">{revenueProof.sectionSubtitle}</p>
        </motion.div>
        <div className={`grid gap-6 ${revenueProof.items.length === 2 ? 'lg:grid-cols-2' : MD_COLS[Math.min(revenueProof.items.length, 4)]}`}>
          {revenueProof.items.map((r: any, i: number) => (
            <motion.div key={i} {...fadeInUp} transition={{ duration: 0.5, delay: i * 0.1, ease: EASE }}
              className="rounded-3xl border border-gray-100 bg-white overflow-hidden hover:shadow-md transition-all">
              {r.img && (
                <div className="bg-slate-900/5 p-3 sm:p-4">
                  <img src={r.img} alt={`${r.title} 收益後台截圖`} loading="lazy" className="mx-auto w-full max-h-72 object-contain rounded-2xl" />
                </div>
              )}
              {/* 第二張圖放不下時會自動換到文字下面 */}
              <div className="p-6 flex flex-wrap items-start gap-6">
                <div className="flex-1 min-w-[220px]">
                  <div className="text-xs font-medium text-gray-500 mb-1">{r.tag}</div>
                  <div className="text-lg font-bold text-slate-900 mb-3">{r.title}</div>
                  <div className={`font-extrabold tracking-tight text-amber-500 ${r.amountNote ? 'text-4xl' : 'text-2xl'}`}>{r.amount}</div>
                  {r.amountNote && <div className="text-sm font-medium text-slate-600 mt-1">{r.amountNote}</div>}
                  {r.desc && <p className="text-sm text-gray-600 leading-relaxed mt-4">{r.desc}</p>}
                </div>
                {r.img2 && (
                  <img src={r.img2} alt={`${r.title} 每月收益後台截圖`} loading="lazy" className="mx-auto w-52 h-auto rounded-xl border border-gray-100" />
                )}
              </div>
            </motion.div>
          ))}
        </div>
        <motion.p {...fadeInUp} className="text-center text-xs text-gray-400 mt-6 max-w-2xl mx-auto">{revenueProof.note}</motion.p>
      </section>
      )}

      {/* ── 品牌課預告（Coming Soon）────────────────────────────────────────────── */}
      <section id="course" aria-labelledby="course-title" className="scroll-mt-24 py-14 px-6 max-w-6xl mx-auto border-t border-gray-100">
        <motion.div {...fadeInUp} className="relative isolate overflow-hidden rounded-[2rem] bg-[#0C0728] text-white">
          {(brandCourse.cover || brandCourse.coverMobile) && (
            <picture aria-hidden="true" className="block lg:absolute lg:inset-0">
              {brandCourse.cover && <source media="(min-width: 1024px)" srcSet={brandCourse.cover} />}
              <img src={brandCourse.coverMobile || brandCourse.cover} alt="" loading="lazy" decoding="async"
                className="block w-full aspect-[5/4] object-cover object-[center_15%] lg:h-full lg:aspect-auto lg:object-[100%_0]" />
            </picture>
          )}
          <span aria-hidden="true" className="lg:hidden absolute inset-x-0 top-0 aspect-[5/4] bg-gradient-to-t from-[#0C0728] via-[#0C0728]/20 to-transparent" />
          <span aria-hidden="true" className="hidden lg:block absolute inset-0 bg-[linear-gradient(90deg,rgba(12,7,40,0.82)_0%,rgba(12,7,40,0.5)_34%,rgba(12,7,40,0)_56%)]" />
          <div className="relative z-10 -mt-14 px-7 pb-9 sm:px-10 lg:mt-0 lg:w-[52%] lg:min-h-[450px] lg:p-14 flex flex-col justify-center items-start">
            {brandCourse.label && (
              <span className="inline-block rounded-full border border-amber-200/60 bg-[#0C0728]/60 px-4 py-1.5 text-xs font-bold tracking-[0.18em] text-amber-200">{brandCourse.label}</span>
            )}
            <h2 id="course-title" className="mt-5 text-3xl md:text-[2.6rem] font-black tracking-tight leading-tight">{brandCourse.sectionTitle}</h2>
            <p className="mt-4 text-slate-100 leading-relaxed max-w-md">{brandCourse.sectionSubtitle}</p>
            {brandCourse.statusText && <p className="mt-3 text-sm text-violet-200/90 leading-relaxed max-w-md">{brandCourse.statusText}</p>}
            <div className="mt-7 flex w-full flex-col sm:flex-row sm:flex-wrap gap-3">
              {brandCourse.buttonText && brandCourse.url && (
                <a href={brandCourse.url} {...(/^https?:/.test(brandCourse.url) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  onClick={() => trackEvent('select_promotion', { promotion_name: brandCourse.sectionTitle, creative_name: 'home_brand_course', creative_slot: 'primary' })}
                  className="inline-flex justify-center rounded-full bg-amber-200 px-8 py-4 font-bold text-[#23133f] hover:bg-white transition-colors">
                  {brandCourse.buttonText}
                </a>
              )}
              {brandCourse.secondaryText && brandCourse.secondaryUrl && (
                <a href={brandCourse.secondaryUrl} {...(/^https?:/.test(brandCourse.secondaryUrl) ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  onClick={() => trackEvent('select_promotion', { promotion_name: brandCourse.sectionTitle, creative_name: 'home_brand_course', creative_slot: 'secondary' })}
                  className="inline-flex justify-center rounded-full border-2 border-white/50 bg-[#0C0728]/40 px-7 py-3.5 text-center font-bold text-white hover:border-white hover:bg-white/10 transition-colors">
                  {brandCourse.secondaryText}
                </a>
              )}
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── 安心保證 / 風險逆轉 ───────────────────────────────────────────────── */}
      <section aria-labelledby="guarantee-title" className="py-10 px-6 max-w-5xl mx-auto">
        <div className="rounded-3xl border border-emerald-100 bg-emerald-50/60 p-8 md:p-10 text-center">
          <div className="text-xs font-bold tracking-widest text-emerald-600 uppercase mb-3">{guarantee.label}</div>
          <h2 id="guarantee-title" className="text-2xl md:text-3xl font-bold tracking-tight mb-3">{guarantee.sectionTitle}</h2>
          <p className="text-slate-600 leading-relaxed max-w-2xl mx-auto mb-8">{guarantee.subtitle}</p>
          {guarantee.items.length > 0 && (
          <div className={`grid ${SM_COLS[Math.min(guarantee.items.length, 3)]} gap-5 text-left max-w-3xl mx-auto`}>
            {guarantee.items.map((it: any, i: number) => (
              <div key={i} className="bg-white rounded-2xl p-5 border border-emerald-100">
                <div className="text-emerald-600 font-bold text-sm mb-1">{it.title}</div>
                <p className="text-sm text-slate-600 leading-relaxed">{it.desc}</p>
              </div>
            ))}
          </div>
          )}
          <div className="mt-8">
            <FreeGuideLink slot="home_guarantee" className="inline-block bg-[#6D28D9] text-white font-bold text-sm px-7 py-3.5 rounded-full hover:bg-[#5b21b6] transition-colors">{guarantee.buttonText} &rarr;</FreeGuideLink>
          </div>
        </div>
      </section>

      {/* 最新文章區塊已移除（依需求精簡首頁） */}

      {/* 電子書 Banner「用 AI 打造你的第一個被動收入」已移除 */}

      {/* ── Lead Magnet ───────────────────────────────────────────────────────── */}
      <section id="lead-magnet" aria-label="免費下載 AI 變現全景地圖" className="scroll-mt-24 py-6 px-6 max-w-6xl mx-auto">
        <motion.div {...fadeInUp}
          className="bg-gradient-to-br from-slate-900 to-[#6D28D9] rounded-[2rem] p-10 md:p-14 flex flex-col md:flex-row items-center justify-between gap-10 relative overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:24px_24px]" />
          <div className="max-w-xl relative z-10">
            <p className="text-violet-400 text-xs font-bold tracking-widest uppercase mb-3">{leadMagnet.label}</p>
            <h2 className="text-3xl font-bold mb-4 tracking-tight text-white">{leadMagnet.title}</h2>
            <p className="text-slate-300 mb-5 leading-relaxed text-sm">{leadMagnet.subtitle}</p>
            {leadMagnet.bullets.length > 0 && (
            <ul className="mb-7 space-y-2">
              {leadMagnet.bullets.map((b: string, i: number) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-200">
                  <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" /> {b}
                </li>
              ))}
            </ul>
            )}
            <form onSubmit={handleSubscribe} aria-label="領取免費指南" className="space-y-3">
              <input
                type="text"
                value={leadName}
                onChange={e => setLeadName(e.target.value)}
                placeholder="你的稱呼（必填）"
                aria-label="你的稱呼"
                required
                autoComplete="name"
                className="w-full bg-white/10 border border-white/20 text-white placeholder-slate-400 rounded-full px-6 py-4 focus:outline-none focus:border-white/60 focus:bg-white/15 transition-all text-sm"
              />
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="你的 Email（必填，立即收到 PDF）"
                aria-label="Email"
                required
                autoComplete="email"
                className="w-full bg-white/10 border border-white/20 text-white placeholder-slate-400 rounded-full px-6 py-4 focus:outline-none focus:border-white/60 focus:bg-white/15 transition-all text-sm"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-amber-400 text-slate-900 px-8 py-4 rounded-full font-bold hover:bg-amber-300 transition-all text-sm disabled:opacity-60 disabled:cursor-not-allowed shadow-lg shadow-amber-500/20"
              >
                {submitting ? '發送中…' : leadMagnet.buttonText}
              </button>
              <p className="text-xs text-slate-400 text-center">稱呼與 Email 為必填，送出後立即將 PDF 寄到你的信箱</p>
            </form>
            <p className="text-xs text-slate-500 mt-4 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> {leadMagnet.privacyText}
            </p>
            <a
              href="https://line.me/ti/g2/WBNqN2jcZTzcmIPz1J5LyhEsrjn7mVrosUJHHg?utm_source=invitation&utm_medium=link_copy&utm_campaign=default"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-4 bg-white/10 border border-white/20 text-white px-6 py-3 rounded-full font-medium hover:bg-violet-500 hover:border-violet-500 transition-all text-sm"
            >
              <Users className="w-4 h-4" /> 加入社群
            </a>
          </div>
          <div className="w-full max-w-xs mx-auto md:mx-0 md:w-60 shrink-0 relative z-10">
            {leadMagnet.cover ? (
            <img
              src={leadMagnet.cover}
              alt={`${leadMagnet.title}封面`}
              width={720}
              height={900}
              loading="lazy"
              decoding="async"
              className="w-full h-auto rounded-2xl shadow-2xl shadow-black/30 rotate-2 hover:rotate-0 transition-transform duration-300"
            />
            ) : (
            <div className="aspect-[3/4] rounded-2xl bg-gradient-to-br from-white to-slate-100 shadow-2xl shadow-black/30 p-5 flex flex-col rotate-2 hover:rotate-0 transition-transform duration-300">
              <div className="text-[10px] font-extrabold text-fuchsia-600 tracking-widest mb-2">FREE PDF</div>
              <div className="font-bold text-slate-900 text-sm leading-snug mb-3">{leadMagnet.boxTitle}</div>
              <div className="space-y-1.5 flex-1">
                <div className="h-1.5 w-full bg-slate-200 rounded" />
                <div className="h-1.5 w-5/6 bg-slate-200 rounded" />
                <div className="h-1.5 w-full bg-slate-200 rounded" />
                <div className="h-1.5 w-2/3 bg-slate-200 rounded" />
                <div className="h-1.5 w-4/5 bg-slate-200 rounded" />
              </div>
              <div className="mt-3 inline-flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                <BookOpen className="w-3 h-3" /> {leadMagnet.boxSubtitle}
              </div>
            </div>
            )}
          </div>
        </motion.div>
      </section>

      {/* 免費 AI 工具箱區塊已移除（依需求精簡首頁） */}

      {/* ── Stats ─────────────────────────────────────────────────────────────── */}
      {statsData.items.length > 0 && (
      <section aria-labelledby="stats-title" className="py-14 px-6 max-w-6xl mx-auto border-t border-gray-100">
        <motion.div {...fadeInUp} className="mb-10 text-center max-w-2xl mx-auto">
          <h2 id="stats-title" className="text-3xl font-bold tracking-tight mb-4">{statsData.sectionTitle}</h2>
          <p className="text-gray-500">{statsData.sectionSubtitle}</p>
        </motion.div>
        <div className={`grid ${MD_COLS[Math.min(statsData.items.length, 4)]} gap-8`}>
          {statsData.items.map((s: any, i: number) => (
            <motion.div key={i} {...fadeInUp} transition={{ delay: 0.1 * (i + 1) }}
              className="text-center p-8 rounded-3xl bg-white border border-gray-100 hover:border-slate-200 hover:shadow-sm transition-all group">
              <div className="text-5xl font-light tracking-tighter mb-2 text-[#1A1A1A] group-hover:text-[#6D28D9] transition-colors">
                <Counter to={s.number} suffix={s.suffix} />
              </div>
              <div className="text-sm font-bold text-gray-900 mb-1">{s.label}</div>
              <div className="text-xs text-gray-500">{s.sub}</div>
            </motion.div>
          ))}
        </div>
      </section>
      )}

      {/* ── Collaboration CTA ─────────────────────────────────────────────────── */}
      <section aria-label="合作洽談" className="py-10 px-6 max-w-6xl mx-auto">
        <motion.div {...fadeInUp}
          className="rounded-3xl bg-slate-900 text-white p-10 md:p-14 relative overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(124,58,237,0.08),rgba(217,70,239,0.08))]" />
          <div className="relative z-10 flex flex-col md:flex-row items-center gap-8 md:gap-12">
            <div className="flex-1 text-center md:text-left">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center mb-6 mx-auto md:mx-0">
                <Rocket className="w-6 h-6" />
              </div>
              <h2 className="text-3xl font-bold tracking-tight mb-4">
                想更快讓你的音樂頻道開通營利？
              </h2>
              <p className="text-gray-300 leading-relaxed max-w-lg">
                不管是頻道定位、AI 製作流程還是變現結構設計，老 J 都能幫你少走半年彎路。預約一次免費諮詢，聊聊你的頻道。
              </p>
            </div>
            <div className="flex-shrink-0">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 bg-white text-slate-900 px-10 py-4 rounded-full font-medium hover:bg-violet-50 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
              >
                立即預約免費諮詢 <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────────────── */}
      {faq.items.length > 0 && (
      <section id="faq" aria-labelledby="faq-title" className="py-14 px-6 max-w-3xl mx-auto border-t border-gray-100">
        <motion.div {...fadeInUp} className="mb-8 text-center">
          <p className="text-xs font-bold tracking-widest text-violet-600 uppercase mb-3">{faq.label}</p>
          <h2 id="faq-title" className="text-3xl md:text-4xl font-bold tracking-tight">{faq.sectionTitle}</h2>
        </motion.div>
        <div className="space-y-3">
          {faq.items.map((f: any, i: number) => (
            <motion.details key={i} {...fadeInUp} transition={{ duration: 0.45, delay: i * 0.06, ease: EASE }}
              className="group rounded-2xl border border-gray-200 bg-white px-6 py-4 open:shadow-sm open:border-violet-200 transition-all">
              <summary className="flex items-center justify-between gap-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-bold text-slate-900">
                {f.q}
                <ChevronDown className="w-5 h-5 text-violet-500 shrink-0 transition-transform group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm text-gray-600 leading-relaxed">{f.a}</p>
            </motion.details>
          ))}
        </div>
      </section>
      )}

      {/* ── CTA Banner ────────────────────────────────────────────────────────── */}
      <section aria-label="加入行動呼籲" className="py-10 px-6 max-w-6xl mx-auto mb-6">
        <motion.div {...fadeInUp}
          className="rounded-3xl border border-gray-100 bg-slate-50 p-10 md:p-14 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(124,58,237,0.04),rgba(217,70,239,0.04))]" />
          <div className="relative z-10">
            <div className="w-12 h-12 bg-slate-900 text-white rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Zap className="w-6 h-6" />
            </div>
            <h2 className="text-3xl font-bold tracking-tight mb-4">{ctaBanner.title}</h2>
            <p className="text-gray-600 mb-8 max-w-xl mx-auto">{ctaBanner.subtitle}</p>
            <div className="flex flex-wrap justify-center gap-4">
              <FreeGuideLink slot="home_cta_banner" className="inline-flex items-center gap-2 bg-slate-900 text-white px-10 py-4 rounded-full font-medium hover:bg-[#6D28D9] hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                <Users className="w-4 h-4" /> {ctaBanner.buttonText}
              </FreeGuideLink>
              <a
                href="https://line.me/ti/g2/WBNqN2jcZTzcmIPz1J5LyhEsrjn7mVrosUJHHg?utm_source=invitation&utm_medium=link_copy&utm_campaign=default"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-slate-300 text-slate-900 px-10 py-4 rounded-full font-medium hover:bg-slate-900 hover:text-white hover:border-slate-900 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
              >
                <Users className="w-4 h-4" /> 加入社群
              </a>
            </div>
          </div>
        </motion.div>
      </section>

      {/* ── Sticky 免費指南 CTA（冷流量先導向免費磁鐵，不直接推課程）──────────────── */}
      <AnimatePresence>
        {showBar && !barDismissed && (
          <motion.div
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE }}
            className="fixed bottom-20 sm:bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-xl"
          >
            <div className="flex items-center gap-3 rounded-2xl bg-[#160F33]/95 backdrop-blur-md border border-white/10 shadow-2xl shadow-fuchsia-900/40 pl-4 pr-3 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] text-fuchsia-300 font-medium">{stickyBar.label}</div>
                <div className="text-sm text-white font-bold truncate">
                  {stickyBar.title} · <span className="text-amber-400">{stickyBar.highlight}</span>
                </div>
              </div>
              <FreeGuideLink slot="home_sticky_bar"
                className="shrink-0 bg-amber-400 text-slate-900 text-sm font-bold px-4 py-2.5 rounded-full hover:bg-amber-300 transition-colors whitespace-nowrap"
              >
                {stickyBar.buttonText}
              </FreeGuideLink>
              <button
                onClick={() => setBarDismissed(true)}
                aria-label="關閉課程提示"
                className="shrink-0 text-slate-400 hover:text-white transition-colors p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
