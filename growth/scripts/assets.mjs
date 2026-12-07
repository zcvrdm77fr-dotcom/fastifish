import { build } from "esbuild";
import { execFileSync } from "node:child_process";
await build({
  entryPoints: ["components/embed.tsx"],
  bundle: true,
  minify: true,
  format: "iife",
  jsx: "automatic",
  outfile: "public/keli/tools.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
execFileSync(
  process.execPath,
  [
    "node_modules/tailwindcss/lib/cli.js",
    "-i",
    "app/styles.css",
    "-o",
    "public/keli/tools.css",
    "--minify",
  ],
  { stdio: "inherit" },
);
