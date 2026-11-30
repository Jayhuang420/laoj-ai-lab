import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Save, RefreshCw } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { FOOTER_DEFAULTS, normalizeFooterUrl, type FooterData } from '../../content/footerDefaults';
import { SOCIAL_OPTIONS, SocialIcon, detectPlatform } from '../../components/SocialIcon';
import { inputCls, ObjectListEditor, SelectField } from './ListEditor';

export type { FooterData };

const LINK_TEMPLATE = { label: '', url: '', icon: '' };

export default function FooterTab({ api }: { api: (path: string, opts?: RequestInit) => Promise<Response> }) {
  const { showToast } = useToast();
  const [form, setForm] = useState<FooterData>(FOOTER_DEFAULTS);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api('/api/content/footer');
      if (res.ok) {
        const json = await res.json();
        if (json.main) setForm({ ...FOOTER_DEFAULTS, ...json.main });
      }
    } catch { /* ignore */ }
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const res = await api('/api/admin/content/footer/main', {
        method: 'PUT',
        body: JSON.stringify({ content: form }),
      });
      if (res.ok) showToast('頁尾已儲存', 'success');
      else showToast('儲存失敗', 'error');
    } catch { showToast('儲存失敗', 'error'); }
    setSaving(false);
  };

  const FIELD_LABELS: Record<string, string> = { label: '名稱（滑鼠移上去會顯示）', url: '連結網址', icon: '顯示方式' };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="font-bold text-lg">頁尾管理</h2>
          <p className="text-sm text-gray-400">修改網站底部的品牌名稱、版權宣告與連結；社群連結會自動顯示成可點的圖示</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-slate-700 transition-colors">
          <RefreshCw className="w-3.5 h-3.5" /> 重新載入
        </button>
      </div>

      {/* Basic Fields */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
        <h3 className="font-bold text-sm">基本資訊</h3>

        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">品牌名稱</label>
          <input value={form.brandName} onChange={e => setForm(p => ({ ...p, brandName: e.target.value }))} className={inputCls} />
        </div>

        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">
            版權宣告 <span className="text-gray-400 font-normal">（{'{year}'} 會自動替換為當前年份）</span>
          </label>
          <input value={form.copyright} onChange={e => setForm(p => ({ ...p, copyright: e.target.value }))} className={inputCls} />
        </div>
      </div>

      {/* Links */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
        <div>
          <h3 className="font-bold text-sm">頁尾連結</h3>
          <p className="text-[11px] text-gray-400 mt-1">
            Instagram、Facebook、Threads、YouTube、TikTok、X、LINE、Email 會依網址自動變成圖示，順序就是前台的排列順序；
            站內頁面（如 /contact）顯示成文字。「隱私權政策」沒列的話前台會自動補在最後。
          </p>
        </div>
        <ObjectListEditor label="連結" list={form.links} addLabel="新增連結"
          onChange={l => setForm(p => ({ ...p, links: l }))}
          template={LINK_TEMPLATE}
          itemTitle={it => {
            const p = detectPlatform(normalizeFooterUrl(it?.url || ''), it?.icon);
            return `${it?.label || '（未命名）'}・${p ? `圖示：${SOCIAL_OPTIONS.find(o => o.value === p)?.label || p}` : '文字連結'}`;
          }}
          renderField={(k, v, set) => (
            <>
              <label className="text-[11px] text-gray-500 mb-1 block">{FIELD_LABELS[k] || k}</label>
              {k === 'icon'
                ? <SelectField value={v ?? ''} options={SOCIAL_OPTIONS} onChange={set} />
                : <input value={v ?? ''} onChange={e => set(e.target.value)} className={inputCls}
                    placeholder={k === 'url' ? 'https://… 或 /contact 或 mailto:…' : '例如：Instagram'} />}
            </>
          )} />

        {/* 預覽 */}
        <div className="border-t border-gray-100 pt-4">
          <p className="text-[11px] font-semibold text-gray-500 mb-2">前台預覽</p>
          <div className="flex flex-wrap items-center gap-2.5">
            {form.links.map((l, i) => {
              const p = detectPlatform(normalizeFooterUrl(l.url), l.icon);
              return p ? (
                <span key={i} title={l.label} className="w-10 h-10 rounded-full border border-gray-200 bg-white text-slate-600 flex items-center justify-center">
                  <SocialIcon platform={p} className="w-[18px] h-[18px]" />
                </span>
              ) : (
                <span key={i} className="text-sm font-medium text-gray-600 px-1">{l.label || '（未命名）'}</span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Save */}
      <div className="flex justify-end">
        <button onClick={save} disabled={saving}
          className="flex items-center gap-2 bg-slate-900 text-white px-6 py-2.5 rounded-xl text-sm font-medium hover:bg-[#1E3A8A] transition-colors disabled:opacity-60">
          <Save className="w-4 h-4" /> {saving ? '儲存中…' : '儲存頁尾'}
        </button>
      </div>
    </motion.div>
  );
}
