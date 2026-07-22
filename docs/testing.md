# Testing

项目使用 Vitest 做单元和集成测试，使用 Playwright 做端到端测试。生产构建由 Next.js 负责类型检查和构建验证。

测试目录 `tests/` 以及 `playwright.config.ts`、`vitest.config.ts` 都是正式仓库文件，而不是本地私有脚手架。

## Commands

```bash
npm run lint
npm run typecheck
npm run test
npm run test:watch
npm run test:e2e
npm run build
```

- `npm run lint`：运行 ESLint CLI，检查源码、测试和配置文件。
- `npm run typecheck`：运行 `tsc --noEmit`，只做 TypeScript 类型检查。
- `npm run test`：运行全部 Vitest 测试。
- `npm run test:watch`：以 watch 模式运行 Vitest。
- `npm run test:e2e`：运行 Playwright E2E 测试。
- `npm run build`：运行 Next.js 生产构建，适合作为发布前最终检查。

## Test Coverage

- Unit：参数合并、数据库 URL 规范化、模型网关路由、HTTP Gateway、分支标题和消息发送领域服务。
- Integration：认证、模型目录、会话、分支、消息发送、错误映射和 Prisma 数据访问。
- UI：登录注册表单、首页跳转、工作区加载、扁平历史排序、分支来源 Tooltip、长标题、历史会话操作、参数面板、模型切换分支规则、流式回复状态和基础 Markdown 展示。
- E2E：注册、登录、打开根会话、切换模型并选中新分支、悬停及键盘查看分支来源、发送消息、参数抽屉、历史会话置顶/重命名/删除和退出登录。

模型切换的关键回归路径：

- 无活动会话时，选择模型只更新草稿，不调用分支接口。
- 选择当前会话模型时不执行操作。
- 从活动会话选择不同模型时始终 `POST /api/conversations/[id]/branch`；即使已经存在同模型子分支也再次创建。
- 新分支继承源会话消息与参数并立即选中，源会话保持不变。

视觉 QA 使用 1920×1280 桌面视口与不大于 860px 的移动端视口，核对顶栏、历史密度、消息排版、输入器、抽屉、分支图标及无横向滚动。

## Playwright

Playwright 默认使用 `http://127.0.0.1:3000`。如果没有设置 `PLAYWRIGHT_BASE_URL`，测试会自动执行：

```bash
npm run dev -- --hostname 127.0.0.1 --port 3000
```

如果已经有可访问的服务，可以通过 `PLAYWRIGHT_BASE_URL` 指向它：

```bash
PLAYWRIGHT_BASE_URL="http://127.0.0.1:3000" npm run test:e2e
```

本地手工访问和 E2E 均兼容 `http://localhost:3000` 与 `http://127.0.0.1:3000`。
