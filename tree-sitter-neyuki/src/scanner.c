// External scanner for Neyuki: comments, long-bracket strings, the `--`
// decrement and the text of backtick strings.
//
// `--` begins a comment at the start of a line or after whitespace, and is a
// decrement right after an expression (`count--`), as in the Neyuki lexer.

#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

enum TokenType {
  COMMENT,
  BLOCK_STRING_START,
  BLOCK_STRING_CONTENT,
  BLOCK_STRING_END,
  DECREMENT,
  TEMPLATE_CHARS,
  DOUBLE_QUOTE_CHARS,
  SINGLE_QUOTE_CHARS,
};

typedef struct {
  // The number of `=` in the long bracket of the string being scanned.
  uint8_t level;
} Scanner;

static inline void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static inline void skip(TSLexer *lexer) { lexer->advance(lexer, true); }

static inline bool is_space(int32_t c) {
  return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f' || c == '\v';
}

void *tree_sitter_neyuki_external_scanner_create(void) {
  Scanner *scanner = calloc(1, sizeof(Scanner));
  return scanner;
}

void tree_sitter_neyuki_external_scanner_destroy(void *payload) { free(payload); }

unsigned tree_sitter_neyuki_external_scanner_serialize(void *payload, char *buffer) {
  Scanner *scanner = (Scanner *)payload;
  buffer[0] = (char)scanner->level;
  return 1;
}

void tree_sitter_neyuki_external_scanner_deserialize(void *payload, const char *buffer,
                                                     unsigned length) {
  Scanner *scanner = (Scanner *)payload;
  scanner->level = length > 0 ? (uint8_t)buffer[0] : 0;
}

// After `[`, reads `=`* and a second `[`. Returns the level, or -1.
static int scan_long_bracket_open(TSLexer *lexer) {
  int level = 0;
  while (lexer->lookahead == '=') {
    level++;
    advance(lexer);
  }
  if (lexer->lookahead != '[') return -1;
  advance(lexer);
  return level;
}

// Consumes everything up to and including `]` `=`*level `]`. Returns false at
// the end of the file.
static bool scan_long_bracket_body(TSLexer *lexer, int level, bool mark_before_close) {
  for (;;) {
    if (lexer->eof(lexer)) return false;
    if (lexer->lookahead == ']') {
      if (mark_before_close) lexer->mark_end(lexer);
      advance(lexer);
      int count = 0;
      while (lexer->lookahead == '=' && count < level) {
        count++;
        advance(lexer);
      }
      if (count == level && lexer->lookahead == ']') {
        advance(lexer);
        return true;
      }
    } else {
      advance(lexer);
    }
  }
}

static bool scan_comment(TSLexer *lexer) {
  // The two dashes have been consumed.
  if (lexer->lookahead == '[') {
    advance(lexer);
    int level = scan_long_bracket_open(lexer);
    if (level >= 0) {
      scan_long_bracket_body(lexer, level, false);
      lexer->mark_end(lexer);
      lexer->result_symbol = COMMENT;
      return true;
    }
  }
  while (lexer->lookahead != '\n' && !lexer->eof(lexer)) advance(lexer);
  lexer->mark_end(lexer);
  lexer->result_symbol = COMMENT;
  return true;
}

bool tree_sitter_neyuki_external_scanner_scan(void *payload, TSLexer *lexer,
                                              const bool *valid_symbols) {
  Scanner *scanner = (Scanner *)payload;

  // Inside a string, nothing is a comment.
  bool in_error = valid_symbols[BLOCK_STRING_END] && valid_symbols[TEMPLATE_CHARS];
  if (!in_error && (valid_symbols[DOUBLE_QUOTE_CHARS] || valid_symbols[SINGLE_QUOTE_CHARS])) {
    int32_t quote = valid_symbols[DOUBLE_QUOTE_CHARS] ? '"' : '\'';
    bool any = false;
    while (lexer->lookahead != quote && lexer->lookahead != '\\' &&
           !lexer->eof(lexer)) {
      advance(lexer);
      any = true;
    }
    if (!any) return false;
    lexer->mark_end(lexer);
    lexer->result_symbol = quote == '"' ? DOUBLE_QUOTE_CHARS : SINGLE_QUOTE_CHARS;
    return true;
  }

  // Text of a backtick string, up to `, { or \.
  if (!in_error && valid_symbols[TEMPLATE_CHARS]) {
    bool any = false;
    while (lexer->lookahead != '`' && lexer->lookahead != '{' && lexer->lookahead != '\\' &&
           !lexer->eof(lexer)) {
      advance(lexer);
      any = true;
    }
    if (any) {
      lexer->mark_end(lexer);
      lexer->result_symbol = TEMPLATE_CHARS;
      return true;
    }
    return false;
  }

  // Inside a long-bracket string: its text, then its closing bracket.
  if (!in_error && (valid_symbols[BLOCK_STRING_CONTENT] || valid_symbols[BLOCK_STRING_END])) {
    if (valid_symbols[BLOCK_STRING_CONTENT] && lexer->lookahead != ']') {
      lexer->result_symbol = BLOCK_STRING_CONTENT;
      bool closed = scan_long_bracket_body(lexer, scanner->level, true);
      if (!closed) lexer->mark_end(lexer);
      return true;
    }
    if (valid_symbols[BLOCK_STRING_END] && lexer->lookahead == ']') {
      advance(lexer);
      int count = 0;
      while (lexer->lookahead == '=' && count < scanner->level) {
        count++;
        advance(lexer);
      }
      if (count == scanner->level && lexer->lookahead == ']') {
        advance(lexer);
        lexer->mark_end(lexer);
        lexer->result_symbol = BLOCK_STRING_END;
        scanner->level = 0;
        return true;
      }
      // A `]` that does not close the string is text.
      if (valid_symbols[BLOCK_STRING_CONTENT]) {
        scan_long_bracket_body(lexer, scanner->level, true);
        lexer->result_symbol = BLOCK_STRING_CONTENT;
        return true;
      }
      return false;
    }
    if (valid_symbols[BLOCK_STRING_CONTENT] && lexer->lookahead == ']') {
      // Content starting with a `]` that is not the closing bracket.
      lexer->mark_end(lexer);
      advance(lexer);
      int count = 0;
      while (lexer->lookahead == '=' && count < scanner->level) {
        count++;
        advance(lexer);
      }
      if (count == scanner->level && lexer->lookahead == ']') {
        // Empty content: let BLOCK_STRING_END take it.
        return false;
      }
      scan_long_bracket_body(lexer, scanner->level, true);
      lexer->result_symbol = BLOCK_STRING_CONTENT;
      return true;
    }
  }

  bool skipped_space = lexer->get_column(lexer) == 0;
  while (is_space(lexer->lookahead)) {
    skip(lexer);
    skipped_space = true;
  }

  if (lexer->lookahead == '-') {
    advance(lexer);
    if (lexer->lookahead != '-') return false;
    advance(lexer);
    if (!skipped_space && valid_symbols[DECREMENT]) {
      lexer->mark_end(lexer);
      lexer->result_symbol = DECREMENT;
      return true;
    }
    if (valid_symbols[COMMENT]) return scan_comment(lexer);
    return false;
  }

  if (lexer->lookahead == '[' && valid_symbols[BLOCK_STRING_START]) {
    advance(lexer);
    int level = scan_long_bracket_open(lexer);
    if (level < 0 || level > 255) return false;
    scanner->level = (uint8_t)level;
    lexer->mark_end(lexer);
    lexer->result_symbol = BLOCK_STRING_START;
    return true;
  }

  return false;
}
