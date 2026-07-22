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
      systemPrompt: 'openai system prompt',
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
    shortName: 'Claude',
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
    id: 'root-conversation',
    title: '架构探索',
    modelId: 'openai:gpt-4.1',
    isPinned: false,
    sourceConversationId: null,
    updatedAt: '2026-04-23T10:00:00.000Z'
  },
  {
    id: 'branch-conversation',
    title: '架构探索 · Claude',
    modelId: 'anthropic:claude-sonnet',
    isPinned: false,
    sourceConversationId: 'root-conversation',
    updatedAt: '2026-04-23T09:30:00.000Z'
  }
];

const conversationDetails = {
  'root-conversation': {
    id: 'root-conversation',
    title: '架构探索',
    userId: 'user-1',
    modelId: 'openai:gpt-4.1',
    isPinned: false,
    sourceConversationId: null,
    updatedAt: '2026-04-23T10:00:00.000Z',
    model: models[0],
    sourceConversation: null,
    messages: [
      {
        id: 'root-user',
        role: 'user',
        content: '先看一下当前工作区结构。'
      },
      {
        id: 'root-assistant',
        role: 'assistant',
        content: '这是根会话。'
      }
    ]
  },
  'branch-conversation': {
    id: 'branch-conversation',
    title: '架构探索 · Claude',
    userId: 'user-1',
    modelId: 'anthropic:claude-sonnet',
    isPinned: false,
    sourceConversationId: 'root-conversation',
    updatedAt: '2026-04-23T09:30:00.000Z',
    model: models[1],
    sourceConversation: {
      id: 'root-conversation',
      title: '架构探索'
    },
    messages: [
      {
        id: 'branch-user',
        role: 'user',
        content: '继续对比 Claude 的回答。'
      },
      {
        id: 'branch-assistant',
        role: 'assistant',
        content: '这是分支会话。'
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

async function fulfillMessageStream(
  route: Route,
  userMessage: { id: string; role: 'user'; content: string },
  assistantMessage: { id: string; role: 'assistant'; content: string }
) {
  const events = [
    ['user_message', { message: userMessage }],
    ['assistant_delta', { delta: assistantMessage.content }],
    ['assistant_done', { message: assistantMessage }]
  ]
    .map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
    .join('');

  await route.fulfill({
    status: 200,
    contentType: 'text/event-stream; charset=utf-8',
    body: events
  });
}

async function mockWorkspaceApi(page: Page) {
  let createdBranchCount = 0;
  await page.route('**/api/models', (route) => fulfillJson(route, models));
  await page.route('**/api/conversations', (route) => fulfillJson(route, conversationList));
  await page.route('**/api/conversations/root-conversation', async (route) => {
    const method = route.request().method();

    if (method === 'GET') {
      await fulfillJson(route, conversationDetails['root-conversation']);
      return;
    }

    if (method === 'PATCH') {
      const body = route.request().postDataJSON() as {
        title?: string;
        isPinned?: boolean;
      };

      await fulfillJson(route, {
        id: 'root-conversation',
        userId: 'user-1',
        title: body.title ?? '架构探索',
        modelId: 'openai:gpt-4.1',
        isPinned: body.isPinned ?? false,
        updatedAt: '2026-04-23T10:10:00.000Z'
      });
      return;
    }

    if (method === 'DELETE') {
      await fulfillJson(route, {
        deletedIds: ['root-conversation', 'branch-conversation'],
        deletedCount: 2
      });
      return;
    }
  });
  await page.route('**/api/conversations/branch-conversation', async (route) => {
    const method = route.request().method();

    if (method === 'GET') {
      await fulfillJson(route, conversationDetails['branch-conversation']);
      return;
    }

    if (method === 'PATCH') {
      const body = route.request().postDataJSON() as {
        title?: string;
        isPinned?: boolean;
      };

      await fulfillJson(route, {
        id: 'branch-conversation',
        userId: 'user-1',
        title: body.title ?? '架构探索 · Claude',
        modelId: 'anthropic:claude-sonnet',
        isPinned: body.isPinned ?? false,
        updatedAt: '2026-04-23T10:11:00.000Z'
      });
      return;
    }

    if (method === 'DELETE') {
      await fulfillJson(route, {
        deletedIds: ['branch-conversation'],
        deletedCount: 1
      });
    }
  });
  await page.route('**/api/conversations/root-conversation/branch', (route) => {
    createdBranchCount += 1;
    return fulfillJson(
      route,
      {
        conversation: {
          id: `root-conversation-claude-${createdBranchCount + 1}`,
          title: '架构探索 · Claude Sonnet',
          userId: 'user-1',
          modelId: 'anthropic:claude-sonnet',
          isPinned: false,
          sourceConversationId: 'root-conversation',
          updatedAt: '2026-04-23T11:30:00.000Z'
        },
        messages: conversationDetails['root-conversation'].messages
      },
      201
    );
  });
  await page.route('**/api/conversations/root-conversation/messages', (route) =>
    fulfillMessageStream(
      route,
      {
        id: 'new-user-message',
        role: 'user',
        content: '请帮我继续总结。'
      },
      {
        id: 'new-assistant-message',
        role: 'assistant',
        content: '这是新的助手回复。'
      }
    )
  );
  await page.route('**/api/conversations/branch-conversation/messages', (route) =>
    fulfillMessageStream(
      route,
      {
        id: 'branch-new-user-message',
        role: 'user',
        content: '请帮我继续总结。'
      },
      {
        id: 'branch-new-assistant-message',
        role: 'assistant',
        content: '这是新的助手回复。'
      }
    )
  );
  await page.route('**/api/conversations/root-conversation-claude-*/messages', (route) =>
    fulfillMessageStream(
      route,
      {
        id: 'created-branch-user-message',
        role: 'user',
        content: '请帮我继续总结。'
      },
      {
        id: 'created-branch-assistant-message',
        role: 'assistant',
        content: '这是新的助手回复。'
      }
    )
  );
}

async function mockEmptyWorkspaceApi(page: Page) {
  await page.route('**/api/models', (route) => fulfillJson(route, models));
  await page.route('**/api/conversations', async (route) => {
    if (route.request().method() === 'GET') {
      await fulfillJson(route, []);
      return;
    }

    await fulfillJson(
      route,
      {
        id: 'first-conversation',
        title: '帮我做一个首页重构方案',
        modelId: 'openai:gpt-4.1',
        isPinned: false,
        sourceConversationId: null,
        updatedAt: '2026-04-23T12:00:00.000Z'
      },
      201
    );
  });
  await page.route('**/api/conversations/first-conversation/messages', (route) =>
    fulfillMessageStream(
      route,
      {
        id: 'first-user-message',
        role: 'user',
        content: '帮我做一个首页重构方案'
      },
      {
        id: 'first-assistant-message',
        role: 'assistant',
        content: '这是第一条会话的回复。'
      }
    )
  );
}

test('user can register, log in, work in the branch-first workspace, and log out', async ({
  page
}) => {
  const visualQaDir = process.env.VISUAL_QA_DIR;

  if (visualQaDir) {
    await page.setViewportSize({ width: 1920, height: 1280 });
  }

  await mockWorkspaceApi(page);

  const uniqueEmail = `playwright-${Date.now()}@example.com`;

  await page.goto('/register');
  await expect(page.getByRole('heading', { name: '开始多模型对话' })).toBeVisible();

  await page.getByLabel('邮箱').fill(uniqueEmail);
  await page.getByLabel('密码').fill('password123');
  await page.getByRole('button', { name: '创建账户' }).click();

  await expect(page).toHaveURL(/\/login\?registered=1$/);
  await expect(page.getByRole('heading', { name: '继续你的对话' })).toBeVisible();

  await page.getByLabel('邮箱').fill(uniqueEmail);
  await page.getByLabel('密码').fill('password123');
  await page.getByRole('button', { name: '登录工作区' }).click();

  await expect(page).toHaveURL(/\/workspace$/);
  await expect(
    page.getByRole('button', { name: '查看会话 架构探索', exact: true })
  ).toBeVisible();

  await page.getByRole('button', { name: '参数', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '参数设置' })).toBeVisible();

  await page.getByLabel('系统提示词').fill('为搜索实验分支保持检索优先。');
  await page.getByRole('button', { name: '关闭参数面板' }).click();
  await page.getByRole('button', { name: 'GPT-4.1', exact: true }).click();
  await expect(page.getByLabel('模型选择列表')).toBeVisible();
  await page.getByRole('menuitem', { name: /Claude Sonnet/ }).click();

  await expect(
    page.getByRole('button', { name: '查看会话 架构探索 · Claude Sonnet', exact: true })
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Claude Sonnet', exact: true })).toBeVisible();

  const branchSource = page.getByRole('button', { name: '此会话分叉自 架构探索' }).last();
  await branchSource.hover();
  await expect(page.getByRole('tooltip')).toHaveText('分叉自：架构探索');
  await branchSource.press('Tab');
  await branchSource.focus();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await branchSource.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();

  await page.getByLabel('消息输入框').fill('请帮我继续总结。');
  await page.getByRole('button', { name: '发送消息' }).click();

  await expect(page.getByLabel('消息列表').getByText('这是新的助手回复。')).toBeVisible();

  if (visualQaDir) {
    await page.screenshot({ path: `${visualQaDir}/workspace-desktop.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
      .toBe(true);

    const historyTrigger = page.getByRole('button', { name: '打开会话历史' });
    await historyTrigger.click();
    await expect(page.getByRole('complementary', { name: '会话历史' })).toBeVisible();
    await page.screenshot({ path: `${visualQaDir}/workspace-mobile-history.png`, fullPage: true });
    await page.keyboard.press('Escape');
    await expect(historyTrigger).toBeFocused();

    const parameterTrigger = page.getByRole('button', { name: '参数', exact: true });
    await parameterTrigger.click();
    await expect(page.getByRole('dialog', { name: '参数设置' })).toBeVisible();
    await page.screenshot({ path: `${visualQaDir}/workspace-mobile-parameters.png`, fullPage: true });
    await page.keyboard.press('Escape');
    await expect(parameterTrigger).toBeFocused();
    await page.setViewportSize({ width: 1920, height: 1280 });
  }

  await page.getByRole('button', { name: '用户菜单' }).click();
  await page.getByRole('menuitem', { name: '退出登录' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('user can pin, rename, and delete conversations from the history panel', async ({
  page
}) => {
  await mockWorkspaceApi(page);
  const uniqueEmail = `playwright-history-${Date.now()}@example.com`;

  await page.goto('/register');
  await page.getByLabel('邮箱').fill(uniqueEmail);
  await page.getByLabel('密码').fill('password123');
  await page.getByRole('button', { name: '创建账户' }).click();

  await expect(page).toHaveURL(/\/login\?registered=1$/);

  await page.getByLabel('邮箱').fill(uniqueEmail);
  await page.getByLabel('密码').fill('password123');
  await page.getByRole('button', { name: '登录工作区' }).click();

  await expect(page).toHaveURL(/\/workspace$/);

  await expect(page.getByText('架构探索').first()).toBeVisible();

  await page.getByRole('button', { name: '架构探索的会话操作', exact: true }).click();
  await page.getByRole('menuitem', { name: '置顶' }).click();
  await expect(page.getByRole('region', { name: '置顶会话' })).toBeVisible();

  await page.getByRole('button', { name: '架构探索的会话操作', exact: true }).click();
  await page.getByRole('menuitem', { name: '重命名' }).click();
  await page.getByLabel('重命名会话 架构探索', { exact: true }).fill('新的架构标题');
  await page.getByLabel('重命名会话 架构探索', { exact: true }).press('Enter');

  await expect(page.getByText('新的架构标题').first()).toBeVisible();

  await page.getByRole('button', { name: '新的架构标题的会话操作', exact: true }).click();
  await page.getByRole('menuitem', { name: '删除' }).click();
  await expect(page.getByRole('dialog', { name: '删除会话' })).toBeVisible();
  await page.getByRole('button', { name: '确认删除' }).click();

  await expect(page.getByRole('heading', { name: '从一个问题开始' })).toBeVisible();
  await expect(page.getByText('暂无历史会话')).toBeVisible();
});

test('user can open parameters and start the first conversation from an empty workspace', async ({
  page
}) => {
  await mockEmptyWorkspaceApi(page);

  const uniqueEmail = `playwright-empty-${Date.now()}@example.com`;

  await page.goto('/register');
  await page.getByLabel('邮箱').fill(uniqueEmail);
  await page.getByLabel('密码').fill('password123');
  await page.getByRole('button', { name: '创建账户' }).click();

  await expect(page).toHaveURL(/\/login\?registered=1$/);

  await page.getByLabel('邮箱').fill(uniqueEmail);
  await page.getByLabel('密码').fill('password123');
  await page.getByRole('button', { name: '登录工作区' }).click();

  await expect(page).toHaveURL(/\/workspace$/);
  await expect(page.getByRole('complementary', { name: '会话历史' })).toBeVisible();
  await expect(page.getByText('暂无历史会话')).toBeVisible();
  await expect(page.getByRole('heading', { name: '从一个问题开始' })).toBeVisible();
  await expect(page.getByRole('dialog', { name: '参数设置' })).toBeHidden();

  await page.getByRole('button', { name: 'GPT-4.1', exact: true }).click();
  await expect(page.getByLabel('模型选择列表')).toBeVisible();
  await page.getByRole('menuitem', { name: /Claude Sonnet/ }).click();

  await page.getByLabel('消息输入框').fill('帮我做一个首页重构方案');
  await page.getByRole('button', { name: '发送消息' }).click();

  await expect(
    page.getByRole('button', { name: '查看会话 帮我做一个首页重构方案', exact: true })
  ).toBeVisible();
  await expect(page.getByLabel('消息列表').getByText('这是第一条会话的回复。')).toBeVisible();
});
