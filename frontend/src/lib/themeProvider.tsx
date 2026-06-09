import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { setItem, getItem } from '@/src/lib/secureStorage';

export type Palette = {
  id: string;
  label: string;
  surface: string;
  onSurface: string;
  surfaceSecondary: string;
  onSurfaceSecondary: string;
  surfaceTertiary: string;
  onSurfaceTertiary: string;
  brandPrimary: string;
  onBrandPrimary: string;
  brandSecondary: string;
  brandTertiary: string;
  onBrandTertiary: string;
  accent: string;
  accentWarm: string;
  success: string;
  warning: string;
  error: string;
  border: string;
  borderStrong: string;
  divider: string;
  gradientHero: [string, string];
  gradientCta: [string, string];
  gradientCard: [string, string];
};

export const PALETTES: Palette[] = [
  {
    id: 'violet_magenta', label: 'Cosmo Viola',
    surface: '#0E0C1A', onSurface: '#F5F3FF',
    surfaceSecondary: '#1C1830', onSurfaceSecondary: '#E0DEF7',
    surfaceTertiary: '#2A2444', onSurfaceTertiary: '#A9A3C2',
    brandPrimary: '#C084FC', onBrandPrimary: '#1A0F2E',
    brandSecondary: '#F472B6', brandTertiary: '#2A1F44', onBrandTertiary: '#E9D5FF',
    accent: '#22D3EE', accentWarm: '#FBBF24',
    success: '#34D399', warning: '#F59E0B', error: '#F87171',
    border: '#3A3358', borderStrong: '#5B527A', divider: '#221C3A',
    gradientHero: ['#7C3AED', '#EC4899'], gradientCta: ['#A855F7', '#C084FC'],
    gradientCard: ['#1C1830', '#2A2444'],
  },
  {
    id: 'sunset_amber', label: 'Tramonto',
    surface: '#1A0F0A', onSurface: '#FFF8F1',
    surfaceSecondary: '#2A1B12', onSurfaceSecondary: '#FFE3CC',
    surfaceTertiary: '#3D2A1F', onSurfaceTertiary: '#C4A48A',
    brandPrimary: '#F59E0B', onBrandPrimary: '#1A0F0A',
    brandSecondary: '#EF4444', brandTertiary: '#3D2A1F', onBrandTertiary: '#FFE3CC',
    accent: '#FB7185', accentWarm: '#FCD34D',
    success: '#34D399', warning: '#F59E0B', error: '#F87171',
    border: '#4A2F22', borderStrong: '#6B4631', divider: '#2A1B12',
    gradientHero: ['#F97316', '#DC2626'], gradientCta: ['#F59E0B', '#FB923C'],
    gradientCard: ['#2A1B12', '#3D2A1F'],
  },
  {
    id: 'forest_emerald', label: 'Bosco Smeraldo',
    surface: '#0A1410', onSurface: '#F0FDF4',
    surfaceSecondary: '#13201A', onSurfaceSecondary: '#D1FAE5',
    surfaceTertiary: '#1E2F26', onSurfaceTertiary: '#94B5A1',
    brandPrimary: '#10B981', onBrandPrimary: '#022C1E',
    brandSecondary: '#06B6D4', brandTertiary: '#1E2F26', onBrandTertiary: '#D1FAE5',
    accent: '#FBBF24', accentWarm: '#A78BFA',
    success: '#10B981', warning: '#F59E0B', error: '#F87171',
    border: '#26443A', borderStrong: '#3D5D4F', divider: '#13201A',
    gradientHero: ['#047857', '#0E7490'], gradientCta: ['#10B981', '#22D3EE'],
    gradientCard: ['#13201A', '#1E2F26'],
  },
  {
    id: 'ocean_cyan', label: 'Oceano',
    surface: '#0A1525', onSurface: '#F0F9FF',
    surfaceSecondary: '#0F1F35', onSurfaceSecondary: '#BAE6FD',
    surfaceTertiary: '#1B2D4A', onSurfaceTertiary: '#7DA3C8',
    brandPrimary: '#22D3EE', onBrandPrimary: '#082F49',
    brandSecondary: '#A78BFA', brandTertiary: '#1B2D4A', onBrandTertiary: '#BAE6FD',
    accent: '#F472B6', accentWarm: '#FBBF24',
    success: '#34D399', warning: '#F59E0B', error: '#F87171',
    border: '#2A4163', borderStrong: '#3F5C82', divider: '#0F1F35',
    gradientHero: ['#0369A1', '#7C3AED'], gradientCta: ['#0891B2', '#22D3EE'],
    gradientCard: ['#0F1F35', '#1B2D4A'],
  },
];

type ThemeCtx = {
  palette: Palette;
  setPaletteId: (id: string) => void;
};

const Ctx = createContext<ThemeCtx>({ palette: PALETTES[0], setPaletteId: () => {} });
const STORAGE_KEY = 'gdr_palette';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [palette, setPalette] = useState<Palette>(PALETTES[0]);

  useEffect(() => {
    (async () => {
      try {
        const id = await getItem(STORAGE_KEY);
        if (id) {
          const found = PALETTES.find((p) => p.id === id);
          if (found) setPalette(found);
        }
      } catch {}
    })();
  }, []);

  const setPaletteId = useCallback((id: string) => {
    const found = PALETTES.find((p) => p.id === id);
    if (found) {
      setPalette(found);
      setItem(STORAGE_KEY, id).catch(() => {});
    }
  }, []);

  return <Ctx.Provider value={{ palette, setPaletteId }}>{children}</Ctx.Provider>;
}

export function useTheme() {
  return useContext(Ctx);
}
