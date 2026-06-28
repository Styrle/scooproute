import type { Config } from 'tailwindcss';
import preset from '@scooproute/config/tailwind';

const config: Config = {
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    // Compile classes used inside the shared UI kit.
    '../../packages/ui/src/**/*.{ts,tsx}',
    '../../packages/maps/src/**/*.{ts,tsx}',
  ],
  presets: [preset],
};

export default config;
