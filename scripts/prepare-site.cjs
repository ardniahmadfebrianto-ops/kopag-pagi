const fs = require('node:fs');
const path = require('node:path');
const site = path.join(__dirname, '..', 'dist', 'site');
fs.rmSync(site, { recursive: true, force: true });
fs.mkdirSync(site, { recursive: true });
for (const file of ['index.html', 'app.js', 'menu.json']) {
  fs.copyFileSync(path.join(__dirname, '..', file), path.join(site, file));
}
fs.copyFileSync(path.join(__dirname, '..', 'dist', 'styles.css'), path.join(site, 'styles.css'));
