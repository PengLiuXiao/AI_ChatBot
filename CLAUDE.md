# Repository Guidelines

## Project Structure & Module Organization

This is a Next.js App Router chatbot workspace. Main application code lives in `src/`: `src/app` contains pages and API routes, `src/components` contains UI, `src/domain` holds conversation and message business logic, `src/modules` contains model gateway and workspace client code, and `src/lib` contains shared database, auth, and parameter utilities. Prisma schema is in `prisma/schema.prisma`. Tests live under `tests/unit`, `tests/integration`, and `tests/e2e`. Project docs are in `docs/`; local-only `images/` and `skills/` are ignored and must not be treated as repository source.

## Build, Test, and Development Commands

- `npm install`: install dependencies from `package-lock.json`.
- `npx prisma generate`: regenerate the Prisma client after schema changes.
- `DATABASE_URL="file:./dev.db" npx prisma db push`: apply schema to local SQLite.
- `npm run dev`: start local Next.js development server.
- `npm run build`: run production build validation.
- `npm run lint`: run ESLint across source, tests, and config.
- `npm run typecheck`: run `tsc --noEmit`.
- `npm run test`: run all Vitest tests.
- `npm run test:e2e`: run Playwright tests, using `127.0.0.1:3000` by default.
- `npm run verify`: run lint, typecheck, and Vitest as the default handoff check.

## Source of Truth

- `README.md`: setup, runtime, and command overview.
- `docs/product.md`: product state, roadmap, and business rules.
- `docs/architecture.md`: application layers, data flow, and model configuration.
- `docs/api.md`: API contracts and error codes.
- `docs/testing.md`: test strategy and E2E details.
- `CLAUDE.md`: contributor and Agent operating rules.

When behavior changes, update the relevant source-of-truth document before or alongside code. Do not let code, docs, and tests describe different products.

## Coding Style & Naming Conventions

Use TypeScript and React functional components. Keep domain behavior in `src/domain` and provider-specific API details in `src/modules/gateway`. Prefer kebab-case filenames such as `workspace-chat-view.tsx`; tests should mirror the target module name with `.test.ts` or `.test.tsx`. Follow the configured Next.js ESLint rules; do not introduce separate formatting tools unless the project adopts them explicitly.

## Testing Guidelines

Vitest includes `tests/**/*.test.ts` and `tests/**/*.test.tsx`. Add unit tests for pure logic, integration tests for API/database behavior, UI tests for component workflows, and Playwright specs for end-to-end user paths. Run at least `npm run lint`, `npm run typecheck`, and `npm run test` before handing off code; run `npm run test:e2e` when workspace, auth, navigation, or streaming behavior changes.

## Change Workflow

- UI changes: edit `src/components` or `src/app`, then run `npm run verify`; add Playwright coverage for user flows.
- API changes: edit `src/app/api`, update `docs/api.md`, and run matching integration tests plus `npm run verify`.
- Domain changes: edit `src/domain`, update product or architecture docs if behavior changes, and add focused unit tests.
- Model gateway changes: edit `src/modules/gateway` or `src/modules/model`, then run gateway tests and `npm run verify`.
- Schema changes: edit `prisma/schema.prisma`, run `npx prisma generate`, apply local schema with `DATABASE_URL="file:./dev.db" npx prisma db push`, then run affected tests.

## Commit & Pull Request Guidelines

Recent history uses short imperative summaries, sometimes with prefixes like `chore:` or `fix/`. Keep commit messages concise and in English when possible, for example `fix gateway error mapping`. PRs should explain user-visible impact, list verification commands, link related issues, and include screenshots or recordings for UI changes.

## Security & Configuration Tips

Keep `.env.local` local. Required runtime config includes `DATABASE_URL` and at least one model provider key such as `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `DEEPSEEK_API_KEY`, or `VOLCENGINE_API_KEY` with `VOLCENGINE_EP_ID`. Never commit secrets, tokens, or local SQLite data.

## Agent-Specific Instructions

`CLAUDE.md` is the canonical contributor guide. `AGENTS.md` must remain a symlink to this file. Edit `CLAUDE.md` only. Ignore local generated or private working folders including `.next/`, `node_modules/`, `test-results/`, `images/`, `skills/`, and `.superpowers/` unless the user explicitly asks about them.
