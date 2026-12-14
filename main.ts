// Boost entry dossier builder.
//
// Reads POSTS.json from MAKEFUN_BOT_DIR, checks every listed X post
// address by taking it apart segment by segment, and writes the
// canonical list to MAKEFUN_OUTPUT_DIR/POSTS.json. The order of the
// input list is preserved; a repeated status id keeps only its first
// occurrence.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const botDir = process.env.MAKEFUN_BOT_DIR ?? ".";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "out";

function fail(message: string): never {
  console.error(`error: ${message}`);
  process.exit(1);
}

// Split "https://x.com/<handle>/status/<id>" into its meaningful
// segments without leaning on the URL parser, so odd-but-harmless
// spellings (a trailing slash, an escaped placeholder bracket) are
// handled predictably.
function segmentsOf(address: string): string[] {
  let rest = address.trim();
  const schemeEnd = rest.indexOf("://");
  if (schemeEnd > 0) rest = rest.slice(schemeEnd + 3);
  const hashAt = rest.indexOf("#");
  if (hashAt >= 0) rest = rest.slice(0, hashAt);
  const queryAt = rest.indexOf("?");
  if (queryAt >= 0) rest = rest.slice(0, queryAt);
  return rest
    .split("/")
    .filter((piece) => piece.length > 0)
    .map((piece) => {
      try {
        return decodeURIComponent(piece);
      } catch {
        return piece;
      }
    });
}

function canonicalPost(address: string): string {
  const seg = segmentsOf(address);
  if (seg.length !== 4) fail(`not a post address: ${address}`);
  const [host, handle, marker, id] = seg;
  // The kit ships POSTS.json as a template whose handle and id are
  // angle-bracket placeholders; until real posts replace them, pass
  // the template through untouched.
  if (/^<[^<>]+>$/.test(handle) && /^<[^<>]+>$/.test(id)) return address;
  if (host !== "x.com" && host !== "twitter.com" && host !== "www.x.com") {
    fail(`unexpected host in ${address}`);
  }
  if (marker !== "status") fail(`missing /status/ in ${address}`);
  if (!/^[0-9]+$/.test(id)) fail(`status id is not numeric in ${address}`);
  if (handle.length === 0 || handle.includes(" ")) {
    fail(`bad handle in ${address}`);
  }
  return `https://x.com/${handle}/status/${id}`;
}

const raw = readFileSync(join(botDir, "POSTS.json"), "utf8");
let data: { posts?: unknown };
try {
  data = JSON.parse(raw) as { posts?: unknown };
} catch {
  fail("POSTS.json is not valid JSON");
}
if (!Array.isArray(data?.posts) || data.posts.length === 0) {
  fail("POSTS.json must hold a non-empty \"posts\" array");
}

const seenIds = new Set<string>();
const posts: string[] = [];
for (const entry of data.posts) {
  if (typeof entry !== "string") fail("every post must be a string address");
  const canonical = canonicalPost(entry);
  const id = canonical.slice(canonical.lastIndexOf("/") + 1);
  if (seenIds.has(id)) continue;
  seenIds.add(id);
  posts.push(canonical);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "POSTS.json"),
  JSON.stringify({ posts }, null, 2) + "\n",
);
console.log(`wrote ${posts.length} post URL(s)`);
