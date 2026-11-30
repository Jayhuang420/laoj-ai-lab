import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Play, Youtube, Music, ArrowRight, Sparkles, Film, Clock, CheckCircle2 } from 'lucide-react';
import SEO from '../components/SEO';
import { WORKS_DEFAULTS } from '../content/worksDefaults';
import { fetchJsonSafe } from '../lib/fetchJson';

const fadeInUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.12 },
  transition: { duration: 0.5 },
};

/* 報價分類圖示對應（後台存字串，這裡轉成元件）*/
const PRICING_ICONS: Record<string, React.ReactNode> = {
  Film: <Film className="w-5 h-5" />,
  Music: <Music className="w-5 h-5" />,
  Sparkles: <Sparkles className="w-5 h-5" />,
  Clock: <Clock className="w-5 h-5" />,
};

/* 從使用者貼的任何格式抽出乾淨的 11 碼 YouTube 影片 ID（純ID / 網址 / youtu.be / shorts / ID&t=…）*/
function ytId(raw: any): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  const m = s.match(/(?:[?&]v=|\/shorts\/|youtu\.be\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  const m2 = s.match(/^[A-Za-z0-9_-]{11}/);
  return m2 ? m2[0] : s;
}

/* 直式 Shorts 用 oardefault（原始比例直幀）；一般 16:9 用 hqdefault。
   mode 'short'：object-cover 裁中段成滿版；'blur'：完整置中 + 模糊底色填邊（不裁重點）。*/
const thumb = (id: string, oar?: boolean) =>
  `https://i.ytimg.com/vi/${id}/${oar ? 'oardefault' : 'hqdefault'}.jpg`;

function VideoCard({ poster, title, cat, href, blur }: { poster: string; title: string; cat: string; href: string; blur?: boolean }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="group block">
      <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-200">
        {blur && (
          <img src={poster} alt="" aria-hidden loading="lazy" className="absolute inset-0 w-full h-full object-cover blur-xl scale-110" />
        )}
        <img src={poster} alt={title} loading="lazy" className={`relative w-full h-full ${blur ? 'object-contain' : 'object-cover'} group-hover:scale-105 transition-transform duration-300`} />
        <div className="absolute inset-0 flex items-center justify-center bg-black/10 group-hover:bg-black/30 transition-colors">
          <div className="w-12 h-12 rounded-full bg-white/95 flex items-center justify-center opacity-80 group-hover:opacity-100 group-hover:scale-110 transition-all"><Play className="w-5 h-5 text-[#6D28D9] ml-0.5" fill="currentColor" /></div>
        </div>
        <span className="absolute top-2 left-2 bg-black/65 text-white text-[10px] font-medium px-2 py-0.5 rounded-full">{cat}</span>
      </div>
      <div className="mt-2 text-sm font-semibold text-slate-800 group-hover:text-[#6D28D9] transition-colors">{title}</div>
    </a>
  );
}

export default function Works() {
  const [content, setContent] = useState<Record<string, any>>({});
  useEffect(() => { fetchJsonSafe<Record<string, any>>('/api/content/works', {}).then(setContent); }, []);

  const D = WORKS_DEFAULTS;
  const hero = { ...D.hero, ...content.hero };
  const ads = { ...D.ads, ...content.ads, items: (content.ads?.items || D.ads.items).map((x: any) => ({ ...x, id: ytId(x.id) })) };
  const mvs = { ...D.mvs, ...content.mvs, items: (content.mvs?.items || D.mvs.items).map((x: any) => ({ ...x, id: ytId(x.id) })) };
  const virtual_ = { ...D.virtual, ...content.virtual, items: (content.virtual?.items || D.virtual.items).map((x: any) => ({ ...x, id: ytId(x.id) })) };
  const pricing = { ...D.pricing, ...content.pricing, categories: content.pricing?.categories || D.pricing.categories };
  const cta = { ...D.cta, ...content.cta };
  const hasPricing = !!(pricing.eyebrow || pricing.sectionTitle || pricing.sectionSubtitle || pricing.offerText
    || pricing.categories.length || pricing.noteCalc || pricing.noteAddons);

  return (
    <div className="pt-20 bg-[#FBFAFF] min-h-screen">
      <SEO
        title="作品展示與接案服務 — AI 商業廣告 / 音樂 MV / 虛擬人物"
        description="老J AI 實驗室作品展示：AI 商業廣告概念片、音樂 MV、虛擬人物/代言人。提供品牌、電商委託製作，電影級質感、1/10 成本與時間。"
        path="/works"
      />

      {/* Hero */}
      <section className="pt-12 pb-6 px-6 max-w-4xl mx-auto text-center">
        <motion.div {...fadeInUp}>
          <span className="inline-block px-4 py-1.5 rounded-full bg-violet-50 text-violet-700 text-xs font-semibold tracking-wide mb-6">{hero.badge}</span>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">{hero.title}</h1>
          <p className="text-gray-500 text-lg max-w-2xl mx-auto leading-relaxed">{hero.subtitle}</p>
          <div className="mt-7 flex flex-wrap gap-3 justify-center">
            <a href="#pricing" className="bg-[#6D28D9] text-white px-7 py-3.5 rounded-full text-sm font-semibold hover:bg-[#5b21b6] transition-colors">{hero.primaryCtaText}</a>
            <Link to="/contact" className="border border-gray-300 text-slate-700 px-7 py-3.5 rounded-full text-sm font-semibold hover:border-[#6D28D9] hover:text-[#6D28D9] transition-colors inline-flex items-center gap-1">{hero.secondaryCtaText} <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </motion.div>
      </section>

      {/* 商業廣告 */}
      {ads.items.length > 0 && (
      <section className="py-10 px-6 max-w-6xl mx-auto">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-6">
          <Film className="w-5 h-5 text-[#6D28D9]" />
          <h2 className="text-xl font-bold">{ads.sectionTitle}</h2>
          <span className="text-xs text-slate-400">{ads.sectionTag}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {ads.items.map((a: any, i: number) => (
            <VideoCard key={i} poster={thumb(a.id, a.mode === 'short' || a.mode === 'blur')} title={a.title} cat={a.cat} href={`https://youtu.be/${a.id}`} blur={a.mode === 'blur'} />
          ))}
        </div>
      </section>
      )}

      {/* 音樂 MV */}
      {mvs.items.length > 0 && (
      <section className="py-10 px-6 max-w-6xl mx-auto">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-6">
          <Youtube className="w-5 h-5 text-red-500" />
          <h2 className="text-xl font-bold">{mvs.sectionTitle}</h2>
          <span className="text-xs text-slate-400">{mvs.sectionTag}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {mvs.items.map((m: any, i: number) => (
            <VideoCard key={i} poster={`https://i.ytimg.com/vi/${m.id}/hqdefault.jpg`} title={m.title} cat="音樂 MV" href={`https://youtu.be/${m.id}`} />
          ))}
        </div>
        <div className="mt-5 text-center">
          <a href={mvs.channelUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#6D28D9] font-semibold hover:underline inline-flex items-center gap-1">看更多作品 <ArrowRight className="w-4 h-4" /></a>
        </div>
      </section>
      )}

      {/* 虛擬人物 */}
      {virtual_.items.length > 0 && (
      <section className="py-10 px-6 max-w-6xl mx-auto">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-6">
          <Sparkles className="w-5 h-5 text-fuchsia-500" />
          <h2 className="text-xl font-bold">{virtual_.sectionTitle}</h2>
          <span className="text-xs text-slate-400">{virtual_.sectionTag}</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {virtual_.items.map((v: any, i: number) => (
            <VideoCard key={i} poster={thumb(v.id, v.mode === 'short' || v.mode === 'blur')} title={v.title} cat={v.cat} href={v.url || `https://youtu.be/${v.id}`} blur={v.mode === 'blur'} />
          ))}
        </div>
      </section>
      )}

      {/* 服務與報價（標題、分類卡片、說明各自有內容才顯示；全部清空則整塊隱藏）*/}
      {hasPricing && (
      <section id="pricing" className="scroll-mt-24 py-12 px-6 max-w-6xl mx-auto">
        {(pricing.eyebrow || pricing.sectionTitle || pricing.sectionSubtitle) && (
          <div className="text-center mb-10">
            {pricing.eyebrow && <p className="text-violet-500 text-xs font-bold tracking-widest uppercase mb-2">{pricing.eyebrow}</p>}
            {pricing.sectionTitle && <h2 className="text-2xl md:text-3xl font-bold tracking-tight">{pricing.sectionTitle}</h2>}
            {pricing.sectionSubtitle && <p className="text-slate-500 text-sm mt-3 max-w-2xl mx-auto leading-relaxed">{pricing.sectionSubtitle}</p>}
          </div>
        )}
        {pricing.offerText && (
          <div className="mb-8 rounded-2xl bg-gradient-to-r from-amber-50 to-violet-50 border border-amber-200 p-5 flex flex-col sm:flex-row items-center gap-2 sm:gap-3 justify-center text-center">
            <span className="text-lg">🎁</span>
            <p className="text-sm text-slate-700 leading-relaxed">
              <span className="font-bold text-amber-700">開站首批優惠</span>：{pricing.offerText}
              <Link to="/contact" className="text-[#6D28D9] font-semibold hover:underline whitespace-nowrap ml-1">立即洽詢 &rarr;</Link>
            </p>
          </div>
        )}
        {pricing.categories.length > 0 && (
        <div className="grid md:grid-cols-2 gap-5">
          {pricing.categories.map((s: any, i: number) => (
            <motion.div key={i} {...fadeInUp} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-9 h-9 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center">{PRICING_ICONS[s.icon] || <Film className="w-5 h-5" />}</span>
                <h3 className="text-lg font-bold">{s.name}</h3>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed mb-4">{s.desc}</p>
              <div className="space-y-2.5">
                {(s.tiers || []).map((t: any, j: number) => (
                  <div key={j} className="flex items-baseline justify-between gap-3 border-t border-gray-100 pt-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-800">{t.t}</div>
                      <div className="text-xs text-slate-500 leading-relaxed">{t.d}</div>
                    </div>
                    <div className="text-sm font-bold text-[#6D28D9] whitespace-nowrap">NT$ {t.p}</div>
                  </div>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
        )}
        {(pricing.noteCalc || pricing.noteAddons) && (
          <div className={`${pricing.categories.length > 0 ? 'mt-6 ' : ''}rounded-2xl bg-violet-50/60 border border-violet-100 p-5 text-sm text-slate-600 leading-relaxed space-y-2`}>
            {pricing.noteCalc && <p><span className="font-semibold text-slate-800">報價怎麼算：</span>{pricing.noteCalc}</p>}
            {pricing.noteAddons && <p><span className="font-semibold text-slate-800">加值服務：</span>{pricing.noteAddons}</p>}
          </div>
        )}
      </section>
      )}

      {/* CTA */}
      <section className="py-12 px-6 max-w-5xl mx-auto">
        <motion.div {...fadeInUp} className="rounded-[2rem] bg-gradient-to-br from-slate-900 to-[#6D28D9] p-10 md:p-14 text-center text-white">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">{cta.title}</h2>
          <p className="text-slate-200 mb-7 max-w-xl mx-auto leading-relaxed">{cta.subtitle}</p>
          <Link to="/contact" className="inline-flex items-center gap-2 bg-white text-[#160F33] font-bold px-8 py-4 rounded-full hover:bg-violet-50 transition-colors">
            <CheckCircle2 className="w-5 h-5" /> {cta.buttonText}
          </Link>
        </motion.div>
      </section>
    </div>
  );
}
