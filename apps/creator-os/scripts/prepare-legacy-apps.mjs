import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, cpSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";

const appRoot = process.cwd();
const repoRoot = resolve(appRoot, "../..");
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
    const archivePath = resolve(repoRoot, project.archive);
    if (!existsSync(archivePath)) throw new Error("Missing legacy source archive: " + project.archive);
    const sourceDir = join(tempRoot, project.slug);
    const outputDir = join(outputRoot, project.slug);
    mkdirSync(sourceDir, { recursive: true });
    run("unzip", ["-q", archivePath, "-d", sourceDir], repoRoot);
    if (!existsSync(join(sourceDir, "package.json"))) throw new Error("No package.json in " + project.archive);
    run("npm", ["install", "--no-audit", "--no-fund", "--no-package-lock"], sourceDir);
    run("npm", ["run", "build", "--", "--base=./"], sourceDir);
    if (!existsSync(join(sourceDir, "dist", "index.html"))) throw new Error("Build output missing for " + project.slug);
    rmSync(outputDir, { recursive: true, force: true });
    cpSync(join(sourceDir, "dist"), outputDir, { recursive: true });
    console.log("Built legacy prototype:", project.slug);
  }
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
