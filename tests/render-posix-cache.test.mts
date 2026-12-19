import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { isHyperframesPrivateRoot, buildRenderCliEnv } from "../src/lib/video/render";

function fakeDirStat(uid: number, mode: number): fs.Stats {
  return {
    uid,
    mode: 0o040000 | mode,
    isDirectory: () => true,
    isSymbolicLink: () => false,
  } as unknown as fs.Stats;
}

test("isHyperframesPrivateRoot rejects group-writable cache dir (0775) like InstaBox ~/.cache", () => {
  const root = path.resolve("/data/home/.cache/hyperframes");
  const cacheParent = path.resolve("/data/home/.cache");
  const home = path.resolve("/data/home");
  const data = path.resolve("/data");
  const fsRoot = path.parse(root).root;

  const table = new Map<string, fs.Stats>([
    [fsRoot, fakeDirStat(0, 0o755)],
    [data, fakeDirStat(1000, 0o755)],
    [home, fakeDirStat(1000, 0o755)],
    [cacheParent, fakeDirStat(1000, 0o775)], // group-writable!
    [root, fakeDirStat(1000, 0o700)],
  ]);

  assert.equal(
    isHyperframesPrivateRoot(root, 1000, (p) => table.get(p)),
    false,
  );
});

test("isHyperframesPrivateRoot accepts 0700 .bookreel-hf-cache under 0755 InstaBox /data/home", () => {
  const root = path.resolve("/data/home/.bookreel-hf-cache");
  const home = path.resolve("/data/home");
  const data = path.resolve("/data");
  const fsRoot = path.parse(root).root;

  const table = new Map<string, fs.Stats>([
    [fsRoot, fakeDirStat(0, 0o755)],
    [data, fakeDirStat(1000, 0o755)],
    [home, fakeDirStat(1000, 0o755)],
    [root, fakeDirStat(1000, 0o700)],
  ]);

  assert.equal(
    isHyperframesPrivateRoot(root, 1000, (p) => table.get(p)),
    true,
  );
});

test("isHyperframesPrivateRoot accepts 0700 cache dir inside sticky 01777 /tmp", () => {
  const root = path.resolve("/tmp/bookreel-hf-cache-1000");
  const tmp = path.resolve("/tmp");
  const fsRoot = path.parse(root).root;

  const table = new Map<string, fs.Stats>([
    [fsRoot, fakeDirStat(0, 0o755)],
    [tmp, fakeDirStat(0, 0o1777)], // world-writable WITH sticky bit
    [root, fakeDirStat(1000, 0o700)],
  ]);

  assert.equal(
    isHyperframesPrivateRoot(root, 1000, (p) => table.get(p)),
    true,
  );
});

test("buildRenderCliEnv normalizes PATH and never leaks relative HYPERFRAMES_FFMPEG_PATH", () => {
  const env = buildRenderCliEnv({ NODE_ENV: "test", Path: "/usr/bin:/bin" });
  assert.ok(typeof env.PATH === "string" && env.PATH.includes("/usr/bin"));
  assert.equal("Path" in env, false);
  if (env.HYPERFRAMES_FFMPEG_PATH) {
    assert.equal(path.isAbsolute(env.HYPERFRAMES_FFMPEG_PATH), true);
  }
});
