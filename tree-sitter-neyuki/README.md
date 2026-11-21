# tree-sitter-neyuki

A [tree-sitter](https://tree-sitter.github.io) grammar for [Neyuki](https://neyuki.cc). The [Zed extension](../zed) uses it, and so can any editor that loads tree-sitter grammars (Neovim, Helix, Emacs).

It covers the whole language: declarations with type annotations, `type` and `export type` aliases, `enum`, `match`, compound assignment, `++` and `--`, string interpolation and long-bracket strings and comments.

## Development

```sh
npm install
npx tree-sitter generate   # regenerate src/parser.c after editing grammar.js
npx tree-sitter test       # run test/corpus
npx tree-sitter parse file.nyk
```

`src/scanner.c` handles the tokens a regular grammar cannot express: comments, `[==[ long strings ]==]`, the text inside quoted and backtick strings, and `--`. As in the Neyuki lexer, `--` starts a comment at the start of a line or after whitespace and is a decrement right after an expression (`count--`).

Commit the regenerated `src/` with any change to `grammar.js`. Editors build the parser from it without running the generator.

## Known limitations

- `type`, `export`, `match` and `enum` are names everywhere except at the start of a declaration, as in Neyuki. `default` is a name except at the start of a statement inside a `match`.
- A bare `return` directly followed by `default:` in a `match` is read as `return default`. Write `return;` or put another statement in between.
- Type annotations end where Neyuki's newline rules end them only in the common cases, because the grammar ignores line breaks.

`queries/` holds Neovim-style highlights, locals and injections. The Zed extension keeps its own copies in `zed/languages/neyuki`.
