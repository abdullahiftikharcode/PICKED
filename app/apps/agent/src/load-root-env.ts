/**
 * Load the PICKED workspace .env (repo root) before any module reads process.env.
 * The agent's own env.ts only loads app/.env; the pipeline keys (OLOSTEP_API_KEY,
 * LLM settings) live in the root .env. Existing environment values always win.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const rootEnvPath = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
	"..",
	"..",
	"..",
	".env",
);

if (fs.existsSync(rootEnvPath)) {
	dotenv.config({ path: rootEnvPath });
}
