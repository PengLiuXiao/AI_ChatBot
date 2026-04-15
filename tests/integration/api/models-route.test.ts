import { describe, expect, it } from 'vitest';

import { GET } from '@/app/api/models/route';

describe('/api/models', () => {
  it('returns the model catalog with a 200 response', async () => {
    const response = GET();

    expect(response.status).toBe(200);

    const body = await response.json();

    expect(Array.isArray(body)).toBe(true);
    expect(body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          providerId: 'openai',
          modelKey: 'gpt-4.1'
        }),
        expect.objectContaining({
          providerId: 'anthropic',
          modelKey: 'claude-sonnet'
        })
      ])
    );
  });
});
