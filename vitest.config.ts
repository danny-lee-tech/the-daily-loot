import { getViteConfig } from 'astro/config';

export default getViteConfig(
  {
    test: {
      setupFiles: ['./vitest.setup.ts'],
    },
  },
  {
    site: 'https://stargarden.pages.dev',
    trailingSlash: 'always',
  },
);