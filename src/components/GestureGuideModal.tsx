import { Camera, Hand, LoaderCircle, Move, ScanLine, ShieldCheck } from 'lucide-react';
import { ModalShell } from './ModalShell';

interface GestureGuideModalProps {
  open: boolean;
  preparation: 'idle' | 'preparing' | 'ready' | 'error';
  onClose: () => void;
  onStart: () => void;
}

const GESTURES = [
  {
    icon: Hand,
    title: '握拳聚树',
    description: '收起五指，星海便会重新聚拢成许愿松。',
  },
  {
    icon: ScanLine,
    title: '张掌绽放',
    description: '自然张开手掌，让枝梢与灯火化作流动星海。',
  },
  {
    icon: Move,
    title: '移掌与捏合',
    description: '左右移掌旋转视角，拇指与食指捏合即可赏签。',
  },
];

export function GestureGuideModal({ open, preparation, onClose, onStart }: GestureGuideModalProps) {
  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title="隔空手势，轻拂许愿松"
      description="开启摄像头后，无需触碰屏幕即可控制圣诞树。建议站在光线均匀的位置，让手掌完整出现在画面中。"
      className="max-w-[560px]"
    >
      <div className="mt-5 divide-y divide-[#C9A86A]/15 border-y border-[#C9A86A]/15">
        {GESTURES.map(({ icon: Icon, title, description }) => (
          <div key={title} className="flex items-start gap-4 py-4">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#C9A86A]/35 bg-[#162B27] text-[#C9A86A]">
              <Icon className="h-4 w-4" strokeWidth={1.6} />
            </div>
            <div>
              <h3 className="font-serif-cn text-sm tracking-[0.12em] text-[#F4F1EA]">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#A6B4CC]">{description}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-[#A6B4CC]">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C9A86A]" strokeWidth={1.6} />
        <p>画面仅在你的浏览器中用于手势识别，不会上传或保存摄像头内容。</p>
      </div>

      <div role="status" className="mt-3 flex items-center gap-2 text-[11px] text-[#C9A86A]">
        {preparation === 'preparing' || preparation === 'idle' ? (
          <>
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" strokeWidth={1.6} />
            正在准备手势模型，可先阅读上方说明…
          </>
        ) : preparation === 'ready' ? (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-[#C9A86A]" />
            手势资源已就绪
          </>
        ) : (
          <>模型准备失败，开启时将自动重试；您仍可使用触控操作。</>
        )}
      </div>

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={onStart}
          className="inline-flex items-center gap-2 rounded-full border border-[#E6D2A9] bg-[#D8BE8A] px-5 py-2 text-xs tracking-[0.12em] text-[#17231F] transition-colors hover:bg-[#E4CD9D] active:scale-[0.98]"
        >
          <Camera className="h-3.5 w-3.5" strokeWidth={1.8} />
          开启手势控制
        </button>
      </div>
    </ModalShell>
  );
}
