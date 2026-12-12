import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Check, Copy, Download, X } from 'lucide-react';
import { PosterTheme } from '../types';
import { drawCinnabarSeal } from '../utils/textures';

interface PosterStudioModalProps {
  open: boolean;
  snapshotDataUrl: string | null;
  onRecapture: () => void;
  onClose: () => void;
}

const POSTER_THEMES: { id: PosterTheme; label: string; desc: string }[] = [
  { id: 'daiqing_night', label: '黛青夜雪', desc: '深邃墨青留白配淡金细线' },
  { id: 'xuan_gold', label: '素宣金箔', desc: '温润宣纸底纹配墨韵题字' },
  { id: 'cinnabar_title', label: '朱砂题名', desc: '沉静玄墨纸面配朱砂落印' },
];

const TITLE_PRESETS = ['金榜题名', '岁末清欢', '冬夜折桂', '雪夜安澜'];

export function PosterStudioModal({
  open,
  snapshotDataUrl,
  onRecapture,
  onClose,
}: PosterStudioModalProps) {
  const [theme, setTheme] = useState<PosterTheme>('daiqing_night');
  const [mainTitle, setMainTitle] = useState('金榜题名');
  const [recipient, setRecipient] = useState('致亲友');
  const [blessing, setBlessing] = useState('雪落青松静，灯火照长卷。愿今冬所有期许皆有回响，岁岁安澜，金榜题名。');
  const [signature, setSignature] = useState('岁安堂敬赠');
  const [sealText, setSealText] = useState('折桂');
  const [copied, setCopied] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const renderPosterCanvas = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Ensure Ma Shan Zheng brush font is ready before drawing
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const W = 1080;
    const H = 1620; // Classic Oriental vertical scroll poster ratio (2:3)
    canvas.width = W;
    canvas.height = H;

    const palette =
      theme === 'xuan_gold'
        ? {
            bgTop: '#F4EFE3',
            bgBottom: '#EAE2D0',
            textMain: '#1A2320',
            textSub: 'rgba(26, 35, 32, 0.62)',
            gold: '#C9A86A',
            frameLine: 'rgba(201, 168, 106, 0.68)',
            imgFrameBg: '#0E1C19',
          }
        : theme === 'cinnabar_title'
          ? {
              bgTop: '#151B19',
              bgBottom: '#0C1210',
              textMain: '#F4F1EA',
              textSub: '#A6B4CC',
              gold: '#C9A86A',
              frameLine: 'rgba(201, 168, 106, 0.42)',
              imgFrameBg: '#0A1512',
            }
          : {
              bgTop: '#12211F',
              bgBottom: '#0A1512',
              textMain: '#F4F1EA',
              textSub: '#A6B4CC',
              gold: '#C9A86A',
              frameLine: 'rgba(201, 168, 106, 0.36)',
              imgFrameBg: '#0A1512',
            };

    // 1. Generous Negative Space Oriental Backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, palette.bgTop);
    bgGrad.addColorStop(1, palette.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle paper grain & restrained gold flecks
    ctx.save();
    let s = 4219;
    const rand = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 65; i++) {
      const fx = rand() * W;
      const fy = rand() * H;
      const fw = 2 + rand() * 5;
      const fh = 1.5 + rand() * 4;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(rand() * Math.PI);
      ctx.fillStyle = '#C9A86A';
      ctx.globalAlpha = theme === 'xuan_gold' ? 0.22 : 0.14;
      ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      ctx.restore();
    }
    ctx.restore();

    // 2. Ultra-thin Gold-Foil Outer & Inner Hairline Framing (#C9A86A)
    ctx.strokeStyle = palette.frameLine;
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 56, W - 112, H - 112);
    ctx.strokeStyle = 'rgba(201, 168, 106, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(72, 72, W - 144, H - 144);

    // 3. Top Header Line: Wide-tracked Cormorant Garamond Light brand mark + year note
    ctx.save();
    ctx.fillStyle = palette.textSub;
    ctx.font = '300 22px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('N O Ë L   L U M I È R E', 112, 134);

    ctx.textAlign = 'right';
    ctx.font = '400 20px "Noto Serif SC", serif';
    ctx.fillText('丙午冬月 · 黛青雪夜', W - 112, 134);
    ctx.restore();

    // 4. Framed 3D Daiqing Christmas Tree Snapshot (with breathing margins)
    const imgX = 112;
    const imgY = 178;
    const imgW = W - 224;
    const imgH = 820;

    ctx.fillStyle = palette.imgFrameBg;
    ctx.fillRect(imgX, imgY, imgW, imgH);

    if (snapshotDataUrl) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          // Center-crop cover draw preserving aspect ratio cleanly
          const srcRatio = img.width / img.height;
          const dstRatio = imgW / imgH;
          let sx = 0;
          let sy = 0;
          let sw = img.width;
          let sh = img.height;
          if (srcRatio > dstRatio) {
            sw = img.height * dstRatio;
            sx = (img.width - sw) / 2;
          } else {
            sh = img.width / dstRatio;
            sy = (img.height - sh) / 2;
          }
          ctx.drawImage(img, sx, sy, sw, sh, imgX, imgY, imgW, imgH);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = snapshotDataUrl;
      });
    }

    // Fine gold-foil frame around artwork
    ctx.strokeStyle = 'rgba(201, 168, 106, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(imgX, imgY, imgW, imgH);

    // Optional subtle cinnabar bookmark strip for cinnabar_title theme
    if (theme === 'cinnabar_title') {
      ctx.fillStyle = '#B03A2E';
      ctx.fillRect(W - 186, imgY + 28, 46, 176);
      ctx.save();
      ctx.fillStyle = '#F4F1EA';
      ctx.font = '400 26px "Ma Shan Zheng", "Noto Serif SC", serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      Array.from((mainTitle || '金榜题名').slice(0, 4)).forEach((ch, idx) => {
        ctx.fillText(ch, W - 163, imgY + 58 + idx * 38);
      });
      ctx.restore();
    }

    // 5. Lower Editorial Negative Space: Real Brush Calligraphy Title + Refined Small Serif Copy + Cinnabar Seal
    const lowerTop = imgY + imgH + 74;

    // Right side vertical real brush calligraphy title (`Ma Shan Zheng`)
    const titleChars = Array.from((mainTitle.trim() || '金榜题名').slice(0, 4));
    ctx.save();
    ctx.fillStyle = palette.textMain;
    ctx.font = '400 84px "Ma Shan Zheng", "Noto Serif SC", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleX = W - 178;
    titleChars.forEach((ch, idx) => {
      ctx.fillText(ch, titleX, lowerTop + 42 + idx * 96);
    });
    ctx.restore();

    // Vertical hairline gold divider separating calligraphy title & prose
    ctx.strokeStyle = 'rgba(201, 168, 106, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(W - 252, lowerTop + 8);
    ctx.lineTo(W - 252, H - 126);
    ctx.stroke();

    // Left editorial block: small refined serif typography with generous breathing room
    const textX = 118;
    const maxTextW = W - 418;

    ctx.save();
    ctx.fillStyle = '#C9A86A';
    ctx.font = '400 24px "Noto Serif SC", serif';
    ctx.textAlign = 'left';
    ctx.fillText(recipient.trim() || '致亲友', textX, lowerTop + 28);

    // Wrap small refined blessing prose cleanly
    ctx.fillStyle = palette.textMain;
    ctx.font = '300 27px "Noto Serif SC", serif';
    const chars = Array.from(blessing.trim() || '冬夜清寒，愿所有伏案皆有回响。');
    const lines: string[] = [];
    let currentLine = '';
    for (const ch of chars) {
      if (ch === '\n') {
        lines.push(currentLine);
        currentLine = '';
        continue;
      }
      const test = currentLine + ch;
      if (ctx.measureText(test).width > maxTextW && currentLine.length > 0) {
        lines.push(currentLine);
        currentLine = ch;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    lines.slice(0, 5).forEach((line, idx) => {
      ctx.fillText(line, textX, lowerTop + 98 + idx * 50);
    });

    // Bottom signature + Carved Cinnabar Red Seal (#B03A2E)
    const sigY = H - 144;
    ctx.fillStyle = palette.textSub;
    ctx.font = '400 22px "Noto Serif SC", serif';
    ctx.fillText(signature.trim() || '岁安堂敬赠', textX, sigY);
    ctx.restore();

    // Carved cinnabar seal next to signature
    const sigWidth = Math.min(260, (signature.trim().length || 5) * 24 + 28);
    drawCinnabarSeal(ctx, textX + sigWidth + 32, sigY - 8, 60, sealText.trim() || '折桂', false);
  }, [theme, mainTitle, recipient, blessing, signature, sealText, snapshotDataUrl]);

  useEffect(() => {
    if (open) {
      void renderPosterCanvas();
    }
  }, [open, renderPosterCanvas]);

  if (!open) return null;

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `Noel-Lumiere-${mainTitle || '冬夜贺卡'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const handleCopyText = async () => {
    const copyStr = `${recipient}：\n${blessing}\n—— ${signature} · ${mainTitle}`;
    try {
      await navigator.clipboard.writeText(copyStr);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#060E0C]/80"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="定制东方竖版圣诞贺卡海报"
        className="w-full max-w-[900px] max-h-[92vh] overflow-y-auto custom-scroll bg-[#0A1512] border border-[#C9A86A]/25 p-6 sm:p-7 shadow-[0_24px_72px_rgba(0,0,0,0.7)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#C9A86A]/20">
          <div>
            <h2 className="font-display font-light text-xl tracking-[0.2em] text-[#F4F1EA]">
              定制东方竖版贺卡海报
            </h2>
            <p className="mt-1 text-xs text-[#A6B4CC]">
              实时定格黛青雪夜 3D 圣诞树，大留白竖版构图，朱砂方印落款导出高清 PNG。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭贺卡工作室"
            className="p-1.5 text-[#A6B4CC] hover:text-[#F4F1EA] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-[310px_1fr] gap-7 items-start">
          {/* Left: Vertical Oriental Poster Live Preview */}
          <div className="flex flex-col items-center">
            <div className="w-full max-w-[290px] border border-[#C9A86A]/30 bg-[#07100E] p-2">
              <canvas
                ref={canvasRef}
                className="w-full h-auto block"
                style={{ aspectRatio: '2 / 3' }}
              />
            </div>
            <button
              type="button"
              onClick={onRecapture}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs tracking-[0.08em] text-[#C9A86A] hover:text-[#F4F1EA] border border-[#C9A86A]/25 hover:border-[#C9A86A]/50 transition-colors cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>重新定格当前 3D 视角</span>
            </button>
          </div>

          {/* Right: Editorial Controls */}
          <div className="space-y-4">
            {/* Poster Theme Selector */}
            <div>
              <span className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-2">东方竖版版式</span>
              <div className="grid grid-cols-3 gap-2">
                {POSTER_THEMES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTheme(item.id)}
                    className={`px-3 py-2.5 text-left border transition-colors cursor-pointer ${
                      theme === item.id
                        ? 'bg-[#162B27] border-[#C9A86A]/65 text-[#F4F1EA]'
                        : 'bg-[#0D1C19] border-[#C9A86A]/20 text-[#A6B4CC] hover:text-[#F4F1EA]'
                    }`}
                  >
                    <div className="text-xs font-serif-cn tracking-[0.12em]">{item.label}</div>
                    <div className="mt-0.5 text-[10px] opacity-70 truncate">{item.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Brush Title + Presets */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="poster-title" className="text-xs tracking-[0.12em] text-[#A6B4CC]">
                  毛笔题字（最多 4 字）
                </label>
                <div className="flex items-center gap-1.5">
                  {TITLE_PRESETS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setMainTitle(t)}
                      className={`text-[11px] font-serif-cn px-1.5 py-0.5 transition-colors cursor-pointer ${
                        mainTitle === t ? 'text-[#C9A86A] underline underline-offset-4' : 'text-[#A6B4CC] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="poster-title"
                type="text"
                maxLength={4}
                value={mainTitle}
                onChange={(e) => setMainTitle(e.target.value)}
                className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3.5 py-2 text-base font-calligraphy tracking-[0.2em] text-[#F4F1EA]"
              />
            </div>

            {/* Recipient & Signature & Seal */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="poster-recipient" className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-1.5">
                  称谓
                </label>
                <input
                  id="poster-recipient"
                  type="text"
                  maxLength={10}
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3 py-2 text-xs font-serif-cn text-[#F4F1EA]"
                />
              </div>
              <div>
                <label htmlFor="poster-sig" className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-1.5">
                  落款
                </label>
                <input
                  id="poster-sig"
                  type="text"
                  maxLength={10}
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3 py-2 text-xs font-serif-cn text-[#F4F1EA]"
                />
              </div>
              <div>
                <label htmlFor="poster-seal" className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-1.5">
                  朱砂印章
                </label>
                <input
                  id="poster-seal"
                  type="text"
                  maxLength={2}
                  value={sealText}
                  onChange={(e) => setSealText(e.target.value)}
                  className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3 py-2 text-xs font-serif-cn text-[#F4F1EA]"
                />
              </div>
            </div>

            {/* Blessing Message */}
            <div>
              <label htmlFor="poster-blessing" className="block text-xs tracking-[0.12em] text-[#A6B4CC] mb-1.5">
                冬夜祝词（留白构图，精简更雅致）
              </label>
              <textarea
                id="poster-blessing"
                rows={3}
                maxLength={70}
                value={blessing}
                onChange={(e) => setBlessing(e.target.value)}
                className="w-full bg-[#0D1C19] border border-[#C9A86A]/25 focus:border-[#C9A86A] focus:outline-none px-3.5 py-2.5 text-sm font-serif-cn text-[#F4F1EA] leading-relaxed resize-none"
              />
            </div>

            {/* Export Actions */}
            <div className="pt-3 flex flex-wrap items-center justify-end gap-3 border-t border-[#C9A86A]/20">
              <button
                type="button"
                onClick={handleCopyText}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs tracking-[0.1em] text-[#F4F1EA] bg-[#12211F] hover:bg-[#192F2B] border border-[#C9A86A]/25 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#C9A86A]" /> : <Copy className="w-3.5 h-3.5 text-[#C9A86A]" />}
                <span>{copied ? '已复制祝词' : '复制祝福语'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs tracking-[0.14em] text-[#F4F1EA] bg-[#B03A2E] hover:bg-[#993026] border border-[#C9A86A]/45 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>保存高清海报 PNG</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
