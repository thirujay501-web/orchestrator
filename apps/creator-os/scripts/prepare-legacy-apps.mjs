import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";

const appRoot = process.cwd();
const legacyZipRoot = resolve(appRoot, "legacy-zips");
const outputRoot = resolve(appRoot, "public/legacy-apps");
const projects = [
  { slug: "build-brain-ai-system", archive: "Build Brain AI System.zip" },
  { slug: "build-emergency-alert-system", archive: "Build Emergency Alert System.zip" },
  { slug: "reality-architect-transformation", archive: "Reality Architect Transformation.zip" },
];

function run(command, args, cwd) {
  const result = spawnSync(command, args, { cwd, stdio: "inherit", env: process.env });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + " failed in " + cwd + " (exit " + result.status + ")");
}

const tempRoot = mkdtempSync(join(tmpdir(), "orchestrator-legacy-prototypes-"));
try {
  mkdirSync(outputRoot, { recursive: true });
  for (const project of projects) {
    const archivePath = resolve(legacyZipRoot, project.archive);
    if (!existsSync(archivePath)) throw new Error("Missing legacy source archive: " + project.archive);
    const sourceDir = join(tempRoot, project.slug);
    const outputDir = join(outputRoot, project.slug);
    mkdirSync(sourceDir, { recursive: true });
    run("unzip", ["-q", archivePath, "-d", sourceDir], appRoot);
    const packagePath = join(sourceDir, "package.json");
    if (!existsSync(packagePath)) throw new Error("No package.json in " + project.archive);
    const manifest = JSON.parse(readFileSync(packagePath, "utf8"));
    manifest.devDependencies = { ...(manifest.devDependencies || {}), vite: "^6.4.6" };
    const overrides = { ...(manifest.overrides || {}), tar: "8.0.2" };\n    delete overrides.vite;\n    manifest.overrides = overrides;
    writeFileSync(packagePath, JSON.stringify(manifest, null, 2) + "\n");
    rmSync(join(sourceDir, "package-lock.json"), { force: true });
    rmSync(join(sourceDir, "npm-shrinkwrap.json"), { force: true });
    run("npm", ["install", "--include=dev", "--no-audit", "--no-fund"], sourceDir);
    run("npm", ["audit", "--audit-level=high", "--no-fund"], sourceDir);
    run("npm", ["run", "build", "--", "--base=./"], sourceDir);
    if (!existsSync(join(sourceDir, "dist", "index.html"))) throw new Error("Build output missing for " + project.slug);
    rmSync(outputDir, { recursive: true, force: true });
    cpSync(join(sourceDir, "dist"), outputDir, { recursive: true });
    const indexPath = join(outputDir, "index.html");
    const html = readFileSync(indexPath, "utf8");
    const banner = `<style>body{padding-top:30px!important}.orchestrator-prototype-banner{position:fixed;z-index:2147483647;top:0;left:0;right:0;height:30px;display:flex;align-items:center;justify-content:center;gap:8px;background:#101827;color:#dce5f5;font:11px system-ui,sans-serif;box-shadow:0 2px 10px #0005}.orchestrator-prototype-banner a{color:#c4b5fd;text-decoration:underline}</style><div class="orchestrator-prototype-banner"><strong>ORCHESTRATOR PROTOTYPE</strong><span>Backend and cloud persistence are not connected.</span><a href="/">Back to Orchestrator</a></div>`;
    writeFileSync(indexPath, html.includes("</body>") ? html.replace("</body>", banner + "</body>") : html + banner);
    console.log("Built legacy prototype:", project.slug);
  }
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
