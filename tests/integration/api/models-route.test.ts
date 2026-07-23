import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/models/route';

describe('/api/models', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns only the models whose provider configuration is available', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-key');
    vi.stubEnv('DEEPSEEK_API_KEY', 'deepseek-key');

    const response = GET();

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'agnes:agnes-2.0-flash',
          providerId: 'agnes'
        }),
        expect.objectContaining({
          id: 'deepseek:deepseek-v4-flash',
          providerId: 'deepseek'
        }),
        expect.objectContaining({
          id: 'deepseek:deepseek-v4-pro',
          providerId: 'deepseek'
        })
      ])
    );
  });

  it('returns empty when no provider key is configured', async () => {
    const response = GET();
    const body = await response.json();

    expect(body).toEqual([]);
  });
});
