// Prints the highlighted HTML for one file, or a compact [scope|text] view of
// it with COMPACT=1.
// Usage: bun bin/render.ts <file>
import hljs from "highlight.js";
import yamlscript from "../src/yamlscript";

hljs.registerLanguage("yamlscript", yamlscript);
const code = await Bun.file(process.argv[2]).text();
const html = hljs.highlight(code, { language: "yamlscript" }).value;
console.log(
  process.env.COMPACT
    ? html
        .replace(/<span class="hljs-([\w. -]+)">/g, (_m, c) => `[${c.replace(/hljs-|_/g, "").replace(/ /g, ".")}|`)
        .replace(/<\/span>/g, "]")
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&")
    : html
);
