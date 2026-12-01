import React, { useEffect, useRef, useState } from 'react';
import { fmtDay, fmtDayLong, fmtNum } from './format';

/* 配色依 dataviz 參考色票（白底已用驗證腳本檢查）：
   類別 1–3 藍／橘／綠；上期用低調灰；漲跌用狀態色＋箭頭＋文字，不單靠顏色。 */
export const C = {
  blue: '#2a78d6',
  orange: '#eb6834',
  aqua: '#1baf7a',
  prev: '#a8a6a0',
  grid: '#ebeae5',
  axis: '#c3c2b7',
  muted: '#898781',
  good: '#006300',
  bad: '#d03b3b',
  live: '#0ca30c',
};

/* ── 漲跌：狀態色＋箭頭＋文字 ─────────────────────────────────────────────── */
export function Delta({ cur, prev, kind = 'pct' }: { cur: number; prev: number; kind?: 'pct' | 'pp' }) {
  if (!cur && !prev) return <span className="text-gray-400">— 持平</span>;
  if (!prev) return <span className="text-gray-500">上期為 0</span>;
  const diff = kind === 'pp' ? (cur - prev) * 100 : ((cur - prev) / prev) * 100;
  const up = diff >= 0.05;
  const down = diff <= -0.05;
  const color = up ? C.good : down ? C.bad : '#6b7280';
  return (
    <span style={{ color }} className="font-medium">
      {up ? '▲' : down ? '▼' : '■'} {Math.abs(diff).toFixed(1)}{kind === 'pp' ? ' 個百分點' : '%'}
    </span>
  );
}

/* ── 迷你趨勢線：上期灰、本期藍，接在一起 ─────────────────────────────────── */
export function Sparkline({ prev, cur }: { prev: number[]; cur: number[] }) {
  const n = prev.length + cur.length;
  if (n < 3) return null;
  const max = Math.max(1e-9, ...prev, ...cur);
  const pt = (v: number, i: number) => `${((i / (n - 1)) * 100).toFixed(2)},${(26 - (v / max) * 23).toFixed(2)}`;
  const prevPts = prev.map((v, i) => pt(v, i)).join(' ');
  const joinFrom = prev.length ? prev.length - 1 : 0;
  const curPts = [...(prev.length ? [prev[prev.length - 1]] : []), ...cur].map((v, i) => pt(v, i + joinFrom)).join(' ');
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="mt-3 h-7 w-full" aria-hidden="true">
      {prev.length > 1 && <polyline points={prevPts} fill="none" stroke={C.prev} strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />}
      <polyline points={curPts} fill="none" stroke={C.blue} strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/* ── 數字卡片 ─────────────────────────────────────────────────────────────── */
export function StatTile({ label, value, delta, spark, hint }: {
  label: string; value: string; delta?: React.ReactNode; spark?: { prev: number[]; cur: number[] }; hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4" title={hint}>
      <div className="text-xs text-gray-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {delta && <div className="mt-1 text-xs">{delta} <span className="text-gray-400">較上期</span></div>}
      {spark && <Sparkline prev={spark.prev} cur={spark.cur} />}
    </div>
  );
}

/* ── 趨勢折線：本期（藍＋淡色面積）對比上期（灰），十字線＋提示框，鍵盤左右鍵可逐日看 ── */
export interface TrendPoint { date: string; prevDate: string; cur: number; prev: number }

function niceStep(raw: number, integer: boolean) {
  if (!(raw > 0)) return integer ? 1 : 0.05;
  const exp = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  const step = nf * exp;
  return integer ? Math.max(1, Math.ceil(step)) : step;
}

function tickIndices(n: number, maxLabels: number) {
  if (n <= 0) return [];
  const every = Math.max(1, Math.ceil(n / Math.max(2, maxLabels)));
  const out: number[] = [];
  for (let i = 0; i < n; i += every) out.push(i);
  const last = n - 1;
  if (out[out.length - 1] !== last) {
    if (last - out[out.length - 1] <= every / 2) out[out.length - 1] = last;
    else out.push(last);
  }
  return out;
}

export function TrendChart({ data, format, integer = true, curLabel, prevLabel }: {
  data: TrendPoint[]; format: (n: number) => string; integer?: boolean; curLabel: string; prevLabel: string;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    setWidth(Math.floor(el.getBoundingClientRect().width));
    const ro = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = data.length;
  const H = 240, padL = 52, padR = 16, padT = 14, padB = 28;
  const W = Math.max(width, 280);
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const rawMax = Math.max(0, ...data.map(d => Math.max(d.cur, d.prev)));
  const step = niceStep(rawMax / 4, integer);
  const yMax = step * 4;
  const x = (i: number) => padL + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => padT + plotH - (v / yMax) * plotH;
  const path = (key: 'cur' | 'prev') => data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d[key]).toFixed(1)}`).join(' ');
  const area = n ? `${path('cur')} L${x(n - 1).toFixed(1)} ${y(0).toFixed(1)} L${x(0).toFixed(1)} ${y(0).toFixed(1)} Z` : '';
  const ticks = tickIndices(n, Math.floor(plotW / 64));

  const onPointer = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / Math.max(1, r.width)) * (n - 1));
    setHover(Math.min(n - 1, Math.max(0, i)));
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') { setHover(h => Math.max(0, (h ?? n) - 1)); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { setHover(h => Math.min(n - 1, (h ?? -1) + 1)); e.preventDefault(); }
    else if (e.key === 'Escape') setHover(null);
  };

  const h = hover != null ? data[hover] : null;
  const TIP_W = 184;
  const tipLeft = hover != null ? (x(hover) + 12 + TIP_W > W ? x(hover) - 12 - TIP_W : x(hover) + 12) : 0;

  return (
    <div
      ref={wrapRef}
      className="relative rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
      tabIndex={0}
      onKeyDown={onKey}
      onFocus={() => setHover(v => v ?? n - 1)}
      onBlur={() => setHover(null)}
      aria-label={`${curLabel}與${prevLabel}的每日趨勢，按左右鍵逐日查看數值`}
    >
      {width > 0 && n > 0 && (
        <svg width={W} height={H} className="block select-none" aria-hidden="true">
          {[0, 1, 2, 3, 4].map(k => {
            const v = step * k;
            return (
              <g key={k}>
                <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} stroke={k === 0 ? C.axis : C.grid} strokeWidth={1} shapeRendering="crispEdges" />
                <text x={padL - 8} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill={C.muted} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {format(v)}
                </text>
              </g>
            );
          })}
          {ticks.map(i => (
            <text key={data[i].date} x={x(i)} y={H - 8} textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'} fontSize={11} fill={C.muted}>
              {fmtDay(data[i].date)}
            </text>
          ))}
          <path d={path('prev')} fill="none" stroke={C.prev} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <path d={area} fill={C.blue} fillOpacity={0.1} />
          <path d={path('cur')} fill="none" stroke={C.blue} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(n - 1)} cy={y(data[n - 1].cur)} r={4} fill={C.blue} stroke="#fff" strokeWidth={2} />
          {h && hover != null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={padT} y2={padT + plotH} stroke={C.axis} strokeWidth={1} shapeRendering="crispEdges" />
              <circle cx={x(hover)} cy={y(h.prev)} r={4} fill={C.prev} stroke="#fff" strokeWidth={2} />
              <circle cx={x(hover)} cy={y(h.cur)} r={4} fill={C.blue} stroke="#fff" strokeWidth={2} />
            </g>
          )}
          <rect x={padL - 6} y={padT} width={plotW + 12} height={plotH} fill="transparent" onPointerMove={onPointer} onPointerLeave={() => setHover(null)} />
        </svg>
      )}
      {h && hover != null && (
        <div className="pointer-events-none absolute z-10 rounded-xl border border-gray-100 bg-white px-3 py-2 text-xs shadow-lg" style={{ left: tipLeft, top: padT, width: TIP_W }}>
          <div className="mb-1.5 text-gray-500">{fmtDayLong(h.date)}</div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-3 rounded" style={{ background: C.blue }} />
            <span className="font-semibold tabular-nums text-slate-900">{format(h.cur)}</span>
            <span className="text-gray-500">{curLabel}</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-block h-0.5 w-3 rounded" style={{ background: C.prev }} />
            <span className="font-semibold tabular-nums text-slate-900">{format(h.prev)}</span>
            <span className="text-gray-500">{prevLabel}（{fmtDay(h.prevDate)}）</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── 排名橫條：單一色、從同一條基線長出、數值標在右側 ─────────────────────── */
export interface BarRow { key: string; label: string; sub?: string; value: number; note?: string }

export function BarList({ rows, color = C.blue, format = fmtNum, empty = '這段期間沒有資料' }: {
  rows: BarRow[]; color?: string; format?: (n: number) => string; empty?: string;
}) {
  if (!rows.length) return <p className="text-sm text-gray-400">{empty}</p>;
  const max = Math.max(1e-9, ...rows.map(r => r.value));
  return (
    <ul className="space-y-3">
      {rows.map(r => (
        <li key={r.key} className="group" title={`${r.label}：${format(r.value)}${r.note ? `（${r.note}）` : ''}`}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-slate-700">
              {r.label}
              {r.sub && <span className="ml-1.5 text-xs text-gray-400">{r.sub}</span>}
            </span>
            <span className="shrink-0 font-medium tabular-nums text-slate-900">
              {format(r.value)}
              {r.note && <span className="ml-1.5 text-xs font-normal text-gray-400">{r.note}</span>}
            </span>
          </div>
          <div className="mt-1.5 h-2">
            <div
              className="h-2 rounded-r transition-opacity group-hover:opacity-75"
              style={{ width: `${Math.max(1.5, (r.value / max) * 100)}%`, background: color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/* ── 分段條：一個整體拆成幾塊（≤6），塊上印占比，圖例列名稱與數量 ───────────── */
export interface Part { key: string; label: string; value: number; color: string }

export function SegmentedBar({ parts, format = fmtNum }: { parts: Part[]; format?: (n: number) => string }) {
  const shown = parts.filter(p => p.value > 0);
  const total = shown.reduce((s, p) => s + p.value, 0);
  if (!total) return <p className="text-sm text-gray-400">這段期間沒有資料</p>;
  const share = (v: number) => (v / total) * 100;
  return (
    <div>
      <div className="flex h-7 w-full gap-[2px]" role="img"
        aria-label={shown.map(p => `${p.label} ${format(p.value)}（${share(p.value).toFixed(1)}%）`).join('，')}>
        {shown.map(p => (
          <div key={p.key} className="flex h-7 items-center overflow-hidden rounded px-2 text-xs font-semibold text-white transition-opacity hover:opacity-85"
            style={{ width: `${share(p.value)}%`, background: p.color }}
            title={`${p.label}：${format(p.value)}（${share(p.value).toFixed(1)}%）`}>
            {share(p.value) >= 12 ? `${Math.round(share(p.value))}%` : ''}
          </div>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-600">
        {shown.map(p => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
            {p.label}
            <span className="font-medium tabular-nums text-slate-900">{format(p.value)}</span>
            {share(p.value) < 12 && <span className="text-gray-400">（{share(p.value).toFixed(1)}%）</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ── 區塊卡片 ─────────────────────────────────────────────────────────────── */
export function Card({ title, subtitle, action, children, className = '' }: {
  title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-gray-100 bg-white p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
