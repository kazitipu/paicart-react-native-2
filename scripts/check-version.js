/* version.json is the app's one version (read by Gradle and by the JS
 * bundle for the forced-update check). The iOS project keeps its own copy
 * (MARKETING_VERSION / CURRENT_PROJECT_VERSION) — this fails the build check
 * when they differ. Fix with `npm run bump`. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const { version, iosBuild: build } = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const pbx = fs.readFileSync(path.join(root, 'ios/Paicart.xcodeproj/project.pbxproj'), 'utf8');
const marketing = [...pbx.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((m) => m[1].trim());
const builds = [...pbx.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map((m) => m[1].trim());

const bad = [];
if (!marketing.length || marketing.some((v) => v !== version)) bad.push(`iOS MARKETING_VERSION ${[...new Set(marketing)].join(', ')} ≠ ${version}`);
if (!builds.length || builds.some((b) => b !== String(build))) bad.push(`iOS CURRENT_PROJECT_VERSION ${[...new Set(builds)].join(', ')} ≠ ${build}`);
if (bad.length) {
  console.error(`version.json is ${version} (iOS build ${build}), but:\n  ${bad.join('\n  ')}\nFix the iOS project or version.json so they match.`);
  process.exit(1);
}
console.log(`version ok: ${version} — iOS build ${build} matches; Android reads version.json`);
