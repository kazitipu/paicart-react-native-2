/* Set the app version everywhere at once.
 *   npm run bump                 # next patch; each build +1  (1.0.5 → 1.0.6)
 *   npm run bump -- 1.1.0        # a given version; each build +1
 * Writes version.json (read by Gradle and the app's forced-update check)
 * and the iOS project. Android and iOS keep their own build numbers —
 * each store only needs its own to go up. */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const vFile = path.join(root, 'version.json');
const pbxFile = path.join(root, 'ios/Paicart.xcodeproj/project.pbxproj');
const cur = JSON.parse(fs.readFileSync(vFile, 'utf8'));

let [version] = process.argv.slice(2);
if (!version) {
  const p = cur.version.split('.').map(Number);
  p[2] = (p[2] || 0) + 1;
  version = p.join('.');
}
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('Usage: npm run bump [-- x.y.z]');
  process.exit(1);
}
const next = { version, androidBuild: cur.androidBuild + 1, iosBuild: cur.iosBuild + 1 };
fs.writeFileSync(vFile, `${JSON.stringify(next, null, 2)}\n`);
const pbx = fs
  .readFileSync(pbxFile, 'utf8')
  .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`)
  .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${next.iosBuild};`);
fs.writeFileSync(pbxFile, pbx);
console.log(`${cur.version} (Android ${cur.androidBuild}, iOS ${cur.iosBuild}) → ${version} (Android ${next.androidBuild}, iOS ${next.iosBuild})`);
