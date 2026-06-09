// More vibrant, joyful RPG palette while staying mature (not childish).
// Primary: vibrant violet-magenta. Secondary: cyan. Accent: warm amber.
// Base remains dark for the "command center / quest log" feel.
export const colors = {
  surface: '#0E0C1A',
  onSurface: '#F5F3FF',
  surfaceSecondary: '#1C1830',
  onSurfaceSecondary: '#E0DEF7',
  surfaceTertiary: '#2A2444',
  onSurfaceTertiary: '#A9A3C2',
  brand: '#C084FC',          // violet 400
  brandPrimary: '#C084FC',
  onBrandPrimary: '#1A0F2E',
  brandSecondary: '#F472B6', // pink/magenta
  brandTertiary: '#2A1F44',
  onBrandTertiary: '#E9D5FF',
  accent: '#22D3EE',          // cyan
  accentWarm: '#FBBF24',      // amber for XP
  success: '#34D399',
  onSuccess: '#022C1E',
  warning: '#F59E0B',
  error: '#F87171',
  onError: '#450A0A',
  border: '#3A3358',
  borderStrong: '#5B527A',
  divider: '#221C3A',
  // Gradient pairs
  gradientHero: ['#7C3AED', '#EC4899'] as [string, string],
  gradientCta: ['#A855F7', '#C084FC'] as [string, string],
  gradientCard: ['#1C1830', '#2A2444'] as [string, string],
};

export const spacing = {
  xs: 4, sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32, '3xl': 48,
};

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 };

export const fontSize = {
  sm: 12, base: 14, lg: 16, xl: 20, '2xl': 24, '3xl': 32, '4xl': 40,
};

// Default icons/colors for default cats
export const defaultCategoryStyles: Record<string, { icon: string; color: string }> = {
  lavoro: { icon: 'briefcase-outline', color: '#60A5FA' },
  amore: { icon: 'heart-outline', color: '#F472B6' },
  vita: { icon: 'leaf-outline', color: '#34D399' },
  sport: { icon: 'fitness-outline', color: '#FBBF24' },
  viaggi: { icon: 'airplane-outline', color: '#A78BFA' },
};
