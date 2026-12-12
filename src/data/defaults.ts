import { AmbienceSettings, MoodConfig, MoodPreset, WishCard } from '../types';

export const WISHES_STORAGE_KEY = 'noel_lumiere_daiqing_wishes_v1';
export const SETTINGS_STORAGE_KEY = 'noel_lumiere_daiqing_settings_v1';

export const IMPERIAL_SCROLL_DETAIL = {
  title: '金榜题名',
  subtitle: '丙午冬月 · 折桂嘉愿',
  message:
    '寒雪映青松，灯火照长卷。愿所有挑灯伏案的冬夜皆有回响，笔锋所至，落纸生花，岁末安澜，金榜题名。',
  author: '岁安堂题',
  sealText: '折桂',
};

export const DEFAULT_WISHES: WishCard[] = [
  {
    id: 'wish-default-1',
    author: '林听雪',
    message: '连捷登科，冬夜伏案终得回响，金榜题名。',
    style: 'xuan_cinnabar',
    sealText: '登科',
    createdAt: 1765411200000,
    isDefault: true,
  },
  {
    id: 'wish-default-2',
    author: '沈墨青',
    message: '学业有成，雪落青松静，案头灯火长。',
    style: 'xuan_cinnabar',
    sealText: '有成',
    createdAt: 1765414800000,
    isDefault: true,
  },
  {
    id: 'wish-default-3',
    author: '苏折桂',
    message: '折得寒枝一缕香，寄与知己，岁岁平安。',
    style: 'xuan_cinnabar',
    sealText: '折桂',
    createdAt: 1765418400000,
    isDefault: true,
  },
  {
    id: 'wish-default-4',
    author: '顾晚舟',
    message: '今冬考场从容落笔，满载而归，前程似锦。',
    style: 'xuan_cinnabar',
    sealText: '高中',
    createdAt: 1765422000000,
    isDefault: true,
  },
  {
    id: 'wish-default-5',
    author: '谢清欢',
    message: '冬日虽寒，自有清欢，愿家人无恙常安。',
    style: 'xuan_cinnabar',
    sealText: '岁安',
    createdAt: 1765425600000,
    isDefault: true,
  },
  {
    id: 'wish-default-6',
    author: '江见月',
    message: '一笺寄寒雪，万事胜意来，不负韶华。',
    style: 'gold_fleck_cyan',
    sealText: '胜意',
    createdAt: 1765429200000,
    isDefault: true,
  },
  {
    id: 'wish-default-7',
    author: '温知遥',
    message: '松雪映华灯，笔下生春风，顺遂安澜。',
    style: 'xuan_cinnabar',
    sealText: '顺遂',
    createdAt: 1765432800000,
    isDefault: true,
  },
];

export const DEFAULT_SETTINGS: AmbienceSettings = {
  mood: 'daiqing_moon',
  snowEnabled: true,
  audioEnabled: false,
};

export const MOOD_CONFIGS: Record<MoodPreset, MoodConfig> = {
  daiqing_moon: {
    id: 'daiqing_moon',
    label: '黛青月夜',
    moonColor: 0xcfe3e2,
    moonIntensity: 1.55,
    goldPointColor: 0xf0d39a,
    goldPointIntensity: 2.35,
    ambientSky: 0x8aa6a4,
    ambientGround: 0x070e0c,
    ambientIntensity: 0.25,
    fogColor: 0x0f1e1b,
    fogDensity: 0.025,
    bgTop: '#12211F',
    bgBottom: '#0A1512',
  },
  osmanthus_glow: {
    id: 'osmanthus_glow',
    label: '金桂微光',
    moonColor: 0xc7dbd9,
    moonIntensity: 1.38,
    goldPointColor: 0xf5dc9f,
    goldPointIntensity: 2.75,
    ambientSky: 0x7e9691,
    ambientGround: 0x08100d,
    ambientIntensity: 0.24,
    fogColor: 0x10201d,
    fogDensity: 0.024,
    bgTop: '#142420',
    bgBottom: '#0A1512',
  },
  cinnabar_snow: {
    id: 'cinnabar_snow',
    label: '松雪朱砂',
    moonColor: 0xd6e6e5,
    moonIntensity: 1.62,
    goldPointColor: 0xebc694,
    goldPointIntensity: 2.45,
    ambientSky: 0x7b9895,
    ambientGround: 0x0a1110,
    ambientIntensity: 0.23,
    fogColor: 0x0e1c19,
    fogDensity: 0.027,
    bgTop: '#111F1D',
    bgBottom: '#0A1512',
  },
};

export function loadWishes(): WishCard[] {
  try {
    const raw = localStorage.getItem(WISHES_STORAGE_KEY);
    if (!raw) return DEFAULT_WISHES;
    const parsed = JSON.parse(raw) as WishCard[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_WISHES;
    // Preserve user wishes while upgrading default slips so 7 balanced white Xuan slips appear
    const userWishes = parsed.filter((w) => !w.isDefault);
    return [...userWishes, ...DEFAULT_WISHES];
  } catch {
    return DEFAULT_WISHES;
  }
}

export function saveWishes(wishes: WishCard[]): void {
  try {
    localStorage.setItem(WISHES_STORAGE_KEY, JSON.stringify(wishes));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSettings(): AmbienceSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AmbienceSettings>;
    return {
      mood: parsed.mood && parsed.mood in MOOD_CONFIGS ? parsed.mood : DEFAULT_SETTINGS.mood,
      snowEnabled: typeof parsed.snowEnabled === 'boolean' ? parsed.snowEnabled : DEFAULT_SETTINGS.snowEnabled,
      audioEnabled: false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AmbienceSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
