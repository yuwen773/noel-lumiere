import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { MousePointer2 } from 'lucide-react';
import { BottomDock } from './components/BottomDock';
import type { ChristmasTreeSceneHandle } from './components/ChristmasTreeScene';
import { GestureGuideModal } from './components/GestureGuideModal';
import { TopBar } from './components/TopBar';
import { WishDetailOverlay } from './components/WishDetailOverlay';
import { WishDrawer } from './components/WishDrawer';
import { loadSettings, loadWishes, saveSettings, saveWishes } from './data/defaults';
import {
  AmbienceSettings,
  CameraStatus,
  GestureTelemetry,
  GestureType,
  IMPERIAL_SCROLL_ID,
  MoodPreset,
  MorphMode,
  WishCard,
} from './types';
import type { HandGestureTracker } from './utils/handTracker';
import { soundscape } from './utils/soundscape';

const ChristmasTreeScene = lazy(() =>
  import('./components/ChristmasTreeScene').then((module) => ({ default: module.ChristmasTreeScene })),
);

const PosterStudioModal = lazy(() =>
  import('./components/PosterStudioModal').then((module) => ({ default: module.PosterStudioModal })),
);

const MOOD_ORDER: MoodPreset[] = ['daiqing_moon', 'osmanthus_glow', 'cinnabar_snow'];
const GESTURE_GUIDE_KEY = 'noel_lumiere_gesture_guide_seen_v1';

function ChristmasTreeLoading() {
  return (
    <div
      role="status"
      aria-label="正在加载三维圣诞树"
      className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-full border border-[#C9A86A]/20" />
        <span className="h-12 w-12 rotate-45 border border-[#C9A86A]/55 bg-[#C9A86A]/10 shadow-[0_0_36px_rgba(201,168,106,0.18)]" />
      </div>
      <p className="mt-6 font-serif-cn text-sm tracking-[0.24em] text-[#E6D2A9]">正在点亮黛青雪夜</p>
      <p className="mt-2 text-[11px] tracking-[0.08em] text-[#A6B4CC]/75">首次加载三维场景，请稍候</p>
    </div>
  );
}

function PosterStudioLoading({ open }: { open: boolean }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060E0C]/80 p-4 backdrop-blur-[3px]">
      <div
        role="status"
        aria-label="正在载入贺卡工作室"
        className="w-full max-w-[900px] max-h-[94dvh] overflow-y-auto custom-scroll border border-[#C9A86A]/30 bg-[#0A1512] p-6 shadow-[0_24px_72px_rgba(0,0,0,0.7)] sm:p-7"
      >
        <div className="h-6 w-56 animate-pulse bg-[#1D3933]/70" />
        <div className="mt-3 h-3 w-80 max-w-full animate-pulse bg-[#1D3933]/45" />
        <div className="mt-7 grid grid-cols-1 gap-7 md:grid-cols-[310px_1fr]">
          <div className="mx-auto aspect-[2/3] w-full max-w-[290px] animate-pulse border border-[#C9A86A]/20 bg-[#07100E]" />
          <div className="space-y-4">
            <div className="h-20 animate-pulse bg-[#12211F]" />
            <div className="h-11 animate-pulse bg-[#12211F]" />
            <div className="h-20 animate-pulse bg-[#12211F]" />
            <div className="h-24 animate-pulse bg-[#12211F]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const reduceMotion = useReducedMotion();
  const [morphMode, setMorphMode] = useState<MorphMode>('tree');
  const [autoRotate, setAutoRotate] = useState<boolean>(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [settings, setSettings] = useState<AmbienceSettings>(() => {
    const saved = loadSettings();
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? { ...saved, snowEnabled: false }
      : saved;
  });
  const [wishes, setWishes] = useState<WishCard[]>(loadWishes);
  const [activeWishId, setActiveWishId] = useState<string | null>(null);
  const [zenMode, setZenMode] = useState(false);

  const [wishDrawerOpen, setWishDrawerOpen] = useState(false);
  const [posterOpen, setPosterOpen] = useState(false);
  const [posterEverOpened, setPosterEverOpened] = useState(false);
  const [posterSnapshot, setPosterSnapshot] = useState<string | null>(null);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [gestureGuideOpen, setGestureGuideOpen] = useState(false);
  const [trackerPreparation, setTrackerPreparation] = useState<'idle' | 'preparing' | 'ready' | 'error'>('idle');
  const [activeGesture, setActiveGesture] = useState<GestureType>('none');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [sceneShouldLoad, setSceneShouldLoad] = useState(false);

  const sceneRef = useRef<ChristmasTreeSceneHandle | null>(null);
  const trackerRef = useRef<HandGestureTracker | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const gestureRef = useRef<GestureTelemetry>({
    gesture: 'none',
    handX: 0,
    handY: 0,
    detected: false,
  });

  const showToast = useCallback((msg: string, duration = 3600) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, duration);
  }, []);

  useEffect(() => {
    saveWishes(wishes);
  }, [wishes]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => setSceneShouldLoad(true));
    });
    return () => {
      window.cancelAnimationFrame(firstFrame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, []);

  useEffect(() => {
    return () => {
      soundscape.dispose();
      trackerRef.current?.dispose();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!gestureGuideOpen || trackerRef.current) return;

    let cancelled = false;
    setTrackerPreparation('preparing');
    void import('./utils/handTracker')
      .then(({ HandGestureTracker: Tracker }) => {
        if (cancelled) return;
        const tracker = new Tracker();
        trackerRef.current = tracker;
        return tracker.prepare();
      })
      .then(() => {
        if (!cancelled) setTrackerPreparation('ready');
      })
      .catch(() => {
        if (!cancelled) setTrackerPreparation('error');
      });

    return () => {
      cancelled = true;
    };
  }, [gestureGuideOpen]);

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      if (ev.key === 'Escape') {
        if (gestureGuideOpen) setGestureGuideOpen(false);
        else if (posterOpen) setPosterOpen(false);
        else if (wishDrawerOpen) setWishDrawerOpen(false);
        else if (activeWishId) setActiveWishId(null);
        return;
      }

      if (!isTyping && !gestureGuideOpen && (ev.key === 'h' || ev.key === 'H')) {
        setZenMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [posterOpen, wishDrawerOpen, activeWishId, gestureGuideOpen]);

  const handleChangeMorphMode = useCallback((nextMode: MorphMode) => {
    setMorphMode((prev) => {
      if (prev !== nextMode) {
        soundscape.playMorphCue(nextMode === 'nebula');
      }
      return nextMode;
    });
  }, []);

  const handleToggleMorphMode = useCallback(() => {
    setMorphMode((prev) => {
      const next: MorphMode = prev === 'tree' ? 'nebula' : 'tree';
      soundscape.playMorphCue(next === 'nebula');
      return next;
    });
  }, []);

  const handleToggleAutoRotate = useCallback(() => {
    setAutoRotate((prev) => !prev);
  }, []);

  const handleResetScene = useCallback(() => {
    setActiveWishId(null);
    setMorphMode('tree');
    setAutoRotate(true);
    sceneRef.current?.resetCamera();
    showToast('视角与许愿松已归位', 2000);
  }, [showToast]);

  const handleSelectWish = useCallback((id: string) => {
    setActiveWishId(id);
    soundscape.playFocusCue();
  }, []);

  const handleCloseWishDetail = useCallback(() => {
    setActiveWishId(null);
  }, []);

  const handleCycleMood = useCallback(() => {
    setSettings((prev) => {
      const idx = MOOD_ORDER.indexOf(prev.mood);
      const nextMood = MOOD_ORDER[(idx + 1) % MOOD_ORDER.length];
      return { ...prev, mood: nextMood };
    });
  }, []);

  const handleToggleSnow = useCallback(() => {
    setSettings((prev) => ({ ...prev, snowEnabled: !prev.snowEnabled }));
  }, []);

  const handleToggleAudio = useCallback(() => {
    setSettings((prev) => {
      const next = !prev.audioEnabled;
      if (next) {
        soundscape.start();
      } else {
        soundscape.stop();
      }
      return { ...prev, audioEnabled: next };
    });
  }, []);

  const handleAddWish = useCallback(
    (payload: Omit<WishCard, 'id' | 'createdAt'>) => {
      const newWish: WishCard = {
        ...payload,
        id: `wish-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        createdAt: Date.now(),
        isDefault: false,
      };
      setWishes((prev) => [newWish, ...prev]);
      soundscape.playHangWishCue();
      showToast('宣纸许愿签已悬于树梢');
      window.setTimeout(() => {
        setActiveWishId(newWish.id);
      }, 260);
    },
    [showToast],
  );

  const handleDeleteWish = useCallback(
    (id: string) => {
      setWishes((prev) => prev.filter((w) => w.id !== id));
      setActiveWishId(null);
      showToast('已取下该枚许愿签');
    },
    [showToast],
  );

  const handleOpenPosterStudio = useCallback(() => {
    const snap = sceneRef.current?.captureSnapshot() ?? null;
    setPosterSnapshot(snap);
    setPosterEverOpened(true);
    setPosterOpen(true);
  }, []);

  const handleRecapturePoster = useCallback(() => {
    const snap = sceneRef.current?.captureSnapshot() ?? null;
    setPosterSnapshot(snap);
    showToast('已重新定格当前 3D 视角', 2200);
  }, [showToast]);

  const handleStableGesture = useCallback(
    (gesture: GestureType) => {
      setActiveGesture(gesture);
      if (gesture === 'fist') {
        setActiveWishId(null);
        handleChangeMorphMode('tree');
      } else if (gesture === 'open_palm') {
        setActiveWishId(null);
        handleChangeMorphMode('nebula');
      } else if (gesture === 'pinch') {
        const nearestId = sceneRef.current?.pickNearestWishId() ?? IMPERIAL_SCROLL_ID;
        setActiveWishId(nearestId);
        soundscape.playFocusCue();
      }
    },
    [handleChangeMorphMode],
  );

  const handleStartCamera = useCallback(async () => {
    setGestureGuideOpen(false);
    try {
      localStorage.setItem(GESTURE_GUIDE_KEY, '1');
    } catch {
      // Storage can be unavailable in private browsing; the guide still works for this session.
    }

    setCameraStatus('loading');
    await new Promise((r) => requestAnimationFrame(r));

    const videoEl = videoRef.current;
    const canvasEl = overlayCanvasRef.current;
    if (!videoEl || !canvasEl) {
      setCameraStatus('idle');
      return;
    }

    try {
      const { HandGestureTracker: Tracker } = await import('./utils/handTracker');
      if (!trackerRef.current) {
        trackerRef.current = new Tracker();
      }

      const ok = await trackerRef.current.start(videoEl, canvasEl, {
        onTelemetry: (telemetry) => {
          gestureRef.current = telemetry;
        },
        onStableGesture: handleStableGesture,
        onError: (msg) => {
          setCameraStatus('error');
          showToast(msg, 4600);
          window.setTimeout(() => setCameraStatus('idle'), 300);
        },
      });

      if (ok) {
        setCameraStatus('active');
        showToast('手势识别已开启：握拳聚树 · 张掌星海 · 移掌旋转 · 捏合赏签', 4200);
      }
    } catch {
      setCameraStatus('idle');
      showToast('手势模块载入失败，您仍可拖动环视或使用底部控制栏。', 4600);
    }
  }, [handleStableGesture, showToast]);

  const handleToggleCamera = useCallback(() => {
    if (cameraStatus === 'active' || cameraStatus === 'loading') {
      trackerRef.current?.stop();
      gestureRef.current = { gesture: 'none', handX: 0, handY: 0, detected: false };
      setActiveGesture('none');
      setCameraStatus('idle');
      return;
    }

    let guideSeen = false;
    try {
      guideSeen = localStorage.getItem(GESTURE_GUIDE_KEY) === '1';
    } catch {
      guideSeen = false;
    }

    if (guideSeen) {
      void handleStartCamera();
    } else {
      setGestureGuideOpen(true);
    }
  }, [cameraStatus, handleStartCamera]);

  const handleWebglError = useCallback(() => {
    setWebglFailed(true);
  }, []);

  return (
    <main className="relative w-screen h-[100dvh] min-h-[100dvh] overflow-hidden bg-gradient-to-b from-[#12211F] to-[#0A1512] text-[#F4F1EA]">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 stage-vignette" />

      {/* Full-Viewport 3D Daiqing Snow Night Stage */}
      {!webglFailed ? (
        <motion.div
          className="absolute inset-0"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: reduceMotion ? 0 : 1.1, ease: 'easeOut' }}
        >
          {sceneShouldLoad ? (
            <Suspense fallback={<ChristmasTreeLoading />}>
              <ChristmasTreeScene
                ref={sceneRef}
                morphMode={morphMode}
                mood={settings.mood}
                snowEnabled={settings.snowEnabled}
                autoRotate={autoRotate}
                reducedMotion={Boolean(reduceMotion)}
                wishes={wishes}
                activeWishId={activeWishId}
                gestureRef={gestureRef}
                onSelectWish={handleSelectWish}
                onWebglError={handleWebglError}
              />
            </Suspense>
          ) : (
            <ChristmasTreeLoading />
          )}
        </motion.div>
      ) : (
        <div className="fixed inset-0 flex flex-col items-center justify-center p-8 text-center">
          <p className="font-calligraphy text-5xl text-[#F4F1EA] tracking-[0.2em]">金榜题名</p>
          <p className="mt-4 max-w-md text-sm font-serif-cn text-[#A6B4CC] leading-relaxed">
            当前环境暂不支持 WebGL 三维渲染，您仍可题写宣纸许愿签或定制东方竖版电子贺卡。
          </p>
        </div>
      )}

      {/* Top Oriental Title + Right Utility Icons */}
      <TopBar
        zenMode={zenMode}
        mood={settings.mood}
        audioEnabled={settings.audioEnabled}
        cameraStatus={cameraStatus}
        activeGesture={activeGesture}
        wishCount={wishes.length}
        onToggleCamera={handleToggleCamera}
        onCycleMood={handleCycleMood}
        onToggleAudio={handleToggleAudio}
        onSelectImperialScroll={() => handleSelectWish(IMPERIAL_SCROLL_ID)}
      />

      {/* Subtle Toast Feedback positioned above Bottom Dock */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            role="status"
            initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            className="fixed left-1/2 bottom-[118px] z-30 px-4 py-2 bg-[#0A1512]/95 border border-[#C9A86A]/45 text-xs font-serif-cn tracking-[0.1em] text-[#F4F1EA] shadow-[0_8px_24px_rgba(0,0,0,0.45)] whitespace-nowrap max-w-[calc(100vw-2rem)] text-center"
            style={{ x: '-50%' }}
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>

      {!zenMode && !activeWishId && !wishDrawerOpen && !posterOpen && !gestureGuideOpen && (
        <div className="hidden lg:flex fixed left-8 bottom-8 z-20 items-center gap-2 text-[11px] font-serif-cn tracking-[0.12em] text-[#A6B4CC]/80 pointer-events-none">
          <MousePointer2 className="w-3.5 h-3.5 text-[#C9A86A]/70" strokeWidth={1.5} />
          <span>拖动环视 · 滚轮缩放</span>
        </div>
      )}

      {/* Compact Corner Hand Skeleton Preview (Mounted ONLY when camera is loading/active) */}
      {(cameraStatus === 'loading' || cameraStatus === 'active') && (
        <aside
          aria-label="手势识别预览"
          className={`fixed right-5 bottom-[118px] z-20 w-[184px] bg-[#0A1512]/[0.88] border border-[#C9A86A]/35 p-2 shadow-[0_12px_32px_rgba(0,0,0,0.5)] transition-opacity duration-300 ${
            zenMode ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="relative w-full h-[126px] bg-[#07100E] border border-[#C9A86A]/15 overflow-hidden">
            <video ref={videoRef} playsInline muted className="hidden" />
            <canvas ref={overlayCanvasRef} width={168} height={126} className="w-full h-full block" />
            {cameraStatus === 'loading' && (
              <div className="absolute inset-0 flex items-center justify-center text-[11px] font-serif-cn text-[#A6B4CC] tracking-[0.1em]">
                正在载入手势模型…
              </div>
            )}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-[#A6B4CC] tracking-[0.06em]">
            <span>握拳聚 · 张掌散</span>
            <span className="text-[#C9A86A]">捏合赏签</span>
          </div>
        </aside>
      )}

      {/* Complete 6-Action Collapsible Ink-Cyan Bottom Control Dock */}
      <BottomDock
        autoRotate={autoRotate}
        onToggleAutoRotate={handleToggleAutoRotate}
        morphMode={morphMode}
        onToggleMorphMode={handleToggleMorphMode}
        snowEnabled={settings.snowEnabled}
        onToggleSnow={handleToggleSnow}
        onOpenWishDrawer={() => setWishDrawerOpen(true)}
        onOpenPosterStudio={handleOpenPosterStudio}
        onResetScene={handleResetScene}
        zenMode={zenMode}
        onToggleZenMode={() => setZenMode((prev) => !prev)}
      />

      {/* Focused Xuan-Paper Wish Slip or Imperial Scroll Reader */}
      <WishDetailOverlay
        activeWishId={activeWishId}
        wishes={wishes}
        onClose={handleCloseWishDetail}
        onSelectWish={handleSelectWish}
        onDeleteWish={handleDeleteWish}
      />

      {/* First-run camera permission and gesture guide */}
      <GestureGuideModal
        open={gestureGuideOpen}
        preparation={trackerPreparation}
        onClose={() => setGestureGuideOpen(false)}
        onStart={() => void handleStartCamera()}
      />

      {/* Compose & Hang New Vertical Xuan-Paper Wish Slip */}
      <WishDrawer
        open={wishDrawerOpen}
        onClose={() => setWishDrawerOpen(false)}
        onAddWish={handleAddWish}
      />

      {/* Oriental Vertical Christmas Poster Studio, loaded on first use */}
      {posterEverOpened && (
        <Suspense fallback={<PosterStudioLoading open={posterOpen} />}>
          <PosterStudioModal
            open={posterOpen}
            snapshotDataUrl={posterSnapshot}
            onRecapture={handleRecapturePoster}
            onClose={() => setPosterOpen(false)}
          />
        </Suspense>
      )}
    </main>
  );
}
