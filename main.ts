// Boost entry helper: validates the post URLs listed in POSTS.json
// and writes a clean dossier into the grading output directory.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
let parsed: unknown;
try {
  parsed = JSON.parse(raw);
} catch {
  fail("POSTS.json is not valid JSON");
}

const posts = (parsed as { posts?: unknown })?.posts;
if (!Array.isArray(posts) || posts.length === 0) {
  fail("POSTS.json must hold a non-empty \"posts\" array");
}

for (const entry of posts) {
  if (typeof entry !== "string") fail("every post must be a string URL");
  let url: URL;
  try {
    url = new URL(entry);
  } catch {
    fail(`not a URL: ${entry}`);
  }
  if (url.hostname !== "x.com" && url.hostname !== "twitter.com") {
    fail(`unexpected host in ${entry}`);
  }
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 3 || parts[1] !== "status" || !/^\d+$/.test(parts[2])) {
    fail(`not a post URL: ${entry}`);
  }
}

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "POSTS.json"), JSON.stringify({ posts }, null, 2) + "\n");
console.log(`wrote ${posts.length} post URL(s)`);
