/*
Language: YAMLScript
Description: A functional programming language with a clean YAML syntax that compiles to Clojure
Category: scripting
Website: https://yamlscript.org/
*/

import { type HLJSApi, type Language, type Mode } from "highlight.js";

// YAMLScript is YAML, so its blocks end where the indentation drops back.
// When a block starts, we push the indentation of the line that opened it.
// The block ends at the first non-blank line that is indented no deeper than
// that. A mapping value can also be a sequence at the same indentation as
// its key, so in those blocks a line starting with `- ` keeps the block open.
// The stack is shared by every kind of block, because only the innermost
// block can end at any point.
type BlockStart = {
  input: string;
  index: number;
  indent: number;
  sameIndentSequence: boolean;
};

const lineStartAt = (input: string, index: number): number =>
  input.lastIndexOf("\n", index - 1) + 1;

const indentAt = (input: string, index: number): number => {
  const lineStart = lineStartAt(input, index);
  let indent = 0;
  while (input[lineStart + indent] === " ") indent++;
  return indent;
};

export default function (hljs: HLJSApi): Language {
  let blocks: BlockStart[] = [];

  const openBlock =
    (sameIndentSequence: boolean) => (match: RegExpMatchArray) => {
      const input = match.input as string;
      const index = match.index as number;
      // Drop blocks left open by an earlier run, which can happen when a
      // block runs to the end of the text.
      blocks = blocks.filter((b) => b.input === input && b.index < index);
      blocks.push({
        input,
        index,
        indent: indentAt(input, index),
        sameIndentSequence,
      });
    };

  const closeBlock = (match: RegExpMatchArray, response: any) => {
    const block = blocks[blocks.length - 1];
    const input = match.input as string;
    const lineStart = (match.index as number) + 1;
    const indent = indentAt(input, lineStart);
    const continues =
      block &&
      (indent > block.indent ||
        (block.sameIndentSequence &&
          indent === block.indent &&
          /^-(?:[ \t]|$)/m.test(input.slice(lineStart + indent, lineStart + indent + 2))));
    if (continues) {
      response.ignoreMatch();
      return;
    }
    blocks.pop();
  };

  // A newline that is followed by a non-blank line.
  const BLOCK_END = /\n(?=[ ]*\S)/;

  const SYMBOL = /[a-zA-Z_][\w-]*(?:::[a-zA-Z][\w-]*)*(?:\/[a-zA-Z_][\w-]*)?[?!+]?/;
  const SYMBOL_WORD = /[a-zA-Z][a-zA-Z0-9]*(?:-[a-zA-Z0-9]+)*/;

  const KEYWORDS = [
    "and",
    "case",
    "catch",
    "cond",
    "condf",
    "condp",
    "def",
    "defmacro",
    "defn",
    "defn-",
    "do",
    "dotimes",
    "doseq",
    "each",
    "else",
    "finally",
    "fn",
    "for",
    "if",
    "if-let",
    "if-not",
    "if-some",
    "let",
    "load",
    "loop",
    "ns",
    "not",
    "or",
    "recur",
    "require",
    "throw",
    "try",
    "use",
    "when",
    "when-first",
    "when-let",
    "when-not",
    "when-some",
    "while",
  ];

  // A YAML comment starts with `#` at the start of a line or after
  // whitespace. A `#` anywhere else (as in `list.#`) is code.
  const COMMENT: Mode = {
    begin: [/(?:^|[ \t]+)/, /#.*/],
    beginScope: { 2: "comment" },
  };

  const SHEBANG: Mode = {
    scope: "meta",
    match: /^#!.*/,
    relevance: 0,
  };

  const DOCUMENT_MARKER: Mode = {
    scope: "meta",
    match: /^(?:---|\.\.\.)(?=[ \t]|$)/,
  };

  // `!YS-v0` at the top of a file, and tags such as `!:join` or `!` that
  // switch between code and data.
  const TAG: Mode = {
    scope: "meta",
    match: /!(?:[a-zA-Z][\w\/.-]*:?|:[a-zA-Z][\w\/-]*)?(?=[ \t]|$)/,
  };

  const YS_TAG: Mode = {
    scope: "meta",
    match: /^!(?:YS-v0|ys-0|yamlscript\/v0)(?=[ \t]|$)/,
    relevance: 10,
  };

  const SUBST_PARENS: Mode = {
    begin: /\(/,
    end: /\)/,
    contains: [],
  };

  // `$(expr)` and `$name(args)` run code inside a string.
  const SUBST_EXPR: Mode = {
    scope: "subst",
    begin: hljs.regex.concat(/\$/, SYMBOL_WORD, /\(/),
    end: /\)/,
    contains: [],
  };

  const SUBST_PAREN_EXPR: Mode = {
    scope: "subst",
    begin: /\$\(/,
    end: /\)/,
    contains: [],
  };

  const SUBST_VAR: Mode = {
    scope: "subst",
    match: hljs.regex.concat(/\$/, SYMBOL_WORD),
  };

  const SUBST = [SUBST_PAREN_EXPR, SUBST_EXPR, SUBST_VAR];

  const SINGLE_STRING: Mode = {
    scope: "string",
    begin: /'/,
    end: /'/,
    contains: [{ match: /''/ }],
  };

  const DOUBLE_STRING: Mode = {
    scope: "string",
    begin: /"/,
    end: /"/,
    contains: [hljs.BACKSLASH_ESCAPE, ...SUBST],
  };

  // `\"..."` is a comment inside a multi-line expression.
  const INLINE_COMMENT: Mode = {
    scope: "comment",
    match: /\\"(?:[^"\\\n]|\\.)*"/,
  };

  const CHARACTER: Mode = {
    scope: "string",
    match: /\\\\(?:newline|space|tab|formfeed|backspace|return|u[0-9a-fA-F]{4}|.)/,
  };

  // `\(...)` is an anonymous function and `\{...}` is a set.
  const ANONYMOUS: Mode = {
    scope: "punctuation",
    relevance: 2,
    match: /\\[({]/,
  };

  const REGEX: Mode = {
    scope: "regexp",
    begin: /\/(?=[^\s\/\\]|\\.)/,
    end: /\//,
    contains: [{ match: /\\./ }],
  };

  const NUMBER: Mode = {
    scope: "number",
    relevance: 0,
    match:
      /[-+]?\b(?:0x[0-9a-fA-F]+|0o[0-7]+|\d+r[0-9a-zA-Z]+|\d+\/\d+|\d+(?:\.\d+)?(?:[eE][-+]?\d+)?[NM]?)\b/,
  };

  const SPECIAL_NUMBER: Mode = {
    scope: "number",
    match: /\\\\(?:-?Inf|NaN)\b/,
  };

  const LITERAL: Mode = {
    scope: "literal",
    match: /\b(?:true|false|nil|null)(?![\w?!-])/,
  };

  const DEFINITION: Mode = {
    begin: [/\b(?:defn-?|defmacro)/, /[ \t]+/, SYMBOL, /(?=[(:])/],
    beginScope: { 1: "keyword", 3: "title.function" },
    relevance: 5,
  };

  const KEYWORD: Mode = {
    scope: "keyword",
    match: new RegExp(
      `\\b(?:${KEYWORDS.map((k) => k.replace("-", "\\-")).join("|")})(?![\\w?!+-])`
    ),
  };

  // `qw(a b c)` quotes words as strings.
  const QUOTED_WORDS: Mode = {
    begin: [/\bqw/, /\(/],
    beginScope: { 1: "title.function.invoke" },
    end: /\)/,
    contains: [
      COMMENT,
      { scope: "string", match: /[^\s()#]+/ },
    ],
  };

  const CALL: Mode = {
    scope: "title.function.invoke",
    match: hljs.regex.concat(SYMBOL, /(?=\()/),
    relevance: 0,
  };

  // `name:upper-case` is short for `name.upper-case()`.
  const COLON_CALL: Mode = {
    scope: "title.function.invoke",
    match: /:[a-zA-Z][\w-]*(?:\/[a-zA-Z][\w-]*)?[?!+]?/,
    relevance: 2,
  };

  // A keyword such as `:all` follows whitespace or a bracket. A colon that
  // follows a symbol starts a colon call instead.
  const CLOJURE_KEYWORD: Mode = {
    begin: [/(?:^|[\s(\[{,])/, /:[a-zA-Z][a-zA-Z0-9]*(?:-[a-zA-Z0-9]+)*/],
    beginScope: { 2: "symbol" },
  };

  // `.#`, `.++`, `.--`, `.?`, `.!` and their friends.
  const DOT_OPERATOR: Mode = {
    scope: "operator",
    relevance: 2,
    match: /\.(?:\?\??|!!?|\+\+|--|[#@]|>>>|\$(?![a-zA-Z(]))/,
  };

  const DOT_VARIABLE: Mode = {
    begin: [/\./, hljs.regex.concat(/\$/, SYMBOL_WORD)],
    beginScope: { 2: "variable" },
  };

  const DOT_INDEX: Mode = {
    match: /\.-?\d+/,
  };

  const VARIABLE: Mode = {
    scope: "variable",
    match: hljs.regex.concat(/\$/, SYMBOL_WORD),
  };

  const ARGUMENT: Mode = {
    scope: "variable",
    match: /[_%]\d+\b/,
  };

  const PLACEHOLDER: Mode = {
    scope: "variable.language",
    match: /\b_(?![\w-])/,
  };

  // Symbols that aren't calls or keywords are left unstyled, but they must be
  // matched so that `ys-0` doesn't read as a number.
  const IDENTIFIER: Mode = {
    match: hljs.regex.concat(SYMBOL, /\*?/),
    relevance: 0,
  };

  // `name =: value` assigns, and `x +=: 1` updates.
  const ASSIGNMENT: Mode = {
    scope: "operator",
    match: /(?:\|\|\|?|\*\*|[-+*\/.])?=(?=::?(?:[ \t]|$))/,
    relevance: 3,
  };

  const OPERATOR: Mode = {
    scope: "operator",
    relevance: 0,
    match:
      /=>|\/\/|\*\*|[=!]~~?|[=<>!]=|%%?|&&&?|\|\|\|?|\.\.\.?|\.=|[-+*\/<>=]/,
  };

  // A block scalar (`|`) holds a multi-line string.
  const blockScalar = (contains: Mode[]): Mode => ({
    begin: [/[ \t]+/, /[|>][-+]?[1-9]?/, /(?=[ \t]*(?:#.*)?$)/],
    beginScope: { 2: "punctuation" },
    "on:begin": openBlock(false),
    starts: {
      scope: "string",
      end: BLOCK_END,
      returnEnd: true,
      "on:end": closeBlock,
      contains,
    },
  });

  const CODE_BLOCK_SCALAR = blockScalar(SUBST);
  const DATA_BLOCK_SCALAR = blockScalar([]);

  // Values that start a new block at the end of the line: `name =::` and
  // `name::` switch from code to data, or from data to code.
  const blockBody = (contains: Mode[]): Mode => ({
    end: BLOCK_END,
    returnEnd: true,
    "on:end": closeBlock,
    contains,
  });

  const blockStart = (contains: Mode[]): Mode => ({
    scope: "operator",
    match: /::(?=[ \t]*(?:#.*)?$)/,
    "on:begin": openBlock(true),
    starts: blockBody(contains),
  });

  // In data, a `!` tag at the end of a line makes the block below it code.
  const CODE_TAG_BLOCK: Mode = {
    begin: [/:[ \t]+/, /!/, /(?=[ \t]*(?:#.*)?$)/],
    beginScope: { 2: "meta" },
    "on:begin": openBlock(true),
    starts: blockBody([]),
  };

  // `key:: value` switches mode for the rest of the line.
  const inlineSwitch = (contains: Mode[]): Mode => ({
    begin: /::(?=[ \t]+[^\s#])/,
    beginScope: "operator",
    end: /$/,
    contains,
  });

  // In data, quoted strings, numbers and literals only count at the start
  // of a value. The apostrophe in `don't` stays part of the plain text.
  const DATA_VALUE_START = /(?:^[ \t]*(?:-[ \t]+)*|:[ \t]+|[\[{,][ \t]*)/;
  const DATA_VALUE_END = /(?=[ \t]*(?:#|,|\]|\}|:[ \t]|:$|$))/;

  const DATA_STRING: Mode = {
    begin: [DATA_VALUE_START, /'(?:[^']|'')*'|"(?:[^"\\]|\\.)*"/],
    beginScope: { 2: "string" },
  };

  const DATA_SCALAR: Mode = {
    begin: [
      DATA_VALUE_START,
      /(?:[-+]?(?:\d+(?:\.\d+)?(?:[eE][-+]?\d+)?|0x[0-9a-fA-F]+|0o[0-7]+|\.inf|\.nan))/,
      DATA_VALUE_END,
    ],
    beginScope: { 2: "number" },
  };

  const DATA_LITERAL: Mode = {
    begin: [DATA_VALUE_START, /(?:true|false|null|True|False|Null|~)/, DATA_VALUE_END],
    beginScope: { 2: "literal" },
  };

  const DATA_TAG: Mode = {
    begin: [DATA_VALUE_START, TAG.match as RegExp],
    beginScope: { 2: "meta" },
  };

  // A plain scalar runs to the end of the line, so brackets and quotes
  // inside it (as in `code: f("[")`) don't start anything.
  const DATA_PLAIN: Mode = {
    begin: [
      DATA_VALUE_START,
      /[^\s\[\]{}'"!&*|>#,%@`][^\n]*?/,
      /(?=[ \t]+#|[ \t]*$)/,
    ],
    beginScope: {},
  };

  const DATA_KEY: Mode = {
    begin: [
      /^[ \t]*(?:-[ \t]+)*/,
      /[a-zA-Z_$][\w$.-]*(?:[ \t]+[\w$.-]+)*/,
      /(?=[ \t]*::?(?:[ \t]|$))/,
    ],
    beginScope: { 2: "attr" },
  };

  const CODE_EXPRESSION: Mode[] = [
    INLINE_COMMENT,
    SPECIAL_NUMBER,
    CHARACTER,
    ANONYMOUS,
    SINGLE_STRING,
    DOUBLE_STRING,
    DEFINITION,
    LITERAL,
    KEYWORD,
    QUOTED_WORDS,
    CALL,
    ARGUMENT,
    PLACEHOLDER,
    IDENTIFIER,
    CLOJURE_KEYWORD,
    COLON_CALL,
    DOT_OPERATOR,
    DOT_VARIABLE,
    DOT_INDEX,
    NUMBER,
    VARIABLE,
    REGEX,
    ASSIGNMENT,
    OPERATOR,
    TAG,
  ];

  const CODE: Mode[] = [];
  const DATA: Mode[] = [];

  CODE.push(
    COMMENT,
    CODE_BLOCK_SCALAR,
    blockStart(DATA),
    inlineSwitch([COMMENT, DATA_STRING, DATA_SCALAR, DATA_LITERAL]),
    ...CODE_EXPRESSION
  );

  DATA.push(
    COMMENT,
    DOCUMENT_MARKER,
    DATA_BLOCK_SCALAR,
    blockStart(CODE),
    CODE_TAG_BLOCK,
    inlineSwitch([COMMENT, ...CODE_EXPRESSION]),
    DATA_KEY,
    DATA_STRING,
    DATA_SCALAR,
    DATA_LITERAL,
    DATA_TAG,
    DATA_PLAIN
  );

  (CODE_TAG_BLOCK.starts as Mode).contains = CODE;
  SUBST_PARENS.contains = [SUBST_PARENS, ...CODE_EXPRESSION];
  SUBST_EXPR.contains = [SUBST_PARENS, ...CODE_EXPRESSION];
  SUBST_PAREN_EXPR.contains = [SUBST_PARENS, ...CODE_EXPRESSION];

  // A file that starts with `!YS-v0:` starts in data mode.
  const DATA_FILE: Mode = {
    begin: /^!(?:YS-v0|ys-0):(?=[ \t]*$)/,
    beginScope: "meta",
    end: /(?!)/,
    contains: DATA,
    relevance: 10,
  };

  // Only the YAMLScript-specific modes above set a relevance. Everything else
  // counts for nothing, so that auto-detection doesn't claim Clojure or YAML.
  const seen = new Set<Mode>();
  const quieten = (modes: Mode[]) => {
    for (const mode of modes) {
      if (seen.has(mode)) continue;
      seen.add(mode);
      mode.relevance ??= 0;
      if (Array.isArray(mode.contains)) quieten(mode.contains as Mode[]);
      if (mode.starts) quieten([mode.starts]);
    }
  };
  const contains = [SHEBANG, DATA_FILE, YS_TAG, DOCUMENT_MARKER, ...CODE];
  quieten(contains);

  return {
    name: "YAMLScript",
    aliases: ["ys"],
    contains,
  };
}
