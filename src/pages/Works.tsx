import React from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';
import { Play, Youtube, Music, ArrowRight, Sparkles, Film, Clock, CheckCircle2 } from 'lucide-react';
import SEO from '../components/SEO';

const fadeInUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.12 },
  transition: { duration: 0.5 },
};

const CHANNEL = 'https://www.youtube.com/@VXYA_officialmusic';

/* 直式 Shorts 用 oardefault（原始比例直幀）；一般 16:9 用 hqdefault。
   short：用 object-cover 裁中段成滿版；blur：完整置中 + 模糊底色填邊（不裁重點）。*/
const thumb = (id: string, oar?: boolean) =>
  `https://i.ytimg.com/vi/${id}/${oar ? 'oardefault' : 'hqdefault'}.jpg`;

/* 商業廣告（已上架 YouTube，用 YT 縮圖 + 連到影片）*/
const ADS = [
  { title: '跑車概念廣告', cat: '汽車 · 精品', id: 'WcVxapG7ASA' },
  { title: '香水概念廣告', cat: '精品香氛', id: 'ZdwtXTdUOwU', blur: true },
  { title: '烏魚子禮盒概念廣告', cat: '食品 · 禮盒', id: 'IjQzWld9f9c' },
  { title: '香皂概念廣告', cat: '美妝 · 日用', id: 'yhLahiMebC0', short: true },
  { title: '耳機概念廣告', cat: '3C · 科技', id: 'fbhd2HdqsRE' },
  { title: '美食概念廣告', cat: '餐飲 · 美食', id: '7OdZJ1k3U-U' },
];

const VIRTUAL = [
  { title: '虛擬直播主概念', cat: '虛擬人物 · 直播', id: 'bSNHd_vjJyg', url: '' },
  { title: '會員頻道感謝影片', cat: '虛擬主播 · 社群', id: 'lHNnuZJb_Zo', url: '', blur: true },
  { title: '唯夏 VXYA · 虛擬歌手 IP', cat: '虛擬歌手 · 自有品牌', id: 'V2qLxxpaZxo', url: CHANNEL },
];

const MVS = [
  { id: 'igtxFHoR-3k', title: '夢蝶' },
  { id: 'xJa5qf2_Z2M', title: '長安雪' },
  { id: 'sordwGWcTVg', title: '不像誰的誰' },
  { id: '88qPEY0-3ik', title: '孤城令' },
  { id: 'JZWY3CBQ54c', title: '半盞茶' },
  { id: 'V2qLxxpaZxo', title: '辭雪樓' },
  { id: 'lC1DMjpd5Bs', title: '破雲槍' },
  { id: '0GVhRwCAWi4', title: '長風入喉' },
];

const PRICING = [
  {
    icon: <Film className="w-5 h-5" />,
    name: 'AI 商業廣告 / 概念片',
    desc: '產品 hero、品牌形象、概念廣告，電影級質感、跨平台比例。',
    tiers: [
      { t: '入門', d: '單產品 15 秒・1 比例・1 次修改', p: '6,000 起' },
      { t: '標準', d: '15–30 秒・分鏡企劃・2 比例・配樂・2 次修改', p: '15,000 起' },
      { t: '旗艦', d: '30 秒+・腳本・多場景・配音・多比例多版本・3 次修改', p: '35,000 起' },
    ],
  },
  {
    icon: <Music className="w-5 h-5" />,
    name: 'AI 音樂 MV',
    desc: '既有歌曲配畫面，或從人設到敘事的完整 MV 製作。',
    tiers: [
      { t: '視覺型', d: '既有歌曲 + 視覺畫面', p: '12,000 起' },
      { t: '完整型', d: '人物設計 + 敘事分鏡 + 多場景', p: '30,000 起' },
      { t: '加購作曲', d: 'Suno 客製歌曲（詞曲）', p: '+3,000 起' },
    ],
  },
  {
    icon: <Sparkles className="w-5 h-5" />,
    name: '虛擬人物 / 代言人',
    desc: '虛擬歌手、虛擬主播、品牌虛擬代言人的形象與影片建置。',
    tiers: [
      { t: '形象包', d: '人設 + 多角度形象圖 + 風格設定', p: '18,000 起' },
      { t: '代言人建置', d: '形象 + 對嘴 + 示範影片', p: '45,000 起' },
    ],
  },
  {
    icon: <Clock className="w-5 h-5" />,
    name: '短影音 / 社群素材',
    desc: '抖音 / Reels / Shorts 等社群短影音，可單支、包月或長約。',
    tiers: [
      { t: '單支', d: '一支短影音（含字幕 / 配樂）', p: '3,000 起' },
      { t: '5 支包', d: '一次 5 支、平均更省', p: '13,000' },
      { t: '月約', d: '每月固定產出 6 支起', p: '15,000+/月' },
    ],
  },
];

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
          <span className="inline-block px-4 py-1.5 rounded-full bg-violet-50 text-violet-700 text-xs font-semibold tracking-wide mb-6">作品展示 · 接案服務</span>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">用 AI 做出電影級的影像作品</h1>
          <p className="text-gray-500 text-lg max-w-2xl mx-auto leading-relaxed">商業廣告、音樂 MV、虛擬人物——跨品類、跨比例、電影級質感。<br className="hidden sm:block" />傳統製作 1/10 的成本與時間，現在就能擁有。</p>
          <div className="mt-7 flex flex-wrap gap-3 justify-center">
            <a href="#pricing" className="bg-[#6D28D9] text-white px-7 py-3.5 rounded-full text-sm font-semibold hover:bg-[#5b21b6] transition-colors">看服務與報價</a>
            <Link to="/contact" className="border border-gray-300 text-slate-700 px-7 py-3.5 rounded-full text-sm font-semibold hover:border-[#6D28D9] hover:text-[#6D28D9] transition-colors inline-flex items-center gap-1">委託製作 / 詢價 <ArrowRight className="w-4 h-4" /></Link>
          </div>
        </motion.div>
      </section>

      {/* 商業廣告 */}
      <section className="py-10 px-6 max-w-6xl mx-auto">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-6">
          <Film className="w-5 h-5 text-[#6D28D9]" />
          <h2 className="text-xl font-bold">AI 商業廣告 · 概念片</h2>
          <span className="text-xs text-slate-400">產品 / 品牌 / 概念廣告</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {ADS.map((a, i) => (
            <VideoCard key={i} poster={thumb(a.id, a.short || a.blur)} title={a.title} cat={a.cat} href={`https://youtu.be/${a.id}`} blur={a.blur} />
          ))}
        </div>
      </section>

      {/* 音樂 MV */}
      <section className="py-10 px-6 max-w-6xl mx-auto">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-6">
          <Youtube className="w-5 h-5 text-red-500" />
          <h2 className="text-xl font-bold">AI 音樂 MV</h2>
          <span className="text-xs text-slate-400">虛擬歌手唯夏 VXYA 作品</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {MVS.map((m) => (
            <VideoCard key={m.id} poster={`https://i.ytimg.com/vi/${m.id}/hqdefault.jpg`} title={m.title} cat="音樂 MV" href={`https://youtu.be/${m.id}`} />
          ))}
        </div>
        <div className="mt-5 text-center">
          <a href={CHANNEL} target="_blank" rel="noopener noreferrer" className="text-sm text-[#6D28D9] font-semibold hover:underline inline-flex items-center gap-1">看更多作品 <ArrowRight className="w-4 h-4" /></a>
        </div>
      </section>

      {/* 虛擬人物 */}
      <section className="py-10 px-6 max-w-6xl mx-auto">
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 mb-6">
          <Sparkles className="w-5 h-5 text-fuchsia-500" />
          <h2 className="text-xl font-bold">虛擬人物 · 虛擬代言人</h2>
          <span className="text-xs text-slate-400">虛擬歌手 / 虛擬主播 IP 建置</span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {VIRTUAL.map((v, i) => (
            <VideoCard key={i} poster={thumb(v.id, v.blur)} title={v.title} cat={v.cat} href={v.url || `https://youtu.be/${v.id}`} blur={v.blur} />
          ))}
        </div>
      </section>

      {/* 服務與報價 */}
      <section id="pricing" className="scroll-mt-24 py-12 px-6 max-w-6xl mx-auto">
        <div className="text-center mb-10">
          <p className="text-violet-500 text-xs font-bold tracking-widest uppercase mb-2">委託製作 · 服務與報價</p>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight">挑一個方案，把你的品牌變成作品</h2>
          <p className="text-slate-500 text-sm mt-3 max-w-2xl mx-auto leading-relaxed">以下為起價參考（依秒數、場景、客製程度與授權範圍報價）。確切報價歡迎來信討論你的需求。</p>
        </div>
        <div className="mb-8 rounded-2xl bg-gradient-to-r from-amber-50 to-violet-50 border border-amber-200 p-5 flex flex-col sm:flex-row items-center gap-2 sm:gap-3 justify-center text-center">
          <span className="text-lg">🎁</span>
          <p className="text-sm text-slate-700 leading-relaxed">
            <span className="font-bold text-amber-700">開站首批優惠</span>：前 3–5 組合作享 <span className="font-bold">體驗價</span>，回饋條件為作品可公開當案例。名額有限，
            <Link to="/contact" className="text-[#6D28D9] font-semibold hover:underline whitespace-nowrap">立即洽詢 &rarr;</Link>
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          {PRICING.map((s, i) => (
            <motion.div key={i} {...fadeInUp} className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-9 h-9 rounded-xl bg-violet-50 text-[#6D28D9] flex items-center justify-center">{s.icon}</span>
                <h3 className="text-lg font-bold">{s.name}</h3>
              </div>
              <p className="text-sm text-slate-500 leading-relaxed mb-4">{s.desc}</p>
              <div className="space-y-2.5">
                {s.tiers.map((t, j) => (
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
        <div className="mt-6 rounded-2xl bg-violet-50/60 border border-violet-100 p-5 text-sm text-slate-600 leading-relaxed space-y-2">
          <p><span className="font-semibold text-slate-800">報價怎麼算：</span>基礎製作費 ＋ 複雜度（秒數 / 場景數 / 人物 / 客製程度）＋ 授權範圍（個人 / 商用 / 買斷）＋ 時效。先告訴我你的產品與想要的方向，我會給你明確報價。</p>
          <p><span className="font-semibold text-slate-800">加值服務：</span>急件（3 個工作天內）+30–50%・額外比例或版本 +NT$2,000/個・額外修改 +NT$1,500/次・AI 配音 +NT$1,500・商用完整授權 / 買斷依專案議價。</p>
        </div>
      </section>

      {/* CTA */}
      <section className="py-12 px-6 max-w-5xl mx-auto">
        <motion.div {...fadeInUp} className="rounded-[2rem] bg-gradient-to-br from-slate-900 to-[#6D28D9] p-10 md:p-14 text-center text-white">
          <h2 className="text-2xl md:text-3xl font-bold mb-3">有想做的廣告 / MV / 虛擬人物嗎？</h2>
          <p className="text-slate-200 mb-7 max-w-xl mx-auto leading-relaxed">告訴我你的產品或構想，我用 AI 幫你做出電影級的成品——快、省、有質感。</p>
          <Link to="/contact" className="inline-flex items-center gap-2 bg-white text-[#160F33] font-bold px-8 py-4 rounded-full hover:bg-violet-50 transition-colors">
            <CheckCircle2 className="w-5 h-5" /> 委託製作 / 免費詢價
          </Link>
        </motion.div>
      </section>
    </div>
  );
}
