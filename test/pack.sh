#!/bin/sh
set -eu

archive=$(npm pack --silent)
temp=$(mktemp -d)
trap 'rm -rf "$temp"' EXIT
tar -xzf "$archive" -C "$temp"
node - "$temp/package" <<'JS'
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dir = process.argv[2];
const manifest = require(path.join(dir, 'package.json'));
assert.equal(manifest.name, '@enonic/router');
assert.equal(manifest.version, require('./package.json').version);
assert.equal(manifest.publishConfig.access, 'public');
assert.ok(fs.existsSync(path.join(dir, manifest.types)));
const run = require('./test/suite.cjs');
console.log(run(require(dir)) + ' checks passed against the npm tarball');
JS
