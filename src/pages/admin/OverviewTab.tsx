import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw, Table2, LineChart, AlertTriangle, PlugZap } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { BarList, C, Card, Delta, SegmentedBar, StatTile, TrendChart } from './overview/charts';
import {
  channelLabel, cityLabel, countryLabel, deviceLabel, eventLabel, fmtClock, fmtDay, fmtDayLong, fmtDur, fmtNum, fmtPct,
  pageLabel, safeDecode, visitorLabel,
} from './overview/format';

/* 後台「總覽」：GA4 即時數據＋官網資料庫的經營數據（BI 介面） */

type Api = (path: string, opts?: RequestInit) => Promise<Response>;
type StreamKey = 'site' | 'ringtone' | 'all';
type Range = 7 | 28 | 90;
type Pair = { cur: number; prev: number };
type DayMetrics = { activeUsers: number; newUsers: number; sessions: number; screenPageViews: number; engagementRate: number; avgEngagementTime: number };

interface Overview {
  configured: boolean;
  error?: string;
  range: Range;
  stream: StreamKey;
  period: { start: string; end: string; prevStart: string; prevEnd: string };
  business: {
    newSubscribers: Pair; totalSubscribers: number; inquiries: Pair; toolClicks: Pair;
    subscriberSources: { name: string; count: number }[]; topTools: { name: string; count: number }[];
  };
  kpis?: Record<'activeUsers' | 'newUsers' | 'sessions' | 'screenPageViews' | 'engagementRate' | 'avgEngagementTime' | 'eventCount', Pair>;
  trend?: { date: string; prevDate: string; cur: DayMetrics; prev: DayMetrics }[];
  pages?: { path: string; title: string; views: number; users: number; avgEngagementTime: number }[];
  channels?: { name: string; sessions: number; users: number }[];
  sources?: { name: string; sessions: number; users: number }[];
  devices?: { name: string; users: number }[];
  visitorTypes?: { name: string; users: number }[];
  countries?: { code: string; name: string; users: number }[];
  cities?: { name: string; users: number }[];
  events?: { name: string; count: number }[];
  fetchedAt?: string;
}
interface Realtime { configured: boolean; error?: string; activeUsers?: number; pages?: { name: string; users: number }[]; fetchedAt?: string }

const STREAMS: { key: StreamKey; label: string }[] = [
  { key: 'site', label: '官網' },
  { key: 'ringtone', label: 'YT 鈴聲工具' },
  { key: 'all', label: '全部' },
];
const RANGES: Range[] = [7, 28, 90];
const TREND_METRICS: { key: keyof DayMetrics; label: string; format: (n: number) => string; integer: boolean }[] = [
  { key: 'activeUsers', label: '活躍使用者', format: fmtNum, integer: true },
  { key: 'sessions', label: '工作階段', format: fmtNum, integer: true },
  { key: 'screenPageViews', label: '瀏覽量', format: fmtNum, integer: true },
  { key: 'newUsers', label: '新使用者', format: fmtNum, integer: true },
  { key: 'engagementRate', label: '互動率', format: fmtPct, integer: false },
  { key: 'avgEngagementTime', label: '平均互動時間', format: fmtDur, integer: true },
];
const SOURCE_LABELS: Record<string, string> = { '2026變現指南': '領取免費指南', website: '官網訂閱', 部落格訂閱: '部落格訂閱' };

function Segmented<T extends string | number>({ value, options, onChange, label }: {
  value: T; options: { key: T; label: string }[]; onChange: (v: T) => void; label: string;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-xl border border-gray-200 bg-white p-0.5">
      {options.map(o => (
        <button key={String(o.key)} type="button" aria-pressed={o.key === value} onClick={() => onChange(o.key)}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${o.key === value ? 'bg-slate-900 text-white' : 'text-gray-500 hover:bg-gray-50 hover:text-slate-900'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function OverviewTab({ api }: { api: Api }) {
  const { showToast } = useToast();
  const [range, setRange] = useState<Range>(28);
  const [stream, setStream] = useState<StreamKey>('site');
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(false);
  const [rt, setRt] = useState<Realtime | null>(null);
  const [metric, setMetric] = useState<keyof DayMetrics>('activeUsers');
  const [tableView, setTableView] = useState(false);
  const [legacy, setLegacy] = useState<{ subscribers: number; tools: number; pageViews: number; clicks: number } | null>(null);

  const load = useCallback(async (refresh = false) => {
    setLoading(true);
    try {
      const res = await api(`/api/admin/ga4/overview?range=${range}&stream=${stream}${refresh ? '&refresh=1' : ''}`);
      if (!res.ok || !(res.headers.get('content-type') || '').includes('application/json')) {
        // 主機還是舊版、沒有 GA4 路由 → 先顯示舊的站內統計
        const s = await api('/api/admin/stats');
        if (s.ok) setLegacy(await s.json());
        return;
      }
      setData(await res.json());
      if (refresh) showToast('數據已更新', 'success');
    } catch {
      showToast('總覽讀取失敗，請稍後再試', 'error');
    } finally {
      setLoading(false);
    }
  }, [api, range, stream, showToast]);

  useEffect(() => { load(); }, [load]);

  // 即時在線：每 60 秒更新
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const res = await api(`/api/admin/ga4/realtime?stream=${stream}`);
        if (res.ok && alive) setRt(await res.json());
      } catch { /* 下一輪再試 */ }
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => { alive = false; clearInterval(id); };
  }, [api, stream]);

  const ga = data && data.configured && !data.error && data.kpis ? data : null;
  const m = TREND_METRICS.find(t => t.key === metric) || TREND_METRICS[0];
  const trendPoints = useMemo(
    () => (ga?.trend || []).map(d => ({ date: d.date, prevDate: d.prevDate, cur: d.cur[metric], prev: d.prev[metric] })),
    [ga, metric],
  );
  const spark = (key: keyof DayMetrics) => ga?.trend
    ? { prev: ga.trend.map(d => d.prev[key]), cur: ga.trend.map(d => d.cur[key]) }
    : undefined;

  if (!data && legacy) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">GA4 總覽的後端還沒部署完成，先顯示舊的站內統計。</div>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile label="訂閱總數" value={fmtNum(legacy.subscribers)} />
          <StatTile label="上架工具數" value={fmtNum(legacy.tools)} />
          <StatTile label="站內頁面瀏覽（自家統計）" value={fmtNum(legacy.pageViews)} />
          <StatTile label="工具點擊數" value={fmtNum(legacy.clicks)} />
        </div>
      </div>
    );
  }
  if (!data) {
    return <div className="py-16 text-center text-sm text-gray-400">{loading ? '正在讀取 GA4 數據…' : '還沒有數據'}</div>;
  }

  const p = data.period;
  const b = data.business;
  const showBusiness = stream !== 'ringtone';
  const formStarts = ga?.events?.find(e => e.name === 'form_start')?.count || 0;
  const visitors = ga?.kpis?.activeUsers.cur || 0;
  const ofVisitors = (v: number) => (visitors ? `佔訪客 ${((v / visitors) * 100).toFixed(1)}%` : '');
  const deviceColors = [C.blue, C.orange, C.aqua, C.prev];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6">
      {/* 篩選列：期間、網站；作用於下面全部數字 */}
      <div className="flex flex-wrap items-center gap-3">
        <Segmented<Range> label="期間" value={range} onChange={setRange} options={RANGES.map(r => ({ key: r, label: `近 ${r} 天` }))} />
        <Segmented<StreamKey> label="網站" value={stream} onChange={setStream} options={STREAMS} />
        <div className="ml-auto flex flex-wrap items-center gap-3 text-xs text-gray-400">
          <span>{fmtDay(p.start)}–{fmtDay(p.end)}（不含今天），對比 {fmtDay(p.prevStart)}–{fmtDay(p.prevEnd)}</span>
          {ga?.fetchedAt && <span>GA4 更新於 {fmtClock(ga.fetchedAt)}</span>}
          <button type="button" onClick={() => load(true)} disabled={loading}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-gray-500 transition-colors hover:bg-gray-100 hover:text-slate-900 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> 重新整理
          </button>
        </div>
      </div>

      {!data.configured && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <PlugZap className="mt-0.5 h-4 w-4 shrink-0" />
          <div>GA4 還沒連上：主機缺少 <code className="rounded bg-white/70 px-1">GA4_SA_KEY_B64</code> 這個環境變數。下面先顯示官網資料庫的經營數據。</div>
        </div>
      )}
      {data.configured && data.error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>GA4 這次讀取失敗：{data.error}。下面先顯示官網資料庫的經營數據，可以稍後按「重新整理」再試。</div>
        </div>
      )}

      <div className={`space-y-6 transition-opacity ${loading ? 'opacity-50' : ''}`}>
        {/* 即時 */}
        {rt?.configured && !rt.error && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-gray-100 bg-white px-5 py-3">
            <span className="flex items-center gap-2 text-sm text-gray-600">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping" style={{ background: C.live }} />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: C.live }} />
              </span>
              即時：過去 30 分鐘 <strong className="text-base text-slate-900">{fmtNum(rt.activeUsers || 0)}</strong> 人在線
            </span>
            {!!rt.pages?.length && (
              <span className="min-w-0 truncate text-xs text-gray-400">
                正在看：{rt.pages.map(x => `${pageLabel(x.name, x.name)}（${x.users}）`).join('、')}
              </span>
            )}
            <span className="ml-auto text-xs text-gray-300">{fmtClock(rt.fetchedAt)}</span>
          </div>
        )}

        {/* KPI */}
        {ga?.kpis && (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
            <StatTile label="活躍使用者" value={fmtNum(ga.kpis.activeUsers.cur)} delta={<Delta {...ga.kpis.activeUsers} />} spark={spark('activeUsers')} />
            <StatTile label="新使用者" value={fmtNum(ga.kpis.newUsers.cur)} delta={<Delta {...ga.kpis.newUsers} />} spark={spark('newUsers')} />
            <StatTile label="工作階段" value={fmtNum(ga.kpis.sessions.cur)} delta={<Delta {...ga.kpis.sessions} />} spark={spark('sessions')} />
            <StatTile label="瀏覽量" value={fmtNum(ga.kpis.screenPageViews.cur)} delta={<Delta {...ga.kpis.screenPageViews} />} spark={spark('screenPageViews')} />
            <StatTile label="互動率" value={fmtPct(ga.kpis.engagementRate.cur)} delta={<Delta {...ga.kpis.engagementRate} kind="pp" />} spark={spark('engagementRate')}
              hint="互動工作階段（停留 10 秒以上、看 2 頁以上或有轉換）佔全部工作階段的比例" />
            <StatTile label="平均互動時間" value={fmtDur(ga.kpis.avgEngagementTime.cur)} delta={<Delta {...ga.kpis.avgEngagementTime} />} spark={spark('avgEngagementTime')}
              hint="每位活躍使用者平均把網頁放在前景的時間" />
          </div>
        )}

        {/* 趨勢 */}
        {ga?.trend && (
          <Card
            title={`每日${m.label}`}
            subtitle={`藍線是本期（${fmtDay(p.start)}–${fmtDay(p.end)}），灰線是上期同一天（${fmtDay(p.prevStart)}–${fmtDay(p.prevEnd)}）`}
            action={
              <button type="button" onClick={() => setTableView(v => !v)}
                className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-gray-500 transition-colors hover:bg-gray-100 hover:text-slate-900">
                {tableView ? <><LineChart className="h-3.5 w-3.5" /> 看圖表</> : <><Table2 className="h-3.5 w-3.5" /> 看表格</>}
              </button>
            }
          >
            <div className="mb-4 flex flex-wrap items-center gap-2">
              {TREND_METRICS.map(t => (
                <button key={t.key} type="button" aria-pressed={t.key === metric} onClick={() => setMetric(t.key)}
                  className={`rounded-full border px-3 py-1 text-xs transition-colors ${t.key === metric ? 'border-slate-900 bg-slate-900 text-white' : 'border-gray-200 text-gray-500 hover:border-gray-300 hover:text-slate-900'}`}>
                  {t.label}
                </button>
              ))}
              <span className="ml-auto flex items-center gap-3 text-xs text-gray-500">
                <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 rounded" style={{ background: C.blue }} />本期</span>
                <span className="flex items-center gap-1.5"><span className="inline-block h-0.5 w-4 rounded" style={{ background: C.prev }} />上期</span>
              </span>
            </div>
            {tableView ? (
              <div className="max-h-80 overflow-auto rounded-xl border border-gray-100">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-gray-50 text-xs text-gray-500">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">日期</th>
                      <th className="px-3 py-2 text-right font-medium">本期</th>
                      <th className="px-3 py-2 text-left font-medium">上期日期</th>
                      <th className="px-3 py-2 text-right font-medium">上期</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {trendPoints.map(d => (
                      <tr key={d.date} className="border-t border-gray-50">
                        <td className="px-3 py-1.5 text-gray-600">{fmtDayLong(d.date)}</td>
                        <td className="px-3 py-1.5 text-right font-medium text-slate-900">{m.format(d.cur)}</td>
                        <td className="px-3 py-1.5 text-gray-400">{fmtDay(d.prevDate)}</td>
                        <td className="px-3 py-1.5 text-right text-gray-600">{m.format(d.prev)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <TrendChart data={trendPoints} format={m.format} integer={m.integer} curLabel="本期" prevLabel="上期" />
            )}
          </Card>
        )}

        {ga && (
          <>
            <div className="grid gap-6 md:grid-cols-2">
              <Card title="流量管道" subtitle="工作階段數，依 GA4 預設管道分組">
                <BarList rows={(ga.channels || []).map(c => ({ key: c.name, label: channelLabel(c.name), value: c.sessions, note: `${fmtNum(c.users)} 人` }))} />
              </Card>
              <Card title="來源／媒介" subtitle="工作階段數，前 8 名">
                <BarList rows={(ga.sources || []).map(s => ({ key: s.name, label: s.name, value: s.sessions, note: `${fmtNum(s.users)} 人` }))} />
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-5">
              <Card title="熱門頁面" subtitle="瀏覽量前 10 名" className="lg:col-span-3">
                {ga.pages?.length ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[420px] table-fixed text-sm">
                      <colgroup>
                        <col />
                        <col className="w-14" />
                        <col className="w-14" />
                        <col className="w-20" />
                      </colgroup>
                      <thead className="text-xs text-gray-400">
                        <tr>
                          <th className="pb-2 text-left font-medium">頁面</th>
                          <th className="pb-2 text-right font-medium">瀏覽</th>
                          <th className="pb-2 text-right font-medium">使用者</th>
                          <th className="pb-2 text-right font-medium">平均互動</th>
                        </tr>
                      </thead>
                      <tbody className="tabular-nums">
                        {ga.pages.map(pg => (
                          <tr key={pg.path} className="border-t border-gray-50 align-top">
                            <td className="py-2 pr-3">
                              <div className="truncate text-slate-700" title={pg.title}>{pageLabel(pg.title, pg.path)}</div>
                              <div className="truncate text-xs text-gray-400" title={safeDecode(pg.path)}>{safeDecode(pg.path)}</div>
                            </td>
                            <td className="py-2 text-right font-medium text-slate-900">{fmtNum(pg.views)}</td>
                            <td className="py-2 text-right text-gray-600">{fmtNum(pg.users)}</td>
                            <td className="whitespace-nowrap py-2 pl-3 text-right text-gray-600">{fmtDur(pg.avgEngagementTime)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : <p className="text-sm text-gray-400">這段期間沒有資料</p>}
              </Card>
              <Card title="裝置與訪客" subtitle="活躍使用者" className="lg:col-span-2">
                <div className="space-y-6">
                  <div>
                    <div className="mb-2 text-xs text-gray-500">裝置</div>
                    <SegmentedBar parts={(ga.devices || []).slice(0, 4).map((d, i) => ({ key: d.name, label: deviceLabel(d.name), value: d.users, color: deviceColors[i] }))} />
                  </div>
                  <div>
                    <div className="mb-2 text-xs text-gray-500">新舊訪客</div>
                    <SegmentedBar parts={(ga.visitorTypes || [])
                      .filter(v => v.name === 'new' || v.name === 'returning')
                      .sort((x, y) => (x.name === 'new' ? -1 : y.name === 'new' ? 1 : 0))
                      .map(v => ({ key: v.name, label: visitorLabel(v.name), value: v.users, color: v.name === 'new' ? C.blue : C.orange }))} />
                  </div>
                </div>
              </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card title="國家／地區" subtitle="活躍使用者，前 8 名">
                <BarList rows={(ga.countries || []).map(c => ({ key: c.code || c.name, label: countryLabel(c.code, c.name), value: c.users }))} />
              </Card>
              <Card title="城市" subtitle="活躍使用者，前 8 名">
                <BarList rows={(ga.cities || []).map(c => ({ key: c.name, label: cityLabel(c.name), sub: cityLabel(c.name) !== c.name && !c.name.startsWith('(') ? c.name : undefined, value: c.users }))} />
              </Card>
            </div>
          </>
        )}

        <div className={`grid gap-6 ${ga ? 'lg:grid-cols-2' : ''}`}>
          {ga && (
            <Card title="事件" subtitle="事件次數，前 12 名；GA4 目前沒有設定「重要事件」">
              <BarList rows={(ga.events || []).map(e => ({ key: e.name, label: eventLabel(e.name), sub: eventLabel(e.name) !== e.name ? e.name : undefined, value: e.count }))} />
            </Card>
          )}

          {showBusiness ? (
            <Card title="官網經營數據" subtitle="訂閱、詢問、工具點擊來自官網資料庫，期間同上">
              <div className="grid grid-cols-2 gap-3">
                <StatTile label="新訂閱" value={fmtNum(b.newSubscribers.cur)} delta={<Delta {...b.newSubscribers} />} />
                <StatTile label="訂閱總數" value={fmtNum(b.totalSubscribers)} />
                <StatTile label="合作詢問" value={fmtNum(b.inquiries.cur)} delta={<Delta {...b.inquiries} />} />
                <StatTile label="工具點擊" value={fmtNum(b.toolClicks.cur)} delta={<Delta {...b.toolClicks} />} />
              </div>
              {stream === 'site' && ga && (
                <div className="mt-6">
                  <div className="mb-3 text-xs text-gray-500">轉換漏斗（官網）</div>
                  <BarList rows={[
                    { key: 'visitors', label: '造訪官網', sub: 'GA4 活躍使用者', value: visitors },
                    { key: 'form', label: '開始填表', sub: 'GA4 事件次數', value: formStarts, note: ofVisitors(formStarts) },
                    { key: 'subs', label: '留下 Email', sub: '新訂閱', value: b.newSubscribers.cur, note: ofVisitors(b.newSubscribers.cur) },
                    { key: 'inq', label: '合作詢問', sub: '資料庫', value: b.inquiries.cur, note: ofVisitors(b.inquiries.cur) },
                  ]} />
                </div>
              )}
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div>
                  <div className="mb-3 text-xs text-gray-500">新訂閱從哪裡來</div>
                  <BarList rows={b.subscriberSources.map(s => ({ key: s.name, label: SOURCE_LABELS[s.name] || s.name, value: s.count }))} empty="這段期間沒有新訂閱" />
                </div>
                <div>
                  <div className="mb-3 text-xs text-gray-500">熱門工具點擊</div>
                  <BarList rows={b.topTools.map(t => ({ key: t.name, label: t.name, value: t.count }))} empty="這段期間沒有點擊" />
                </div>
              </div>
            </Card>
          ) : (
            <Card title="官網經營數據" subtitle="切換到「官網」或「全部」才會顯示訂閱與詢問">
              <p className="text-sm text-gray-400">YT 鈴聲工具沒有訂閱與詢問功能。</p>
            </Card>
          )}
        </div>
      </div>
    </motion.div>
  );
}
