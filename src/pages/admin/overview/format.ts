/* 總覽 BI：數字格式與 GA4 欄位中文對照 */

export const fmtNum = (n: number) => {
  const v = Math.round(n || 0);
  if (Math.abs(v) >= 10000) return `${(v / 10000).toFixed(Math.abs(v) >= 100000 ? 0 : 1).replace(/\.0$/, '')}萬`;
  return v.toLocaleString('zh-TW');
};
export const fmtPct = (r: number) => `${((r || 0) * 100).toFixed(1)}%`;
export const fmtDur = (s: number) => {
  const t = Math.round(s || 0);
  if (t < 60) return `${t} 秒`;
  const m = Math.floor(t / 60);
  const sec = t % 60;
  return sec ? `${m} 分 ${sec} 秒` : `${m} 分`;
};
export const fmtDay = (ymd: string) => {
  const [, m, d] = ymd.split('-');
  return `${Number(m)}/${Number(d)}`;
};
const WEEK = '日一二三四五六';
export const fmtDayLong = (ymd: string) => `${fmtDay(ymd)}（週${WEEK[new Date(`${ymd}T00:00:00Z`).getUTCDay()]}）`;
export const fmtClock = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const CHANNELS: Record<string, string> = {
  Direct: '直接造訪', 'Organic Search': '自然搜尋', 'Organic Social': '社群（自然）', 'Paid Social': '社群（付費）',
  'Paid Search': '搜尋（付費）', Referral: '其他網站連入', Email: '電子郵件', 'Organic Video': '影片（自然）',
  'Paid Video': '影片（付費）', Display: '多媒體廣告', Affiliates: '聯盟行銷', 'Organic Shopping': '購物（自然）',
  'Paid Shopping': '購物（付費）', 'Cross-network': '跨聯播網', SMS: '簡訊', 'Mobile Push Notifications': '推播通知',
  Audio: '音訊廣告', 'AI Assistant': 'AI 助理', Unassigned: '未分類', '(other)': '其他',
};
export const channelLabel = (s: string) => CHANNELS[s] || s;

const DEVICES: Record<string, string> = { desktop: '電腦', mobile: '手機', tablet: '平板', 'smart tv': '電視' };
export const deviceLabel = (s: string) => DEVICES[s] || s;

const VISITORS: Record<string, string> = { new: '新訪客', returning: '回訪訪客' };
export const visitorLabel = (s: string) => VISITORS[s] || '未分類';

const EVENTS: Record<string, string> = {
  page_view: '瀏覽頁面', session_start: '開始工作階段', first_visit: '首次造訪', scroll: '捲動到頁尾',
  user_engagement: '有互動', click: '點擊外部連結', form_start: '開始填表', form_submit: '送出表單',
  file_download: '下載檔案', video_start: '開始看影片', video_progress: '影片觀看進度', video_complete: '看完影片',
  view_search_results: '站內搜尋', generate_lead: '訂閱成功（重要事件）',
};
export const eventLabel = (s: string) => EVENTS[s] || s;

const CITIES: Record<string, string> = {
  Taipei: '台北', 'New Taipei': '新北', 'New Taipei City': '新北', Taichung: '台中', 'Taichung City': '台中',
  Kaohsiung: '高雄', 'Kaohsiung City': '高雄', Taoyuan: '桃園', 'Taoyuan City': '桃園', 'Taoyuan District': '桃園',
  Tainan: '台南', 'Tainan City': '台南', Hsinchu: '新竹', 'Hsinchu City': '新竹', Keelung: '基隆', Changhua: '彰化',
  Yunlin: '雲林', Chiayi: '嘉義', 'Chiayi City': '嘉義', Pingtung: '屏東', Yilan: '宜蘭', Hualien: '花蓮',
  'Hualien City': '花蓮', Taitung: '台東', Miaoli: '苗栗', Nantou: '南投', Douliu: '斗六', Zhubei: '竹北',
  'Hong Kong': '香港', Macau: '澳門', Singapore: '新加坡', 'Kuala Lumpur': '吉隆坡', Tokyo: '東京', '(not set)': '未知',
  // GA4 在台灣常回傳到「區」
  'Zhongzheng District': '中正區', 'Datong District': '大同區', 'Zhongshan District': '中山區', 'Songshan District': '松山區',
  "Da'an District": '大安區', 'Wanhua District': '萬華區', 'Xinyi District': '信義區', 'Shilin District': '士林區',
  'Beitou District': '北投區', 'Neihu District': '內湖區', 'Nangang District': '南港區', 'Wenshan District': '文山區',
  'Banqiao District': '板橋區', 'Sanchong District': '三重區', 'Zhonghe District': '中和區', 'Yonghe District': '永和區',
  'Xinzhuang District': '新莊區', 'Xindian District': '新店區', 'Tucheng District': '土城區', 'Luzhou District': '蘆洲區',
  'Xizhi District': '汐止區', 'Shulin District': '樹林區', 'Linkou District': '林口區', 'Zhongli District': '中壢區',
  'Pingzhen District': '平鎮區', 'Bade District': '八德區', 'Guishan District': '龜山區', 'Luzhu District': '蘆竹區',
  'Xitun District': '西屯區', 'Beitun District': '北屯區', 'Nantun District': '南屯區', 'Dali District': '大里區',
  'Fengyuan District': '豐原區', 'Taiping District': '太平區', 'Sanmin District': '三民區', 'Lingya District': '苓雅區',
  'Zuoying District': '左營區', 'Gushan District': '鼓山區', 'Qianzhen District': '前鎮區', 'Fengshan District': '鳳山區',
  'Annan District': '安南區', 'Yongkang District': '永康區', 'Anping District': '安平區', 'East District': '東區',
  'West District': '西區', 'South District': '南區', 'North District': '北區', 'Central District': '中區',
  'Zhubei City': '竹北',
};
export const cityLabel = (s: string) => CITIES[s] || CITIES[s.replace(/[’‘]/g, "'")] || s;

let regionNames: Intl.DisplayNames | null = null;
try { regionNames = new Intl.DisplayNames(['zh-TW'], { type: 'region' }); } catch { regionNames = null; }
export const countryLabel = (code: string, name: string) => {
  if (!code || code.startsWith('(')) return '未知';
  try { return regionNames?.of(code) || name; } catch { return name; }
};

export const safeDecode = (s: string) => {
  try { return decodeURIComponent(s); } catch { return s; }
};

/** 頁面標題去掉站名，只留重點 */
export const pageLabel = (title: string, path: string) => {
  const t = (title || '').replace(/\s*[|｜—–-]\s*老\s*J\s*AI\s*實驗室\s*$/, '').replace(/^老\s*J\s*AI\s*實驗室\s*[|｜—–-]\s*/, '').trim();
  return t || path;
};
