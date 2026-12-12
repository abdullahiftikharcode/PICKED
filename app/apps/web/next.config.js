/**
 * Run `build` or `dev` with `SKIP_ENV_VALIDATION` to skip env validation. This is especially useful
 * for Docker builds.
 */
import fs from "node:fs";
import path from "node:path";
import bundleAnalyzer from "@next/bundle-analyzer";

// Local runs without Docker: load the PICKED root .env (OLOSTEP_API_KEY, model keys), like
// apps/agent/src/load-root-env.ts. Docker passes the same file through env_file instead.
// Values already set in the environment win.
const rootEnvPath = path.join(process.cwd(), "../../../.env");
if (fs.existsSync(rootEnvPath)) {
	process.loadEnvFile(rootEnvPath);
}

const withBundleAnalyzer = bundleAnalyzer({
	enabled: process.env.ANALYZE === "true",
});

/** @type {import("next").NextConfig} */
const config = {
	output: "standalone",
	devIndicators: false,
	outputFileTracingRoot: path.join(process.cwd(), "../../"),
	env: {
		// Pass SKIP_ENV_VALIDATION to the runtime so it's not inlined as undefined
		SKIP_ENV_VALIDATION: process.env.SKIP_ENV_VALIDATION,
	},
	transpilePackages: [
		"@picked/ui",
		"@picked/utils",
		"@picked/db",
		"@picked/errors",
		"@picked/services",
		"@picked/types",
	],
	logging: {
		incomingRequests: {
			ignore: [/^\/api\//],
		},
	},
	webpack: (config) => {
		// Ensure webpack follows symlinks for workspace packages
		config.resolve.symlinks = true;
		// Ensure webpack resolves modules from node_modules
		config.resolve.modules = [...config.resolve.modules, "node_modules"];
		// Suppress the spurious "Critical dependency: the request of a dependency
		// is an expression" warning from bullmq's child-processor.js. This is a
		// known dynamic-require in bullmq that is never executed in the browser
		// bundle; it does not affect runtime behaviour.
		config.ignoreWarnings = [
			...(config.ignoreWarnings ?? []),
			{ module: /bullmq\/dist\/esm\/classes\/child-processor/ },
		];
		return config;
	},
};

export default withBundleAnalyzer(config);
