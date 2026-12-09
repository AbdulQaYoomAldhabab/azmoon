// Copies the shared art and sounds from ../assets into desktop/assets before running or packaging.
const fs = require('fs');
const path = require('path');
const src = path.join(__dirname, '..', '..', 'assets');
const dst = path.join(__dirname, '..', 'assets');
fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(path.join(dst, 'clips'), { recursive: true });
fs.mkdirSync(path.join(dst, 'sfx'), { recursive: true });
for (const f of fs.readdirSync(path.join(src, 'clips'))) fs.copyFileSync(path.join(src, 'clips', f), path.join(dst, 'clips', f));
for (const f of fs.readdirSync(path.join(src, 'sfx'))) fs.copyFileSync(path.join(src, 'sfx', f), path.join(dst, 'sfx', f));
for (const f of ['head.png', 'azmoon.png']) fs.copyFileSync(path.join(src, f), path.join(dst, f));
fs.copyFileSync(path.join(__dirname, '..', 'build', 'icon.png'), path.join(dst, 'icon.png'));
console.log('assets copied');
