import { generate } from "./puzzles.ts";
import { writeFileSync } from "node:fs";
const items = generate();
console.log(
  items.length,
  items.map((x) => x.topic),
);
if (items.length === 35)
  writeFileSync("library.ts", "export const library=" + JSON.stringify(items));
