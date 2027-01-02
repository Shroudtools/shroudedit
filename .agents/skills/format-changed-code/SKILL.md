---
name: format-changed-code
description: Write, change, fix, and refactor ShroudEdit code in the formatting and import order required by CI. Use before every implementation task and finish by formatting the edited files with the existing ESLint, Prettier, or rustfmt installation. Skip read-only diagnosis.
---

# Format Changed Code

## Before writing code

Read the affected project's instructions and inspect its existing code style. Follow the affected checks and build workflows and the package's `package.json` to identify the actual tools. Start with `.github/workflows/turbo-ci.yml`. For Labrinth build failures, also inspect `.github/workflows/labrinth-build.yml`. Read the applicable `eslint.config.mjs`, its shared configuration, the referenced Prettier configuration, and `.editorconfig`. For Rust, also read `rust-toolchain.toml` and `rustfmt.toml`.

Check `git status --short`. Keep an explicit list of files edited for this task and preserve existing user changes.

Write conforming code immediately. Use tabs, the configured line width and quotes, and the import/export groups enforced by `packages/tooling-config/eslint/common.mjs`. Respect the website's additional Tailwind formatting plugin. Follow rustfmt's module order rather than inventing a separate order.

## Use the installed tools

VS Code uses `dbaeumer.vscode-eslint`, `esbenp.prettier-vscode`, and `rust-lang.rust-analyzer` with the repository's existing configurations. Use their formatting and ESLint code actions when an editor integration is actually available. Do not claim to have called an extension through a terminal command.

For direct filesystem edits by Codex, invoke those same project tools through their existing CLI. Run from the repository root and pass only the explicit files edited for this task, with file paths relative to the selected package:

```text
corepack pnpm --dir apps/frontend exec eslint --fix --fix-type layout src/path/to/changed-file.vue
corepack pnpm --dir apps/frontend exec prettier --write src/path/to/changed-file.vue
corepack pnpm --dir packages/ui exec eslint --fix --fix-type layout src/path/to/changed-file.vue
corepack pnpm --dir packages/ui exec prettier --write src/path/to/changed-file.vue
```

Choose the actual affected package and file paths. ESLint runs in that package's working directory so Nuxt's configuration resolves correctly. Apply ESLint layout fixes before Prettier, matching the formatter order in the existing `fix` scripts. Layout fixes include the configured import and export sorting rules. For files outside an ESLint package, use the existing Prettier installation and applicable configuration.

Format Rust files with the pinned Rust toolchain and repository configuration. Prevent rustfmt from traversing untouched child modules:

```text
rustfmt --config-path rustfmt.toml --config skip_children=true apps/labrinth/src/path/to/changed-file.rs
```

Check toolchain availability before claiming parity with CI. If `PATH` selects an older standalone compiler while rustup already has the pinned toolchain installed, put rustup's existing `.cargo/bin` proxies first for that command. Preserve the project's pinned version. Report missing dependencies instead of installing a different formatter or changing lint rules.

When changing SQLx query literals, including whitespace or renamed values, keep the generated query metadata in `apps/labrinth/.sqlx` in sync. Generate metadata against the migrated development or isolated test schema. SQLx keys entries by the SHA-256 of the exact query text, so replacing text inside cached JSON while preserving its old filename and `hash` leaves an invalid entry. Labrinth's API build uses `SQLX_OFFLINE=true`, so verify compilation with that setting and no reachable database. A successful online lint or test run does not verify the offline query cache.

## Before completing implementation

Format the explicit edited file list after the final code change. Read the complete resulting diff and resolve remaining errors in the affected files. Do not report formatting or validation as successful if a command failed or did not run.

This targeted formatting is part of implementation. Full frontend lint checks still use the applicable `prepr` commands when requested. Preserve the existing CI workflow and project test policy. Do not run broad fixes, regenerate translations, build articles, add tests, upgrade tooling, or weaken rules just to finish a formatting pass.

A skill guides Codex's work. It does not make VS Code's format-on-save run after filesystem writes and does not guarantee that a client loads the skill. Keep automatic invocation enabled and use `$format-changed-code` when explicit activation is needed.

## Templates reviewed

Use the structure and configuration-first approach of [eslint-plugin-configuring](https://github.com/anchildress1/awesome-ai/tree/main/skills/eslint-plugin-configuring) and the workflow orientation of [gha-best-practices](https://github.com/anchildress1/awesome-ai/tree/main/skills/gha-best-practices). Adapt them to this monorepo. The first authors ESLint plugins and is not a replacement for the existing ESLint configuration. Neither template authorizes unrelated workflow changes or toolchain migrations.
