# Neyuki for Zed

[Neyuki](https://neyuki.cc) language support for [Zed](https://zed.dev).

- Syntax highlighting, bracket matching, indentation, an outline and text objects, from the [tree-sitter grammar](../tree-sitter-neyuki) in this repository.
- Completion, hover, diagnostics, go to definition, rename and formatting from the language server built into Neyuki (`neyuki lsp`). Upgrading Neyuki upgrades these, with no new extension release.
- Debugging with breakpoints and stepping through `neyuki dap`.
- Tasks to run, test, format and lint, and a run button in the gutter of every `.nyk` file.
- The snippets from the VS Code extension.

## Requirements

Install Neyuki and make sure `neyuki` is on your `PATH`, or point the extension at it:

```json
{
  "lsp": {
    "neyuki": {
      "binary": { "path": "/path/to/neyuki" }
    }
  }
}
```

`binary.arguments` and `binary.env` override the command line (`["lsp"]`) and add environment variables. `initialization_options` and `settings` are passed to the server as they are.

## Debugging

Open the debugger (`debugger: start`) and pick Neyuki, or add a scenario to `.zed/debug.json`:

```json
[
  {
    "label": "Debug main.nyk",
    "adapter": "neyuki",
    "request": "launch",
    "program": "$ZED_WORKTREE_ROOT/main.nyk",
    "stopOnEntry": false
  }
]
```

`cwd` defaults to the worktree root. The same `neyuki` executable runs the debug adapter.

## Development

Install [Rust through rustup](https://rustup.rs), then run `zed: install dev extension` and choose this `zed` directory. Zed builds the extension and fetches the grammar at the commit `extension.toml` pins.

After changing the grammar, push the commit and update `rev` under `[grammars.neyuki]` to it.
