import { ArrowRight } from 'lucide-react';

/**
 * 部落格文末的橫幅：AI 歌手經紀人品牌課（Coming Soon）＋現在就能買的自學版電子書。
 * 整張連到銷售頁 https://ebook.oldjailab.com/
 */
export default function EbookBanner() {
  return (
    <a
      href="https://ebook.oldjailab.com/?utm_source=oldjailab&utm_medium=blog_banner"
      target="_blank"
      rel="noopener noreferrer"
      className="group relative isolate mt-12 block overflow-hidden rounded-2xl bg-[#0C0728] text-white"
    >
      <img
        src="/images/events/brand-course-wide.webp"
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 -z-10 h-full w-full object-cover object-[100%_10%] opacity-35 md:opacity-100"
      />
      <span aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(12,7,40,0.95)_0%,rgba(12,7,40,0.78)_40%,rgba(12,7,40,0)_74%)]" />
      <span className="block p-6 md:w-[64%] md:p-8">
        <span className="inline-block rounded-full border border-amber-200/60 px-3.5 py-1 text-xs font-bold tracking-[0.16em] text-amber-200">COMING SOON</span>
        <strong className="mt-3 block text-xl font-black leading-snug md:text-2xl">AI 歌手經紀人品牌課</strong>
        <span className="mt-2 block text-sm leading-relaxed text-slate-100">
          用 AI 做歌、做 MV，讓旗下的虛擬歌手在 YouTube 幫你賺錢。想先動手，自學版電子書 NT$890 現在就能買。
        </span>
        <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-amber-200 px-6 py-2.5 text-sm font-bold text-[#23133f] transition-colors group-hover:bg-white">
          看課程預告與電子書 <ArrowRight className="h-4 w-4" />
        </span>
      </span>
    </a>
  );
}
