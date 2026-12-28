# Contributing to sitemd

Thanks for helping improve sitemd. Please read and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Before you start

- For major changes, please open an issue first to discuss what you would like to change.
- Search the existing issues before opening a new one to avoid duplicates.

## Development setup

You need Node.js 22 or newer (see `engines` in `package.json`).

```bash
git clone https://github.com/luiscortesdev/sitemd.git
cd sitemd
npm install
```

Useful scripts, as defined in `package.json`:

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the CLI from source with tsx (`src/cli.ts`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm run test` | Run the Vitest test suite |
| `npm run typecheck` | Type-check without emitting files |
| `npm run lint` | Run ESLint over `src` and `tests` |

## Making a change

1. Fork the repository and create a branch from `main`, named `feature/<short-name>` for features or `theme/<theme-name>` for new themes.
2. Make your change, keeping it focused on one topic.
3. Add or update tests in `tests/` when behavior changes.
4. Before opening a pull request, make sure these pass:

```bash
npm run test
npm run typecheck
npm run lint
```

5. Open a pull request against `main` and link the related issue (for example, `Fixes #123`). Describe what changed and how you verified it.

## Reporting bugs

Open an issue with your sitemd and Node.js versions, your operating system, the steps to reproduce, and the full error output if there is one. Please do not include secrets or private data in public issues.
