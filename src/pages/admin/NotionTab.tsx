import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, ExternalLink, FileText, Mail, RefreshCw, UploadCloud } from 'lucide-react';
import { useToast } from '../../context/ToastContext';

type Api = (path: string, opts?: RequestInit) => Promise<Response>;

interface NotionStatus {
  enabled: boolean;
  bot: { name: string; workspace: string } | null;
  botError?: string;
  databases: { key: string; label: string; ok: boolean; title?: string; url?: string; error?: string }[];
  subscribers: { local: number; notion?: number; sources?: Record<string, number>; missingInNotion?: number; siteNotLocal?: number; error?: string };
  inquiries: { local: number; unsynced: number };
}
interface NotionPage { id: string; title: string; url: string; icon: string; last_edited_time: string; in_database: boolean; }

async function errOf(res: Response, fallback: string): Promise<string> {
  const d = await res.json().catch(() => null);
  return d?.error || fallback;
}

export default function NotionTab({ api }: { api: Api }) {
  const { showToast } = useToast();
  const [status, setStatus] = useState<NotionStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [pages, setPages] = useState<NotionPage[]>([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [q, setQ] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState('');

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    const res = await api('/api/admin/notion/status');
    if (res.ok) setStatus(await res.json());
    else showToast(await errOf(res, '讀取 Notion 狀態失敗'), 'error');
    setLoadingStatus(false);
  }, [api, showToast]);

  const searchPages = useCallback(async (query: string) => {
    setLoadingPages(true);
    const res = await api(`/api/admin/notion/pages${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    if (res.ok) setPages(await res.json());
    else showToast(await errOf(res, '讀取 Notion 頁面失敗'), 'error');
    setLoadingPages(false);
  }, [api, showToast]);

  useEffect(() => { loadStatus(); }, [loadStatus]);
  useEffect(() => { if (status?.enabled) searchPages(''); }, [status?.enabled, searchPages]);

  const sync = async (kind: 'subscribers' | 'inquiries') => {
    const label = kind === 'subscribers' ? '訂閱者' : '合作諮詢';
    if (!confirm(`要把官網有、Notion 還沒有的${label}補寫進 Notion 嗎？`)) return;
    setBusy(`sync-${kind}`);
    const res = await api(`/api/admin/notion/sync/${kind}`, { method: 'POST', body: '{}' });
    setBusy('');
    if (!res.ok) { showToast(await errOf(res, '同步失敗'), 'error'); return; }
    const d = await res.json();
    showToast(`${label}補同步完成：新增 ${d.created} 筆${d.failed ? `，失敗 ${d.failed} 筆` : ''}`, d.failed ? 'error' : 'success');
    loadStatus();
  };

  const doImport = async (page: string, target: 'newsletter' | 'blog') => {
    setBusy(`${target}-${page}`);
    const res = await api('/api/admin/notion/import', { method: 'POST', body: JSON.stringify({ page, target }) });
    setBusy('');
    if (!res.ok) { showToast(await errOf(res, '匯入失敗'), 'error'); return; }
    const d = await res.json();
    showToast(target === 'newsletter'
      ? `已匯入成信件草稿「${d.title}」，到「會員信件」分頁編輯與審核`
      : `已匯入成網誌草稿「${d.title}」，到「部落格」分頁編輯後發布`, 'success');
  };

  const ImportButtons = ({ page }: { page: string }) => (
    <div className="flex gap-1.5 shrink-0">
      <button disabled={!!busy} onClick={() => doImport(page, 'newsletter')}
        className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50">
        <Mail className="w-3.5 h-3.5" /> {busy === `newsletter-${page}` ? '匯入中…' : '成信件草稿'}
      </button>
      <button disabled={!!busy} onClick={() => doImport(page, 'blog')}
        className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50">
        <FileText className="w-3.5 h-3.5" /> {busy === `blog-${page}` ? '匯入中…' : '成網誌草稿'}
      </button>
    </div>
  );

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6">
      {/* 連線狀態 */}
      <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm">Notion 連線狀態</h3>
          <button onClick={loadStatus} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-slate-700"><RefreshCw className="w-3.5 h-3.5" /> 重新檢查</button>
        </div>
        {loadingStatus && <p className="text-xs text-gray-400">檢查中…（要讀整個名單，約幾秒）</p>}
        {!loadingStatus && status && !status.enabled && (
          <p className="text-sm text-red-500 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4" /> 伺服器沒有設定 Notion（NOTION_TOKEN、NOTION_DB_ID），連動功能停用中。</p>
        )}
        {!loadingStatus && status?.enabled && (
          <>
            <p className="text-sm flex items-center gap-1.5 text-emerald-600">
              <CheckCircle2 className="w-4 h-4" /> 已連線{status.bot ? `：整合「${status.bot.name}」${status.bot.workspace ? `（${status.bot.workspace}）` : ''}` : ''}
            </p>
            {status.botError && <p className="text-xs text-red-500">整合資訊讀取失敗：{status.botError}</p>}
            <div className="grid sm:grid-cols-3 gap-3">
              {status.databases.map(d => (
                <div key={d.key} className={`rounded-xl border p-4 ${d.ok ? 'border-gray-100' : 'border-red-100 bg-red-50/40'}`}>
                  <p className="text-xs text-gray-400">{d.label}</p>
                  <p className="text-sm font-medium mt-1 flex items-center gap-1.5">
                    {d.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-red-500" />}
                    {d.ok ? (d.title || '可讀寫') : '讀不到'}
                  </p>
                  {d.ok && d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-[11px] text-blue-600 inline-flex items-center gap-1 mt-1">在 Notion 開啟 <ExternalLink className="w-3 h-3" /></a>}
                  {!d.ok && d.error && <p className="text-[11px] text-red-500 mt-1 break-all">{d.error}</p>}
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* 同步狀況 */}
      {status?.enabled && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
            <h3 className="font-bold text-sm">訂閱者 → Notion「免費領取名單」</h3>
            {status.subscribers.error
              ? <p className="text-xs text-red-500 break-all">比對失敗：{status.subscribers.error}</p>
              : <ul className="text-sm text-gray-600 space-y-1">
                  <li>官網訂閱者：<b>{status.subscribers.local}</b> 位</li>
                  <li>Notion 名單：<b>{status.subscribers.notion ?? '—'}</b> 筆
                    {status.subscribers.sources && (
                      <span className="text-xs text-gray-400">（{Object.entries(status.subscribers.sources).map(([k, v]) => `${k} ${v}`).join('、')}）</span>
                    )}
                  </li>
                  <li>官網有、Notion 沒有：<b className={status.subscribers.missingInNotion ? 'text-amber-600' : ''}>{status.subscribers.missingInNotion ?? '—'}</b> 位</li>
                  <li className="text-xs text-gray-400">官網名單已經沒有（退訂或在後台刪除）、Notion 還沒標「退訂」的官網名單：{status.subscribers.siteNotLocal ?? '—'} 筆，只顯示不處理，需要的話到 Notion 手動改狀態</li>
                </ul>}
            <button onClick={() => sync('subscribers')} disabled={!!busy || !status.subscribers.missingInNotion}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm bg-slate-900 text-white disabled:opacity-40">
              <UploadCloud className="w-4 h-4" /> {busy === 'sync-subscribers' ? '同步中…' : `補同步 ${status.subscribers.missingInNotion || 0} 位到 Notion`}
            </button>
          </div>
          <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-3">
            <h3 className="font-bold text-sm">合作諮詢 → Notion</h3>
            <ul className="text-sm text-gray-600 space-y-1">
              <li>官網諮詢：<b>{status.inquiries.local}</b> 筆</li>
              <li>還沒寫進 Notion：<b className={status.inquiries.unsynced ? 'text-amber-600' : ''}>{status.inquiries.unsynced}</b> 筆</li>
            </ul>
            <button onClick={() => sync('inquiries')} disabled={!!busy || !status.inquiries.unsynced}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm bg-slate-900 text-white disabled:opacity-40">
              <UploadCloud className="w-4 h-4" /> {busy === 'sync-inquiries' ? '同步中…' : `補同步 ${status.inquiries.unsynced} 筆到 Notion`}
            </button>
          </div>
        </div>
      )}

      {/* 匯入 */}
      {status?.enabled && (
        <div className="bg-white rounded-2xl border border-gray-100 p-6 space-y-4">
          <div>
            <h3 className="font-bold text-sm">從 Notion 匯入</h3>
            <p className="text-xs text-gray-400 mt-1">把信或文章寫在 Notion 頁面的本文，匯入後只會建成「草稿」：信件要到「會員信件」審核才寄，網誌要到「部落格」自己發布。圖片會自動存到官網。</p>
            <p className="text-xs text-gray-400 mt-1">建議在 Notion 開一個「官網信件與文章」頁面，右上角 ⋯ → 連線（Connections）加入整合「{status.bot?.name || '官網的整合'}」，之後在它底下開子頁面寫，就會出現在下面的清單。名單類資料（有 Email／電話欄位）不會列出來。</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input value={url} onChange={e => setUrl(e.target.value)} placeholder="貼上 Notion 頁面網址"
              className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-400" />
            {url.trim() && <ImportButtons page={url.trim()} />}
          </div>
          <div className="flex gap-2">
            <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') searchPages(q); }}
              placeholder="搜尋頁面標題（按 Enter）"
              className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-400" />
            <button onClick={() => searchPages(q)} className="px-3 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50">搜尋</button>
          </div>
          <div className="border border-gray-100 rounded-xl divide-y divide-gray-50 max-h-[420px] overflow-y-auto">
            {loadingPages && <p className="text-center text-xs text-gray-400 py-6">讀取中…</p>}
            {!loadingPages && pages.length === 0 && <p className="text-center text-xs text-gray-400 py-6">沒有讀得到的頁面</p>}
            {!loadingPages && pages.map(p => (
              <div key={p.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{p.icon} {p.title}</p>
                  <p className="text-[11px] text-gray-400">
                    最後編輯 {p.last_edited_time?.slice(0, 16).replace('T', ' ')}{p.in_database ? '・資料庫裡的頁面' : ''}
                    {p.url && <> ・<a href={p.url} target="_blank" rel="noopener noreferrer" className="text-blue-600">開啟</a></>}
                  </p>
                </div>
                <ImportButtons page={p.id} />
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
