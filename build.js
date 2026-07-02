import { cpSync } from "node:fs";

cpSync("manifest.json", "dist/manifest.json");
cpSync("icons", "dist/icons", { recursive: true });
cpSync("public", "dist", { recursive: true });

console.log("Build complete: dist/");
