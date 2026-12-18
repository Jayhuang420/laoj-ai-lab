import { ArrowRight, CalendarDays, Gift, Ticket, Youtube } from 'lucide-react';
import { motion } from 'motion/react';
import type { DEFAULTS } from '../content/homeDefaults';
import { trackEvent } from '../lib/analytics';
import { currentTier, isEventBannerVisible, shortDate } from '../lib/eventBanner';

type EventBannerData = typeof DEFAULTS.eventBanner;

const EASE = [0.16, 1, 0.3, 1] as [number, number, number, number];

/**
 * 英雄區下方的活動 Banner（直播、講座售票）。
 * 主視覺是沒有文字的圖，標題、票價、按鈕都是網頁文字：手機不會糊、後台可以直接改。
 * 票價依 tiers 的起算日自動切換；過了 endsAt 或後台設為隱藏就不顯示。
 *
 * 版面：
 * - 手機、平板（< lg）：主視覺在上（coverMobile，5:4），文字在下。
 * - 桌機（lg 以上）：主視覺（cover，16:9，人物在右半）鋪在卡片底部靠右，寬度固定等於卡片寬，
 *   所以人物永遠只佔右半邊，文字欄（左 46%）不管內容多長都不會壓到人物。
 */
export default function EventBanner({ data }: { data: EventBannerData }) {
  if (!isEventBannerVisible(data)) return null;

  const { current, next } = currentTier(data.tiers);
  const original = Number(data.originalPrice) || 0;
  const stats = (data.items || []).filter((s: any) => s?.metric || s?.metricLabel);
  const track = (slot: string) => () =>
    trackEvent('select_promotion', {
      promotion_name: data.eventName || data.title,
      creative_name: 'home_event_banner',
      creative_slot: slot,
    });
  const linkProps = { href: data.url, target: '_blank', rel: 'noopener noreferrer' } as const;

  return (
    <section id="live-event" aria-labelledby="event-banner-title" className="relative bg-[#0E0A1F] px-4 sm:px-6 pt-4 pb-12 lg:pb-16">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-60px' }}
        transition={{ duration: 0.6, ease: EASE }}
        className="relative isolate max-w-6xl mx-auto overflow-hidden rounded-[1.75rem] lg:rounded-[2rem] border border-white/10 ring-1 ring-fuchsia-400/15 bg-[#150B3C] lg:bg-[#0C0728] shadow-[0_30px_80px_-30px_rgba(192,38,211,0.5)] lg:flex lg:items-center lg:min-h-[540px] xl:min-h-[600px]"
      >
        {/* 主視覺（點圖也能前往報名頁；螢幕閱讀器只讀下面的報名按鈕） */}
        <a {...linkProps} onClick={track('image')} tabIndex={-1} aria-hidden="true"
          className="relative block aspect-[5/4] sm:aspect-[16/9] lg:aspect-auto lg:absolute lg:inset-0">
          <picture>
            {data.cover && <source media="(min-width: 1024px)" srcSet={data.cover} />}
            <img
              src={data.coverMobile || data.cover}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover object-[center_20%] lg:inset-auto lg:bottom-0 lg:right-0 lg:h-auto lg:[mask-image:linear-gradient(to_bottom,transparent,black_12%)] lg:[-webkit-mask-image:linear-gradient(to_bottom,transparent,black_12%)]"
            />
          </picture>
          {/* 手機：圖片下緣收進卡片底色；桌機：左側略壓暗讓文字好讀 */}
          <span className="lg:hidden absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#150B3C] via-[#150B3C]/60 to-transparent" />
          <span className="hidden lg:block absolute inset-0 bg-[linear-gradient(90deg,rgba(10,6,32,0.72)_0%,rgba(10,6,32,0.42)_30%,rgba(10,6,32,0)_47%)]" />
        </a>

        {/* 文字區 */}
        <div className="relative z-10 -mt-14 sm:-mt-20 px-5 sm:px-8 pb-7 lg:mt-0 lg:w-[46%] lg:pl-12 lg:pr-0 lg:py-11">
          <div className="flex flex-wrap items-center gap-2 mb-4 lg:mb-5">
            {data.badgeText && (
              <span className="inline-flex items-center gap-2 rounded-full border border-rose-300/40 bg-rose-500/20 px-3.5 py-1.5 text-[11px] font-bold tracking-wider text-rose-50 backdrop-blur-md">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-500" />
                </span>
                {data.badgeText}
              </span>
            )}
            {data.dateText && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold text-slate-100 backdrop-blur-md">
                <CalendarDays className="w-3.5 h-3.5 text-violet-300" aria-hidden="true" />
                {data.dateText}
              </span>
            )}
          </div>

          {data.kicker && <p className="text-sm sm:text-base font-bold italic tracking-wide text-violet-200 mb-1">{data.kicker}</p>}
          <h2 id="event-banner-title"
            className="text-[2.5rem] sm:text-5xl xl:text-6xl font-black italic tracking-tight leading-[1.1] text-white mb-4 [text-shadow:0_2px_24px_rgba(0,0,0,0.55)]">
            {data.title}
          </h2>
          {data.highlight && (
            <p className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-200 via-violet-200 to-fuchsia-300 px-3.5 sm:px-4 py-2 text-[15px] sm:text-lg font-extrabold leading-snug text-slate-900 mb-4">
              <Youtube className="w-5 h-5 text-red-600 shrink-0" aria-hidden="true" />
              <span className="text-balance">{data.highlight}</span>
            </p>
          )}
          {data.subtitle && (
            <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed mb-5 max-w-xl">
              {/* 一句一個區塊：換行盡量落在句號後，不把詞切成兩半；手機只顯示第一句，卡片才不會太長 */}
              {String(data.subtitle).split(/(?<=[。！？])/).map((s, i) => (
                <span key={i} className={`text-balance ${i === 0 ? 'inline-block' : 'hidden sm:inline-block'}`}>{s}</span>
              ))}
            </p>
          )}

          {/* 戰績：手機是一格三列（數字靠左對齊），平板以上是三個方塊 */}
          {stats.length > 0 && (
            <dl className="mb-6 max-w-xl divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 bg-white/[0.06] sm:grid sm:grid-cols-3 sm:gap-3 sm:divide-y-0 sm:overflow-visible sm:rounded-none sm:border-0 sm:bg-transparent">
              {stats.slice(0, 3).map((s: any, i: number) => (
                <div key={i} className="flex flex-row-reverse items-baseline justify-end gap-3 px-3.5 py-2 sm:flex-col-reverse sm:items-stretch sm:gap-0 sm:rounded-xl sm:border sm:border-white/10 sm:bg-white/[0.06] sm:px-3 sm:py-2.5">
                  <dt className="text-xs leading-snug text-slate-300 sm:text-[11px] sm:text-slate-400">{s.metricLabel}</dt>
                  <dd className="w-[4.5rem] shrink-0 text-lg font-extrabold tabular-nums text-white sm:w-auto sm:text-xl">{s.metric}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6 lg:flex-col lg:items-start lg:gap-4 xl:flex-row xl:items-center xl:gap-6">
            {current && (
              <div>
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  {current.name && (
                    <span className="self-center rounded-md border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">{current.name}</span>
                  )}
                  <span className="text-3xl font-black tabular-nums text-white">NT${current.price}</span>
                  {original > current.price && <s className="text-sm text-slate-400">原價 NT${original}</s>}
                </p>
                {next && (
                  <p className="mt-1 text-xs text-slate-400">{shortDate(next.from)} 起調為 NT${next.price}，越早報名越划算</p>
                )}
              </div>
            )}
            <a {...linkProps} onClick={track('button')}
              className="group inline-flex min-h-[52px] w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-amber-400 px-8 py-3.5 text-base font-bold text-slate-900 shadow-lg shadow-amber-500/25 transition-all duration-300 hover:-translate-y-0.5 hover:bg-amber-300 hover:shadow-xl hover:shadow-amber-400/30">
              <Ticket className="w-5 h-5" aria-hidden="true" />
              {data.buttonText || '立即報名'}
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </a>
          </div>

          {data.note && (
            <p className="mt-5 flex items-start gap-2 text-xs sm:text-[13px] leading-relaxed text-violet-100/90">
              <Gift className="w-4 h-4 shrink-0 text-fuchsia-300 mt-0.5" aria-hidden="true" />
              {data.note}
            </p>
          )}
        </div>

        {/* 主講人：只在桌機顯示，疊在主視覺右下角 */}
        {(data.hostName || data.hostNote) && (
          <div className="hidden lg:block absolute bottom-6 right-6 z-10">
            <div className="inline-flex items-center gap-3 rounded-full border border-white/15 bg-[#0E0A1F]/70 py-1.5 pl-1.5 pr-4 backdrop-blur-md">
              {data.avatar && <img src={data.avatar} alt="" loading="lazy" decoding="async" className="h-9 w-9 rounded-full object-cover" />}
              <span className="leading-tight">
                <span className="block text-xs font-bold text-white">{data.hostName}</span>
                <span className="block text-[11px] text-slate-300">{data.hostNote}</span>
              </span>
            </div>
          </div>
        )}
      </motion.div>
    </section>
  );
}
