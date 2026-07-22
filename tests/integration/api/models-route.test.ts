import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/models/route';

describe('/api/models', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns only the models whose provider configuration is available', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-key');

    const response = GET();

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(body).toEqual([
      expect.objectContaining({
        id: 'agnes:agnes-2.0-flash',
        providerId: 'agnes'
      })
    ]);
  });

  it('returns empty when no provider key is configured', async () => {
    const response = GET();
    const body = await response.json();

    expect(body).toEqual([]);
  });
});
