// /works 作品展示頁所有區塊的預設內容 — Works.tsx 與後台 WorksContentTab 共用的單一真相來源。
// 後台儲存的內容（DB）會覆蓋這裡的預設值；未儲存過的區塊則顯示這裡的文字。
// 影片卡片的 mode：'' = 一般 16:9 滿版；'short' = 直式裁中段滿版；'blur' = 直式完整置中+模糊底邊。
export const WORKS_DEFAULTS = {
  hero: {
    badge: '作品展示',
    title: '唯夏 VXYA 官網與音樂 MV',
    subtitle: '唯夏是我用 AI 做出來的古風虛擬歌手，2026/4/29 發第一支影片。\n這裡放她的官方網站、觀看數最高的 MV，還有虛擬演唱會。',
    primaryCtaText: '前往唯夏官網',
    primaryCtaUrl: 'https://www.vxyamusic.com/',
    secondaryCtaText: '委託製作 / 詢價',
  },
  // 唯夏官網介紹（深色大卡片）
  site: {
    display: 'on',
    label: '官方網站',
    sectionTitle: '唯夏自己的歌手網站',
    sectionSubtitle: '一打開就是她在台上唱歌的畫面，\n歌可以直接在網站上試聽。',
    points: [
      '音樂作品：導讀、歌詞、串流平台連結',
      '熱門鈴聲：先試聽副歌，再買 iPhone、Android 鈴聲',
      '影音現場：官方 MV 和「唯你莫屬」虛擬演唱會',
      '聯絡合作：品牌合作、商演邀約、影視原聲授權',
    ],
    buttonText: '前往唯夏官網',
    siteUrl: 'https://www.vxyamusic.com/',
    secondaryText: '看 YouTube 頻道',
    secondaryUrl: 'https://www.youtube.com/@VXYA_officialmusic',
    cover: '/images/works/vxya-site-desktop.webp',
    coverMobile: '/images/works/vxya-site-mobile.webp',
  },
  // 2026-12-23 起作品頁以唯夏官網和 MV 為主，廣告概念片先隱藏；內容都還在，後台把「顯示狀態」改成顯示就會回來。
  ads: {
    display: 'off',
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
  // views 是手動填的觀看數，留空就不顯示；排序照觀看數，演唱會與品牌合作放後面。
  mvs: {
    sectionTitle: '唯夏音樂 MV',
    sectionTag: '觀看數查詢日期：2026/12/23',
    channelUrl: 'https://www.youtube.com/@VXYA_officialmusic',
    items: [
      { id: 'P3rn0scCon0', title: '一念山河', cat: '音樂 MV', views: '50 萬+' },
      { id: 'pMJ0wM7S1Iw', title: '臥龍吟', cat: '音樂 MV', views: '28 萬+' },
      { id: 'MoW6TsN_GdE', title: '定風波', cat: '音樂 MV', views: '25 萬+' },
      { id: 'F0YfyouMbDU', title: '破雲槍', cat: '音樂 MV', views: '22 萬+' },
      { id: 'FTGlZSquW_8', title: '一舞亂長安 Live Edition', cat: '演唱會版', views: '21 萬+' },
      { id: 'fooQ4zmYbYU', title: '山河令', cat: '音樂 MV', views: '20 萬+' },
      { id: 'hEiS-gdbMqs', title: '梟雄', cat: '音樂 MV', views: '20 萬+' },
      { id: '1KksWeez_-8', title: '無雙', cat: '音樂 MV', views: '18 萬+' },
      { id: 'elewMWJiES4', title: '「唯你莫屬」虛擬演唱會', cat: '演唱會', views: '' },
      { id: '8B5e0obfQA4', title: '梟雄 Live Edition', cat: '演唱會版', views: '' },
      { id: 'JOlA4YL8E6Q', title: '蘭陵入陣', cat: '音樂 MV', views: '' },
      { id: 'qmCFGeCtIz8', title: '《把今天點亮》×《陪你再出發》', cat: 'enerpad 品牌合作', views: '' },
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
