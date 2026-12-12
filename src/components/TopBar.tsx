import { Camera, CameraOff, ScrollText, SunMoon, Volume2, VolumeX } from 'lucide-react';
import { MOOD_CONFIGS } from '../data/defaults';
import { CameraStatus, GestureType, MoodPreset } from '../types';

interface TopBarProps {
  zenMode: boolean;
  mood: MoodPreset;
  audioEnabled: boolean;
  cameraStatus: CameraStatus;
  activeGesture: GestureType;
  wishCount: number;
  onToggleCamera: () => void;
  onCycleMood: () => void;
  onToggleAudio: () => void;
  onSelectImperialScroll: () => void;
}

const GESTURE_LABELS: Record<GestureType, string> = {
  none: '待识别',
  fist: '握拳聚树',
  open_palm: '张掌星海',
  pinch: '捏合赏签',
};

export function TopBar({
  zenMode,
  mood,
  audioEnabled,
  cameraStatus,
  activeGesture,
  wishCount,
  onToggleCamera,
  onCycleMood,
  onToggleAudio,
  onSelectImperialScroll,
}: TopBarProps) {
  const cameraActive = cameraStatus === 'active';
  const cameraLoading = cameraStatus === 'loading';
  const moodLabel = MOOD_CONFIGS[mood].label;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-20 flex items-start justify-between gap-6 px-6 sm:px-10 py-5 pointer-events-none transition-opacity duration-300 ${
        zenMode ? 'opacity-0' : 'opacity-100'
      }`}
    >
      {/* Top-Left Oriental Title: 墨染 · 许愿松 */}
      <div className="pointer-events-auto select-none">
        <h1 className="font-serif-cn font-light text-2xl sm:text-[28px] tracking-[0.22em] text-[#F4F1EA] leading-none whitespace-nowrap">
          墨染 · 许愿松
        </h1>
        <p className="mt-2 text-[11px] sm:text-xs font-serif-cn tracking-[0.18em] text-[#A6B4CC] whitespace-nowrap">
          <span>许愿签 {wishCount} 枚</span>
          <span className="mx-2 text-[#C9A86A]/45" aria-hidden="true">
            /
          </span>
          <span>轻拂枝影 · 飞雪静观</span>
          {cameraActive && (
            <>
              <span className="mx-2 text-[#C9A86A]/45" aria-hidden="true">
                /
              </span>
              <span className="text-[#C9A86A]">手势 · {GESTURE_LABELS[activeGesture]}</span>
            </>
          )}
        </p>
      </div>

      {/* Top-Right Delicate Gold-Outlined Utility Icons */}
      <div className="flex items-center gap-2.5 pointer-events-auto shrink-0">
        <button
          type="button"
          onClick={onToggleCamera}
          disabled={cameraLoading}
          title={cameraActive ? '关闭摄像头手势控制' : '开启摄像头隔空手势'}
          aria-label={cameraActive ? '关闭手势控制' : '开启手势控制'}
          className={`w-9 h-9 inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
            cameraActive
              ? 'bg-[#162B27] border-[#C9A86A] text-[#F4F1EA]'
              : 'bg-[#0A1512]/[0.72] border-[#C9A86A]/35 text-[#C9A86A] hover:border-[#C9A86A] hover:text-[#F4F1EA]'
          }`}
        >
          {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onCycleMood}
          title={`切换月夜意境（当前：${moodLabel}）`}
          aria-label={`切换光影意境：${moodLabel}`}
          className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#0A1512]/[0.72] border border-[#C9A86A]/35 text-[#C9A86A] hover:border-[#C9A86A] hover:text-[#F4F1EA] transition-colors cursor-pointer"
        >
          <SunMoon className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleAudio}
          title={audioEnabled ? '关闭古筝风铃清音' : '开启古筝风铃清音'}
          aria-label={audioEnabled ? '关闭雪夜清音' : '开启雪夜清音'}
          aria-pressed={audioEnabled}
          className={`w-9 h-9 inline-flex items-center justify-center rounded-full border transition-colors cursor-pointer ${
            audioEnabled
              ? 'bg-[#162B27] border-[#C9A86A] text-[#F4F1EA]'
              : 'bg-[#0A1512]/[0.72] border-[#C9A86A]/35 text-[#C9A86A] hover:border-[#C9A86A] hover:text-[#F4F1EA]'
          }`}
        >
          {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onSelectImperialScroll}
          title="聚焦赏析金榜题名卷轴"
          aria-label="查看金榜题名卷轴"
          className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-[#0A1512]/[0.72] border border-[#C9A86A]/35 text-[#C9A86A] hover:border-[#C9A86A] hover:text-[#F4F1EA] transition-colors cursor-pointer"
        >
          <ScrollText className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}
