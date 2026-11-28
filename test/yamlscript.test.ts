import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import Path from "path";
import hljs from "highlight.js";
import hljsDefineYamlscript from "../src/yamlscript";

hljs.registerLanguage("yamlscript", hljsDefineYamlscript);

test("detect", async () => {
  const code = await Bun.file(
    Path.join(__dirname, "detect", "default.txt")
  ).text();
  const actual = hljs.highlightAuto(code).language;
  expect(actual).toBe("yamlscript");
});

test("no regex lookbehind", async () => {
  const source = await Bun.file(
    Path.join(__dirname, "..", "src", "yamlscript.ts")
  ).text();
  expect(source).not.toMatch(/\(\?<[=!]/);
});

test("highlighting the same text twice gives the same result", async () => {
  const code = await Bun.file("test/markup/food-chain.txt").text();
  const first = hljs.highlight(code, { language: "yamlscript" }).value;
  const second = hljs.highlight(code, { language: "yamlscript" }).value;
  expect(second).toBe(first);
});

describe("markup", async () => {
  const markupFilePaths = new Glob("test/markup/*.txt").scan(".");
  const toExpectedPath = (path: Path.ParsedPath) =>
    Path.format({ ...path, base: "", ext: ".expected" });

  for await (const filePath of markupFilePaths) {
    const path = Path.parse(filePath);

    test(path.name, async () => {
      const actual = hljs.highlight(await Bun.file(filePath).text(), {
        language: "yamlscript",
      });
      const expected = await Bun.file(toExpectedPath(path)).text();
      expect(actual.value.trim()).toBe(expected.trim());
    });
  }
});
