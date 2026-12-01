import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown, ArrowLeft, ArrowUp, BookOpen, CheckCircle2, Eye, FileText, Loader2, Mail,
  Plus, RefreshCw, RotateCcw, Save, Send, Trash2, X,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import RichTextEditor from '../../components/RichTextEditor';

type Api = (path: string, opts?: RequestInit) => Promise<Response>;

interface NewsletterListItem {
  id: number;
  subject: string;
  source: string;
  status: string;
  total: number;
  sent_ok: number;
  sent_fail: number;
  test_sent_to: string;
  test_sent_at: string | null;
  approved_at: string | null;
  sent_at: string | null;
  created_at: string;
  updated_at: string;
}
interface Newsletter extends NewsletterListItem {
  intro: string;
  body_html: string;
  post_ids: number[];
  notion_page_id: string;
  recipients: number;
  skipped: number;
}
interface PostLite { id: number; title: string; status: string; published_at: string | null; category: string; }
interface NotionPage { id: string; title: string; url: string; icon: string; last_edited_time: string; }
interface Meta { subscribers: number; defaultTestTo: string; canSend: boolean; }

const STATUS: Record<string, { label: string; cls: string }> = {
  draft: { label: '草稿', cls: 'bg-gray-100 text-gray-600' },
  pending_review: { label: '待審核', cls: 'bg-amber-50 text-amber-700' },
  sending: { label: '寄送中', cls: 'bg-blue-50 text-blue-700' },
  sent: { label: '已寄出', cls: 'bg-emerald-50 text-emerald-700' },
  interrupted: { label: '寄送中斷', cls: 'bg-red-50 text-red-600' },
};
const SOURCE: Record<string, string> = { manual: '自己寫', digest: '網誌彙整', notion: 'Notion 匯入' };

async function errOf(res: Response, fallback: string): Promise<string> {
  const d = await res.json().catch(() => null);
  return d?.error || fallback;
}

function StatusBadge({ status }: { status: string }) {
  const s = STATUS[status] || { label: status, cls: 'bg-gray-100 text-gray-600' };
  return <span className={`px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap ${s.cls}`}>{s.label}</span>;
}

/* ── 從 Notion 匯入（選頁面或貼網址）────────────────────────────────────────── */
function NotionPicker({ api, onImported, onClose }: { api: Api; onImported: (id: number) => void; onClose: () => void }) {
  const { showToast } = useToast();
  const [pages, setPages] = useState<NotionPage[]>([]);
  const [q, setQ] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState('');

  const search = useCallback(async (query: string) => {
    setLoading(true);
    const res = await api(`/api/admin/notion/pages${query ? `?q=${encodeURIComponent(query)}` : ''}`);
    if (res.ok) setPages(await res.json());
    else showToast(await errOf(res, '讀不到 Notion 頁面'), 'error');
    setLoading(false);
  }, [api, showToast]);

  useEffect(() => { search(''); }, [search]);

  const doImport = async (page: string) => {
    setImporting(page);
    const res = await api('/api/admin/notion/import', { method: 'POST', body: JSON.stringify({ page, target: 'newsletter' }) });
    setImporting('');
    if (!res.ok) { showToast(await errOf(res, '匯入失敗'), 'error'); return; }
    const d = await res.json();
    showToast(`已從 Notion 匯入「${d.title}」`, 'success');
    onImported(d.id);
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-sm">從 Notion 匯入成信件草稿</h3>
        <button onClick={onClose} className="text-gray-400 hover:text-slate-700"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex gap-2">
        <input value={url} onChange={e => setUrl(e.target.value)} placeholder="貼上 Notion 頁面網址"
          className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-400" />
        <button disabled={!url.trim() || !!importing} onClick={() => doImport(url.trim())}
          className="bg-slate-900 text-white px-4 py-2 rounded-xl text-sm font-medium disabled:opacity-50">匯入</button>
      </div>
      <div className="flex gap-2">
        <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') search(q); }}
          placeholder="或搜尋頁面標題（按 Enter）"
          className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-400" />
        <button onClick={() => search(q)} className="px-3 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50">搜尋</button>
      </div>
      <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 border border-gray-100 rounded-xl">
        {loading && <p className="text-center text-xs text-gray-400 py-6">讀取中…</p>}
        {!loading && pages.length === 0 && (
          <p className="text-center text-xs text-gray-400 py-6 px-4">沒有讀得到的頁面。Notion 頁面要先分享給官網的整合：頁面右上角 ⋯ → 連線（Connections）。</p>
        )}
        {!loading && pages.map(p => (
          <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{p.icon} {p.title}</p>
              <p className="text-[11px] text-gray-400">最後編輯 {p.last_edited_time?.slice(0, 16).replace('T', ' ')}</p>
            </div>
            <button disabled={!!importing} onClick={() => doImport(p.id)}
              className="shrink-0 text-xs px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-50">
              {importing === p.id ? '匯入中…' : '匯入'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 單封信件編輯器 ─────────────────────────────────────────────────────────── */
function NewsletterEditor({ api, id, meta, onBack }: { api: Api; id: number; meta: Meta; onBack: () => void }) {
  const { showToast } = useToast();
  const [row, setRow] = useState<Newsletter | null>(null);
  const [form, setForm] = useState({ subject: '', intro: '', body_html: '', post_ids: [] as number[] });
  const [dirty, setDirty] = useState(false);
  const [posts, setPosts] = useState<PostLite[]>([]);
  const [previewHtml, setPreviewHtml] = useState('');
  const [testTo, setTestTo] = useState(meta.defaultTestTo);
  const [busy, setBusy] = useState('');
  const [editorKey, setEditorKey] = useState(0);

  const applyRow = (r: Newsletter) => {
    setRow(r);
    setForm({ subject: r.subject, intro: r.intro, body_html: r.body_html, post_ids: r.post_ids });
    setDirty(false);
  };

  const loadRow = useCallback(async () => {
    const res = await api(`/api/admin/newsletters/${id}`);
    if (res.ok) return (await res.json()) as Newsletter;
    showToast(await errOf(res, '讀取信件失敗'), 'error');
    return null;
  }, [api, id, showToast]);

  useEffect(() => {
    (async () => {
      const r = await loadRow();
      if (r) { applyRow(r); setEditorKey(k => k + 1); }
      const pr = await api('/api/admin/blog');
      if (pr.ok) {
        const all = (await pr.json()) as PostLite[];
        setPosts(all.filter(p => p.status === 'published')
          .sort((a, b) => String(b.published_at || '').localeCompare(String(a.published_at || ''))));
      }
    })();
  }, [api, loadRow]);

  // 寄送中每 3 秒更新進度
  useEffect(() => {
    if (row?.status !== 'sending') return;
    const t = setInterval(async () => {
      const r = await loadRow();
      if (r) setRow(r);
    }, 3000);
    return () => clearInterval(t);
  }, [row?.status, loadRow]);

  const editable = row ? ['draft', 'pending_review'].includes(row.status) : false;
  const set = (patch: Partial<typeof form>) => { setForm(f => ({ ...f, ...patch })); setDirty(true); };
  const postById = useMemo(() => new Map(posts.map(p => [p.id, p])), [posts]);

  const togglePost = (pid: number) => set({ post_ids: form.post_ids.includes(pid) ? form.post_ids.filter(x => x !== pid) : [...form.post_ids, pid] });
  const movePost = (idx: number, dir: -1 | 1) => {
    const next = [...form.post_ids];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    set({ post_ids: next });
  };

  const save = async (): Promise<Newsletter | null> => {
    setBusy('save');
    const res = await api(`/api/admin/newsletters/${id}`, { method: 'PUT', body: JSON.stringify(form) });
    setBusy('');
    if (!res.ok) { showToast(await errOf(res, '儲存失敗'), 'error'); return null; }
    const r = (await res.json()) as Newsletter;
    applyRow(r);
    showToast(r.status === 'draft' && row?.status === 'pending_review' ? '已儲存。內容有改，請重新寄測試信再審核' : '已儲存草稿', 'success');
    return r;
  };

  const preview = async () => {
    setBusy('preview');
    const res = await api('/api/admin/newsletters/render', { method: 'POST', body: JSON.stringify(form) });
    setBusy('');
    if (!res.ok) { showToast(await errOf(res, '預覽失敗'), 'error'); return; }
    const d = await res.json();
    setPreviewHtml(d.html);
    if (d.unpublished?.length) showToast(`有文章還沒發布（#${d.unpublished.join('、#')}），寄出前要先發布`, 'error');
  };

  const sendTest = async () => {
    if (dirty && !(await save())) return;
    setBusy('test');
    const res = await api(`/api/admin/newsletters/${id}/test`, { method: 'POST', body: JSON.stringify({ to: testTo.trim() }) });
    setBusy('');
    if (!res.ok) { showToast(await errOf(res, '測試信寄送失敗'), 'error'); return; }
    applyRow(await res.json());
    showToast(`測試信已寄到 ${testTo || meta.defaultTestTo}，看過沒問題再按「審核通過並寄出」`, 'success');
  };

  const approveSend = async () => {
    if (!row) return;
    if (!confirm(`確定要把「${row.subject}」寄給全部 ${row.recipients} 位訂閱者嗎？\n寄出後無法收回。`)) return;
    setBusy('send');
    const res = await api(`/api/admin/newsletters/${id}/send`, { method: 'POST', body: JSON.stringify({ confirm: true }) });
    setBusy('');
    if (!res.ok) { showToast(await errOf(res, '寄出失敗'), 'error'); return; }
    applyRow(await res.json());
    showToast('開始寄送，一封一封寄，約每秒 1 封', 'success');
  };

  const action = async (path: 'resume' | 'retry-failed', msg: string) => {
    setBusy(path);
    const res = await api(`/api/admin/newsletters/${id}/${path}`, { method: 'POST', body: '{}' });
    setBusy('');
    if (!res.ok) { showToast(await errOf(res, '操作失敗'), 'error'); return; }
    applyRow(await res.json());
    showToast(msg, 'success');
  };

  const remove = async () => {
    if (!row || !confirm(row.status === 'sent' ? '這封信已寄出，刪除後寄送紀錄也會一起刪掉。確定刪除？' : '確定刪除這封信件草稿？')) return;
    const res = await api(`/api/admin/newsletters/${id}`, { method: 'DELETE' });
    if (!res.ok) { showToast(await errOf(res, '刪除失敗'), 'error'); return; }
    showToast('已刪除', 'success');
    onBack();
  };

  if (!row) return <p className="text-center text-sm text-gray-400 py-20">讀取中…</p>;

  const progress = row.total ? Math.round(((row.sent_ok + row.sent_fail + row.skipped) / row.total) * 100) : 0;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={onBack} className="flex items-center gap-2 text-sm text-gray-500 hover:text-slate-900">
          <ArrowLeft className="w-4 h-4" /> 返回信件列表
        </button>
        <div className="flex items-center gap-2">
          <StatusBadge status={row.status} />
          <span className="text-xs text-gray-400">{SOURCE[row.source] || row.source}</span>
        </div>
      </div>

      {/* 審核流程說明 */}
      <div className="bg-white rounded-2xl border border-gray-100 p-4 text-xs text-gray-500 flex flex-wrap gap-x-6 gap-y-1">
        <span className={row.status === 'draft' ? 'font-bold text-slate-900' : ''}>① 寫好內容、存草稿</span>
        <span className={row.status === 'pending_review' ? 'font-bold text-slate-900' : ''}>② 寄測試信給自己看過</span>
        <span className={['sending', 'sent', 'interrupted'].includes(row.status) ? 'font-bold text-slate-900' : ''}>③ 按「審核通過並寄出」</span>
        <span>收件人：目前全部訂閱者 {row.recipients} 位</span>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* 左：內容 */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-4">
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">主旨</label>
              <input value={form.subject} disabled={!editable} onChange={e => set({ subject: e.target.value })}
                placeholder="例：📬 新文章 3 篇：…… — 老 J AI 實驗室"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-slate-400 disabled:bg-gray-50" />
            </div>
            <div>
              <label className="text-xs font-semibold text-gray-500 mb-1 block">開場（一行一段）</label>
              <textarea value={form.intro} disabled={!editable} onChange={e => set({ intro: e.target.value })} rows={4}
                placeholder="嗨，我是老J。……"
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-y focus:outline-none focus:border-slate-400 disabled:bg-gray-50" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-2">
            <label className="text-xs font-semibold text-gray-500 block">內文（可留空，只寄網誌彙整）</label>
            {editable
              ? <RichTextEditor key={editorKey} content={form.body_html} onChange={html => set({ body_html: html })} />
              : <div className="prose prose-sm max-w-none text-gray-600" dangerouslySetInnerHTML={{ __html: form.body_html || '<p class="text-gray-400">（沒有內文）</p>' }} />}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-500">網誌彙整（勾選已發布文章，信裡會出現文章卡片）</label>
              <span className="text-xs text-gray-400">已選 {form.post_ids.length} 篇</span>
            </div>
            {form.post_ids.length > 0 && (
              <ol className="space-y-1.5">
                {form.post_ids.map((pid, i) => (
                  <li key={pid} className="flex items-center gap-2 text-sm bg-slate-50 rounded-lg px-3 py-2">
                    <span className="text-xs text-gray-400 w-5">{i + 1}.</span>
                    <span className="flex-1 truncate">{postById.get(pid)?.title || `#${pid}（找不到或還沒發布）`}</span>
                    {editable && <>
                      <button onClick={() => movePost(i, -1)} className="p-1 text-gray-400 hover:text-slate-700" title="上移"><ArrowUp className="w-3.5 h-3.5" /></button>
                      <button onClick={() => movePost(i, 1)} className="p-1 text-gray-400 hover:text-slate-700" title="下移"><ArrowDown className="w-3.5 h-3.5" /></button>
                      <button onClick={() => togglePost(pid)} className="p-1 text-gray-400 hover:text-red-500" title="移除"><X className="w-3.5 h-3.5" /></button>
                    </>}
                  </li>
                ))}
              </ol>
            )}
            {editable && (
              <div className="max-h-56 overflow-y-auto border border-gray-100 rounded-xl divide-y divide-gray-50">
                {posts.map(p => (
                  <label key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-slate-50">
                    <input type="checkbox" checked={form.post_ids.includes(p.id)} onChange={() => togglePost(p.id)} className="accent-slate-900" />
                    <span className="flex-1 truncate">{p.title}</span>
                    <span className="text-[11px] text-gray-400 shrink-0">{(p.published_at || '').slice(0, 10)}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 右：操作與預覽 */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-gray-100 p-5 space-y-3">
            {editable && (
              <div className="flex flex-wrap gap-2">
                <button onClick={save} disabled={!!busy}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50 disabled:opacity-50">
                  <Save className="w-4 h-4" /> {busy === 'save' ? '儲存中…' : dirty ? '儲存草稿 *' : '儲存草稿'}
                </button>
                <button onClick={preview} disabled={!!busy}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50 disabled:opacity-50">
                  <Eye className="w-4 h-4" /> {busy === 'preview' ? '產生中…' : '預覽'}
                </button>
              </div>
            )}

            {editable && (
              <div className="space-y-2 pt-1">
                <label className="text-xs font-semibold text-gray-500 block">測試信寄到</label>
                <div className="flex gap-2">
                  <input value={testTo} onChange={e => setTestTo(e.target.value)} placeholder="你的信箱"
                    className="flex-1 border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-slate-400" />
                  <button onClick={sendTest} disabled={!!busy || !meta.canSend}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm bg-slate-900 text-white disabled:opacity-50">
                    <Mail className="w-4 h-4" /> {busy === 'test' ? '寄送中…' : '寄測試信'}
                  </button>
                </div>
                {row.test_sent_at && row.status === 'pending_review' && (
                  <p className="text-xs text-emerald-600 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> 測試信已寄到 {row.test_sent_to}（{row.test_sent_at}）</p>
                )}
              </div>
            )}

            {row.status === 'pending_review' && (
              <button onClick={approveSend} disabled={!!busy || dirty || !meta.canSend}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50">
                <Send className="w-4 h-4" /> {busy === 'send' ? '送出中…' : `審核通過並寄出（${row.recipients} 位訂閱者）`}
              </button>
            )}
            {row.status === 'pending_review' && dirty && <p className="text-xs text-amber-600">內容有修改：請先儲存並重寄測試信，才能審核寄出。</p>}
            {row.status === 'draft' && <p className="text-xs text-gray-400">寄過測試信、確認沒問題後，這裡會出現「審核通過並寄出」。</p>}

            {['sending', 'sent', 'interrupted'].includes(row.status) && (
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-gray-500">
                  <span>成功 {row.sent_ok}・失敗 {row.sent_fail}{row.skipped ? `・略過（已退訂）${row.skipped}` : ''}・共 {row.total}</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden"><div className="h-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} /></div>
                {row.status === 'sending' && <p className="text-xs text-blue-600 flex items-center gap-1"><Loader2 className="w-3.5 h-3.5 animate-spin" /> 寄送中，可以先離開這頁，寄送會在伺服器繼續。</p>}
                {row.status === 'sent' && <p className="text-xs text-emerald-600">已於 {row.sent_at} 寄完。</p>}
                {row.status === 'interrupted' && (
                  <button onClick={() => action('resume', '繼續寄送還沒寄的收件人')} disabled={!!busy}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm bg-slate-900 text-white disabled:opacity-50">
                    <RotateCcw className="w-4 h-4" /> 繼續寄送（伺服器中途重啟過）
                  </button>
                )}
                {row.status === 'sent' && row.sent_fail > 0 && (
                  <button onClick={() => action('retry-failed', '開始重寄失敗的信')} disabled={!!busy}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm border border-gray-200 hover:bg-gray-50 disabled:opacity-50">
                    <RotateCcw className="w-4 h-4" /> 重寄失敗的 {row.sent_fail} 封
                  </button>
                )}
              </div>
            )}

            {row.status !== 'sending' && (
              <button onClick={remove} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 pt-2">
                <Trash2 className="w-3.5 h-3.5" /> 刪除這封信
              </button>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
              <span className="text-xs font-semibold text-gray-500">信件預覽</span>
              <button onClick={preview} className="text-xs text-gray-400 hover:text-slate-700 flex items-center gap-1"><RefreshCw className="w-3.5 h-3.5" /> 重新產生</button>
            </div>
            {previewHtml
              ? <iframe title="信件預覽" srcDoc={previewHtml} sandbox="" className="w-full h-[720px] bg-[#f0f4f8]" />
              : <p className="text-center text-xs text-gray-400 py-16">按「預覽」看寄出去的樣子</p>}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/* ── 信件列表 ───────────────────────────────────────────────────────────────── */
export default function NewsletterTab({ api }: { api: Api }) {
  const { showToast } = useToast();
  const [list, setList] = useState<NewsletterListItem[]>([]);
  const [meta, setMeta] = useState<Meta>({ subscribers: 0, defaultTestTo: '', canSend: true });
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [picker, setPicker] = useState<null | 'menu' | 'notion'>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await api('/api/admin/newsletters');
    if (res.ok) {
      const d = await res.json();
      setList(d.newsletters);
      setMeta({ subscribers: d.subscribers, defaultTestTo: d.defaultTestTo, canSend: d.canSend });
    } else {
      showToast(await errOf(res, '讀取信件失敗'), 'error');
    }
    setLoading(false);
  }, [api, showToast]);

  useEffect(() => { load(); }, [load]);

  const create = async (source: 'manual' | 'digest') => {
    const res = await api('/api/admin/newsletters', { method: 'POST', body: JSON.stringify({ source }) });
    if (!res.ok) { showToast(await errOf(res, '建立失敗'), 'error'); return; }
    const row = await res.json();
    setPicker(null);
    setEditingId(row.id);
  };

  if (editingId) return <NewsletterEditor api={api} id={editingId} meta={meta} onBack={() => { setEditingId(null); load(); }} />;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <p className="text-sm text-gray-500">寄給全部訂閱者（目前 <span className="font-bold text-slate-900">{meta.subscribers}</span> 位）。每封都要先寄測試信給自己，再按「審核通過並寄出」。</p>
        <div className="flex items-center gap-2">
          <button onClick={load} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-slate-700"><RefreshCw className="w-3.5 h-3.5" /> 重新整理</button>
          <button onClick={() => setPicker(picker ? null : 'menu')}
            className="flex items-center gap-2 bg-slate-900 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-[#1E3A8A]">
            <Plus className="w-4 h-4" /> 新增信件
          </button>
        </div>
      </div>

      {!meta.canSend && <p className="text-xs text-red-500">伺服器沒有設定寄信帳號（SMTP），目前只能寫草稿、不能寄信。</p>}

      {picker === 'menu' && (
        <div className="grid sm:grid-cols-3 gap-3">
          <button onClick={() => create('manual')} className="bg-white rounded-2xl border border-gray-100 p-5 text-left hover:border-slate-300">
            <FileText className="w-5 h-5 mb-2 text-slate-700" />
            <p className="font-bold text-sm">自己寫</p>
            <p className="text-xs text-gray-400 mt-1">用編輯器寫一封信，也可以再加文章卡片</p>
          </button>
          <button onClick={() => create('digest')} className="bg-white rounded-2xl border border-gray-100 p-5 text-left hover:border-slate-300">
            <BookOpen className="w-5 h-5 mb-2 text-slate-700" />
            <p className="font-bold text-sm">網誌彙整</p>
            <p className="text-xs text-gray-400 mt-1">勾選已發布的文章，合成一封信</p>
          </button>
          <button onClick={() => setPicker('notion')} className="bg-white rounded-2xl border border-gray-100 p-5 text-left hover:border-slate-300">
            <Mail className="w-5 h-5 mb-2 text-slate-700" />
            <p className="font-bold text-sm">從 Notion 匯入</p>
            <p className="text-xs text-gray-400 mt-1">把 Notion 寫好的頁面轉成信件草稿</p>
          </button>
        </div>
      )}
      {picker === 'notion' && <NotionPicker api={api} onClose={() => setPicker(null)} onImported={nid => { setPicker(null); setEditingId(nid); }} />}

      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-gray-100">
            <tr>
              <th className="text-left px-5 py-3.5 font-semibold text-gray-500 text-xs">主旨</th>
              <th className="text-left px-5 py-3.5 font-semibold text-gray-500 text-xs">來源</th>
              <th className="text-left px-5 py-3.5 font-semibold text-gray-500 text-xs">狀態</th>
              <th className="text-left px-5 py-3.5 font-semibold text-gray-500 text-xs">寄送結果</th>
              <th className="text-left px-5 py-3.5 font-semibold text-gray-500 text-xs">更新時間</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={5} className="text-center py-12 text-gray-400">讀取中…</td></tr>}
            {!loading && list.length === 0 && <tr><td colSpan={5} className="text-center py-12 text-gray-400">還沒有信件，按右上角「新增信件」開始寫</td></tr>}
            {!loading && list.map(n => (
              <tr key={n.id} onClick={() => setEditingId(n.id)} className="border-b border-gray-50 hover:bg-slate-50/60 cursor-pointer">
                <td className="px-5 py-3.5 font-medium">{n.subject || <span className="text-gray-400">（未填主旨）</span>}</td>
                <td className="px-5 py-3.5 text-xs text-gray-500">{SOURCE[n.source] || n.source}</td>
                <td className="px-5 py-3.5"><StatusBadge status={n.status} /></td>
                <td className="px-5 py-3.5 text-xs text-gray-500">{n.total ? `成功 ${n.sent_ok}／失敗 ${n.sent_fail}／共 ${n.total}` : '—'}</td>
                <td className="px-5 py-3.5 text-xs text-gray-400">{n.updated_at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}
