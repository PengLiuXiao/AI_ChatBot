import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET } from '@/app/api/models/route';

describe('/api/models', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns only the models whose provider configuration is available', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-key');
    vi.stubEnv('DEEPSEEK_API_KEY', 'deepseek-key');

    const response = GET();

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(body).toEqual([
      expect.objectContaining({
        id: 'openai:gpt-4.1',
        providerId: 'openai'
      }),
      expect.objectContaining({
        id: 'deepseek:deepseek-chat',
        providerId: 'deepseek'
      }),
      expect.objectContaining({
        id: 'deepseek:deepseek-reasoner',
        providerId: 'deepseek'
      })
    ]);
  });

  it('omits Volcengine models when the endpoint id is missing', async () => {
    vi.stubEnv('VOLCENGINE_API_KEY', 'volc-key');

    const response = GET();
    const body = await response.json();

    expect(body).toEqual([]);
  });
});
