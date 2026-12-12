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

  const items = [
    {
      id: 'rotate',
      label: '旋转',
      icon: RefreshCw,
      active: autoRotate,
      onClick: onToggleAutoRotate,
      title: autoRotate ? '暂停树身缓缓旋转' : '开启树身缓缓旋转',
    },
    {
      id: 'morph',
      label: isNebula ? '聚拢' : '绽放',
      icon: Sparkles,
      active: isNebula,
      onClick: onToggleMorphMode,
      title: isNebula ? '收束聚拢为许愿松' : '绽放为星海画卷',
    },
    {
      id: 'snow',
      label: '降雪',
      icon: Snowflake,
      active: snowEnabled,
      onClick: onToggleSnow,
      title: snowEnabled ? '暂歇冷青飘雪' : '开启冷青飘雪',
    },
    {
      id: 'wish',
      label: '许愿',
      icon: PenLine,
      active: false,
      onClick: onOpenWishDrawer,
      title: '题写并悬挂竖排宣纸许愿签',
    },
    {
      id: 'share',
      label: '分享',
      icon: Share2,
      active: false,
      onClick: onOpenPosterStudio,
      title: '定制并保存东方竖版电子贺卡海报',
    },
    {
      id: 'reset',
      label: '重置',
      icon: RotateCcw,
      active: false,
      onClick: onResetScene,
      title: '重置视角与树形至初始正面状态',
    },
  ];

  return (
    <div
      className="fixed left-1/2 bottom-5 z-20 flex flex-col items-center transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
      style={{
        transform: zenMode ? 'translate(-50%, calc(100% - 14px))' : 'translate(-50%, 0)',
        maxWidth: 'min(660px, 95vw)',
      }}
    >
      {/* Existing Collapse Handle ("收起 · H") preserved as Dock Fold Button */}
      <button
        type="button"
        onClick={onToggleZenMode}
        className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] tracking-[0.14em] text-[#A6B4CC] hover:text-[#F4F1EA] bg-[#0A1512]/[0.88] border border-[#C9A86A]/35 rounded-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
        title="按 H 键切换纯观赏模式"
      >
        {zenMode ? (
          <ChevronUp className="w-3.5 h-3.5 text-[#C9A86A]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[#C9A86A]" />
        )}
        <span>{zenMode ? '展开控制栏 · H' : '收起 · H'}</span>
      </button>

      {/* Complete 6-Action Ink-Cyan Control Dock: rgba(10,21,18,0.88) + 1px #C9A86A gold-foil border */}
      <nav
        aria-label="底部交互控制坞"
        className="bg-[#0A1512]/[0.88] border border-[#C9A86A] rounded-full px-4 sm:px-6 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.55)]"
      >
        <div className="flex items-center gap-1 sm:gap-2">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                title={item.title}
                aria-pressed={item.active}
                className={`flex flex-col items-center justify-center min-w-[54px] sm:min-w-[68px] px-2.5 py-1.5 rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  item.active
                    ? 'bg-[#1D3933] text-[#F4F1EA] border border-[#C9A86A]/45'
                    : 'text-[#C8D0CC] hover:text-[#F4F1EA] hover:bg-[#132521]/80 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${item.active ? 'text-[#C9A86A]' : 'text-[#C9A86A]/85'}`}
                  strokeWidth={1.6}
                />
                <span className="mt-1 text-[11px] font-serif-cn tracking-[0.14em] leading-none">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
