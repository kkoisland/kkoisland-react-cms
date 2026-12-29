// past.kkoisland.com の古いHTMLを直すスクリプト（2026-12-29）
// 使い方: リポジトリのルートで  node scripts/08fix_past.mjs
// 2回実行しても、同じ結果になる。
//
// 1. Shift-JISのまま残っているHTMLを、UTF-8にする
// 2. 昔の住所(www.kkoisland.com)のリンクを、このサイトの中のパスに直す
// 3. 終了したGoogle Analytics(UA)を、新しいもの(/ga.js)に置きかえる
// 4. 記事カードのリンク、プロフィールのリンク、年のページ、フッターを直す
// 5. sitemap.xml と robots.txt を作る
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const SITE = 'https://past.kkoisland.com';
const PUB = 'public';
if (!existsSync(`${PUB}/blog/docs`) || !existsSync('src/data/blogData.json')) {
  console.error('kkoisland-react-cms のルートで実行してください。');
  process.exit(1);
}

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]
  );
const isFile = (p) => existsSync(p) && statSync(p).isFile();
const count = { utf8: 0, link: 0, noTarget: 0, ga: 0, gaAdded: 0, changed: 0 };
const noTarget = new Set();

// 昔のURLのパスを、今あるファイルのパスにする。なければ null
function resolvePath(rawPath) {
  const [, path, tail] = rawPath.match(/^([^?#]*)(.*)$/s);
  if (path === '' || path === '/') return `/${tail}`;
  let local;
  try {
    local = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (isFile(join(PUB, local))) return path + tail;
  const dir = path.replace(/\/+$/, '');
  if (isFile(join(PUB, local, 'index.html'))) return `${dir}/index.html${tail}`;
  return null;
}

const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
const sjis = new TextDecoder('shift_jis', { fatal: true });
const UA = /<script>\s*\(function\(i,s,o,g,r,a,m\)(?:(?!<\/script>)[\s\S])*?UA-96053050-1(?:(?!<\/script>)[\s\S])*?<\/script>/g;
const OLD_LINK = /\b(href|src)(\s*=\s*["']?)https?:\/\/(?:www\.)?kkoisland\.com(?![\w.-])([^"'\s>]*)/gi;
const GA_TAG = '<script src="/ga.js"></script>';

const htmlFiles = walk(PUB).filter((f) => /\.html?$/i.test(f) && f !== join(PUB, 'index.html'));
for (const file of htmlFiles) {
  const buf = readFileSync(file);
  let text;
  let converted = false;
  try {
    text = utf8.decode(buf);
  } catch {
    text = sjis.decode(buf); // 変換できない文字があれば、ここで止まる
    converted = true;
    count.utf8++;
  }
  const before = text;
  text = text.replace(/(<meta\b[^>]*charset\s*=\s*["']?)(?:shift_jis|x-sjis)/gi, '$1utf-8');
  text = text.replace(OLD_LINK, (all, attr, eq, path) => {
    const to = resolvePath(path);
    if (to === null) {
      count.noTarget++;
      noTarget.add(path);
      return all;
    }
    count.link++;
    return attr + eq + to;
  });
  text = text.replace(UA, () => {
    count.ga++;
    return GA_TAG;
  });
  if (file.startsWith(join(PUB, 'diary')) && !text.includes(GA_TAG) && /<\/head>/i.test(text)) {
    text = text.replace(/<\/head>/i, (h) => `${GA_TAG}\n${h}`);
    count.gaAdded++;
  }
  if (converted || text !== before) {
    writeFileSync(file, text, 'utf8');
    count.changed++;
  }
}

// Google Analytics（blog と www と同じ設定）
writeFileSync(
  `${PUB}/ga.js`,
  `(function () {
  if (location.hostname !== 'past.kkoisland.com') return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'] });
  gtag('js', new Date());
  gtag('config', 'G-R4HDMLNVQ4', { allow_google_signals: false, allow_ad_personalization_signals: false });
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=G-R4HDMLNVQ4';
  document.head.appendChild(s);
})();
`
);

// React側。done があれば直し済みなので飛ばす
function edit(file, done, pairs) {
  let t = readFileSync(file, 'utf8');
  if (t.includes(done)) return;
  for (const [from, to] of pairs) {
    const next = t.replace(from, () => to);
    if (next === t) throw new Error(`${file}: 直す場所が見つかりません: ${from}`);
    t = next;
  }
  writeFileSync(file, t);
}
edit(`${PUB}/index.html`, '/ga.js', [
  [/ *<!-- Google tag \(gtag\.js\) -->[\s\S]*?gtag\('config', 'G-R4HDMLNVQ4'\);\s*<\/script>/, `    ${GA_TAG}`],
]);
edit('src/components/YearList/YearList.tsx', 'href={`/blog/', [
  [/  const handleLinkClick = [\s\S]*?\n  \};\n/, ''],
  [
    '<div key={blogDate.id} onClick={() => handleLinkClick(blogDate)} className="card">',
    `<a
            key={blogDate.id}
            href={\`/blog/\${blogDate.year}/\${blogDate.month}/\${blogDate.date}/index.html\`}
            className="card"
          >`,
  ],
  [`no image</div>}\n          </div>`, `no image</div>}\n          </a>`],
]);
edit('src/components/YearList/YearList.scss', 'text-decoration: none', [
  ['.card {\n', '.card {\n  display: block;\n  color: inherit;\n  text-decoration: none;\n'],
]);
for (const f of ['Header/Header.tsx', 'Footer/Footer.tsx']) {
  edit(`src/components/${f}`, 'https://www.kkoisland.com/', [
    ['https://kkoisland.github.io/', 'https://www.kkoisland.com/'],
  ]);
}
edit('src/components/Footer/Footer.tsx', 'Google Analytics', [
  ['<div>© 2018– kkoisland.com</div>', '<div>© 2018– kkoisland.com</div>\n      <div>This site uses Google Analytics.</div>'],
]);

// 記事の「Home」ボタンの行き先（/index.html）でも、一覧が出るようにする
edit('src/App.tsx', 'path="/index.html"', [
  [
    '        <Route path="/" element={<YearList year="2018" />} />\n',
    '        <Route path="/" element={<YearList year="2018" />} />\n        <Route path="/index.html" element={<YearList year="2018" />} />\n',
  ],
]);

// ビルドのあとに、/2005 〜 /2018 を直接開けるようにする
writeFileSync(
  'scripts/09copy_year_pages.mjs',
  `// npm run build のあとに自動で動く。/2017 などを直接開いても404にならないようにする
import { cpSync, mkdirSync } from 'node:fs';

for (let year = 2005; year <= 2018; year++) {
  mkdirSync(\`build/\${year}\`, { recursive: true });
  cpSync('build/index.html', \`build/\${year}/index.html\`);
}
`
);
edit('package.json', '"postbuild"', [
  ['    "build": "react-scripts build",\n', '    "build": "react-scripts build",\n    "postbuild": "node scripts/09copy_year_pages.mjs",\n'],
]);

// サイトマップ
const cards = JSON.parse(readFileSync('src/data/blogData.json', 'utf8'));
const cardDates = new Set(cards.map((c) => `${c.year}/${c.month}/${c.date}`));
const urls = ['/'];
for (let y = 2005; y <= 2018; y++) urls.push(`/${y}/`);
for (const d of [...cardDates].sort()) urls.push(`/blog/${d}/index.html`);
const web = (f) => `/${f.slice(PUB.length + 1).split('\\').join('/')}`;
for (const f of walk(`${PUB}/blog/docs`).sort()) {
  const m = f.match(/(\d\d)(\d\d)(\d\d)\w*\.html$/);
  if (m && !cardDates.has(`20${m[1]}/${m[2]}/${m[3]}`)) urls.push(web(f)); // カードがない記事
}
for (const f of walk(`${PUB}/diary`).sort()) if (/\.html?$/i.test(f)) urls.push(web(f));
writeFileSync(
  `${PUB}/sitemap.xml`,
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${SITE}${encodeURI(u)}</loc></url>`)
    .join('\n')}\n</urlset>\n`
);
writeFileSync(`${PUB}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`変更したHTML: ${count.changed} / ${htmlFiles.length}`);
console.log(`UTF-8にしたページ: ${count.utf8}`);
console.log(`直したリンク: ${count.link}`);
console.log(`行き先がなく、そのままのリンク: ${count.noTarget}（${noTarget.size}種類）`);
console.log(`Google Analyticsを新しくしたページ: ${count.ga}、日記に足したページ: ${count.gaAdded}`);
console.log(`サイトマップのURL: ${urls.length}`);
