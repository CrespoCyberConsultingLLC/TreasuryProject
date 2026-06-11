/**
 * LabelCheck design tokens — derived from the U.S. Web Design System (USWDS).
 *
 * Accessibility floor (constitution §11): 18px body text, 44px touch targets,
 * WCAG 2.2 AA contrast, status conveyed by icon + text + color (never color alone).
 * Audience: an agent who may be 73 with minimal tech comfort — large type, large
 * buttons, one primary action per screen, plain language.
 *
 * Token sources:
 *  - Type scale: 18px base ("text-base"), generous line-height for readability.
 *  - Spacing:    8px grid (USWDS units).
 *  - Color:      USWDS-derived semantic roles for verdicts —
 *                  primary  #005ea2  (action / links)
 *                  pass     #008817  (MATCH)
 *                  fail     #b50909  (MISMATCH)
 *                  warn fill#ffbe2e / warn text #7a4d00  (NEEDS_REVIEW)
 *                  focus    #2491ff  (3px focus ring)
 *  All verdict colors meet AA contrast against white/black text as paired below.
 *
 * @type {import('tailwindcss').Config}
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#005ea2', // USWDS blue-warm-60v — primary action
          dark: '#1a4480', // hover/active
        },
        pass: {
          DEFAULT: '#008817', // MATCH — USWDS green-cool-50v
          fill: '#ecf3ec',
        },
        fail: {
          DEFAULT: '#b50909', // MISMATCH — USWDS red-60v
          fill: '#f8eff1',
        },
        warn: {
          DEFAULT: '#ffbe2e', // NEEDS_REVIEW fill — USWDS gold-20v
          text: '#7a4d00', // NEEDS_REVIEW text on light fill (AA)
          fill: '#faf3d1',
        },
        focus: '#2491ff', // USWDS blue-40v — focus ring
      },
      fontSize: {
        // 18px base scale for an older, low-tech-comfort audience.
        base: ['1.125rem', { lineHeight: '1.6' }], // 18px
        lg: ['1.375rem', { lineHeight: '1.5' }], // 22px
        xl: ['1.75rem', { lineHeight: '1.4' }], // 28px
        '2xl': ['2.25rem', { lineHeight: '1.3' }], // 36px
        '3xl': ['3rem', { lineHeight: '1.2' }], // 48px
      },
      spacing: {
        // 8px grid (USWDS units).
        1: '0.5rem', // 8
        2: '1rem', // 16
        3: '1.5rem', // 24
        4: '2rem', // 32
        5: '2.5rem', // 40
        touch: '2.75rem', // 44 — minimum interactive target
      },
      ringWidth: {
        focus: '3px',
      },
      ringColor: {
        focus: '#2491ff',
      },
    },
  },
  plugins: [],
}
