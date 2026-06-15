// /works 作品展示頁所有區塊的預設內容 — Works.tsx 與後台 WorksContentTab 共用的單一真相來源。
// 後台儲存的內容（DB）會覆蓋這裡的預設值；未儲存過的區塊則顯示這裡的文字。
// 影片卡片的 mode：'' = 一般 16:9 滿版；'short' = 直式裁中段滿版；'blur' = 直式完整置中+模糊底邊。
export const WORKS_DEFAULTS = {
  hero: {
    badge: '作品展示 · 接案服務',
    title: '用 AI 做出電影級的影像作品',
    subtitle: '商業廣告、音樂 MV、虛擬人物——跨品類、跨比例、電影級質感。傳統製作 1/10 的成本與時間，現在就能擁有。',
    primaryCtaText: '看服務與報價',
    secondaryCtaText: '委託製作 / 詢價',
  },
  ads: {
    sectionTitle: 'AI 商業廣告 · 概念片',
    sectionTag: '產品 / 品牌 / 概念廣告',
    items: [
      { title: '跑車概念廣告', cat: '汽車 · 精品', id: 'WcVxapG7ASA', mode: '' },
      { title: '香水概念廣告', cat: '精品香氛', id: 'ZdwtXTdUOwU', mode: 'blur' },
      { title: '烏魚子禮盒概念廣告', cat: '食品 · 禮盒', id: 'IjQzWld9f9c', mode: '' },
      { title: '香皂概念廣告', cat: '美妝 · 日用', id: 'yhLahiMebC0', mode: 'short' },
      { title: '耳機概念廣告', cat: '3C · 科技', id: 'fbhd2HdqsRE', mode: '' },
      { title: '美食概念廣告', cat: '餐飲 · 美食', id: '7OdZJ1k3U-U', mode: '' },
    ],
  },
  mvs: {
    sectionTitle: 'AI 音樂 MV',
    sectionTag: '虛擬歌手唯夏 VXYA 作品',
    channelUrl: 'https://www.youtube.com/@VXYA_officialmusic',
    items: [
      { id: 'igtxFHoR-3k', title: '夢蝶' },
      { id: 'xJa5qf2_Z2M', title: '長安雪' },
      { id: 'sordwGWcTVg', title: '不像誰的誰' },
      { id: '88qPEY0-3ik', title: '孤城令' },
      { id: 'JZWY3CBQ54c', title: '半盞茶' },
      { id: 'V2qLxxpaZxo', title: '辭雪樓' },
      { id: 'lC1DMjpd5Bs', title: '破雲槍' },
      { id: '0GVhRwCAWi4', title: '長風入喉' },
    ],
  },
  virtual: {
    sectionTitle: '虛擬人物 · 虛擬代言人',
    sectionTag: '虛擬歌手 / 虛擬主播 IP 建置',
    items: [
      { title: '虛擬直播主概念', cat: '虛擬人物 · 直播', id: 'bSNHd_vjJyg', url: '', mode: '' },
      { title: '會員頻道感謝影片', cat: '虛擬主播 · 社群', id: 'lHNnuZJb_Zo', url: '', mode: 'blur' },
      { title: '唯夏 VXYA · 虛擬歌手 IP', cat: '虛擬歌手 · 自有品牌', id: 'V2qLxxpaZxo', url: 'https://www.youtube.com/@VXYA_officialmusic', mode: '' },
    ],
  },
  pricing: {
    eyebrow: '委託製作 · 服務與報價',
    sectionTitle: '挑一個方案，把你的品牌變成作品',
    sectionSubtitle: '以下為起價參考（依秒數、場景、客製程度與授權範圍報價）。確切報價歡迎來信討論你的需求。',
    offerText: '前 3–5 組合作享體驗價，回饋條件為作品可公開當案例。名額有限。',
    categories: [
      {
        icon: 'Film',
        name: 'AI 商業廣告 / 概念片',
        desc: '產品 hero、品牌形象、概念廣告，電影級質感、跨平台比例。',
        tiers: [
          { t: '入門', d: '單產品 15 秒・1 比例・1 次修改', p: '6,000 起' },
          { t: '標準', d: '15–30 秒・分鏡企劃・2 比例・配樂・2 次修改', p: '15,000 起' },
          { t: '旗艦', d: '30 秒+・腳本・多場景・配音・多比例多版本・3 次修改', p: '35,000 起' },
        ],
      },
      {
        icon: 'Music',
        name: 'AI 音樂 MV',
        desc: '既有歌曲配畫面，或從人設到敘事的完整 MV 製作。',
        tiers: [
          { t: '視覺型', d: '既有歌曲 + 視覺畫面', p: '12,000 起' },
          { t: '完整型', d: '人物設計 + 敘事分鏡 + 多場景', p: '30,000 起' },
          { t: '加購作曲', d: 'Suno 客製歌曲（詞曲）', p: '+3,000 起' },
        ],
      },
      {
        icon: 'Sparkles',
        name: '虛擬人物 / 代言人',
        desc: '虛擬歌手、虛擬主播、品牌虛擬代言人的形象與影片建置。',
        tiers: [
          { t: '形象包', d: '人設 + 多角度形象圖 + 風格設定', p: '18,000 起' },
          { t: '代言人建置', d: '形象 + 對嘴 + 示範影片', p: '45,000 起' },
        ],
      },
      {
        icon: 'Clock',
        name: '短影音 / 社群素材',
        desc: '抖音 / Reels / Shorts 等社群短影音，可單支、包月或長約。',
        tiers: [
          { t: '單支', d: '一支短影音（含字幕 / 配樂）', p: '3,000 起' },
          { t: '5 支包', d: '一次 5 支、平均更省', p: '13,000' },
          { t: '月約', d: '每月固定產出 6 支起', p: '15,000+/月' },
        ],
      },
    ],
    noteCalc: '基礎製作費 ＋ 複雜度（秒數 / 場景數 / 人物 / 客製程度）＋ 授權範圍（個人 / 商用 / 買斷）＋ 時效。先告訴我你的產品與想要的方向，我會給你明確報價。',
    noteAddons: '急件（3 個工作天內）+30–50%・額外比例或版本 +NT$2,000/個・額外修改 +NT$1,500/次・AI 配音 +NT$1,500・商用完整授權 / 買斷依專案議價。',
  },
  cta: {
    title: '有想做的廣告 / MV / 虛擬人物嗎？',
    subtitle: '告訴我你的產品或構想，我用 AI 幫你做出電影級的成品——快、省、有質感。',
    buttonText: '委託製作 / 免費詢價',
  },
};

export type WorksDefaults = typeof WORKS_DEFAULTS;
