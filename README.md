# highlightjs-yamlscript [![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/exercism/highlightjs-yamlscript/blob/main/LICENSE) [![npm version](https://img.shields.io/npm/v/@exercism/highlightjs-yamlscript.svg?style=flat)](https://www.npmjs.com/package/@exercism/highlightjs-yamlscript)

This repository contains a highlight.js plugin for the [YAMLScript language](https://yamlscript.org/).
It registers as `yamlscript`, with the alias `ys`.

The grammar follows YAMLScript's two modes.
In code mode, it highlights definitions, calls, colon and dot chains, strings with interpolation, regexes, characters and keywords.
After `::` (or `=::`), it switches to data mode and highlights the YAML keys, quoted strings, numbers and literals, leaving plain text alone.
It uses no regex lookbehind, so it can be imported statically.

## Installation

To install the package, run:

```shell
npm install @exercism/highlightjs-yamlscript
```

Then register it:

```javascript
import hljs from "highlight.js";
import yamlscript from "@exercism/highlightjs-yamlscript";

hljs.registerLanguage("yamlscript", yamlscript);
```

## Publish on NPM

To publish the package, run:

```shell
bun publish
```

## Local development

First, install the dependencies:

```shell
bun install
```

To run the tests, run:

```shell
bun test
```

The tests compare the output for each file in `test/markup/` with its `.expected` file.
After changing the grammar, regenerate an expected file with `bun bin/render.ts test/markup/<name>.txt > test/markup/<name>.expected`, and check the difference by eye before committing it.

To check every example solution in a local checkout of [exercism/yamlscript](https://github.com/exercism/yamlscript), run:

```shell
bun bin/render-examples.ts ../yamlscript /tmp/yamlscript-render
```

This writes `examples.html` and a compact `examples.txt` view (`[scope|text]`) to the output folder.
Set `ALL=1` to include the test files.

To see the highlighting in a browser, run:

```shell
bun dev
```

This will start a [Vite dev server](https://vite.dev/) with some highlighted YAMLScript code.
