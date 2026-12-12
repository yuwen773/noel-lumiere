import { useState } from 'react';
import { X } from 'lucide-react';
import { WishCard, WishSlipStyle } from '../types';

interface WishDrawerProps {
  open: boolean;
  onClose: () => void;
  onAddWish: (wish: Omit<WishCard, 'id' | 'createdAt'>) => void;
}

const PAPER_OPTIONS: { id: WishSlipStyle; label: string; swatch: string; text: string }[] = [
  { id: 'xuan_cinnabar', label: '素宣朱印', swatch: '#F2ECE0', text: '#1C2522' },
  { id: 'gold_fleck_cyan', label: '洒金青笺', swatch: '#162925', text: '#F4F1EA' },
  { id: 'cinnabar_slip', label: '绯红题签', swatch: '#4E1E19', text: '#F4F1EA' },
];

const SEAL_PRESETS = ['金榜', '折桂', '顺遂', '岁安', '嘉愿', '胜意'];

export function WishDrawer({ open, onClose, onAddWish }: WishDrawerProps) {
  const [author, setAuthor] = useState('');
  const [message, setMessage] = useState('');
  const [sealText, setSealText] = useState('金榜');
  const [style, setStyle] = useState<WishSlipStyle>('xuan_cinnabar');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMsg = message.trim();
    if (!trimmedMsg) {
      setError('请写下一句冬夜祈愿寄语');
      return;
    }
    onAddWish({
      author: author.trim() || '听雪客',
      message: trimmedMsg.slice(0, 44),
      sealText: (sealText.trim() || '嘉愿').slice(0, 2),
      style,
    });
    setAuthor('');
    setMessage('');
    setError('');
    onClose();
  };

  const activePaper = PAPER_OPTIONS.find((p) => p.id === style) ?? PAPER_OPTIONS[0];
  const previewText = message.trim() || '愿冬夜伏案终得回响，来年春风得意，金榜题名。';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#060E0C]/75"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="悬挂宣纸许愿签"
        className="w-full max-w-[660px] bg-[#0A1512] border border-[#C9A86A]/25 p-6 sm:p-8 shadow-[0_24px_64px_rgba(0,0,0,0.65)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#C9A86A]/20">
          <div>
            <h2 className="font-display font-light text-xl tracking-[0.2em] text-[#F4F1EA]">
              题写宣纸许愿签
            </h2>
            <p className="mt-1 text-xs text-[#A6B4CC]">
              落笔成签，即刻悬于黛青圣诞树枝梢，并保存在本地浏览器。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭窗口"
            className="p-1.5 text-[#A6B4CC] hover:text-[#F4F1EA] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-[1fr_190px] gap-6 items-start">
          {/* Left Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="wish-message" className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-1.5">
                祈愿寄语（最多 44 字）
              </label>
              <textarea
                id="wish-message"
                rows={3}
                maxLength={44}
                value={message}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError('');
                }}
                placeholder="例如：愿今冬考场从容落笔，来年春风得意，金榜题名。"
                className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3.5 py-2.5 text-sm font-serif-cn text-[#F4F1EA] placeholder:text-[#A6B4CC]/45 resize-none"
              />
              <div className="mt-1 flex items-center justify-between text-[11px]">
                <span className="text-[#B03A2E]">{error}</span>
                <span className="font-mono-nums text-[#A6B4CC]">{message.length}/44</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="wish-author" className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-1.5">
                  落款署名
                </label>
                <input
                  id="wish-author"
                  type="text"
                  maxLength={6}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="听雪客"
                  className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3 py-2 text-sm font-serif-cn text-[#F4F1EA] placeholder:text-[#A6B4CC]/45"
                />
              </div>

              <div>
                <label htmlFor="wish-seal" className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-1.5">
                  朱砂印章（1-2字）
                </label>
                <input
                  id="wish-seal"
                  type="text"
                  maxLength={2}
                  value={sealText}
                  onChange={(e) => setSealText(e.target.value)}
                  placeholder="金榜"
                  className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3 py-2 text-sm font-serif-cn text-[#F4F1EA] placeholder:text-[#A6B4CC]/45"
                />
              </div>
            </div>

            {/* Quick Seal Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {SEAL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setSealText(preset)}
                  className={`px-2.5 py-1 text-xs font-serif-cn border transition-colors cursor-pointer whitespace-nowrap ${
                    sealText === preset
                      ? 'bg-[#B03A2E] text-[#F4F1EA] border-[#C9A86A]/50'
                      : 'bg-[#0D1C19] text-[#A6B4CC] border-[#C9A86A]/20 hover:text-[#F4F1EA]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            {/* Xuan Slip Paper Style */}
            <div>
              <span className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-2">笺纸样式</span>
              <div className="grid grid-cols-3 gap-2">
                {PAPER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    className={`flex items-center justify-center gap-2 px-2.5 py-2 text-xs border transition-colors cursor-pointer whitespace-nowrap ${
                      style === opt.id
                        ? 'bg-[#162B27] text-[#F4F1EA] border-[#C9A86A]/65'
                        : 'bg-[#0D1C19] text-[#A6B4CC] border-[#C9A86A]/20 hover:text-[#F4F1EA]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 border border-[#C9A86A]/50 shrink-0"
                      style={{ backgroundColor: opt.swatch }}
                    />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs tracking-[0.1em] text-[#A6B4CC] hover:text-[#F4F1EA] border border-[#C9A86A]/20 transition-colors cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs tracking-[0.14em] text-[#F4F1EA] bg-[#B03A2E] hover:bg-[#993026] border border-[#C9A86A]/45 transition-colors cursor-pointer"
              >
                悬签上树
              </button>
            </div>
          </form>

          {/* Right Live Vertical Xuan Slip Preview */}
          <div className="hidden md:flex flex-col items-center">
            <div className="w-px h-5 bg-[#C9A86A]/60" />
            <div
              className="relative w-[156px] h-[320px] p-4 border border-[#C9A86A]/65 flex flex-col justify-between select-none"
              style={{ backgroundColor: activePaper.swatch, color: activePaper.text }}
            >
              <div className="pointer-events-none absolute inset-1.5 border border-[#C9A86A]/35" />
              <div className="text-center border-b border-[#C9A86A]/30 pb-1.5">
                <span className="font-calligraphy text-2xl tracking-[0.16em]">
                  {(sealText || '嘉愿').slice(0, 2)}
                </span>
              </div>
              <div className="flex-1 flex items-center justify-center overflow-hidden py-2">
                <p className="writing-vertical font-serif-cn text-[12px] leading-[1.8] tracking-[0.12em] max-h-[190px] overflow-hidden">
                  {previewText}
                </p>
              </div>
              <div className="flex items-end justify-between pt-1">
                <span className="text-[10px] font-serif-cn opacity-75 truncate max-w-[80px]">
                  {author.trim() || '听雪客'}
                </span>
                <span className="w-6 h-6 bg-[#B03A2E] text-[#F4F1EA] text-[9px] font-calligraphy flex items-center justify-center border border-[#C9A86A]/45 shrink-0">
                  {(sealText || '嘉愿').slice(0, 2)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
