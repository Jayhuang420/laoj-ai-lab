import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Save, RefreshCw, Upload, ImageIcon } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { ABOUT_DEFAULTS } from '../../content/aboutDefaults';
import { inputCls, ObjectListEditor, StringListEditor } from './ListEditor';

type SectionKey = 'intro' | 'stats' | 'timeline';

function IntroEditor({ data, onSave, onImageUploaded }: { data: any; onSave: (v: any) => void; onImageUploaded: () => void }) {
  const [form, setForm] = useState(data);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { setForm(data); }, [data]);
  const set = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const token = sessionStorage.getItem('laoj_admin_token');
      const fd = new FormData();
      fd.append('image', file);
      const res = await fetch('/api/admin/upload/profile-image', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: fd,
      });
      if (res.ok) {
        const result = await res.json();
        setForm((p: any) => ({ ...p, profileImage: result.imageUrl }));
        onImageUploaded();
      } else {
        const err = await res.json().catch(() => ({ error: '上傳失敗' }));
        alert(err.error || '上傳失敗');
      }
    } catch {
      alert('上傳失敗，請檢查網路連線。');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
      <h3 className="font-bold text-sm">個人簡介</h3>

      {/* Profile Image Upload */}
      <div>
        <label className="text-xs font-semibold text-gray-500 mb-2 block">個人照片</label>
        <div className="flex items-center gap-5">
          <div className="w-24 h-24 rounded-2xl border-2 border-dashed border-gray-200 overflow-hidden flex items-center justify-center bg-slate-50 shrink-0">
            {form.profileImage ? (
              <img src={form.profileImage} alt="個人照片" className="w-full h-full object-cover" />
            ) : (
              <ImageIcon className="w-8 h-8 text-gray-300" />
            )}
          </div>
          <div className="space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) handleUpload(file);
                e.target.value = '';
              }}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-2 bg-slate-100 text-slate-700 px-4 py-2 rounded-xl text-sm hover:bg-slate-200 transition-colors disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              {uploading ? '上傳中...' : form.profileImage ? '更換照片' : '選擇照片'}
            </button>
            <p className="text-xs text-gray-400">支援 JPG, PNG, WebP, GIF（最大 5MB）</p>
          </div>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">名稱</label>
          <input value={form.name || ''} onChange={e => set('name', e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-500 mb-1 block">角色 / 職稱</label>
          <input value={form.role || ''} onChange={e => set('role', e.target.value)} className={inputCls} />
        </div>
      </div>
      <div>
        <label className="text-xs font-semibold text-gray-500 mb-1 block">主標題（用換行分行）</label>
        <textarea value={form.headline || ''} onChange={e => set('headline', e.target.value)} rows={2}
          className={`${inputCls} resize-y`} />
      </div>
      <StringListEditor label="自我介紹段落" list={Array.isArray(form.bio) ? form.bio : []} onChange={l => set('bio', l)}
        addLabel="新增段落"
        hint="第 1 段顯示在大標題下方（留空就不顯示）；第 2 段起是「我的故事」，空白段落會自動略過" />
      <div className="flex justify-end pt-2">
        <button onClick={() => onSave(form)}
          className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm hover:bg-[#1E3A8A] transition-colors">
          <Save className="w-4 h-4" /> 儲存
        </button>
      </div>
    </div>
  );
}

/* 欄位固定的清單區塊（關鍵數字、時間軸）：可新增、刪除、上下移 */
function ArrayEditor({ title, data, fields, onSave, hint }: {
  title: string; data: any;
  fields: { key: string; label: string; wide?: boolean }[];
  onSave: (v: any) => void;
  hint?: string;
}) {
  const [items, setItems] = useState<any[]>(data?.items || []);
  useEffect(() => { setItems(data?.items || []); }, [data]);
  const template = Object.fromEntries(fields.map(f => [f.key, '']));
  const wide = new Set(fields.filter(f => f.wide).map(f => f.key));
  const labelOf = (k: string) => fields.find(f => f.key === k)?.label || k;

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
      <div>
        <h3 className="font-bold text-sm">{title}</h3>
        {hint && <p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
      </div>
      <ObjectListEditor label="項目" list={items} onChange={setItems} template={template}
        isWide={k => wide.has(k)}
        itemTitle={it => it?.title || it?.label || it?.year || ''}
        renderField={(k, v, set) => (
          <>
            <label className="text-[11px] text-gray-500 mb-1 block">{labelOf(k)}</label>
            {wide.has(k)
              ? <textarea value={v || ''} onChange={e => set(e.target.value)} rows={2} className={`${inputCls} resize-y`} />
              : <input value={v ?? ''} onChange={e => set(e.target.value)} className={inputCls} />}
          </>
        )} />
      <div className="flex justify-end pt-2">
        <button onClick={() => onSave({ items })}
          className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl text-sm hover:bg-[#1E3A8A] transition-colors">
          <Save className="w-4 h-4" /> 儲存
        </button>
      </div>
    </div>
  );
}

export default function AboutContentTab({ api }: { api: (path: string, opts?: RequestInit) => Promise<Response> }) {
  const { showToast } = useToast();
  const [data, setData] = useState<Record<string, any>>({});

  const load = useCallback(async () => {
    const res = await api('/api/content/about');
    if (res.ok) setData(await res.json());
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const saveSection = async (key: SectionKey, value: any) => {
    const res = await api(`/api/admin/content/about/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ content: value }),
    });
    if (res.ok) {
      setData(p => ({ ...p, [key]: value }));
      showToast('已儲存', 'success');
    } else showToast('儲存失敗', 'error');
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="font-bold text-lg">關於頁內容管理</h2>
          <p className="text-sm text-gray-400">每個清單都能新增、刪除、用 ↑↓ 調整順序；清單刪光，前台那一塊會自動隱藏</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-slate-700 transition-colors">
          <RefreshCw className="w-3.5 h-3.5" /> 重新載入
        </button>
      </div>

      <IntroEditor data={{ ...ABOUT_DEFAULTS.intro, ...(data.intro || {}) }} onSave={v => saveSection('intro', v)} onImageUploaded={load} />

      <ArrayEditor title="關鍵數字（照片下方的數字列）" data={data.stats || ABOUT_DEFAULTS.stats}
        hint="建議 3 或 4 筆，前台欄數會自動調整"
        fields={[{ key: 'value', label: '數字（如 2、12 年）' }, { key: 'label', label: '說明文字' }]}
        onSave={v => saveSection('stats', v)} />

      <ArrayEditor title="時間軸（我走過的路）" data={data.timeline || ABOUT_DEFAULTS.timeline}
        fields={[{ key: 'year', label: '年份' }, { key: 'title', label: '標題' }, { key: 'description', label: '描述', wide: true }]}
        onSave={v => saveSection('timeline', v)} />
    </motion.div>
  );
}
