#!/usr/bin/env node
/** Thin launcher → TypeScript gateway bot via tsx. */
import { spawn } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const entry = resolve(root, "scripts/discord-bot-pc.ts");
const tsxCli = resolve(root, "node_modules/tsx/dist/cli.mjs");

async function ensureTsx() {
  if (existsSync(tsxCli)) return;
  console.log("Installing tsx…");
  await new Promise((resolvePromise, reject) => {
    const child = spawn(
      process.platform === "win32" ? "npm.cmd" : "npm",
      ["install", "tsx", "--no-save"],
      { cwd: root, stdio: "inherit" },
    );
    child.on("exit", (code) =>
      code === 0
        ? resolvePromise()
        : reject(new Error(`tsx install failed (${code})`)),
    );
  });
}

await ensureTsx();
const child = spawn(
  process.execPath,
  [tsxCli, "--tsconfig", resolve(root, "tsconfig.json"), entry],
  { cwd: root, stdio: "inherit", env: process.env },
);
child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
