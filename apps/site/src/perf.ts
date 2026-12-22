/**
 * How much the device can comfortably draw, decided once at start-up (F-54): "low" for devices that would struggle
 * (few cores, little memory, data saver on, or a phone-sized touch screen), "high" otherwise. Effects look right on
 * "low" first; "high" only adds. The home page's world also watches its own pace (world/engine.ts).
 */
let tier: 'low' | 'high' | undefined;

export function deviceTier(): 'low' | 'high' {
  if (tier) return tier;
  if (typeof window === 'undefined') return 'high';
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = nav.hardwareConcurrency || 8;
  const memory = nav.deviceMemory || 8;
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  tier = nav.connection?.saveData || cores <= 4 || memory <= 4 || phone ? 'low' : 'high';
  document.documentElement.dataset.tier = tier;
  return tier;
}
