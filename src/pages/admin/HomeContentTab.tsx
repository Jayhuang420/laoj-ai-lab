import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Save, RefreshCw } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { DEFAULTS } from '../../content/homeDefaults';
import {
  inputCls, ImageField, ObjectListEditor, SelectField, StringListEditor, isStringList, templateFor,
} from './ListEditor';

type SectionKey = keyof typeof DEFAULTS;

/* 欄位中文標籤（找不到就用 key 本身） */
const LABELS: Record<string, string> = {
  label: '小標籤', sectionTitle: '區塊標題', sectionSubtitle: '區塊副標題', subtitle: '副標題',
  title: '標題', titleHighlight: '標題亮點字', badgeText: '標章文字', photoBadge: '照片標章（留空即不顯示）',
  trustBadges: '信任標章', ctaText: '主按鈕文字', ctaSecondary: '次按鈕文字',
  buttonText: '按鈕文字', linkText: '連結文字', boxTitle: '方塊標題（沒有封面圖時才顯示）', boxSubtitle: '方塊副標（沒有封面圖時才顯示）',
  privacyText: '隱私說明', painsTitle: '痛點欄標題', fitTitle: '適合欄標題', pains: '痛點清單', fits: '適合清單',
  features: '課程內容清單', bullets: '指南重點清單', items: '項目', steps: '步驟',
  priceLabel: '價格標籤', price: '價格', priceOriginal: '原價文字', priceNote: '價格備註', note: '備註',
  featuredId: '精選 YouTube 影片 ID', featuredTitle: '精選影片標題', highlight: '亮點字（如「免費」）',
  name: '名稱', tag: '標籤', desc: '描述', description: '描述', metric: '數據', metricLabel: '數據說明',
  url: '連結 URL', accent: '卡片色系', avatar: '頭像', handle: '帳號', niche: '利基', stat: '數據', result: '成果',
  img: '圖片', amount: '金額', cover: '封面圖', icon: '圖示', id: '影片 ID 或網址（貼整條也行，系統自動擷取）',
  number: '數字', suffix: '後綴（%、天、萬+ 等）', sub: '副說明', q: '問題', a: '答案',
  videosLabel: '熱門影片區・標題', videosTag: '熱門影片區・小字', mvsLabel: '熱門 MV 區・標題', mvsTag: '熱門 MV 區・小字',
  streamsLabel: '串流區・標題', streamsTag: '串流區・小字', hotVideos: '熱門影片（卡片）', hotMVs: '熱門 MV（卡片）',
  streams: '串流平台（卡片）', views: '觀看數（如 5.2萬）',
};
const LONG = new Set(['subtitle', 'sectionSubtitle', 'description', 'desc', 'result', 'a', 'note', 'title', 'privacyText']);

/* 依區塊覆寫的欄位標籤：同一個欄位名（如 items / tag）在不同區塊代表不同東西 */
const SECTION_LABELS: Record<string, Record<string, string>> = {
  works: {
    label: '上方小標籤（英文副標，如 ORIGINAL WORKS）',
    sectionTitle: '區塊大標題',
    sectionSubtitle: '區塊副標說明',
    featuredId: '主打影片・YouTube 影片 ID',
    featuredTitle: '主打影片・標題文字',
    items: 'MV 影片卡片',
    id: '影片 ID 或網址（貼整條也行，系統自動擷取）',
    title: '影片標題（含書名號，如《夢蝶》）',
    tag: '曲風標籤（如 古典戲腔）',
  },
  channels: {
    label: '上方小標籤（如 真實戰績）',
    sectionTitle: '區塊大標題',
    sectionSubtitle: '區塊副標說明',
    items: '頻道卡片',
    name: '頻道名稱',
    tag: '頻道定位標籤',
    desc: '頻道介紹文字',
    metric: '亮點數據（如 30 天、NT$2萬+）',
    metricLabel: '數據說明（如 開通營利）',
    url: '頻道網址（YouTube 連結）',
    avatar: '頻道頭像',
  },
  students: { items: '學員卡片' },
  revenueProof: {
    items: '收益卡片（一個頻道一張）',
    img: '主要截圖（橫式，例如近 28 天收益圖）',
    img2: '第二張截圖（直式，例如每月收益；留空不顯示）',
    tag: '頻道定位標籤',
    title: '頻道名稱',
    amount: '金額（如 US$3,116）',
    amountNote: '金額說明（如 近 28 天收益，約 NT$10.3 萬）',
    desc: '補充說明（留空不顯示）',
  },
  guarantee: { items: '保證項目' },
  brandCourse: {
    label: '左上標章（如 COMING SOON）',
    sectionTitle: '課程名稱',
    sectionSubtitle: '課程說明',
    statusText: '準備狀態說明（開課後可以改成開課日期）',
    buttonText: '主按鈕文字',
    url: '主按鈕連結（預設是 Portaly 的免費指南）',
    secondaryText: '次按鈕文字（留空不顯示）',
    secondaryUrl: '次按鈕連結',
    cover: '主視覺・桌機版（寬版，人物在右半邊、左半留空放字）',
    coverMobile: '主視覺・手機版（5:4）',
  },
  faq: { items: '問答' },
  stats: { items: '數據卡片' },
  eventBanner: {
    display: '顯示狀態',
    badgeText: '左上紅色標章（如 線上直播｜售票中）',
    dateText: '日期時間文字',
    kicker: '大標題上方小字',
    title: '大標題',
    highlight: '亮色條文字（大標題下方）',
    subtitle: '說明文字',
    items: '戰績數據（顯示前 3 筆）',
    metric: '數字（如 432 萬）',
    metricLabel: '數字說明',
    originalPrice: '原價（數字；填 0 不顯示原價）',
    tiers: '票價階段（到了起算日自動換成那一階段的票價）',
    name: '票種名稱（如 超早鳥）',
    price: '票價（數字）',
    from: '起算日（格式 2026-12-19）',
    note: '加碼贈品說明（留空不顯示）',
    buttonText: '報名按鈕文字',
    url: '報名連結',
    cover: '主視覺・桌機版（16:9，人物在右半邊、左半留空放字）',
    coverMobile: '主視覺・手機版（5:4，人物置中）',
    hostName: '主講人（只在桌機顯示）',
    hostNote: '主講人說明',
    avatar: '主講人頭像',
    eventName: '活動全名（給搜尋引擎看）',
    startsAt: '活動開始時間（格式 2027-01-16T20:00:00+08:00）',
    endsAt: '活動結束時間（過了這個時間，整塊自動隱藏）',
  },
};
const labelOf = (k: string, section?: string) =>
  (section && SECTION_LABELS[section]?.[k]) || LABELS[k] || k;

/* 有固定選項的欄位改用下拉選單（前台只認這些值） */
const FIELD_OPTIONS: Record<string, { value: string; label: string }[]> = {
  accent: [{ value: 'violet', label: '紫色系' }, { value: 'fuchsia', label: '桃紅色系' }],
  icon: [{ value: 'Target', label: '目標（Target）' }, { value: 'Cpu', label: '晶片（Cpu）' }, { value: 'TrendingUp', label: '成長曲線（TrendingUp）' }],
  display: [{ value: 'on', label: '顯示（活動結束後會自動隱藏）' }, { value: 'off', label: '隱藏' }],
};
/* 圖片欄位：可貼路徑也可直接上傳 */
const IMAGE_KEYS = new Set(['avatar', 'img', 'img2', 'cover', 'coverMobile']);
/* 前台沒有用到的欄位，不顯示在後台 */
const HIDDEN: Record<string, Set<string>> = { hero: new Set(['photoBadge']) };

/* 單一純量欄位（字串→input/textarea；數字→number） */
function ScalarField({ fieldKey, value, onChange }: { fieldKey: string; value: any; onChange: (v: any) => void }) {
  if (FIELD_OPTIONS[fieldKey]) return <SelectField value={value ?? ''} options={FIELD_OPTIONS[fieldKey]} onChange={onChange} />;
  if (IMAGE_KEYS.has(fieldKey)) return <ImageField value={value ?? ''} onChange={onChange} />;
  if (typeof value === 'number') {
    return <input type="number" value={value} onChange={e => onChange(Number(e.target.value))} className={inputCls} />;
  }
  return LONG.has(fieldKey)
    ? <textarea value={value || ''} onChange={e => onChange(e.target.value)} rows={2} className={`${inputCls} resize-y`} />
    : <input value={value || ''} onChange={e => onChange(e.target.value)} className={inputCls} />;
}

/* 通用區塊編輯器：依資料結構渲染欄位；清單的新項目格式一律以預設值為準 */
function GenericSectionEditor({ title, sectionKey, defaults, data, onSave }: {
  title: string; sectionKey: SectionKey; defaults: any; data: any; onSave: (k: SectionKey, v: any) => void | Promise<void>;
}) {
  const [form, setForm] = useState<any>(data);
  useEffect(() => { setForm(data); }, [data]);
  const setKey = (k: string, v: any) => setForm((p: any) => ({ ...p, [k]: v }));
  const hidden = HIDDEN[sectionKey];

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
      <h3 className="font-bold text-sm">{title}</h3>
      {Object.keys(form || {}).filter(k => !hidden?.has(k)).map(k => {
        const v = form[k];
        const d = defaults?.[k];
        // 信任標章在資料庫是逗號字串，後台用清單編輯（存回時再串成字串）
        if (k === 'trustBadges') {
          const list = String(v || '').split(',').map(s => s.trim()).filter(Boolean);
          return <StringListEditor key={k} label={labelOf(k, sectionKey)} list={list}
            hint="每一筆是一個標章；不能使用半形逗號「,」" onChange={l => setKey(k, l.map(s => s.replace(/,/g, '，')).join(','))} />;
        }
        if (Array.isArray(v)) {
          return isStringList(d, v)
            ? <StringListEditor key={k} label={labelOf(k, sectionKey)} list={v} onChange={l => setKey(k, l)} />
            : <ObjectListEditor key={k} label={labelOf(k, sectionKey)} list={v} onChange={l => setKey(k, l)}
                template={templateFor(d, v)}
                isWide={fk => LONG.has(fk)}
                itemTitle={it => it?.name || it?.title || it?.q || it?.metricLabel || ''}
                renderField={(fk, fv, set) => (
                  <>
                    <label className="text-[11px] text-gray-500 mb-1 block">{labelOf(fk, sectionKey)}</label>
                    <ScalarField fieldKey={fk} value={fv ?? (typeof templateFor(d, v)?.[fk] === 'number' ? 0 : '')} onChange={set} />
                  </>
                )} />;
        }
        return (
          <div key={k}>
            <label className="text-xs font-semibold text-gray-500 mb-1 block">{labelOf(k, sectionKey)}</label>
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

/* 區塊順序（對齊首頁實際排列） */
const SECTIONS: { key: SectionKey; title: string }[] = [
  { key: 'hero', title: 'Hero 主視覺' },
  { key: 'eventBanner', title: '活動 Banner（主視覺下方：直播、講座售票；鈴聲工具的活動卡、賓果工具的報名區也讀這一份）' },
  { key: 'painPoints', title: '痛點 / 適合誰' },
  { key: 'works', title: '代表作品（MV 牆）' },
  { key: 'vxyaWorks', title: '實戰作品（熱門影片 / MV / 串流）' },
  { key: 'channels', title: '真實戰績頻道' },
  { key: 'students', title: '學員實證' },
  { key: 'howItWorks', title: '三步驟系統' },
  { key: 'revenueProof', title: '真實收益實證' },
  { key: 'brandCourse', title: '品牌課預告（Coming Soon）' },
  { key: 'guarantee', title: '安心保證 / 風險逆轉' },
  { key: 'leadMagnet', title: '免費指南領取' },
  { key: 'faq', title: '常見問題 FAQ' },
  { key: 'stats', title: '數據統計' },
  { key: 'ctaBanner', title: '底部 CTA Banner' },
  { key: 'stickyBar', title: '浮動 CTA 浮窗' },
];

export default function HomeContentTab({ api }: { api: (path: string, opts?: RequestInit) => Promise<Response> }) {
  const { showToast } = useToast();
  const [data, setData] = useState<Record<string, any>>({});

  const load = useCallback(async () => {
    const res = await api('/api/content/home');
    if (res.ok) setData(await res.json());
  }, [api]);

  useEffect(() => { load(); }, [load]);

  const saveSection = async (key: SectionKey, value: any) => {
    const res = await api(`/api/admin/content/home/${key}`, {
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
          <h2 className="font-bold text-lg">首頁內容管理</h2>
          <p className="text-sm text-gray-400">每個清單都能新增、刪除、用 ↑↓ 調整順序；清單刪光，前台那一塊會自動隱藏。改完按該區塊的「儲存」才會生效</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-slate-700 transition-colors">
          <RefreshCw className="w-3.5 h-3.5" /> 重新載入
        </button>
      </div>

      {SECTIONS.map(s => (
        <GenericSectionEditor key={s.key} title={s.title} sectionKey={s.key} defaults={DEFAULTS[s.key]}
          data={{ ...(DEFAULTS[s.key] as any), ...(data[s.key] || {}) }} onSave={saveSection} />
      ))}
    </motion.div>
  );
}
