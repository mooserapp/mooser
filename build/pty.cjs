// node-pty 1.1.0 ships its macOS "spawn-helper" without the execute bit, so every terminal fails with
// "posix_spawnp failed". This file fixes it in two places:
//   npm install (postinstall)        node_modules/node-pty
//   electron-builder (afterPack)     the packed app, which it also signs ad hoc on macOS: packing breaks
//                                    Electron's own signature and Apple Silicon refuses a broken one
//                                    ("Mooser is damaged"). A Developer ID signature goes on top later.
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

function fixPty(nodeModules) {
  const base = path.join(nodeModules, "node-pty");
  const dirs = [path.join(base, "build", "Release")];
  try { for (const d of fs.readdirSync(path.join(base, "prebuilds"))) dirs.push(path.join(base, "prebuilds", d)); } catch { /* none */ }
  let n = 0;
  for (const d of dirs) {
    const f = path.join(d, "spawn-helper");
    if (fs.existsSync(f)) { fs.chmodSync(f, 0o755); n++; }
  }
  return n;
}

exports.default = async function afterPack(context) {
  if (context.electronPlatformName === "win32") return;
  const mac = context.electronPlatformName === "darwin";
  const appPath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  const resources = mac ? path.join(appPath, "Contents", "Resources") : path.join(context.appOutDir, "resources");
  console.log(`  • spawn-helper executable: ${fixPty(path.join(resources, "app.asar.unpacked", "node_modules"))}`);
  if (mac) { execFileSync("codesign", ["--force", "--deep", "--sign", "-", appPath], { stdio: "inherit" }); console.log("  • signed ad hoc"); }
};

if (require.main === module && process.platform !== "win32") {
  console.log(`node-pty: ${fixPty(path.join(__dirname, "..", "node_modules"))} spawn-helper made executable`);
}
