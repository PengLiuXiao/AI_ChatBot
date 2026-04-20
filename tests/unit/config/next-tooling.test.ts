import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants';
import { describe, expect, it } from 'vitest';

import nextConfigFactory from '../../../next.config';
import playwrightConfig from '../../../playwright.config';

describe('next tooling configuration', () => {
  it('allows local dev origins without changing the default development distDir', () => {
    const config = nextConfigFactory(PHASE_DEVELOPMENT_SERVER, {
      defaultConfig: {}
    });

    expect(config.allowedDevOrigins).toEqual(['localhost', '127.0.0.1']);
    expect(config.distDir).toBeUndefined();
  });

  it('uses an isolated build distDir outside development', () => {
    const config = nextConfigFactory(PHASE_PRODUCTION_BUILD, {
      defaultConfig: {}
    });

    expect(config.allowedDevOrigins).toEqual(['localhost', '127.0.0.1']);
    expect(config.distDir).toBe('.next/build');
  });

  it('starts the Playwright web server on the same origin it tests against', () => {
    expect(playwrightConfig.use?.baseURL).toBe('http://127.0.0.1:3000');
    expect(playwrightConfig.webServer).toMatchObject({
      command: 'npm run dev -- --hostname 127.0.0.1 --port 3000',
      url: 'http://127.0.0.1:3000/workspace'
    });
  });
});
