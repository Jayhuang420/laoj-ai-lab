import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Play, Youtube, Music, ArrowRight, Sparkles, Film, Clock, CheckCircle2, ExternalLink } from 'lucide-react';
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

function VideoCard({ poster, title, cat, href, blur, views }: { poster: string; title: string; cat: string; href: string; blur?: boolean; views?: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="group block">
      <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-200">
        {blur && (
          <img src={poster} alt="" aria-hidden loading="lazy" className="absolute inset-0 w-full h-full object-cover blur-xl scale-110" />
        )}
        <img src={poster} alt={title} loading="lazy" className={`relative w-full h-full ${blur ? 'object-contain' : 'object-cover'} group-hover:scale-105 transition-transform duration-300`} />
        {/* 播放鈕放右下角，不要蓋住封面上的歌名 */}
        <div className="absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-6 h-6 sm:w-8 sm:h-8 rounded-full bg-white/95 shadow flex items-center justify-center group-hover:scale-110 transition-transform"><Play className="w-2.5 h-2.5 sm:w-3.5 sm:h-3.5 text-[#6D28D9] ml-0.5" fill="currentColor" /></div>
        <span className="absolute top-2 left-2 bg-black/65 text-white text-[10px] font-medium px-2 py-0.5 rounded-full">{cat}</span>
      </div>
      <div className="mt-2 text-sm font-semibold text-slate-800 group-hover:text-[#6D28D9] transition-colors">{title}</div>
      {views && <div className="text-xs text-slate-500 mt-0.5">{views} 次觀看</div>}
    </a>
  );
}

/* 頁內錨點（#pricing）直接跳，其餘網址開新分頁 */
const linkProps = (url: string) => (url.startsWith('#') ? { href: url } : { href: url, target: '_blank', rel: 'noopener noreferrer' });

export default function Works() {
  const [content, setContent] = useState<Record<string, any>>({});
  useEffect(() => { fetchJsonSafe<Record<string, any>>('/api/content/works', {}).then(setContent); }, []);

  const D = WORKS_DEFAULTS;
  const hero = { ...D.hero, ...content.hero };
  const site = { ...D.site, ...content.site, points: content.site?.points || D.site.points };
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
        title="作品展示：唯夏 VXYA 官網與音樂 MV"
        description="老J 用 AI 做出來的古風虛擬歌手唯夏 VXYA：官方網站，以及《一念山河》《臥龍吟》《定風波》等觀看數最高的音樂 MV。也接受品牌合作與 MV 委託製作。"
        path="/works"
      />

      {/* Hero */}
      <section className="pt-12 pb-6 px-6 max-w-4xl mx-auto text-center">
        <motion.div {...fadeInUp}>
          <span className="inline-block px-4 py-1.5 rounded-full bg-violet-50 text-violet-700 text-xs font-semibold tracking-wide mb-6">{hero.badge}</span>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4 break-keep wrap-anywhere">{hero.title}</h1>
          <p className="text-gray-500 text-lg max-w-2xl mx-auto leading-relaxed whitespace-pre-line">{hero.subtitle}</p>
          <div className="mt-7 flex flex-wrap gap-3 justify-center">
            <a {...linkProps(hero.primaryCtaUrl)} className="bg-[#6D28D9] text-white px-7 py-3.5 rounded-full text-sm font-semibold hover:bg-[#5b21b6] transition-colors">{hero.primaryCtaText}</a>
            <Link to="/contact" className="border border-gray-300 text-slate-700 px-7 py-3.5 rounded-full text-sm font-semibold hover:border-[#6D28D9] hover:text-[#6D28D9] transition-colors inline-flex items-center gap-1">{hero.secondaryCtaText} <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </motion.div>
      </section>

      {/* 唯夏官網 */}
      {site.display !== 'off' && (
      <section aria-labelledby="vxya-site-title" className="py-10 px-6 max-w-6xl mx-auto">
        <motion.div {...fadeInUp} className="grid lg:grid-cols-[1.25fr_1fr] items-center gap-8 lg:gap-12 rounded-[2rem] bg-[#0A1422] text-white p-5 sm:p-8 lg:p-12 overflow-hidden">
          <a href={site.siteUrl} target="_blank" rel="noopener noreferrer" className="group relative block pb-6 pr-3 sm:pb-8 sm:pr-6" aria-label={site.buttonText}>
            <span className="block rounded-xl overflow-hidden border border-white/15 shadow-2xl shadow-black/50">
              <span className="flex items-center gap-1.5 h-7 px-3 bg-white/10">
                <span className="w-2 h-2 rounded-full bg-white/30" /><span className="w-2 h-2 rounded-full bg-white/30" /><span className="w-2 h-2 rounded-full bg-white/30" />
                <span className="ml-2 text-[11px] text-white/70 truncate">{site.siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}</span>
              </span>
              <img src={site.cover} alt="唯夏官方網站首頁（電腦版）" width={1600} height={1000} className="block w-full h-auto group-hover:brightness-110 transition" />
            </span>
            {site.coverMobile && (
              <img src={site.coverMobile} alt="唯夏官方網站首頁（手機版）" width={560} height={1212}
                className="absolute right-0 bottom-0 w-[21%] h-auto rounded-xl sm:rounded-2xl border-2 sm:border-4 border-[#1B2A40] shadow-2xl shadow-black/60" />
            )}
          </a>
          <div>
            <p className="text-[#E9C78B] text-sm font-semibold mb-3">{site.label}</p>
            <h2 id="vxya-site-title" className="text-2xl md:text-3xl font-bold tracking-tight mb-4">{site.sectionTitle}</h2>
            <p className="text-slate-300 leading-relaxed mb-5 whitespace-pre-line">{site.sectionSubtitle}</p>
            {site.points.length > 0 && (
              <ul className="space-y-2.5 mb-7">
                {site.points.map((t: string, i: number) => (
                  <li key={i} className="flex gap-2.5 text-sm text-slate-200 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#E9C78B]" />{t}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-3">
              <a href={site.siteUrl} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-[#E9C78B] text-[#0A1422] font-bold text-sm px-6 py-3.5 rounded-full hover:bg-[#F3D9A8] transition-colors">
                {site.buttonText} <ExternalLink className="w-4 h-4" />
              </a>
              {site.secondaryText && site.secondaryUrl && (
                <a href={site.secondaryUrl} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 border border-white/30 text-sm font-semibold px-6 py-3.5 rounded-full hover:bg-white/10 transition-colors">
                  <Youtube className="w-4 h-4" /> {site.secondaryText}
                </a>
              )}
            </div>
          </div>
        </motion.div>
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
            <VideoCard key={i} poster={`https://i.ytimg.com/vi/${m.id}/hqdefault.jpg`} title={m.title} cat={m.cat || '音樂 MV'} views={m.views} href={`https://youtu.be/${m.id}`} />
          ))}
        </div>
        <div className="mt-5 text-center">
          <a href={mvs.channelUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#6D28D9] font-semibold hover:underline inline-flex items-center gap-1">看更多作品 <ArrowRight className="w-4 h-4" /></a>
        </div>
      </section>
      )}

      {/* 商業廣告 */}
      {ads.display !== 'off' && ads.items.length > 0 && (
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
          <h2 className="text-2xl md:text-3xl font-bold mb-3 break-keep wrap-anywhere">{cta.title}</h2>
          <p className="text-slate-200 mb-7 max-w-xl mx-auto leading-relaxed">{cta.subtitle}</p>
          <Link to="/contact" className="inline-flex items-center gap-2 bg-white text-[#160F33] font-bold px-8 py-4 rounded-full hover:bg-violet-50 transition-colors">
            <CheckCircle2 className="w-5 h-5" /> {cta.buttonText}
          </Link>
        </motion.div>
      </section>
    </div>
  );
}
