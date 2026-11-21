/**
 * @file Tree-sitter grammar for the Neyuki language
 * @license MIT
 */

/// <reference types="tree-sitter-cli/dsl" />
// @ts-check

const PREC = {
  OR: 1,
  AND: 2,
  COALESCE: 3,
  COMPARE: 4,
  BIT_OR: 5,
  BIT_XOR: 6,
  BIT_AND: 7,
  SHIFT: 8,
  CONCAT: 9,
  PLUS: 10,
  TIMES: 11,
  UNARY: 12,
  POWER: 13,
};

// Type expressions.
const TYPE_PREC = {
  FUNCTION: 1,
  UNION: 2,
  OPTIONAL: 3,
};

const commaSep1 = (rule) => seq(rule, repeat(seq(',', rule)));
const commaSep = (rule) => optional(commaSep1(rule));

module.exports = grammar({
  name: 'neyuki',

  externals: ($) => [
    $.comment,
    $._block_string_start,
    $._block_string_content,
    $._block_string_end,
    $._decrement,
    $._template_chars,
    $._double_quote_chars,
    $._single_quote_chars,
  ],

  extras: ($) => [/\s/, $.comment],

  word: ($) => $.identifier,

  supertypes: ($) => [$.statement, $.expression],

  conflicts: ($) => [
    [$.match_statement, $._contextual_keyword],
    // `(T)` is a parenthesized type until `->` follows.
    [$._type, $.parameter_type],
    [$.parameter_type, $.tuple_type],
    [$.parameter_types, $.tuple_type],
  ],

  rules: {
    chunk: ($) => seq(optional($.hash_bang_line), optional($._block)),

    hash_bang_line: (_) => /#![^\n]*/,

    _block: ($) =>
      choice(
        seq(repeat1(seq($.statement, optional(';'))), optional(seq($.return_statement, optional(';')))),
        seq($.return_statement, optional(';')),
      ),

    block: ($) => $._block,

    statement: ($) =>
      choice(
        $.variable_declaration,
        $.assignment_statement,
        $.compound_assignment,
        $.increment_statement,
        $.function_declaration,
        $.if_statement,
        $.for_statement,
        $.for_in_statement,
        $.while_statement,
        $.repeat_statement,
        $.do_statement,
        $.match_statement,
        $.enum_declaration,
        $.type_declaration,
        $.break_statement,
        $.continue_statement,
        $.function_call,
      ),

    // local x: T = 1, const y = 2, global z
    variable_declaration: ($) =>
      seq(
        $._modifiers,
        commaSep1($.binding),
        optional(seq('=', field('value', $.expression_list))),
      ),

    _modifiers: ($) => repeat1(field('kind', choice('local', 'const', 'global'))),

    binding: ($) =>
      seq(field('name', $.identifier), optional(seq(':', field('type', $._type)))),

    assignment_statement: ($) =>
      seq(
        field('left', alias($._variable_list, $.variable_list)),
        '=',
        field('right', $.expression_list),
      ),

    _variable_list: ($) => commaSep1($._variable),

    compound_assignment: ($) =>
      seq(
        field('left', $._variable),
        field(
          'operator',
          choice('+=', '-=', '*=', '/=', '//=', '%=', '^=', '..=', '<<=', '>>=', '<<<=', '>>>=', '&=', '~=', '|=', '??='),
        ),
        field('right', $.expression),
      ),

    increment_statement: ($) =>
      seq(field('target', $._variable), field('operator', choice('++', alias($._decrement, '--')))),

    // function name(...) ... end, local function name(...), function T:m(...)
    function_declaration: ($) =>
      seq(
        optional($._modifiers),
        'function',
        field('name', choice($._function_name_path, $.method_index_expression)),
        $._function_body,
      ),

    _function_name_path: ($) =>
      choice($.identifier, alias($._function_name_dot, $.dot_index_expression)),

    _function_name_dot: ($) =>
      seq(field('table', $._function_name_path), '.', field('field', $.identifier)),

    _function_body: ($) =>
      seq(
        field('parameters', $.parameters),
        optional(seq(':', field('return_type', $._return_type))),
        optional(field('body', $.block)),
        'end',
      ),

    parameters: ($) =>
      seq('(', optional(choice(seq(commaSep1($.parameter), optional(seq(',', $.vararg_parameter))), $.vararg_parameter)), ')'),

    parameter: ($) =>
      seq(field('name', $.identifier), optional(seq(':', field('type', $._type)))),

    vararg_parameter: ($) => seq('...', optional(seq(':', field('type', $._type)))),

    if_statement: ($) =>
      seq(
        'if',
        field('condition', $.expression),
        'then',
        optional(field('consequence', $.block)),
        repeat(field('alternative', $.elseif_clause)),
        optional(field('alternative', $.else_clause)),
        'end',
      ),

    elseif_clause: ($) =>
      seq('elseif', field('condition', $.expression), 'then', optional(field('consequence', $.block))),

    else_clause: ($) => seq('else', optional(field('body', $.block))),

    // for i = 1, 10, 2 do ... end
    for_statement: ($) =>
      seq(
        'for',
        field('name', $.identifier),
        '=',
        field('start', $.expression),
        ',',
        field('end', $.expression),
        optional(seq(',', field('step', $.expression))),
        'do',
        optional(field('body', $.block)),
        'end',
      ),

    // for k, v in t do ... end
    for_in_statement: ($) =>
      seq(
        'for',
        field('names', $.name_list),
        'in',
        field('iterator', $.expression_list),
        'do',
        optional(field('body', $.block)),
        'end',
      ),

    name_list: ($) => commaSep1($.identifier),

    while_statement: ($) =>
      seq('while', field('condition', $.expression), 'do', optional(field('body', $.block)), 'end'),

    repeat_statement: ($) =>
      seq('repeat', optional(field('body', $.block)), 'until', field('condition', $.expression)),

    do_statement: ($) => seq('do', optional(field('body', $.block)), 'end'),

    match_statement: ($) =>
      seq(
        'match',
        field('value', $.expression),
        repeat(choice($.match_case, $.match_default)),
        'end',
      ),

    match_case: ($) =>
      prec.left(1, seq(
        'case',
        field('pattern', $._pattern),
        optional(seq('if', field('guard', $.expression))),
        ':',
        optional(field('body', $.block)),
      )),

    // A clause ends where the next `case` or `default` begins.
    match_default: ($) => prec.left(1, seq('default', ':', optional(field('body', $.block)))),

    _pattern: ($) =>
      choice(
        $.number,
        $.string,
        $.true,
        $.false,
        $.nil,
        $.identifier,
        $.wildcard_pattern,
        $.variant_pattern,
      ),

    wildcard_pattern: (_) => '_',

    variant_pattern: ($) =>
      prec(
        1,
        seq(
          field('enum', $.identifier),
          '.',
          field('variant', $.identifier),
          optional(seq('(', commaSep($._pattern), ')')),
        ),
      ),

    enum_declaration: ($) =>
      seq(
        'enum',
        field('name', $.identifier),
        repeat(choice(',', ';', $.enum_variant)),
        'end',
      ),

    enum_variant: ($) =>
      prec.right(
        seq(
          field('name', $.identifier),
          optional(seq('(', commaSep(field('field', $.identifier)), optional(','), ')')),
        ),
      ),

    // type Point = { x: number }, export type Id = number | string
    type_declaration: ($) =>
      seq(
        optional('export'),
        'type',
        field('name', $.identifier),
        '=',
        optional('|'),
        field('value', $._type),
      ),

    return_statement: ($) => prec.right(seq('return', optional($.expression_list))),


    break_statement: (_) => 'break',

    continue_statement: (_) => 'continue',

    expression_list: ($) => commaSep1($.expression),

    // Expressions.

    expression: ($) =>
      choice(
        $.nil,
        $.true,
        $.false,
        $.number,
        $.string,
        $.template_string,
        $.vararg_expression,
        $.function_definition,
        $.table_constructor,
        $.binary_expression,
        $.unary_expression,
        $._prefix_expression,
        // `default` is a name except where a match clause can start.
        alias('default', $.identifier),
      ),

    _prefix_expression: ($) =>
      prec(1, choice($._variable, $.function_call, $.parenthesized_expression)),

    _variable: ($) =>
      choice(
        $.identifier,
        // `type` and `export` are names everywhere but at the start of a declaration.
        alias($._contextual_keyword, $.identifier),
        $.bracket_index_expression,
        $.dot_index_expression,
      ),

    bracket_index_expression: ($) =>
      prec(2, seq(field('table', $._prefix_expression), '[', field('field', $.expression), ']')),

    dot_index_expression: ($) =>
      prec(2, seq(field('table', $._prefix_expression), '.', field('field', $.identifier))),

    // Only appears as a function name: function T:method() ... end
    method_index_expression: ($) =>
      seq(field('table', $._function_name_path), ':', field('method', $.identifier)),

    function_call: ($) =>
      prec(2, choice(
        seq(field('name', $._prefix_expression), field('arguments', $.arguments)),
        seq(
          field('object', $._prefix_expression),
          ':',
          field('method', $.identifier),
          field('arguments', $.arguments),
        ),
      )),

    arguments: ($) => seq('(', commaSep($.expression), optional(','), ')'),

    parenthesized_expression: ($) => seq('(', $.expression, ')'),

    function_definition: ($) => seq('function', $._function_body),

    vararg_expression: (_) => '...',

    table_constructor: ($) =>
      seq('{', optional(seq($.field, repeat(seq(choice(',', ';'), $.field)), optional(choice(',', ';')))), '}'),

    field: ($) =>
      choice(
        seq('[', field('key', $.expression), ']', '=', field('value', $.expression)),
        seq(field('name', $._field_name), '=', field('value', $.expression)),
        field('value', $.expression),
      ),

    // Any word may name a field: { end = 1, default = 2 }.
    _field_name: ($) =>
      choice($.identifier, alias(choice($._contextual_keyword, 'default'), $.identifier)),

    // Words that are keywords only where a declaration or a match clause starts.
    _contextual_keyword: (_) => choice('type', 'export', 'match', 'enum'),

    binary_expression: ($) => {
      const table = [
        ['or', PREC.OR],
        ['||', PREC.OR],
        ['and', PREC.AND],
        ['&&', PREC.AND],
        ['??', PREC.COALESCE],
        ['==', PREC.COMPARE],
        ['!=', PREC.COMPARE],
        ['~=', PREC.COMPARE],
        ['<', PREC.COMPARE],
        ['<=', PREC.COMPARE],
        ['>', PREC.COMPARE],
        ['>=', PREC.COMPARE],
        ['|', PREC.BIT_OR],
        ['~', PREC.BIT_XOR],
        ['&', PREC.BIT_AND],
        ['<<', PREC.SHIFT],
        ['>>', PREC.SHIFT],
        ['<<<', PREC.SHIFT],
        ['>>>', PREC.SHIFT],
        ['+', PREC.PLUS],
        ['-', PREC.PLUS],
        ['*', PREC.TIMES],
        ['/', PREC.TIMES],
        ['//', PREC.TIMES],
        ['%', PREC.TIMES],
      ];
      return choice(
        ...table.map(([op, p]) =>
          prec.left(
            p,
            seq(field('left', $.expression), field('operator', op), field('right', $.expression)),
          ),
        ),
        ...[
          ['..', PREC.CONCAT],
          ['^', PREC.POWER],
        ].map(([op, p]) =>
          prec.right(
            p,
            seq(field('left', $.expression), field('operator', op), field('right', $.expression)),
          ),
        ),
      );
    },

    unary_expression: ($) =>
      prec.left(
        PREC.UNARY,
        seq(field('operator', choice('not', '!', '#', '-', '~')), field('operand', $.expression)),
      ),

    // Literals.

    nil: (_) => 'nil',
    true: (_) => 'true',
    false: (_) => 'false',

    number: (_) =>
      token(
        choice(
          /0[xX][0-9a-fA-F_]+/,
          /0[bB][01_]+/,
          /[0-9][0-9_]*\.[0-9][0-9_]*([eE][+-]?[0-9]+)?/,
          /[0-9][0-9_]*[eE][+-]?[0-9]+/,
          /[0-9][0-9_]*/,
        ),
      ),

    string: ($) =>
      choice(
        seq(
          field('start', alias('"', '"')),
          optional(field('content', alias($._double_quote_content, $.string_content))),
          field('end', alias('"', '"')),
        ),
        seq(
          field('start', alias("'", "'")),
          optional(field('content', alias($._single_quote_content, $.string_content))),
          field('end', alias("'", "'")),
        ),
        seq(
          field('start', alias($._block_string_start, '[[')),
          optional(field('content', alias($._block_string_content, $.string_content))),
          field('end', alias($._block_string_end, ']]')),
        ),
      ),

    _double_quote_content: ($) =>
      repeat1(choice($._double_quote_chars, $.escape_sequence)),

    _single_quote_content: ($) =>
      repeat1(choice($._single_quote_chars, $.escape_sequence)),

    escape_sequence: (_) =>
      token.immediate(
        seq(
          '\\',
          choice(
            /[\nabfnrtv\\'"`{}]/,
            /z\s*/,
            /\r\n/,
            /x[0-9a-fA-F]{2}/,
            /[0-9]{1,3}/,
            /u\{[0-9a-fA-F]+\}/,
          ),
        ),
      ),

    // `Hello, {name}!`
    template_string: ($) =>
      seq(
        '`',
        repeat(choice(alias($._template_chars, $.string_content), $.escape_sequence, $.interpolation)),
        token.immediate('`'),
      ),

    interpolation: ($) => seq(token.immediate('{'), $.expression, '}'),

    // Types.

    _type: ($) =>
      choice(
        $.primitive_type,
        $.type_identifier,
        $.qualified_type,
        $.array_type,
        $.record_type,
        $.map_type,
        $.optional_type,
        $.union_type,
        $.function_type,
        seq('(', $._type, ')'),
      ),

    _return_type: ($) => choice($._type, $.tuple_type, $.vararg_type),

    vararg_type: ($) => prec.right(seq('...', optional($._type))),

    primitive_type: (_) =>
      prec(
        1,
        choice(
          'any',
          'nil',
          'void',
          'never',
          'bool',
          'boolean',
          'int',
          'integer',
          'float',
          'number',
          'string',
          'table',
          'buffer',
          'thread',
          'function',
        ),
      ),

    type_identifier: ($) => alias($.identifier, $.type_identifier),

    qualified_type: ($) =>
      seq(field('module', $.identifier), '.', field('name', alias($.identifier, $.type_identifier))),

    array_type: ($) => choice(seq('[', $._type, ']'), seq('{', $._type, '}')),

    record_type: ($) =>
      seq('{', optional(seq(commaSep1($.record_field), optional(','))), '}'),

    record_field: ($) =>
      seq(field('name', alias($.identifier, $.property_identifier)), ':', field('type', $._type)),

    map_type: ($) =>
      seq('{', '[', field('key', $._type), ']', ':', field('value', $._type), '}'),

    optional_type: ($) => prec(TYPE_PREC.OPTIONAL, seq($._type, '?')),

    union_type: ($) => prec.left(TYPE_PREC.UNION, seq($._type, '|', $._type)),

    function_type: ($) =>
      prec.right(
        TYPE_PREC.FUNCTION,
        seq(
          field('parameters', choice($.parameter_types, $._type)),
          '->',
          field('return_type', $._return_type),
        ),
      ),

    parameter_types: ($) => seq('(', commaSep($.parameter_type), ')'),

    parameter_type: ($) =>
      seq(optional(seq(field('name', $.identifier), ':')), field('type', choice($._type, $.vararg_type))),

    // (A, B): several return values.
    tuple_type: ($) =>
      seq('(', optional(seq($._type, ',', commaSep1(choice($._type, $.vararg_type)))), ')'),

    identifier: (_) => /[a-zA-Z_][a-zA-Z0-9_]*/,
  },
});
