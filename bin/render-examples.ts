// Renders every example solution in a local checkout of exercism/yamlscript,
// as a quick way to look for mis-highlighting by eye.
// Usage: bun bin/render-examples.ts <track-dir> <out-dir>
import hljs from "highlight.js";
import { Glob } from "bun";
import Path from "path";
import { mkdirSync, writeFileSync } from "fs";
import yamlscript from "../src/yamlscript";

hljs.registerLanguage("yamlscript", yamlscript);
const [trackDir, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });

const pattern = "exercises/*/*/.meta/*.ys";
const files: string[] = [];
for await (const f of new Glob(pattern).scan({ cwd: trackDir, dot: true })) {
  if (!process.env.ALL && f.endsWith("-test.ys")) continue;
  files.push(f);
}
files.sort();

// A compact view: [scope|text] for each highlighted span.
const compact = (html: string) =>
  html
    .replace(/<span class="hljs-([\w. -]+)">/g, (_m, c) => `[${c.replace(/hljs-/g, "").replace(/ /g, ".")}|`)
    .replace(/<\/span>/g, "]")
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

let page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css"><style>body{font-family:sans-serif}pre{border:1px solid #ccc;padding:8px}</style>`;
let text = "";
for (const f of files) {
  const code = await Bun.file(Path.join(trackDir, f)).text();
  const result = hljs.highlight(code, { language: "yamlscript" });
  page += `<h3>${f}</h3><pre><code class="hljs">${result.value}</code></pre>`;
  text += `=== ${f}\n${compact(result.value)}\n`;
}
writeFileSync(Path.join(outDir, "examples.html"), page);
writeFileSync(Path.join(outDir, "examples.txt"), text);
console.log(`Rendered ${files.length} files`);
