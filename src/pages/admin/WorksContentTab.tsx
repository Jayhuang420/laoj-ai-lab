import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Save, Plus, Trash2, RefreshCw } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { WORKS_DEFAULTS } from '../../content/worksDefaults';

type SectionKey = keyof typeof WORKS_DEFAULTS;

/* 欄位中文標籤 */
const LABELS: Record<string, string> = {
  badge: '上方膠囊小標籤', title: '主標題', subtitle: '副標說明', primaryCtaText: '主按鈕文字', secondaryCtaText: '次按鈕文字',
  sectionTitle: '區塊標題', sectionTag: '區塊小字', channelUrl: '「看更多作品」頻道網址',
  items: '卡片', cat: '分類標籤', id: '影片 ID 或網址（貼整條也行，自動擷取）',
  mode: '顯示模式（空=一般 / short=直式裁切 / blur=直式模糊填邊）', url: '連結（留空＝用影片 ID 連到 YouTube）',
  eyebrow: '上方小標', sectionSubtitle: '區塊副標', offerText: '首批優惠文字（前後綴自動加）',
  noteCalc: '「報價怎麼算」說明', noteAddons: '「加值服務」說明', buttonText: '按鈕文字',
  name: '分類名稱', desc: '分類描述', icon: '圖示（Film / Music / Sparkles / Clock）',
  t: '方案名稱', d: '方案內容', p: '價格（如 6,000 起）',
};
const LONG = new Set(['subtitle', 'sectionSubtitle', 'desc', 'noteCalc', 'noteAddons', 'offerText', 'd', 'title']);
const labelOf = (k: string) => LABELS[k] || k;

/* 純量欄位 */
function ScalarField({ fieldKey, value, onChange }: { fieldKey: string; value: any; onChange: (v: any) => void }) {
  return LONG.has(fieldKey)
    ? <textarea value={value || ''} onChange={e => onChange(e.target.value)} rows={2}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white resize-none focus:outline-none focus:border-slate-400" />
    : <input value={value || ''} onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white focus:outline-none focus:border-slate-400" />;
}

/* 物件陣列編輯器（卡片）— 欄位由資料自動推斷 */
function ObjectListEditor({ label, list, onChange }: { label: string; list: any[]; onChange: (l: any[]) => void }) {
  const sample = list[0] || {};
  const addItem = () => {
    const tmpl: any = {};
    Object.keys(sample).forEach(k => { tmpl[k] = ''; });
    onChange([...list, tmpl]);
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-gray-500">{label}（{list.length}）</label>
        <button type="button" onClick={addItem} className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium"><Plus className="w-3.5 h-3.5" />新增卡片</button>
      </div>
      {list.map((item, idx) => (
        <div key={idx} className="bg-slate-50 rounded-xl p-4 relative border border-gray-100">
          <button type="button" onClick={() => onChange(list.filter((_, j) => j !== idx))} className="absolute top-3 right-3 text-gray-300 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
          <div className="grid sm:grid-cols-2 gap-3 pr-6">
            {Object.keys(item).map(k => (
              <div key={k} className={LONG.has(k) ? 'sm:col-span-2' : ''}>
                <label className="text-[11px] text-gray-500 mb-1 block">{labelOf(k)}</label>
                <ScalarField fieldKey={k} value={item[k]} onChange={v => { const n = [...list]; n[idx] = { ...n[idx], [k]: v }; onChange(n); }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/* 通用區塊編輯器（Hero / 廣告 / MV / 虛擬人物 / CTA）*/
function GenericSectionEditor({ title, sectionKey, data, onSave }: {
  title: string; sectionKey: SectionKey; data: any; onSave: (k: SectionKey, v: any) => void;
}) {
  const [form, setForm] = useState<any>(data);
  useEffect(() => { setForm(data); }, [data]);
  const setKey = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
      <h3 className="font-bold text-sm">{title}</h3>
      {Object.keys(form || {}).map(k => {
        const v = form[k];
        if (Array.isArray(v)) {
          return <ObjectListEditor key={k} label={labelOf(k)} list={v} onChange={l => setKey(k, l)} />;
        }
        return (
          <div key={k}>
            <label className="text-xs font-semibold text-gray-500 mb-1 block">{labelOf(k)}</label>
            <ScalarField fieldKey={k} value={v} onChange={val => setKey(k, val)} />
          </div>
        );
      })}
      <div className="flex justify-end pt-2">
        <button type="button" onClick={() => onSave(sectionKey, form)}
          className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm hover:bg-[#1E3A8A] transition-colors">
          <Save className="w-4 h-4" /> 儲存
        </button>
      </div>
    </div>
  );
}

/* 報價編輯器（巢狀：分類 → 級距）*/
function PricingEditor({ data, onSave }: { data: any; onSave: (k: SectionKey, v: any) => void }) {
  const [form, setForm] = useState<any>(data);
  useEffect(() => { setForm(data); }, [data]);
  const set = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));
  const cats: any[] = form.categories || [];
  const setCats = (c: any[]) => set('categories', c);

  const TEXT_FIELDS = ['eyebrow', 'sectionTitle', 'sectionSubtitle', 'offerText', 'noteCalc', 'noteAddons'];

  const updateCat = (ci: number, k: string, v: any) => { const n = [...cats]; n[ci] = { ...n[ci], [k]: v }; setCats(n); };
  const addCat = () => setCats([...cats, { icon: 'Film', name: '', desc: '', tiers: [{ t: '', d: '', p: '' }] }]);
  const removeCat = (ci: number) => setCats(cats.filter((_, i) => i !== ci));
  const updateTier = (ci: number, ti: number, k: string, v: any) => {
    const n = [...cats]; const tiers = [...(n[ci].tiers || [])]; tiers[ti] = { ...tiers[ti], [k]: v };
    n[ci] = { ...n[ci], tiers }; setCats(n);
  };
  const addTier = (ci: number) => { const n = [...cats]; n[ci] = { ...n[ci], tiers: [...(n[ci].tiers || []), { t: '', d: '', p: '' }] }; setCats(n); };
  const removeTier = (ci: number, ti: number) => { const n = [...cats]; n[ci] = { ...n[ci], tiers: (n[ci].tiers || []).filter((_: any, i: number) => i !== ti) }; setCats(n); };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
      <h3 className="font-bold text-sm">服務與報價</h3>
      {TEXT_FIELDS.map(k => (
        <div key={k}>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">{labelOf(k)}</label>
          <ScalarField fieldKey={k} value={form[k]} onChange={v => set(k, v)} />
        </div>
      ))}

      <div className="flex items-center justify-between pt-2">
        <label className="text-xs font-semibold text-gray-500">報價分類（{cats.length}）</label>
        <button type="button" onClick={addCat} className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium"><Plus className="w-3.5 h-3.5" />新增分類</button>
      </div>
      {cats.map((c, ci) => (
        <div key={ci} className="bg-slate-50 rounded-xl p-4 relative border border-gray-100 space-y-3">
          <button type="button" onClick={() => removeCat(ci)} className="absolute top-3 right-3 text-gray-300 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
          <div className="grid sm:grid-cols-2 gap-3 pr-6">
            <div>
              <label className="text-[11px] text-gray-500 mb-1 block">{labelOf('icon')}</label>
              <ScalarField fieldKey="icon" value={c.icon} onChange={v => updateCat(ci, 'icon', v)} />
            </div>
            <div>
              <label className="text-[11px] text-gray-500 mb-1 block">{labelOf('name')}</label>
              <ScalarField fieldKey="name" value={c.name} onChange={v => updateCat(ci, 'name', v)} />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] text-gray-500 mb-1 block">{labelOf('desc')}</label>
              <ScalarField fieldKey="desc" value={c.desc} onChange={v => updateCat(ci, 'desc', v)} />
            </div>
          </div>
          {/* tiers */}
          <div className="space-y-2 border-t border-gray-200 pt-3">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold text-gray-500">方案級距（{(c.tiers || []).length}）</label>
              <button type="button" onClick={() => addTier(ci)} className="flex items-center gap-1 text-[11px] text-emerald-600 hover:text-emerald-700 font-medium"><Plus className="w-3 h-3" />新增級距</button>
            </div>
            {(c.tiers || []).map((t: any, ti: number) => (
              <div key={ti} className="bg-white rounded-lg p-3 relative border border-gray-100">
                <button type="button" onClick={() => removeTier(ci, ti)} className="absolute top-2 right-2 text-gray-300 hover:text-red-500 transition-colors"><Trash2 className="w-3.5 h-3.5" /></button>
                <div className="grid sm:grid-cols-3 gap-2 pr-5">
                  <div>
                    <label className="text-[11px] text-gray-400 mb-1 block">{labelOf('t')}</label>
                    <ScalarField fieldKey="t" value={t.t} onChange={v => updateTier(ci, ti, 't', v)} />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="text-[11px] text-gray-400 mb-1 block">{labelOf('p')}</label>
                    <ScalarField fieldKey="p" value={t.p} onChange={v => updateTier(ci, ti, 'p', v)} />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="text-[11px] text-gray-400 mb-1 block">{labelOf('d')}</label>
                    <ScalarField fieldKey="d" value={t.d} onChange={v => updateTier(ci, ti, 'd', v)} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="flex justify-end pt-2">
        <button type="button" onClick={() => onSave('pricing', form)}
          className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm hover:bg-[#1E3A8A] transition-colors">
          <Save className="w-4 h-4" /> 儲存
        </button>
      </div>
    </div>
  );
}

export default function WorksContentTab({ api }: { api: (path: string, opts?: RequestInit) => Promise<Response> }) {
  const { showToast } = useToast();
  const [data, setData] = useState<Record<string, any>>({});

  const load = useCallback(async () => {
    const res = await api('/api/content/works');
    if (res.ok) setData(await res.json());
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const saveSection = async (key: SectionKey, value: any) => {
    const res = await api(`/api/admin/content/works/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ content: value }),
    });
    if (res.ok) {
      setData(p => ({ ...p, [key]: value }));
      showToast('已儲存', 'success');
    } else showToast('儲存失敗', 'error');
  };

  const merged = (key: SectionKey) => ({ ...(WORKS_DEFAULTS[key] as any), ...(data[key] || {}) });

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="font-bold text-lg">作品展示頁管理</h2>
          <p className="text-sm text-gray-400">修改 /works 頁的 Hero、作品卡片、服務報價與 CTA</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-slate-700 transition-colors">
          <RefreshCw className="w-3.5 h-3.5" /> 重新載入
        </button>
      </div>

      <GenericSectionEditor title="Hero 主視覺" sectionKey="hero" data={merged('hero')} onSave={saveSection} />
      <GenericSectionEditor title="AI 商業廣告（卡片）" sectionKey="ads" data={merged('ads')} onSave={saveSection} />
      <GenericSectionEditor title="AI 音樂 MV（卡片）" sectionKey="mvs" data={merged('mvs')} onSave={saveSection} />
      <GenericSectionEditor title="虛擬人物（卡片）" sectionKey="virtual" data={merged('virtual')} onSave={saveSection} />
      <PricingEditor data={merged('pricing')} onSave={saveSection} />
      <GenericSectionEditor title="底部 CTA" sectionKey="cta" data={merged('cta')} onSave={saveSection} />
    </motion.div>
  );
}
