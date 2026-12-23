import type { ReactNode } from 'react';
import { trackEvent } from '../lib/analytics';

/** 免費指南一律到 Portaly 的免費商品頁領取（老J 2026-12-23 指定），網址只在這裡改。 */
export const FREE_GUIDE_URL = 'https://portaly.cc/jay770420/product/8IGAhKsgC7yFAKnr2amu';

/** 「免費領取」按鈕共用的連結；slot 是按鈕位置，用來在 GA4 分辨是哪一顆被點。 */
export default function FreeGuideLink({ slot, className, children }: { slot: string; className?: string; children: ReactNode }) {
  return (
    <a
      href={FREE_GUIDE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
      onClick={() => trackEvent('select_promotion', { promotion_name: '免費指南', creative_name: 'free_guide_portaly', creative_slot: slot })}
    >
      {children}
    </a>
  );
}
