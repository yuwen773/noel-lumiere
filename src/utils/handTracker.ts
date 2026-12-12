import { FilesetResolver, HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { GestureTelemetry, GestureType } from '../types';

const WASM_CDN_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

// Hand skeleton edges for minimalist gold-foil corner preview overlay
const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Classify raw gesture from 21 hand landmarks:
 * - pinch: thumb tip (4) and index tip (8) pinched closely while middle/ring stay relaxed
 * - fist: average fingertip-to-wrist distance is compact relative to palm length
 * - open_palm: fingers clearly extended
 */
function classifyLandmarks(landmarks: NormalizedLandmark[]): GestureType {
  const wrist = landmarks[0];
  const middleMcp = landmarks[9];
  const palmSize = Math.max(0.05, dist2D(wrist, middleMcp));

  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const pinchDist = dist2D(thumbTip, indexTip) / palmSize;
  const middleExt = dist2D(wrist, middleTip) / palmSize;
  const ringExt = dist2D(wrist, ringTip) / palmSize;
  const avgFourTips =
    (dist2D(wrist, indexTip) + middleExt * palmSize + ringExt * palmSize + dist2D(wrist, pinkyTip)) /
    (4 * palmSize);

  // Pinch takes precedence when thumb+index touch while other fingers are not tightly curled
  if (pinchDist < 0.34 && (middleExt > 1.25 || ringExt > 1.2)) {
    return 'pinch';
  }
  if (avgFourTips < 1.18) {
    return 'fist';
  }
  if (avgFourTips > 1.52) {
    return 'open_palm';
  }
  return 'none';
}

export interface HandTrackerCallbacks {
  onTelemetry: (telemetry: GestureTelemetry) => void;
  onStableGesture: (gesture: GestureType) => void;
  onError: (message: string) => void;
}

export class HandGestureTracker {
  private landmarker: HandLandmarker | null = null;
  private initialization: Promise<HandLandmarker> | null = null;
  private stream: MediaStream | null = null;
  private videoEl: HTMLVideoElement | null = null;
  private canvasEl: HTMLCanvasElement | null = null;
  private rafId = 0;
  private running = false;
  private lastVideoTime = -1;

  // Hysteresis debounce (~240ms) to avoid jittery gesture flips
  private pendingGesture: GestureType = 'none';
  private pendingSince = 0;
  private stableGesture: GestureType = 'none';

  public prepare(): Promise<void> {
    return this.ensureLandmarker().then(() => undefined);
  }

  private ensureLandmarker(): Promise<HandLandmarker> {
    if (this.landmarker) return Promise.resolve(this.landmarker);
    if (!this.initialization) {
      this.initialization = this.createLandmarker().catch((error) => {
        this.initialization = null;
        throw error;
      });
    }
    return this.initialization;
  }

  private async createLandmarker(): Promise<HandLandmarker> {
    const options = {
      runningMode: 'VIDEO' as const,
      numHands: 1,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.5,
    };

    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN_URL);
      return await HandLandmarker.createFromOptions(vision, {
        ...options,
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'GPU',
        },
      });
    } catch {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN_URL);
      return HandLandmarker.createFromOptions(vision, {
        ...options,
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'CPU',
        },
      });
    }
  }

  public async start(
    videoEl: HTMLVideoElement,
    canvasEl: HTMLCanvasElement,
    callbacks: HandTrackerCallbacks,
  ): Promise<boolean> {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      callbacks.onError('当前浏览器不支持摄像头访问，已为您保持鼠标与触控交互。');
      return false;
    }

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' },
        audio: false,
      });
      videoEl.srcObject = this.stream;
      await videoEl.play();
    } catch {
      callbacks.onError('未能开启摄像头权限，您可继续用鼠标拖拽、滚轮与底部控制栏完整体验。');
      this.stop();
      return false;
    }

    try {
      this.landmarker = await this.ensureLandmarker();
    } catch {
      callbacks.onError('手势模型加载失败，已自动切换为鼠标与触控操作模式。');
      this.stop();
      return false;
    }

    this.running = true;
    this.lastVideoTime = -1;
    this.stableGesture = 'none';
    this.pendingGesture = 'none';
    this.loop(callbacks);
    return true;
  }

  private loop = (callbacks: HandTrackerCallbacks) => {
    if (!this.running || !this.videoEl || !this.canvasEl || !this.landmarker) return;

    const video = this.videoEl;
    const canvas = this.canvasEl;
    const ctx = canvas.getContext('2d');

    if (video.readyState >= 2 && video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = video.currentTime;
      const now = performance.now();
      const result = this.landmarker.detectForVideo(video, now);

      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Subtle mirrored dark ink wash feed backdrop
        ctx.save();
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.globalAlpha = 0.34;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        ctx.restore();
      }

      const hand = result.landmarks?.[0];
      if (hand && hand.length === 21) {
        const rawGesture = classifyLandmarks(hand);
        const palm = hand[9];
        // Mirror X so moving hand right rotates right naturally
        const handX = (0.5 - palm.x) * 2;
        const handY = (0.5 - palm.y) * 2;

        if (rawGesture !== this.pendingGesture) {
          this.pendingGesture = rawGesture;
          this.pendingSince = now;
        } else if (now - this.pendingSince > 230 && rawGesture !== this.stableGesture) {
          this.stableGesture = rawGesture;
          callbacks.onStableGesture(rawGesture);
        }

        callbacks.onTelemetry({
          gesture: this.stableGesture,
          handX: Math.max(-1, Math.min(1, handX)),
          handY: Math.max(-1, Math.min(1, handY)),
          detected: true,
        });

        // Draw crisp gold-foil (#C9A86A) & cinnabar (#B03A2E) hand skeleton overlay
        if (ctx) {
          ctx.save();
          ctx.strokeStyle = 'rgba(201, 168, 106, 0.78)';
          ctx.lineWidth = 1.4;
          HAND_CONNECTIONS.forEach(([a, b]) => {
            const pa = hand[a];
            const pb = hand[b];
            ctx.beginPath();
            ctx.moveTo((1 - pa.x) * canvas.width, pa.y * canvas.height);
            ctx.lineTo((1 - pb.x) * canvas.width, pb.y * canvas.height);
            ctx.stroke();
          });

          hand.forEach((pt, idx) => {
            const x = (1 - pt.x) * canvas.width;
            const y = pt.y * canvas.height;
            const isTip = idx === 4 || idx === 8 || idx === 12 || idx === 16 || idx === 20;
            ctx.fillStyle = isTip && this.stableGesture === 'pinch' ? '#B03A2E' : '#F4F1EA';
            ctx.beginPath();
            ctx.arc(x, y, isTip ? 2.6 : 1.7, 0, Math.PI * 2);
            ctx.fill();
          });
          ctx.restore();
        }
      } else {
        callbacks.onTelemetry({
          gesture: 'none',
          handX: 0,
          handY: 0,
          detected: false,
        });
      }
    }

    this.rafId = requestAnimationFrame(() => this.loop(callbacks));
  };

  public stop() {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.videoEl) {
      this.videoEl.srcObject = null;
    }
    if (this.canvasEl) {
      const ctx = this.canvasEl.getContext('2d');
      ctx?.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
  }

  public dispose() {
    this.stop();
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
  }
}
