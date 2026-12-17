#!/usr/bin/env python3
"""Safely unpack the archived Orchestrator applications into isolated workspaces.

This importer never executes archive contents. It excludes VCS folders, dependency
caches, build output, local secrets and private key material. Original ZIPs remain
untouched in the source repository.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import stat
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

SOURCE_REPO = "thirujay501-web/orchestrator2"
SOURCE_REF = "main"
DEST_ROOT = Path("apps/legacy-imports")
MANIFEST = Path("docs/archive-import-manifest.json")
ARCHIVES = [
    ("Ajayan Printer", "Ajayan-Printer.zip"),
    ("Android Super App", "Android-Super-App.zip"),
    ("Build Brain AI System", "Build Brain AI System.zip"),
    ("Build Emergency Alert System", "Build Emergency Alert System.zip"),
    ("Crash-Proof", "Crash-Proof.zip"),
    ("Crime Tracker", "Crime-Tracker.zip"),
    ("Digital Resurrection", "Digital-Resurrection.zip"),
    ("Earth Reborn", "Earth-Reborn.zip"),
    ("Mars Dynasty", "Mars-Dynasty.zip"),
    ("Mars Ship", "Mars-Ship.zip"),
    ("Mortgage Empire", "Mortgage-Empire.zip"),
    ("Reality Architect Transformation", "Reality Architect Transformation.zip"),
    ("Sister Shield", "Sister-Shield.zip"),
    ("Stock Insight Pro", "Stock-Insight-Pro.zip"),
    ("Orchestrator Pro Complete", "orchestrator-pro-complete.zip"),
    ("Unified Orchestrator Platform", "unified-orchestrator-platform.zip"),
    ("Orchestrator SaaS", "OKComputer_Orchestrator SaaS (7).zip"),
]
EXCLUDED_DIRS = {
    ".git", "node_modules", ".next", ".vercel", ".turbo", "dist", "build",
    "coverage", ".cache", "__pycache__", ".pytest_cache", ".mypy_cache",
    "venv", ".venv", "vendor", "bower_components",
}
MAX_ARCHIVE_BYTES = 100 * 1024 * 1024
MAX_EXPANDED_BYTES_PER_APP = 180 * 1024 * 1024
MAX_TOTAL_EXPANDED_BYTES = 700 * 1024 * 1024
MAX_FILES_PER_APP = 12000
MAX_SINGLE_FILE_BYTES = 45 * 1024 * 1024

def slugify(value: str) -> str:
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", value.lower())).strip("-")

def safe_member(name: str) -> PurePosixPath | None:
    name = name.replace("\\", "/")
    p = PurePosixPath(name)
    if p.is_absolute() or not p.parts or any(part in ("", ".", "..") for part in p.parts):
        return None
    if re.match(r"^[A-Za-z]:", name):
        return None
    if any(part.lower() in EXCLUDED_DIRS for part in p.parts):
        return None
    base = p.name.lower()
    if base.startswith(".env") and base not in (".env.example", ".env.sample", ".env.template"):
        return None
    if base.endswith((".pem", ".key", ".p12", ".pfx", ".keystore")):
        return None
    if base in ("credentials.json", "service-account.json", "id_rsa", "id_ed25519"):
        return None
    if "service-account" in base and base.endswith(".json"):
        return None
    return p

def download(filename: str, dest: Path) -> tuple[str, int]:
    url = "https://raw.githubusercontent.com/" + SOURCE_REPO + "/" + SOURCE_REF + "/" + urllib.parse.quote(filename)
    request = urllib.request.Request(url, headers={"User-Agent": "Orchestrator-Archive-Importer"})
    digest = hashlib.sha256()
    total = 0
    with urllib.request.urlopen(request, timeout=90) as response, dest.open("wb") as out:
        while True:
            chunk = response.read(1024 * 1024)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_ARCHIVE_BYTES:
                raise RuntimeError(f"{filename}: archive exceeds {MAX_ARCHIVE_BYTES} bytes")
            digest.update(chunk)
            out.write(chunk)
    return digest.hexdigest(), total

def main() -> None:
    DEST_ROOT.mkdir(parents=True, exist_ok=True)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    temp = Path(".archive-import-tmp")
    if temp.exists():
        shutil.rmtree(temp)
    temp.mkdir()
    entries = []
    total_written = 0

    for title, filename in ARCHIVES:
        slug = slugify(title)
        target = DEST_ROOT / slug
        zip_path = temp / (slug + ".zip")
        record = {
            "name": title, "source": f"https://github.com/{SOURCE_REPO}/blob/{SOURCE_REF}/{urllib.parse.quote(filename)}",
            "archive": filename, "slug": slug, "status": "pending",
        }
        try:
            sha256, archive_bytes = download(filename, zip_path)
            record.update({"archive_bytes": archive_bytes, "sha256": sha256})
            stage = temp / (slug + "-extracted")
            stage.mkdir()
            file_count = 0
            expanded = 0
            top_level = set()
            with zipfile.ZipFile(zip_path) as archive:
                bad = archive.testzip()
                if bad:
                    raise RuntimeError(f"corrupt ZIP member: {bad}")
                for info in archive.infolist():
                    member = safe_member(info.filename)
                    if member is None or info.is_dir():
                        continue
                    mode = info.external_attr >> 16
                    if stat.S_ISLNK(mode):
                        continue
                    if info.file_size > MAX_SINGLE_FILE_BYTES:
                        continue
                    file_count += 1
                    expanded += info.file_size
                    if file_count > MAX_FILES_PER_APP or expanded > MAX_EXPANDED_BYTES_PER_APP:
                        raise RuntimeError("archive exceeds extraction safety limits")
                    if total_written + expanded > MAX_TOTAL_EXPANDED_BYTES:
                        raise RuntimeError("all archives exceed combined extraction safety limit")
                    top_level.add(member.parts[0])
                    out_path = stage.joinpath(*member.parts)
                    out_path.parent.mkdir(parents=True, exist_ok=True)
                    with archive.open(info) as src, out_path.open("wb") as out:
                        shutil.copyfileobj(src, out, length=1024 * 1024)
            if target.exists():
                shutil.rmtree(target)
            # Remove a single enclosing folder only when it is a simple wrapper.
            children = list(stage.iterdir())
            if len(children) == 1 and children[0].is_dir():
                wrapper = children[0]
                for child in wrapper.iterdir():
                    shutil.move(str(child), str(stage / child.name))
                wrapper.rmdir()
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(stage), str(target))
            total_written += expanded
            files = [p.relative_to(target).as_posix() for p in target.rglob("*") if p.is_file()]
            package_files = [p for p in files if p.endswith("package.json")]
            readmes = [p for p in files if PurePosixPath(p).name.lower().startswith("readme")]
            record.update({
                "status": "extracted", "file_count": len(files), "expanded_bytes": expanded,
                "package_json": package_files[:20], "readmes": readmes[:20],
                "top_level_entries": sorted(top_level)[:40],
            })
            print(f"IMPORTED {title}: {len(files)} files, {expanded} bytes")
        except Exception as exc:
            record.update({"status": "failed", "error": str(exc)[:500]})
            print(f"FAILED {title}: {exc}")
        entries.append(record)

    MANIFEST.write_text(json.dumps({
        "source_repository": SOURCE_REPO, "source_ref": SOURCE_REF,
        "destination": str(DEST_ROOT), "total_extracted_bytes": total_written,
        "applications": entries,
        "note": "Archives were extracted as isolated source workspaces. Their code has not been executed, merged into the host app, or declared production-ready. Secrets and generated/dependency folders were excluded.",
    }, indent=2) + "\n", encoding="utf-8")
    shutil.rmtree(temp, ignore_errors=True)
    failures = [e for e in entries if e["status"] != "extracted"]
    print(f"SUMMARY: {len(entries)-len(failures)}/{len(entries)} extracted; {len(failures)} failed.")
    if failures:
        raise SystemExit(1)

if __name__ == "__main__":
    main()
