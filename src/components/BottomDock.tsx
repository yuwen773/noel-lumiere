import { motion, useReducedMotion } from 'motion/react';
import {
  ChevronDown,
  ChevronUp,
  PenLine,
  RefreshCw,
  RotateCcw,
  Share2,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import { MorphMode } from '../types';

interface BottomDockProps {
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  morphMode: MorphMode;
  onToggleMorphMode: () => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  onOpenWishDrawer: () => void;
  onOpenPosterStudio: () => void;
  onResetScene: () => void;
  zenMode: boolean;
  onToggleZenMode: () => void;
}

export function BottomDock({
  autoRotate,
  onToggleAutoRotate,
  morphMode,
  onToggleMorphMode,
  snowEnabled,
  onToggleSnow,
  onOpenWishDrawer,
  onOpenPosterStudio,
  onResetScene,
  zenMode,
  onToggleZenMode,
}: BottomDockProps) {
  const isNebula = morphMode === 'nebula';
  const reduceMotion = useReducedMotion();

  const items = [
    {
      id: 'rotate',
      label: '旋转',
      icon: RefreshCw,
      active: autoRotate,
      toggle: true,
      onClick: onToggleAutoRotate,
      title: autoRotate ? '暂停树身缓缓旋转' : '开启树身缓缓旋转',
    },
    {
      id: 'morph',
      label: isNebula ? '聚拢' : '绽放',
      icon: Sparkles,
      active: isNebula,
      toggle: true,
      onClick: onToggleMorphMode,
      title: isNebula ? '收束聚拢为许愿松' : '绽放为星海画卷',
    },
    {
      id: 'snow',
      label: '降雪',
      icon: Snowflake,
      active: snowEnabled,
      toggle: true,
      onClick: onToggleSnow,
      title: snowEnabled ? '暂歇冷青飘雪' : '开启冷青飘雪',
    },
    {
      id: 'wish',
      label: '许愿',
      icon: PenLine,
      active: false,
      toggle: false,
      primary: true,
      onClick: onOpenWishDrawer,
      title: '题写并悬挂竖排宣纸许愿签',
    },
    {
      id: 'share',
      label: '分享',
      icon: Share2,
      active: false,
      toggle: false,
      onClick: onOpenPosterStudio,
      title: '定制并保存东方竖版电子贺卡海报',
    },
    {
      id: 'reset',
      label: '重置',
      icon: RotateCcw,
      active: false,
      toggle: false,
      onClick: onResetScene,
      title: '重置视角与树形至初始正面状态',
    },
  ];

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: zenMode ? 'calc(100% - 14px)' : 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.7, delay: reduceMotion ? 0 : 0.65, ease: [0.16, 1, 0.3, 1] }}
      className="fixed left-1/2 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex flex-col items-center w-[calc(100%-1.5rem)] sm:w-auto"
      style={{ x: '-50%', maxWidth: 'min(660px, 95vw)' }}
    >
      <button
        type="button"
        onClick={onToggleZenMode}
        className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] tracking-[0.14em] text-[#A6B4CC] hover:text-[#F4F1EA] bg-[#0A1512]/90 border border-[#C9A86A]/35 rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0"
        title="按 H 键切换纯观赏模式"
      >
        {zenMode ? <ChevronUp className="w-3.5 h-3.5 text-[#C9A86A]" /> : <ChevronDown className="w-3.5 h-3.5 text-[#C9A86A]" />}
        <span>{zenMode ? '展开控制栏 · H' : '收起 · H'}</span>
      </button>

      <motion.nav
        aria-label="底部交互控制坞"
        aria-hidden={zenMode}
        className="w-full sm:w-auto bg-[#0A1512]/90 backdrop-blur-md border border-[#C9A86A]/70 rounded-full px-1.5 sm:px-4 py-1.5 sm:py-2 shadow-[0_14px_40px_rgba(0,0,0,0.55)]"
      >
        <div className="flex items-center gap-0.5 sm:gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={item.onClick}
                title={item.title}
                aria-label={item.title}
                aria-pressed={item.toggle ? item.active : undefined}
                tabIndex={zenMode ? -1 : 0}
                whileTap={reduceMotion || zenMode ? undefined : { scale: 0.95 }}
                className={`flex-1 sm:flex-none sm:min-w-[68px] min-w-0 flex flex-col items-center justify-center px-1 sm:px-2.5 py-1.5 rounded-full transition-colors cursor-pointer whitespace-nowrap border ${
                  item.primary
                    ? 'bg-[#D8BE8A] text-[#17231F] border-[#E6D2A9] hover:bg-[#E4CD9D]'
                    : item.active
                      ? 'bg-[#1D3933] text-[#F4F1EA] border-[#C9A86A]/45'
                      : 'text-[#C8D0CC] hover:text-[#F4F1EA] hover:bg-[#132521]/80 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${item.primary ? 'text-[#25342E]' : item.active ? 'text-[#C9A86A]' : 'text-[#C9A86A]/85'}`}
                  strokeWidth={1.6}
                />
                <span className="mt-1 text-[10px] sm:text-[11px] font-serif-cn tracking-[0.1em] sm:tracking-[0.14em] leading-none">
                  {item.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </motion.nav>
    </motion.div>
  );
}
