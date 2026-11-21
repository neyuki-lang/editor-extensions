(function_declaration
  ["local" "const" "global"]* @context
  "function" @context
  name: (_) @name
  parameters: (parameters) @context.extra) @item

(variable_declaration
  (binding
    name: (identifier) @name)
  value: (expression_list
    .
    (function_definition
      "function" @context
      parameters: (parameters) @context.extra))) @item

(assignment_statement
  left: (variable_list
    .
    (_) @name)
  right: (expression_list
    .
    (function_definition
      "function" @context
      parameters: (parameters) @context.extra))) @item

(type_declaration
  "export"? @context
  "type" @context
  name: (identifier) @name) @item

(enum_declaration
  "enum" @context
  name: (identifier) @name) @item

(enum_variant
  name: (identifier) @name) @item

