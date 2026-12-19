import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { runCli } from "../src/cli.js";

test("CLI login/status/logout and dry-run publish work cleanly with isolated config", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "postzebra_test_"));
  const cfgPath = path.join(tmpDir, "config.json");
  const env = { POSTZEBRA_CONFIG: cfgPath };

  assert.equal(await runCli(["login", "--token", "ac_live_showinai_demo"], env), 0);
  assert.ok(fs.existsSync(cfgPath));
  assert.equal(await runCli(["status", "--json"], env), 0);

  const mdFile = path.join(tmpDir, "post.md");
  fs.writeFileSync(mdFile, "# Hello\n\nPublishing from PostZebra CLI.", "utf8");

  assert.equal(
    await runCli(
      ["validate", "--channels", "devto,bluesky", "--title", "Hello", "--body", mdFile, "--json"],
      env
    ),
    0
  );
  assert.equal(
    await runCli(
      ["publish", "--channels", "devto,x", "--title", "Hello", "--body", mdFile, "--dry-run", "--json"],
      env
    ),
    0
  );
  assert.equal(await runCli(["logout"], env), 0);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});
