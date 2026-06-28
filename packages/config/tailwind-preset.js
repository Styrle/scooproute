/**
 * ScoopRoute — "Sundae Modernism" design tokens.
 * Derived directly from DESIGN.md. Treat that file as the source of truth;
 * keep this preset in sync if the tokens there change.
 *
 * Shared by apps/web and any package that renders UI. Authored as CommonJS so
 * it can be consumed from both `tailwind.config.ts` and plain PostCSS setups.
 */

/** @type {import('tailwindcss').Config['theme']} */
const theme = {
  // Full radius scale (DESIGN.md → rounded). DEFAULT = 1rem, cards use `2xl`/[32px].
  borderRadius: {
    none: '0',
    sm: '0.5rem',
    DEFAULT: '1rem',
    md: '1.5rem',
    lg: '2rem',
    xl: '3rem',
    '2xl': '32px',
    full: '9999px',
  },
  extend: {
    colors: {
      // ---- Material-style semantic roles (light "Creamy Vanilla" theme) ----
      surface: '#fff8f5',
      'surface-dim': '#f2d4bf',
      'surface-bright': '#fff8f5',
      'surface-container-lowest': '#ffffff',
      'surface-container-low': '#fff1e9',
      'surface-container': '#ffeadc',
      'surface-container-high': '#ffe3cf',
      'surface-container-highest': '#fbddc7',
      'surface-variant': '#fbddc7',
      'on-surface': '#28180b',
      'on-surface-variant': '#554245',
      'inverse-surface': '#3f2d1e',
      'inverse-on-surface': '#ffede2',
      outline: '#887175',
      'outline-variant': '#dbc0c4',

      primary: '#a03b56',
      'on-primary': '#ffffff',
      'primary-container': '#ff85a1',
      'on-primary-container': '#771b38',
      'inverse-primary': '#ffb1c0',

      secondary: '#0d6b57',
      'on-secondary': '#ffffff',
      'secondary-container': '#a1f2d9',
      'on-secondary-container': '#19715d',

      tertiary: '#645e4f',
      'on-tertiary': '#ffffff',
      'tertiary-container': '#b2aa98',
      'on-tertiary-container': '#443f31',

      error: '#ba1a1a',
      'on-error': '#ffffff',
      'error-container': '#ffdad6',
      'on-error-container': '#93000a',

      background: '#fff8f5',
      'on-background': '#28180b',

      // ---- Brand-flavour aliases (DESIGN.md narrative) ----
      strawberry: '#a03b56',
      mint: '#0d6b57',
      vanilla: '#fff8f5',
      choc: '#28180b',
      cherry: '#ba1a1a',
    },
    fontFamily: {
      // Body / data faces. CSS vars are wired up by next/font in app/layout.tsx.
      sans: ['var(--font-jakarta)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      // Headlines — Quicksand's rounded terminals echo the "scoop" shape.
      heading: ['var(--font-quicksand)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      display: ['var(--font-quicksand)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
    },
    fontSize: {
      'headline-xl': ['40px', { lineHeight: '48px', letterSpacing: '-0.02em', fontWeight: '700' }],
      'headline-lg': ['32px', { lineHeight: '40px', fontWeight: '700' }],
      'headline-lg-mobile': ['28px', { lineHeight: '36px', fontWeight: '700' }],
      'headline-md': ['24px', { lineHeight: '32px', fontWeight: '600' }],
      'body-lg': ['18px', { lineHeight: '28px', fontWeight: '400' }],
      'body-md': ['16px', { lineHeight: '24px', fontWeight: '400' }],
      'label-md': ['14px', { lineHeight: '20px', letterSpacing: '0.01em', fontWeight: '600' }],
      'label-sm': ['12px', { lineHeight: '16px', fontWeight: '700' }],
    },
    // Named spacing tokens from DESIGN.md (8px rhythm). Additive to Tailwind's scale.
    spacing: {
      base: '8px',
      xs: '4px',
      sm: '12px',
      md: '24px',
      lg: '48px',
      xl: '64px',
      gutter: '16px',
      'margin-mobile': '20px',
      'margin-desktop': '40px',
    },
    // Ambient shadows — soft, wide, tinted with Chocolate Brown. No harsh dropshadows.
    boxShadow: {
      'ambient-sm': '0 2px 10px rgba(40, 24, 11, 0.06)',
      ambient: '0 4px 20px rgba(40, 24, 11, 0.08)', // Level 2: cards / lists
      'ambient-lg': '0 10px 30px rgba(40, 24, 11, 0.12)', // Level 3: active / modals
      DEFAULT: '0 4px 20px rgba(40, 24, 11, 0.08)',
    },
    keyframes: {
      'squish-in': {
        '0%': { transform: 'scale(0.96)', opacity: '0' },
        '100%': { transform: 'scale(1)', opacity: '1' },
      },
    },
    animation: {
      'squish-in': 'squish-in 180ms cubic-bezier(0.34, 1.56, 0.64, 1)',
    },
  },
};

/** @type {Partial<import('tailwindcss').Config>} */
module.exports = {
  theme,
};
