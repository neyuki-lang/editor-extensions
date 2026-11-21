(function_declaration
  body: (_)? @function.inside) @function.around

(function_definition
  body: (_)? @function.inside) @function.around

(enum_declaration) @class.around

(comment)+ @comment.around
