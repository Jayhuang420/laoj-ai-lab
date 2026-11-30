// 後台共用的清單編輯元件：每個清單都能自由新增、刪除、上移、下移。
// 新項目的欄位一律從「預設值」推導（不是拿目前第一筆），所以清單刪到 0 筆後照樣能加回正確格式的項目。
import { useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ImageIcon, Plus, Trash2, Upload } from 'lucide-react';

export const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-400';

/* ── 資料工具 ─────────────────────────────────────────────────────────────── */

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [it] = next.splice(from, 1);
  next.splice(to, 0, it);
  return next;
}

/** 依樣本產生同結構的空白值（字串→''、數字→0、陣列→[]、物件→逐欄空白） */
export function blankLike(sample: any): any {
  if (Array.isArray(sample)) return [];
  if (sample && typeof sample === 'object') {
    const o: any = {};
    Object.keys(sample).forEach(k => { o[k] = blankLike(sample[k]); });
    return o;
  }
  if (typeof sample === 'number') return 0;
  if (typeof sample === 'boolean') return false;
  return '';
}

/** 新項目模板：優先用預設值的第一筆，其次才用目前資料的第一筆 */
export function templateFor(defaults: any[] | undefined, current: any[]): any {
  const sample = defaults && defaults.length ? defaults[0] : current[0];
  return sample === undefined ? '' : blankLike(sample);
}

/** 判斷是不是字串清單（依預設值判斷；預設值也沒有時才看目前資料） */
export function isStringList(defaults: any[] | undefined, current: any[]): boolean {
  const sample = defaults && defaults.length ? defaults[0] : current[0];
  return sample === undefined || typeof sample === 'string';
}

/** 物件清單要顯示的欄位：模板欄位在前，再補上資料裡多出來的欄位 */
export function fieldKeysOf(template: any, item: any): string[] {
  const keys = template && typeof template === 'object' ? Object.keys(template) : [];
  Object.keys(item || {}).forEach(k => { if (!keys.includes(k)) keys.push(k); });
  return keys;
}

/* ── 小元件 ───────────────────────────────────────────────────────────────── */

export function ItemToolbar({ index, count, onMove, onRemove }: {
  index: number; count: number; onMove: (to: number) => void; onRemove: () => void;
}) {
  const btn = 'p-1 rounded-md transition-colors disabled:opacity-25 disabled:cursor-not-allowed';
  return (
    <div className="flex items-center gap-0.5 shrink-0">
      <span className="text-[11px] text-gray-400 mr-1 tabular-nums">#{index + 1}</span>
      <button type="button" title="上移" aria-label="上移" disabled={index === 0} onClick={() => onMove(index - 1)}
        className={`${btn} text-gray-400 hover:text-slate-700 hover:bg-white`}><ArrowUp className="w-3.5 h-3.5" /></button>
      <button type="button" title="下移" aria-label="下移" disabled={index === count - 1} onClick={() => onMove(index + 1)}
        className={`${btn} text-gray-400 hover:text-slate-700 hover:bg-white`}><ArrowDown className="w-3.5 h-3.5" /></button>
      <button type="button" title="刪除這一筆" aria-label="刪除這一筆" onClick={onRemove}
        className={`${btn} text-gray-300 hover:text-red-500 hover:bg-white ml-0.5`}><Trash2 className="w-4 h-4" /></button>
    </div>
  );
}

export function AddButton({ onClick, label = '新增項目' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick}
      className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium">
      <Plus className="w-3.5 h-3.5" />{label}
    </button>
  );
}

function EmptyHint() {
  return <p className="text-xs text-gray-400 text-center py-3 border border-dashed border-gray-200 rounded-xl">目前沒有項目（前台這一塊會自動隱藏），按右上角「新增」加回來</p>;
}

/* ── 字串清單 ─────────────────────────────────────────────────────────────── */

export function StringListEditor({ label, list, onChange, hint, addLabel = '新增' }: {
  label: string; list: string[]; onChange: (l: string[]) => void; hint?: string; addLabel?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <label className="text-xs font-semibold text-gray-500">{label}（{list.length}）</label>
        <AddButton onClick={() => onChange([...list, ''])} label={addLabel} />
      </div>
      {hint && <p className="text-[11px] text-gray-400 -mt-1">{hint}</p>}
      {list.length === 0 && <EmptyHint />}
      {list.map((v, i) => (
        <div key={i} className="flex gap-2 items-start">
          <textarea value={v} rows={1}
            onChange={e => { const n = [...list]; n[i] = e.target.value; onChange(n); }}
            className={`${inputCls} flex-1 resize-y min-h-[38px]`} />
          <div className="pt-1.5">
            <ItemToolbar index={i} count={list.length} onMove={to => onChange(moveItem(list, i, to))}
              onRemove={() => onChange(list.filter((_, j) => j !== i))} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── 物件清單（卡片） ─────────────────────────────────────────────────────── */

export function ObjectListEditor({ label, list, onChange, template, renderField, isWide, addLabel = '新增項目', itemTitle }: {
  label: string;
  list: any[];
  onChange: (l: any[]) => void;
  template: any;
  renderField: (key: string, value: any, set: (v: any) => void) => ReactNode;
  isWide?: (key: string) => boolean;
  addLabel?: string;
  itemTitle?: (item: any) => string;
}) {
  const add = () => onChange([...list, blankLike(template)]);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <label className="text-xs font-semibold text-gray-500">{label}（{list.length}）</label>
        <AddButton onClick={add} label={addLabel} />
      </div>
      {list.length === 0 && <EmptyHint />}
      {list.map((item, idx) => {
        const keys = fieldKeysOf(template, item);
        const title = itemTitle?.(item) || '';
        return (
          <div key={idx} className="bg-slate-50 rounded-xl p-4 border border-gray-100 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-600 truncate">{title || `第 ${idx + 1} 筆`}</span>
              <ItemToolbar index={idx} count={list.length} onMove={to => onChange(moveItem(list, idx, to))}
                onRemove={() => onChange(list.filter((_, j) => j !== idx))} />
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {keys.map(k => (
                <div key={k} className={isWide?.(k) ? 'sm:col-span-2' : ''}>
                  {renderField(k, item?.[k], v => { const n = [...list]; n[idx] = { ...n[idx], [k]: v }; onChange(n); })}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ── 圖片欄位（可貼路徑，也可直接上傳） ───────────────────────────────────── */

export function ImageField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = async (file: File) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/admin/upload/blog-image', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionStorage.getItem('laoj_admin_token') || ''}` },
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.url) onChange(json.url);
      else alert(json.error || '上傳失敗（圖片上限 5MB）');
    } catch { alert('上傳失敗，請檢查網路連線。'); }
    finally { setBusy(false); }
  };
  return (
    <div className="flex gap-2 items-center">
      <div className="w-10 h-10 rounded-lg border border-gray-200 bg-white overflow-hidden flex items-center justify-center shrink-0">
        {value ? <img src={value} alt="" className="w-full h-full object-cover" /> : <ImageIcon className="w-4 h-4 text-gray-300" />}
      </div>
      <input value={value || ''} onChange={e => onChange(e.target.value)} placeholder="/images/... 或按右邊上傳" className={`${inputCls} flex-1 min-w-0`} />
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
      <button type="button" onClick={() => ref.current?.click()} disabled={busy}
        className="flex items-center gap-1 text-xs bg-white border border-gray-200 rounded-lg px-2.5 py-2 text-slate-600 hover:bg-slate-100 disabled:opacity-50 shrink-0">
        <Upload className="w-3.5 h-3.5" />{busy ? '上傳中' : '上傳'}
      </button>
    </div>
  );
}

/* ── 下拉選單欄位 ─────────────────────────────────────────────────────────── */

export function SelectField({ value, options, onChange }: {
  value: string; options: { value: string; label: string }[]; onChange: (v: string) => void;
}) {
  const known = options.some(o => o.value === (value ?? ''));
  return (
    <select value={value ?? ''} onChange={e => onChange(e.target.value)} className={inputCls}>
      {!known && <option value={value}>{value}（自訂）</option>}
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
