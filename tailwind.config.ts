import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      screens: {
        'xs': '320px',  // Extra small phones
        'sm': '640px',  // Small devices
        'md': '768px',  // Tablets
        'lg': '1024px', // Desktop
        'xl': '1280px', // Large desktop
        '2xl': '1536px', // Extra large
        'touch': { 'raw': '(hover: none) and (pointer: coarse)' }, // Touch devices
      },
      spacing: {
        'touch': '44px', // Minimum touch target size (Apple recommendation)
      },
      fontSize: {
        'touch-sm': ['14px', { lineHeight: '1.5' }],
        'touch-base': ['16px', { lineHeight: '1.5' }],
      },
      maxWidth: {
        'container-sm': '640px',
        'container-md': '768px',
        'container-lg': '1024px',
        'container-xl': '1280px',
        'container-2xl': '1536px',
      },
    },
  },
  plugins: [],
};

export default config;
