export type MorphMode = 'tree' | 'nebula';

export type MoodPreset = 'daiqing_moon' | 'osmanthus_glow' | 'cinnabar_snow';

export type WishSlipStyle = 'xuan_cinnabar' | 'gold_fleck_cyan' | 'cinnabar_slip';

export type PosterTheme = 'daiqing_night' | 'xuan_gold' | 'cinnabar_title';

export type GestureType = 'none' | 'fist' | 'open_palm' | 'pinch';

export type CameraStatus = 'idle' | 'loading' | 'active' | 'error';

export interface WishCard {
  id: string;
  author: string;
  message: string;
  style: WishSlipStyle;
  sealText: string;
  createdAt: number;
  isDefault?: boolean;
}

export interface AmbienceSettings {
  mood: MoodPreset;
  snowEnabled: boolean;
  audioEnabled: boolean;
}

export interface GestureTelemetry {
  gesture: GestureType;
  handX: number; // -1 (left) to 1 (right), mirrored for natural control
  handY: number; // -1 (bottom) to 1 (top)
  detected: boolean;
}

export const IMPERIAL_SCROLL_ID = '__imperial_scroll__';

export interface MoodConfig {
  id: MoodPreset;
  label: string;
  moonColor: number;
  moonIntensity: number;
  goldPointColor: number;
  goldPointIntensity: number;
  ambientSky: number;
  ambientGround: number;
  ambientIntensity: number;
  fogColor: number;
  fogDensity: number;
  bgTop: string;
  bgBottom: string;
}
