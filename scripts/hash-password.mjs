#!/usr/bin/env node
import { hash, verify } from "@node-rs/argon2";
import readline from "node:readline";

const ARGON2_OPTIONS = { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const MIN_LENGTH = 8;

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(question);
    let muted = true;
    rl._writeToOutput = (s) => {
      if (!muted) process.stdout.write(s);
      else if (s.includes("\n") || s.includes("\r")) process.stdout.write("\n");
    };
    rl.question("", (answer) => {
      muted = false;
      rl.close();
      resolve(answer);
    });
  });
}

async function readPiped() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  return data.split(/\r?\n/)[0];
}

async function main() {
  let password;
  if (process.stdin.isTTY) {
    password = await askHidden("Password baru      : ");
    const again = await askHidden("Ulangi password    : ");
    if (password !== again) {
      console.error("\n✗ Password tidak sama. Coba lagi.");
      process.exit(1);
    }
  } else {
    password = await readPiped();
  }

  if (!password || password.length < MIN_LENGTH) {
    console.error(`\n✗ Password minimal ${MIN_LENGTH} karakter.`);
    process.exit(1);
  }
  if (password.length > 256) {
    console.error("\n✗ Password maksimal 256 karakter.");
    process.exit(1);
  }

  const h = await hash(password, ARGON2_OPTIONS);
  if (!(await verify(h, password))) throw new Error("Verifikasi hash gagal (tidak seharusnya terjadi).");

  const escaped = h.replace(/\$/g, "\\$");

  console.log("\n✓ Hash created ! copy and paste to .env (APP_PASSWORD_HASH):\n");
  console.log(`APP_PASSWORD_HASH=${escaped}`);
  console.log("\nplease restart the server.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});