import { expect, test, type Page, type Route } from '@playwright/test';

const models = [
  {
    id: 'openai:gpt-4.1',
    providerId: 'openai',
    providerName: 'OpenAI',
    modelKey: 'gpt-4.1',
    displayName: 'GPT-4.1',
    shortName: 'GPT-4.1',
    description: '适合稳定迭代与多轮对比。',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant that thinks in branches.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 2048
    }
  },
  {
    id: 'anthropic:claude-sonnet',
    providerId: 'anthropic',
    providerName: 'Anthropic',
    modelKey: 'claude-sonnet',
    displayName: 'Claude Sonnet',
    shortName: 'Claude Sonnet',
    description: '适合需要语气打磨与长文重写的分支。',
    defaultParameters: {
      systemPrompt: 'anthropic system prompt',
      temperature: 0.5,
      topP: 0.9,
      maxTokens: 2048
    }
  }
];

const conversationList = [
  {
    id: 'search-experiment',
    title: 'Search Experiment',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    updatedAt: '2026-04-18T10:00:00.000Z'
  },
  {
    id: 'tone-pass',
    title: 'Tone Pass',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    updatedAt: '2026-04-18T09:00:00.000Z'
  }
];

const conversationDetails = {
  'search-experiment': {
    id: 'search-experiment',
    title: 'Search Experiment',
    userId: 'user-1',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    model: {
      ...models[0],
      defaultParameters: {
        systemPrompt: 'You are a helpful assistant that thinks in branches.',
        temperature: 0.7,
        topP: 1,
        maxTokens: 2048
      }
    },
    sourceConversation: null,
    messages: [
      {
        id: 'search-system',
        role: 'system',
        content: 'You are a helpful assistant that thinks in branches.'
      },
      {
        id: 'search-user',
        role: 'user',
        content: 'Show me where prompt tuning lives in the workspace.'
      },
      {
        id: 'search-assistant',
        role: 'assistant',
        content: 'Use the right inspector.'
      }
    ]
  },
  'tone-pass': {
    id: 'tone-pass',
    title: 'Tone Pass',
    userId: 'user-1',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    model: {
      ...models[0],
      defaultParameters: {
        systemPrompt: 'Keep responses concise, calm, and helpful for support-style conversations.',
        temperature: 0.7,
        topP: 1,
        maxTokens: 2048
      }
    },
    sourceConversation: null,
    messages: [
      {
        id: 'tone-system',
        role: 'system',
        content: 'Keep responses concise, calm, and helpful for support-style conversations.'
      },
      {
        id: 'tone-user',
        role: 'user',
        content: '把文案语气再收紧一点，但不要显得冷。'
      },
      {
        id: 'tone-assistant',
        role: 'assistant',
        content: '可以减少修饰词、缩短句子。'
      }
    ]
  }
};

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body)
  });
}

async function mockWorkspaceApi(page: Page) {
  await page.route('**/api/models', (route) => fulfillJson(route, models));
  await page.route('**/api/conversations', (route) => fulfillJson(route, conversationList));
  await page.route('**/api/conversations/search-experiment', (route) =>
    fulfillJson(route, conversationDetails['search-experiment'])
  );
  await page.route('**/api/conversations/tone-pass', (route) =>
    fulfillJson(route, conversationDetails['tone-pass'])
  );
  await page.route('**/api/conversations/search-experiment/branch', (route) =>
    fulfillJson(
      route,
      {
        conversation: {
          id: 'search-experiment-claude',
          title: 'Search Experiment · Claude Sonnet',
          userId: 'user-1',
          modelId: 'anthropic:claude-sonnet',
          sourceConversationId: 'search-experiment'
        },
        messages: conversationDetails['search-experiment'].messages
      },
      201
    )
  );
}

test('workspace desktop keeps derived branch tuning isolated', async ({ page }) => {
  await mockWorkspaceApi(page);

  await page.setViewportSize({ width: 1440, height: 1200 });
  await page.goto('/workspace');

  await expect(page.getByLabel('当前分支')).toHaveText('Search Experiment');

  await page.getByRole('button', { name: '打开提示调优' }).click();
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeVisible();

  await page.getByLabel('系统提示词').fill('为搜索实验分支保持检索优先。');
  await page.getByLabel('温度').fill('1.1');

  await page.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' }).click();

  await expect(page.getByLabel('当前分支')).toHaveText('Search Experiment · Claude Sonnet');
  await expect(
    page.getByRole('button', { name: '查看分支 Search Experiment · Claude Sonnet' })
  ).toBeVisible();
  await expect(page.getByLabel('系统提示词')).toHaveValue('为搜索实验分支保持检索优先。');

  await page.getByRole('button', { name: '查看分支 Tone Pass' }).click();
  await expect(page.getByLabel('当前分支')).toHaveText('Tone Pass');
  await expect(page.getByLabel('系统提示词')).toHaveValue(
    'Keep responses concise, calm, and helpful for support-style conversations.'
  );

  await page.getByRole('button', { name: /^查看分支 Search Experiment$/ }).click();
  await expect(page.getByLabel('系统提示词')).toHaveValue('为搜索实验分支保持检索优先。');
});

test('workspace mobile opens and closes the tuning sheet', async ({ page }) => {
  await mockWorkspaceApi(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/workspace');

  await page.getByRole('button', { name: '打开提示调优' }).click();
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeVisible();
  await expect(page.getByRole('button', { name: '关闭提示调优遮罩' })).toBeVisible();

  await page.getByRole('button', { name: /^关闭提示调优$/ }).click();
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeHidden();

  await page.getByRole('button', { name: '打开提示调优' }).click();
  await page
    .getByRole('button', { name: '关闭提示调优遮罩' })
    .click({ position: { x: 8, y: 8 } });
  await expect(page.getByRole('complementary', { name: '提示调优面板' })).toBeHidden();
});
