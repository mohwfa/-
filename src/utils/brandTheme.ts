/**
 * تطبيق لون هوية المؤسسة على واجهة البرنامج نفسها.
 * الواجهة مبنية على درجات اللون الأخضر (emerald / teal) في Tailwind، وكل درجة متغير CSS،
 * فنعيد تعريف هذه المتغيرات بدرجات مشتقة من لون الهوية.
 */
import { useEffect } from 'react';
import type { ThemeMode } from '../types';

const DEFAULT_UI_COLOR = '#047857';
const STYLE_ID = 'sf-brand-theme';

// نسبة لون الهوية في كل درجة: الفاتحة تُمزج مع الأبيض، والداكنة مع الأسود
const LIGHT: Array<[number, number]> = [
  [50, 7],
  [100, 14],
  [200, 27],
  [300, 45],
  [400, 68],
  [500, 86],
];
const DARK: Array<[number, number]> = [
  [600, 100],
  [700, 84],
  [800, 68],
  [900, 54],
  [950, 36],
];

export function brandThemeCss(color: string): string {
  const vars: string[] = [];
  for (const family of ['emerald', 'teal']) {
    for (const [shade, pct] of LIGHT) {
      vars.push(`--color-${family}-${shade}: color-mix(in oklch, ${color} ${pct}%, white);`);
    }
    for (const [shade, pct] of DARK) {
      vars.push(
        `--color-${family}-${shade}: ${pct === 100 ? color : `color-mix(in oklch, ${color} ${pct}%, black)`};`
      );
    }
  }
  return `:root { ${vars.join(' ')} }`;
}

export function useBrandTheme(color: string | undefined, enabled: boolean) {
  useEffect(() => {
    const valid = !!color && /^#[0-9a-f]{6}$/i.test(color);
    let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!enabled || !valid || color!.toLowerCase() === DEFAULT_UI_COLOR) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('style');
      el.id = STYLE_ID;
      document.head.appendChild(el);
    }
    el.textContent = brandThemeCss(color!);
  }, [color, enabled]);
}

/** تطبيق المظهر الفاتح أو الداكن على الواجهة (لا يؤثر على المطبوعات) */
export function useThemeMode(mode: ThemeMode | undefined) {
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && !!media?.matches);
      root.classList.toggle('dark', dark);
    };
    apply();
    if (mode === 'system' && media) {
      media.addEventListener('change', apply);
      return () => media.removeEventListener('change', apply);
    }
  }, [mode]);
}
