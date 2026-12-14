import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { promptKey } from "./unlock.ts";

const key = process.env.AGORA_DIRECTOR_KEY ?? (await promptKey());
if (key.length < 16 || key.length > 200 || key !== key.trim())
  throw Error("Use 16–200 characters without outer whitespace");
const env = {
  ...process.env,
  AGORA_DIRECTOR_KEY: "",
  EVP_DIRECTOR_KEY: "",
  AGORA_VERIFIER: createHash("sha256").update(`agora-director:${key}`).digest("hex"),
};
delete process.env.AGORA_DIRECTOR_KEY;
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "4311"],
  { env, stdio: "inherit", windowsHide: true },
);
server.on("exit", (code) => {
  process.exitCode = code ?? 0;
});
process.on("SIGTERM", () => server.kill());
process.on("SIGINT", () => server.kill());
