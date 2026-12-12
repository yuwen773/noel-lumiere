import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const sourceDir = path.join(root, 'src');
const outputDir = path.join(sourceDir, 'fonts');
const userAgent =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchOk(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}): ${url}`);
  }
  return response;
}

fs.mkdirSync(outputDir, { recursive: true });

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(fullPath) : [fullPath];
  });
}

const sourceFiles = [
  ...walk(sourceDir).filter((file) => /\.(tsx?|css)$/.test(file)),
  path.join(root, 'index.html'),
];
const sourceText = sourceFiles.map((file) => fs.readFileSync(file, 'utf8')).join('');
const cjkChars = [...new Set(sourceText.match(/[　-〿㐀-鿿＀-￯]/g) || [])].sort().join('');
const latinChars = [...new Set(sourceText.match(/[\x20-\x7EÀ-ÿ]/g) || [])].sort().join('');

const families = [
  {
    cssFamily: 'Noto Serif SC:wght@300;400;500;600',
    prefix: 'noto-serif-sc',
    text: cjkChars,
    license: 'notoserifsc',
  },
  {
    cssFamily: 'Noto Sans SC:wght@300;400;500',
    prefix: 'noto-sans-sc',
    text: cjkChars,
    license: 'notosanssc',
  },
  {
    cssFamily: 'Ma Shan Zheng',
    prefix: 'ma-shan-zheng',
    text: cjkChars,
    license: 'mashanzheng',
  },
  {
    cssFamily: 'Cormorant Garamond:ital,wght@0,300;0,400;0,500;1,300',
    prefix: 'cormorant-garamond',
    text: latinChars,
    license: 'cormorantgaramond',
  },
  {
    cssFamily: 'JetBrains Mono:wght@400;500',
    prefix: 'jetbrains-mono',
    text: latinChars,
    license: 'jetbrainsmono',
  },
];

const cssParts = [];
let totalBytes = 0;

for (const family of families) {
  const fontCssUrl = new URL('https://fonts.googleapis.com/css2');
  fontCssUrl.searchParams.set('family', family.cssFamily);
  fontCssUrl.searchParams.set('text', family.text);
  fontCssUrl.searchParams.set('display', 'swap');

  const cssResponse = await fetchOk(fontCssUrl, {
    headers: { 'User-Agent': userAgent },
  });
  const css = await cssResponse.text();
  const blocks = [...css.matchAll(/@font-face\s*\{([^}]+)\}/g)].map((match) => match[1]);
  if (blocks.length === 0) throw new Error(`No font faces returned for ${family.cssFamily}`);

  const faceGroups = new Map();
  for (const block of blocks) {
    const style = block.match(/font-style:\s*([^;]+);/)?.[1]?.trim() || 'normal';
    const weight = block.match(/font-weight:\s*([^;]+);/)?.[1]?.trim() || '400';
    const url = block.match(/src:\s*url\(([^)]+)\)/)?.[1]?.trim();
    if (!url) throw new Error(`Missing font URL for ${family.cssFamily}`);
    if (!block.includes("format('woff2')")) throw new Error(`Expected WOFF2 for ${family.cssFamily}`);

    const key = `${style}:${url}`;
    const group = faceGroups.get(key) || { style, url, weights: [] };
    group.weights.push(Number(weight));
    faceGroups.set(key, group);
  }

  for (const { style, url, weights } of faceGroups.values()) {
    const minWeight = Math.min(...weights);
    const maxWeight = Math.max(...weights);
    const weightLabel = minWeight === maxWeight ? String(minWeight) : `${minWeight}-${maxWeight}`;
    const filename = `${family.prefix}-${style}-${weightLabel}.woff2`;
    const destination = path.join(outputDir, filename);
    const fontResponse = await fetchOk(url);
    const fontData = Buffer.from(await fontResponse.arrayBuffer());
    if (fontData.subarray(0, 4).toString('ascii') !== 'wOF2') {
      throw new Error(`Expected WOFF2 data for ${family.cssFamily}`);
    }
    fs.writeFileSync(destination, fontData);
    totalBytes += fontData.length;
    cssParts.push(
      `@font-face {\n  font-family: '${family.cssFamily.split(':')[0]}';\n  font-style: ${style};\n  font-weight: ${weightLabel};\n  font-display: swap;\n  src: url('./${filename}') format('woff2');\n}`,
    );
  }

  const licenseUrl = `https://raw.githubusercontent.com/google/fonts/main/ofl/${family.license}/OFL.txt`;
  const licenseResponse = await fetchOk(licenseUrl);
  fs.writeFileSync(path.join(outputDir, `${family.prefix}-OFL.txt`), await licenseResponse.text());
}

fs.writeFileSync(path.join(outputDir, 'fonts.css'), `${cssParts.join('\n\n')}\n`);

const generatedCss = fs.readFileSync(path.join(outputDir, 'fonts.css'), 'utf8');
const referencedFiles = new Set([...generatedCss.matchAll(/url\('\.\/([^']+)'\)/g)].map((match) => match[1]));
for (const entry of fs.readdirSync(outputDir)) {
  if (entry.endsWith('.woff2') && !referencedFiles.has(entry)) {
    fs.unlinkSync(path.join(outputDir, entry));
  }
}

console.log(`Self-hosted ${cssParts.length} font faces (${(totalBytes / 1024).toFixed(1)} KB).`);
