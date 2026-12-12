import { motion, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, Trash2, X } from 'lucide-react';
import { IMPERIAL_SCROLL_DETAIL } from '../data/defaults';
import { IMPERIAL_SCROLL_ID, WishCard } from '../types';

interface WishDetailOverlayProps {
  activeWishId: string | null;
  wishes: WishCard[];
  onClose: () => void;
  onSelectWish: (id: string) => void;
  onDeleteWish: (id: string) => void;
}

export function WishDetailOverlay({
  activeWishId,
  wishes,
  onClose,
  onSelectWish,
  onDeleteWish,
}: WishDetailOverlayProps) {
  const reduceMotion = useReducedMotion();

  if (!activeWishId) return null;

  const isScroll = activeWishId === IMPERIAL_SCROLL_ID;
  const wish = isScroll ? null : wishes.find((w) => w.id === activeWishId) ?? null;

  if (!isScroll && !wish) return null;

  // Ordered navigation list: Imperial Scroll followed by all wish slips
  const allIds = [IMPERIAL_SCROLL_ID, ...wishes.map((w) => w.id)];
  const currentIdx = allIds.indexOf(activeWishId);
  const prevId = allIds[(currentIdx - 1 + allIds.length) % allIds.length];
  const nextId = allIds[(currentIdx + 1) % allIds.length];

  const isLightPaper = isScroll || wish?.style === 'xuan_cinnabar';
  const isCinnabarPaper = wish?.style === 'cinnabar_slip';

  const paperClasses = isLightPaper
    ? 'bg-[#F3EDE0] text-[#1C2522] border-[#C9A86A]/65'
    : isCinnabarPaper
      ? 'bg-[#481B17] text-[#F4F1EA] border-[#C9A86A]/45'
      : 'bg-[#132521] text-[#F4F1EA] border-[#C9A86A]/40';

  const sealText = isScroll ? IMPERIAL_SCROLL_DETAIL.sealText : wish!.sealText || '嘉愿';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center sm:justify-end p-4 sm:pr-10 pointer-events-none">
      <motion.article
        role="dialog"
        aria-label={isScroll ? '金榜题名卷轴赏析' : '宣纸许愿签详情'}
        initial={reduceMotion ? false : { opacity: 0, x: 24, y: 8 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.32, ease: [0.16, 1, 0.3, 1] }}
        className={`pointer-events-auto relative w-full max-w-[340px] border p-6 shadow-[0_24px_64px_rgba(0,0,0,0.6)] ${paperClasses}`}
      >
        {/* Inner thin gold-foil hairline frame (#C9A86A) */}
        <div className="pointer-events-none absolute inset-2.5 border border-[#C9A86A]/35" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭签文"
          className={`absolute top-4 right-4 z-10 p-1.5 transition-colors cursor-pointer ${
            isLightPaper
              ? 'text-[#1C2522]/60 hover:text-[#1C2522]'
              : 'text-[#A6B4CC] hover:text-[#F4F1EA]'
          }`}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Top Cinnabar mounting mark for Imperial Scroll */}
        {isScroll && (
          <div className="flex justify-center mb-3">
            <div className="w-12 h-0.5 bg-[#B03A2E]" />
          </div>
        )}

        {/* Authentic Brush Calligraphy Header (Ma Shan Zheng) */}
        <div className="text-center pt-1 pb-4 border-b border-[#C9A86A]/30">
          <h2 className="font-calligraphy text-4xl tracking-[0.22em] leading-none">
            {isScroll ? IMPERIAL_SCROLL_DETAIL.title : sealText}
          </h2>
          <p
            className={`mt-2.5 text-[11px] font-serif-cn tracking-[0.2em] ${
              isLightPaper ? 'text-[#1C2522]/60' : 'text-[#A6B4CC]'
            }`}
          >
            {isScroll ? IMPERIAL_SCROLL_DETAIL.subtitle : '冬夜宣纸许愿签'}
          </p>
        </div>

        {/* Message Body */}
        <div className="py-6 px-2 min-h-[136px] flex items-center justify-center">
          <p className="font-serif-cn text-[15px] leading-[1.95] tracking-[0.08em] text-center">
            {isScroll ? IMPERIAL_SCROLL_DETAIL.message : wish!.message}
          </p>
        </div>

        {/* Signature + Carved Cinnabar Red Seal (#B03A2E) */}
        <div className="flex items-end justify-between pt-4 border-t border-[#C9A86A]/25">
          <div>
            <p
              className={`text-[11px] tracking-[0.16em] ${
                isLightPaper ? 'text-[#1C2522]/55' : 'text-[#A6B4CC]'
              }`}
            >
              落款
            </p>
            <p className="mt-1 font-serif-cn text-sm tracking-[0.14em]">
              {isScroll ? IMPERIAL_SCROLL_DETAIL.author : wish!.author}
            </p>
          </div>

          {/* Authentic square cinnabar chop */}
          <div
            className={`w-10 h-10 bg-[#B03A2E] text-[#F4F1EA] flex flex-col items-center justify-center leading-none border ${
              isCinnabarPaper ? 'border-[#C9A86A]/70' : 'border-[#F4F1EA]/25'
            } select-none`}
            aria-label={`朱砂印章：${sealText}`}
          >
            <span className="font-calligraphy text-[13px] tracking-widest">
              {Array.from(sealText).slice(0, 1)}
            </span>
            {Array.from(sealText).length > 1 && (
              <span className="font-calligraphy text-[13px] tracking-widest -mt-0.5">
                {Array.from(sealText).slice(1, 2)}
              </span>
            )}
          </div>
        </div>

        {/* Footer Navigation & Delete for user-created wishes */}
        <div className="mt-5 pt-3 border-t border-[#C9A86A]/20 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectWish(prevId)}
              className={`inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isLightPaper
                  ? 'text-[#1C2522]/70 hover:text-[#1C2522]'
                  : 'text-[#A6B4CC] hover:text-[#F4F1EA]'
              }`}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>上一签</span>
            </button>
            <span className="text-[#C9A86A]/40" aria-hidden="true">
              /
            </span>
            <button
              type="button"
              onClick={() => onSelectWish(nextId)}
              className={`inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                isLightPaper
                  ? 'text-[#1C2522]/70 hover:text-[#1C2522]'
                  : 'text-[#A6B4CC] hover:text-[#F4F1EA]'
              }`}
            >
              <span>下一签</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {!isScroll && wish && !wish.isDefault && (
            <button
              type="button"
              onClick={() => onDeleteWish(wish.id)}
              className="inline-flex items-center gap-1 text-[#B03A2E] hover:opacity-80 transition-opacity cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>取下</span>
            </button>
          )}
        </div>
      </motion.article>
    </div>
  );
}
