; Scopes

[
  (chunk)
  (do_statement)
  (while_statement)
  (repeat_statement)
  (if_statement)
  (for_statement)
  (for_in_statement)
  (match_case)
  (match_default)
  (function_declaration)
  (function_definition)
] @local.scope

; Definitions

(binding
  name: (identifier) @local.definition.var)

(parameter
  name: (identifier) @local.definition.parameter)

(for_statement
  name: (identifier) @local.definition.var)

(name_list
  (identifier) @local.definition.var)

(function_declaration
  name: (identifier) @local.definition.function)

(type_declaration
  name: (identifier) @local.definition.type)

(enum_declaration
  name: (identifier) @local.definition.type)

; References

(identifier) @local.reference
