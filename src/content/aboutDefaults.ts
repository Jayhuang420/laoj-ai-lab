// 關於頁預設內容 — About.tsx（前台）與後台 AboutContentTab 共用的單一真相來源。
// 後台儲存過的區塊（DB）會覆蓋這裡；未儲存過的區塊顯示這裡的內容。
export const ABOUT_DEFAULTS = {
  intro: {
    name: '老 J',
    role: 'AI 音樂頻道變現實戰家',
    headline: '從零售業高管\n到靠 AI 音樂頻道領被動收入',
    profileImage: '/images/hero-profile.jpg',
    bio: [
      '我是操盤管理 12 間門市的零售高管。但真正讓我做出「睡覺也在累積收入」的，不是管理經驗——而是一個我不露臉、不唱歌、連樂理都不懂也能經營的 YouTube 音樂頻道。',
      '因為 AI 把遊戲規則改寫了。現在一個人就能用 Suno 量產原創音樂、用 AI 生成封面與 MV，養出一個會自動累積收益的頻道。我把零售練出的「選品」與「看數據」直覺套進去，結果比我想的還快——我打造的 AI 音樂廠牌「唯夏 VXYA Music」30 天就開通營利。',
      '而且這不是只有我做得到。「ChillNight」每月穩定領被動分潤，我 4 月開課的學員也陸續開通營利。我經營老 J AI 實驗室，就是想把這套可複製的 SOP，交到更多想靠內容翻身的普通人手上。',
    ],
  },
  stats: {
    items: [
      { value: '2', label: '親手養出的營利頻道' },
      { value: '1 個多月', label: '學員最快開通營利' },
      { value: '12 年', label: '零售管理實戰' },
    ],
  },
  timeline: {
    items: [
      { year: '2011–2018', title: '零售業高階管理', description: '從門市主管一路晉升至區域總監，操盤管理 12 間門市、帶領門市團隊，磨出選品與看數據的實戰直覺。' },
      { year: '2018–2022', title: '電商暨品牌數位轉型', description: '主導集團電商業務從零打造，整合 O2O 策略，帶動整體業績年成長 40%+。' },
      { year: '2022–2025', title: '白天上班，晚上做 AI 副業', description: '部落格、短影音都試過卻沒起色；直到 2025 把「AI 音樂 ＋ 不露臉頻道」組合起來，才跑出第一個真正會賺錢的模型。' },
      { year: '2025–Now', title: '音樂頻道教學 & 老 J AI 實驗室', description: '養出唯夏 VXYA、ChillNight 等營利頻道並開課教學，第一批 4 月學員最快一個多月就開通 YouTube 營利。' },
    ],
  },
};

export type AboutDefaults = typeof ABOUT_DEFAULTS;
