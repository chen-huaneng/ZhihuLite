'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const manifest = require('../extension/manifest.json');
assert.equal(manifest.manifest_version, 3);
assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
assert.deepEqual(manifest.permissions, ['storage']);
const files = [
  ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon),
  manifest.action.default_popup, manifest.options_page, manifest.background.service_worker,
  ...manifest.content_scripts.flatMap(s => [...s.js, ...s.css])
];
for (const file of new Set(files)) assert.ok(fs.statSync(path.join('extension', file)).isFile(), file);
for (const [, file] of fs.readFileSync('extension/panel.html', 'utf8').matchAll(/(?:src|href)="([^"]+)"/g)) {
  assert.ok(fs.existsSync(path.join('extension', file)), file);
}
const showcase = fs.readFileSync('docs/index.html', 'utf8');
assert.equal(showcase.match(/\bv(\d+\.\d+\.\d+)\b/)?.[1], manifest.version, 'docs/index.html version');
for (const [, file] of showcase.matchAll(/(?:src|href)="(?!https:\/\/|#)([^"]+)"/g)) {
  assert.ok(fs.statSync(path.join('docs', file)).isFile(), file);
}
for (const dir of ['extension', 'docs', 'tests', 'scripts']) {
  for (const file of fs.readdirSync(dir).filter(f => /\.c?js$/.test(f))) {
    execFileSync(process.execPath, ['--check', path.join(dir, file)], {stdio:'inherit'});
  }
}
console.log('OK · ZhihuLite ' + manifest.version);
