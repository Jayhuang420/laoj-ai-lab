import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Save, RefreshCw } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { WORKS_DEFAULTS } from '../../content/worksDefaults';
import {
  inputCls, AddButton, ImageField, ItemToolbar, ObjectListEditor, SelectField, StringListEditor, isStringList, moveItem, templateFor,
} from './ListEditor';

type SectionKey = keyof typeof WORKS_DEFAULTS;

/* 欄位中文標籤 */
const LABELS: Record<string, string> = {
  display: '顯示狀態', badge: '上方膠囊小標籤', title: '主標題', subtitle: '副標說明',
  primaryCtaText: '主按鈕文字', primaryCtaUrl: '主按鈕連結（填 #pricing 會跳到報價區）', secondaryCtaText: '次按鈕文字（固定連到合作洽談）',
  label: '上方小標', points: '網站特色', siteUrl: '官網網址（主按鈕、截圖都連到這裡）', secondaryText: '次按鈕文字（留空不顯示）', secondaryUrl: '次按鈕連結',
  cover: '官網截圖・電腦版（16:10）', coverMobile: '官網截圖・手機版（直式）', views: '觀看數（如 50 萬+，留空不顯示）',
  sectionTitle: '區塊標題', sectionTag: '區塊小字', channelUrl: '「看更多作品」頻道網址',
  items: '卡片', cat: '分類標籤', id: '影片 ID 或網址（貼整條也行，自動擷取）',
  mode: '顯示模式', url: '連結（留空＝用影片 ID 連到 YouTube）',
  eyebrow: '上方小標', sectionSubtitle: '區塊副標', offerText: '首批優惠文字（前後綴自動加）',
  noteCalc: '「報價怎麼算」說明', noteAddons: '「加值服務」說明', buttonText: '按鈕文字',
  name: '分類名稱', desc: '分類描述', icon: '圖示',
  t: '方案名稱', d: '方案內容', p: '價格（如 6,000 起）',
};
const LONG = new Set(['subtitle', 'sectionSubtitle', 'desc', 'noteCalc', 'noteAddons', 'offerText', 'd']);
const labelOf = (k: string) => LABELS[k] || k;

/* 有固定選項的欄位（前台只認這些值） */
const FIELD_OPTIONS: Record<string, { value: string; label: string }[]> = {
  display: [
    { value: 'on', label: '顯示' },
    { value: 'off', label: '隱藏（內容會保留）' },
  ],
  mode: [
    { value: '', label: '一般（16:9 橫式）' },
    { value: 'short', label: '直式影片・裁中段滿版' },
    { value: 'blur', label: '直式影片・完整置中＋模糊底' },
  ],
  icon: [
    { value: 'Film', label: '影片（Film）' },
    { value: 'Music', label: '音樂（Music）' },
    { value: 'Sparkles', label: '星光（Sparkles）' },
    { value: 'Clock', label: '時鐘（Clock）' },
  ],
};

/* 圖片欄位：可貼路徑也可直接上傳 */
const IMAGE_KEYS = new Set(['cover', 'coverMobile']);

/* 純量欄位 */
function ScalarField({ fieldKey, value, onChange }: { fieldKey: string; value: any; onChange: (v: any) => void }) {
  if (FIELD_OPTIONS[fieldKey]) return <SelectField value={value ?? ''} options={FIELD_OPTIONS[fieldKey]} onChange={onChange} />;
  if (IMAGE_KEYS.has(fieldKey)) return <ImageField value={value ?? ''} onChange={onChange} />;
  return LONG.has(fieldKey)
    ? <textarea value={value || ''} onChange={e => onChange(e.target.value)} rows={2} className={`${inputCls} resize-y`} />
    : <input value={value || ''} onChange={e => onChange(e.target.value)} className={inputCls} />;
}

/* 通用區塊編輯器（Hero / 唯夏官網 / MV / 廣告 / 虛擬人物 / CTA）*/
function GenericSectionEditor({ title, sectionKey, data, onSave }: {
  title: string; sectionKey: SectionKey; data: any; onSave: (k: SectionKey, v: any) => void;
}) {
  const [form, setForm] = useState<any>(data);
  useEffect(() => { setForm(data); }, [data]);
  const setKey = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));
  const defaults: any = WORKS_DEFAULTS[sectionKey];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
      <h3 className="font-bold text-sm">{title}</h3>
      {Object.keys(form || {}).map(k => {
        const v = form[k];
        if (Array.isArray(v) && isStringList(defaults?.[k], v)) {
          return <StringListEditor key={k} label={labelOf(k)} list={v} onChange={l => setKey(k, l)} />;
        }
        if (Array.isArray(v)) {
          return <ObjectListEditor key={k} label={labelOf(k)} list={v} onChange={l => setKey(k, l)}
            template={templateFor(defaults?.[k], v)} addLabel="新增卡片"
            itemTitle={it => it?.title || ''}
            renderField={(fk, fv, set) => (
              <>
                <label className="text-[11px] text-gray-500 mb-1 block">{labelOf(fk)}</label>
                <ScalarField fieldKey={fk} value={fv} onChange={set} />
              </>
            )} />;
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

/* 報價編輯器（巢狀：分類 → 級距），分類與級距都能新增、刪除、上下移 */
function PricingEditor({ data, onSave }: { data: any; onSave: (k: SectionKey, v: any) => void }) {
  const [form, setForm] = useState<any>(data);
  useEffect(() => { setForm(data); }, [data]);
  const set = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));
  const cats: any[] = form.categories || [];
  const setCats = (c: any[]) => set('categories', c);

  const TEXT_FIELDS = ['eyebrow', 'sectionTitle', 'sectionSubtitle', 'offerText', 'noteCalc', 'noteAddons'];

  const updateCat = (ci: number, k: string, v: any) => { const n = [...cats]; n[ci] = { ...n[ci], [k]: v }; setCats(n); };
  const addCat = () => setCats([...cats, { icon: 'Film', name: '', desc: '', tiers: [{ t: '', d: '', p: '' }] }]);
  const setTiers = (ci: number, tiers: any[]) => { const n = [...cats]; n[ci] = { ...n[ci], tiers }; setCats(n); };
  const updateTier = (ci: number, ti: number, k: string, v: any) => {
    const tiers = [...(cats[ci].tiers || [])]; tiers[ti] = { ...tiers[ti], [k]: v }; setTiers(ci, tiers);
  };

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
        <AddButton onClick={addCat} label="新增分類" />
      </div>
      {cats.length === 0 && (
        <p className="text-xs text-gray-400 text-center py-3 border border-dashed border-gray-200 rounded-xl">目前沒有報價分類（前台不顯示價格卡片），按右上角「新增分類」加回來</p>
      )}
      {cats.map((c, ci) => (
        <div key={ci} className="bg-slate-50 rounded-xl p-4 border border-gray-100 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-slate-600 truncate">{c.name || `第 ${ci + 1} 個分類`}</span>
            <ItemToolbar index={ci} count={cats.length} onMove={to => setCats(moveItem(cats, ci, to))}
              onRemove={() => setCats(cats.filter((_, i) => i !== ci))} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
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
              <AddButton onClick={() => setTiers(ci, [...(c.tiers || []), { t: '', d: '', p: '' }])} label="新增級距" />
            </div>
            {(c.tiers || []).map((t: any, ti: number) => (
              <div key={ti} className="bg-white rounded-lg p-3 border border-gray-100 space-y-2">
                <div className="flex justify-end">
                  <ItemToolbar index={ti} count={(c.tiers || []).length}
                    onMove={to => setTiers(ci, moveItem(c.tiers || [], ti, to))}
                    onRemove={() => setTiers(ci, (c.tiers || []).filter((_: any, i: number) => i !== ti))} />
                </div>
                <div className="grid sm:grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-gray-400 mb-1 block">{labelOf('t')}</label>
                    <ScalarField fieldKey="t" value={t.t} onChange={v => updateTier(ci, ti, 't', v)} />
                  </div>
                  <div className="sm:col-span-2">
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
          <p className="text-sm text-gray-400">每個清單都能新增、刪除、用 ↑↓ 調整順序；卡片刪光，前台那一塊會自動隱藏。改完按該區塊的「儲存」才會生效</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-slate-700 transition-colors">
          <RefreshCw className="w-3.5 h-3.5" /> 重新載入
        </button>
      </div>

      <GenericSectionEditor title="Hero 主視覺" sectionKey="hero" data={merged('hero')} onSave={saveSection} />
      <GenericSectionEditor title="唯夏官網（深色大卡片）" sectionKey="site" data={merged('site')} onSave={saveSection} />
      <GenericSectionEditor title="音樂 MV（卡片）" sectionKey="mvs" data={merged('mvs')} onSave={saveSection} />
      <GenericSectionEditor title="AI 商業廣告（卡片）" sectionKey="ads" data={merged('ads')} onSave={saveSection} />
      <GenericSectionEditor title="虛擬人物（卡片）" sectionKey="virtual" data={merged('virtual')} onSave={saveSection} />
      <PricingEditor data={merged('pricing')} onSave={saveSection} />
      <GenericSectionEditor title="底部 CTA" sectionKey="cta" data={merged('cta')} onSave={saveSection} />
    </motion.div>
  );
}
