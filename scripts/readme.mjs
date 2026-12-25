import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (file) => readFileSync(resolve(root, file), "utf8");
const marker =
  "<!-- GENERATED: edit ARCHITECTURE.md and SPEC.md, then run npm run docs -->";
const current = read("README.md");
const parts = current.split(marker);
if (parts.length !== 2) throw Error("Expected one README generation marker");
const chapters = ["ARCHITECTURE.md", "SPEC.md"].map((file) =>
  read(file)
    .trim()
    .replace(/^(#+) /gm, "#$1 "),
);
const output = [parts[0].trimEnd(), marker, ...chapters].join("\n\n") + "\n";
for (const file of [
  "AGENT.md",
  "AGENTS.md",
  "STEERING.md",
  "TESTING.md",
  "VERIFICATION.md",
  "DESIGN.md",
  "DECISIONS.md",
  "README.md",
]) {
  const source = file === "README.md" ? output : read(file);
  for (const [, target] of source.matchAll(/(?:\]\(|src=")([^)"\s]+)/g)) {
    if (
      !/^(?:https?:|#)/.test(target) &&
      !existsSync(resolve(root, target.split("#")[0]))
    )
      throw Error(file + " missing link " + target);
  }
}
if (process.argv.includes("--check")) {
  if (output !== current)
    throw Error(
      "README is out of date. Run npm run docs and commit the result.",
    );
  console.log(
    "README matches architecture and specification. Local documentation links resolve.",
  );
} else writeFileSync(resolve(root, "README.md"), output);
