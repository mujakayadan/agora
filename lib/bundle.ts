import { execFileSync } from "node:child_process";
import { copyFile, cp, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const folder = await mkdtemp(join(tmpdir(), "agora-bundle-"));
const runtime = ["mcp", "rpc", "discover", "sdk", "ledger"];
try {
  await cp("plugins/agora", folder, { recursive: true });
  await mkdir(join(folder, "lib"), { recursive: true });
  for (const module of runtime)
    await copyFile(`lib/${module}.ts`, join(folder, "lib", `${module}.ts`));
  for (const harness of ["codex", "claude-code"]) {
    const out = join("build", harness);
    if (process.platform === "win32")
      execFileSync(
        "powershell.exe",
        [
          "-NoProfile",
          "-NonInteractive",
          "-Command",
          `litemcp compile $env:EVP_SOURCE --to ${harness} --out build/${harness};exit $LASTEXITCODE`,
        ],
        { env: { ...process.env, EVP_SOURCE: folder }, stdio: "inherit" },
      );
    else
      execFileSync("litemcp", ["compile", folder, "--to", harness, "--out", out], {
        stdio: "inherit",
      });
    await cp(join(folder, "lib"), join(out, "lib"), { recursive: true });
  }
} finally {
  await rm(folder, { recursive: true, force: true });
}
