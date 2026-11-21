; Keywords

[
  "local"
  "const"
  "global"
  "type"
  "export"
  "enum"
] @keyword

"function" @keyword

"return" @keyword

[
  "if"
  "then"
  "elseif"
  "else"
  "match"
  "case"
  "default"
] @keyword

[
  "for"
  "in"
  "while"
  "do"
  "repeat"
  "until"
] @keyword

[
  (break_statement)
  (continue_statement)
] @keyword

"end" @keyword

[
  "and"
  "or"
  "not"
] @keyword

; Operators

[
  "+"
  "-"
  "*"
  "/"
  "//"
  "%"
  "^"
  "#"
  "!"
  ".."
  "=="
  "!="
  "~="
  "<"
  "<="
  ">"
  ">="
  "&"
  "|"
  "~"
  "<<"
  ">>"
  "<<<"
  ">>>"
  "??"
  "&&"
  "||"
  "="
  "+="
  "-="
  "*="
  "/="
  "//="
  "%="
  "^="
  "..="
  "<<="
  ">>="
  "<<<="
  ">>>="
  "&="
  "|="
  "??="
  "++"
  "--"
  "->"
  "?"
] @operator

; Punctuation

[
  "("
  ")"
  "["
  "]"
  "{"
  "}"
] @punctuation.bracket

[
  ","
  ";"
  "."
  ":"
] @punctuation.delimiter

(interpolation
  "{" @punctuation.special
  "}" @punctuation.special)

; Variables

(identifier) @variable

((identifier) @variable.special
  (#eq? @variable.special "self"))

(vararg_expression) @variable.special

; Constants

((identifier) @constant
  (#match? @constant "^[A-Z][A-Z0-9_]+$"))

(nil) @constant.builtin

[
  (true)
  (false)
] @boolean

(number) @number

; Parameters

(parameter
  name: (identifier) @variable.parameter)

(vararg_parameter
  "..." @variable.parameter)

; Fields

(dot_index_expression
  field: (identifier) @property)

(field
  name: (identifier) @property)

(record_field
  name: (property_identifier) @property)

; Functions

(function_declaration
  name: (identifier) @function)

(function_declaration
  name: (dot_index_expression
    field: (identifier) @function))

(function_declaration
  name: (method_index_expression
    method: (identifier) @function.method))

(variable_declaration
  (binding
    name: (identifier) @function)
  value: (expression_list
    .
    (function_definition)))

(assignment_statement
  left: (variable_list
    .
    (dot_index_expression
      field: (identifier) @function))
  right: (expression_list
    .
    (function_definition)))

(field
  name: (identifier) @function
  value: (function_definition))

(function_call
  name: (identifier) @function)

(function_call
  name: (dot_index_expression
    field: (identifier) @function))

(function_call
  method: (identifier) @function.method)

((function_call
  name: (identifier) @function.builtin)
  (#any-of? @function.builtin
    "assert" "error" "ipairs" "next" "pairs" "pcall" "print" "rawequal" "rawget" "rawlen"
    "rawset" "require" "select" "setmetatable" "getmetatable" "tonumber" "tostring" "try"
    "type" "xpcall" "unpack"))

; Types

(primitive_type) @type.builtin

(type_identifier) @type

(qualified_type
  module: (identifier) @namespace)

(type_declaration
  name: (identifier) @type)

(enum_declaration
  name: (identifier) @type)

(enum_variant
  name: (identifier) @constructor)

(enum_variant
  field: (identifier) @property)

(variant_pattern
  enum: (identifier) @type
  variant: (identifier) @constructor)

(wildcard_pattern) @variable.special

; Strings

(string) @string

(template_string) @string

(escape_sequence) @string.escape

; Comments

(comment) @comment

((comment) @comment.doc
  (#match? @comment.doc "^---[^-]"))

((comment) @preproc
  (#match? @preproc "^--!"))

(hash_bang_line) @preproc
