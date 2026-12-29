// npm run build のあとに自動で動く。/2017 などを直接開いても404にならないようにする
import { cpSync, mkdirSync } from 'node:fs';

for (let year = 2005; year <= 2018; year++) {
  mkdirSync(`build/${year}`, { recursive: true });
  cpSync('build/index.html', `build/${year}/index.html`);
}
