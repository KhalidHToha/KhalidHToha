import { readFile, mkdir, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const outputDir = path.join(here, 'cards');
const themes = {
  light: {
    background: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    empty: '#F1E2DD',
    palette: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10']
  },
  dark: {
    background: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    empty: '#24100F',
    palette: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E']
  }
};
const logoExports = {
  JavaScript: 'siJavascript',
  TypeScript: 'siTypescript',
  React: 'siReact',
  'Next.js': 'siNextdotjs',
  'Node.js': 'siNodedotjs',
  Express: 'siExpress',
  Python: 'siPython',
  HTML5: 'siHtml5',
  HTML: 'siHtml5',
  CSS3: 'siCss',
  'Tailwind CSS': 'siTailwindcss',
  Tailwind: 'siTailwindcss',
  MongoDB: 'siMongodb',
  PostgreSQL: 'siPostgresql',
  Supabase: 'siSupabase',
  Git: 'siGit',
  GitHub: 'siGithub',
  Figma: 'siFigma',
  Instagram: 'siInstagram',
  LinkedIn: 'siLinkedin'
};
const titleGlyphs = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '00000', '00100']
};
const fontPath = path.join(
  root,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2'
);
const fontBuffer = await readFile(fontPath);
const fontSubsetCache = new Map();
const writtenSvgs = [];
const escapeXml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;');
const hash = (value) => {
  let result = 2166136261;
  for (const char of value) {
    result ^= char.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(16).slice(0, 7);
};
const sampleData = {
  sample: true,
  commits: 147,
  pullRequests: 9,
  issues: 4,
  stars: 26,
  repos: 12,
  followers: 38,
  languageSizes: {
    JavaScript: 420,
    TypeScript: 280,
    Python: 150,
    HTML: 90,
    CSS: 60
  },
  contributionCalendar: null
};

let githubData = sampleData;
try {
  githubData = JSON.parse(await readFile(path.join(here, 'data', 'github.json'), 'utf8'));
  githubData.sample = false;
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error;
  }
}

function rect(x, y, width, height, fill, extra = '') {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}" ${extra}/>`;
}

function text(x, y, value, size, color, extra = '') {
  return `<text x="${x}" y="${y}" font-family="JetBrains Mono,monospace" font-size="${size}" fill="${color}" ${extra}>${escapeXml(value)}</text>`;
}

function frame(theme, width, height, label, sample = false, extraCss = '') {
  const c = themes[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(label)}">
  <style>
    @font-face{font-family:JetBrains Mono;src:url(data:font/woff2;base64,%%FONT%%) format('woff2');font-weight:400}
    .card-bg{fill:${c.background};stroke:${c.border};stroke-width:2}
    .primary{fill:${c.text}}
    .secondary{fill:${c.secondary}}
    .accent{fill:${c.palette.at(-2)}}
    .tile-cycle{animation:square-cycle 12s ease-in-out infinite;animation-delay:var(--delay,0ms);animation-fill-mode:both}
    .drop-cycle{transform-box:fill-box;transform-origin:center;animation:drop-cycle 12s ease-in-out infinite;animation-delay:var(--delay,0ms);animation-fill-mode:both}
    .flip-cycle{transform-box:fill-box;transform-origin:center;animation:flip-cycle 12s ease-in-out infinite;animation-delay:var(--delay,0ms);animation-fill-mode:both}
    .sweep-cycle{animation:sweep-cycle 12s ease-in-out infinite}
    .branch-cycle{stroke-dasharray:1;animation:branch-cycle 12s ease-in-out infinite;animation-delay:var(--delay,0ms);animation-fill-mode:both}
    @keyframes square-cycle{0%,15%,100%{opacity:1}20%{opacity:.08}34%{opacity:.08}48%{opacity:1}}
    @keyframes drop-cycle{0%,15%,100%{opacity:1;transform:translateY(0)}20%{opacity:.08;transform:translateY(-8px)}34%{opacity:.08;transform:translateY(-8px)}48%{opacity:1;transform:translateY(0)}}
    @keyframes flip-cycle{0%,15%,100%{opacity:1;transform:rotateY(0)}20%{opacity:.08;transform:rotateY(90deg)}34%{opacity:.08;transform:rotateY(90deg)}48%{opacity:1;transform:rotateY(0)}}
    @keyframes sweep-cycle{0%,20%{opacity:0;transform:translateX(-80px)}30%{opacity:.26}45%{opacity:0;transform:translateX(520px)}100%{opacity:0;transform:translateX(520px)}}
    @keyframes branch-cycle{0%,15%,100%{stroke-dashoffset:0}20%,34%{stroke-dashoffset:1}48%{stroke-dashoffset:0}}
    ${extraCss ? `${extraCss}\n    ` : ''}@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;opacity:1!important;transform:none!important}.sweep-cycle{display:none!important}}
  </style>
  ${rect(1, 1, width - 2, height - 2, c.background, `rx="18" class="card-bg"`)}
  ${text(32, 38, label.toUpperCase(), 13, c.secondary, 'letter-spacing="1.5"')}
  ${sample ? text(width - 32, 38, 'SAMPLE DATA', 10, c.secondary, 'text-anchor="end"') : ''}
  <g class="font-text">`;
}

async function saveSvg(name, svg) {
  const textContent = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
    .map((match) => match[1]
      .replace(/<[^>]*>/g, '')
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&apos;', "'"))
    .join('');
  const charset = [...new Set(textContent)].join('');
  let subset = fontSubsetCache.get(charset);
  if (!subset) {
    subset = await subsetFont(fontBuffer, charset, { targetFormat: 'woff2' });
    fontSubsetCache.set(charset, subset);
  }
  const complete = svg.replace('%%FONT%%', subset.toString('base64'));
  const destination = path.join(outputDir, `${name}.svg`);
  await writeFile(destination, complete);
  await sharp(Buffer.from(complete)).png().toBuffer();
  writtenSvgs.push(destination);
}

const headerSweepCss = `.header-background{animation:header-background-cycle 12s ease-in-out infinite;animation-fill-mode:both}
    .header-name{animation:header-name-cycle 12s ease-in-out infinite;animation-delay:var(--delay,0ms);animation-fill-mode:both}
    .header-sweep-cycle{animation:header-sweep-cycle 12s ease-in-out infinite}
    @keyframes header-background-cycle{0%,8%{fill:var(--random-fill)}16%,100%{fill:var(--base-fill)}}
    @keyframes header-name-cycle{0%,12%{opacity:0}16%{opacity:.12}27%,100%{opacity:1}}
    @keyframes header-sweep-cycle{0%,20%{opacity:0;transform:translateX(-80px)}30%{opacity:.26}45%{opacity:0;transform:translateX(var(--sweep-distance))}100%{opacity:0;transform:translateX(var(--sweep-distance))}}
    @media(prefers-reduced-motion:reduce){.header-background{animation:none!important;fill:var(--base-fill)!important}.header-name{animation:none!important;opacity:1!important}.header-sweep-cycle{display:none!important}}`;

function pixelName(theme) {
  const c = themes[theme];
  const name = config.name.toUpperCase();
  const cell = 12;
  const gap = 4;
  const step = cell + gap;
  const startY = 80;
  const letters = [];
  let columnOffset = 0;
  for (const char of name) {
    if (char === ' ') {
      columnOffset += 3;
      continue;
    }
    const glyph = titleGlyphs[char];
    if (!glyph) {
      throw new Error(`Unsupported character in pixel name: ${char}`);
    }
    const glyphOffset = char === '.' ? columnOffset - 2 : columnOffset;
    for (let row = 0; row < 7; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        if (glyph[row][col] === '1') {
          letters.push({ x: glyphOffset + col, y: row });
        }
      }
    }
    if (char !== '.') {
      columnOffset += 6;
    }
  }

  const columns = 80;
  const nameWidth = (columnOffset - 1) * step;
  const startX = (1280 - nameWidth) / 2;
  const background = Array.from({ length: columns * 7 }, (_, index) => {
    const x = index % columns;
    const y = Math.floor(index / columns);
    const intensity = (x * 19 + y * 23 + x * y * 7) % 11;
    const fill = intensity < 7 ? c.empty : c.palette[intensity % c.palette.length];
    return rect(
      x * step,
      startY + y * step,
      cell,
      cell,
      fill,
      `rx="2" class="header-background" style="--random-fill:${fill};--base-fill:${c.empty}"`
    );
  }).join('');
  const foreground = letters.map(({ x, y }, index) => {
    const delay = Math.round(x * 8 + y * 3 + (index % 4) * 4);
    return rect(
      startX + x * step,
      startY + y * step,
      cell,
      cell,
      c.palette[3 + ((x + y) % 2)],
      `rx="2" class="header-name" style="--delay:${delay}ms"`
    );
  }).join('');
  return `<defs>
      <clipPath id="name-grid-clip"><rect x="${startX}" y="${startY}" width="${nameWidth}" height="${7 * step}" rx="4"/></clipPath>
      <linearGradient id="name-sweep">
        <stop offset="0" stop-color="${c.palette[4]}" stop-opacity="0"/>
        <stop offset=".5" stop-color="${c.palette[4]}" stop-opacity=".36"/>
        <stop offset="1" stop-color="${c.palette[4]}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    ${background}
    <g clip-path="url(#name-grid-clip)">${foreground}
      <rect x="${startX}" y="${startY}" width="100" height="${7 * step}" fill="url(#name-sweep)" class="header-sweep-cycle" style="--sweep-distance:${nameWidth}px"/>
    </g>`;
}

async function makeHeader(theme) {
  const c = themes[theme];
  const svg = `${frame(theme, 1280, 420, 'Khalid — profile', false, headerSweepCss)}
    ${text(640, 64, 'HELLO, WORLD', 12, c.secondary, 'letter-spacing="2" text-anchor="middle"')}
    ${pixelName(theme)}
    ${text(640, 246, config.role, 28, c.text, 'font-weight="600" text-anchor="middle"')}
    ${text(640, 292, config.location, 19, c.secondary, 'text-anchor="middle"')}
    ${text(640, 338, `@${config.username}`, 18, c.secondary, 'text-anchor="middle"')}
  </g></svg>`;
  await saveSvg(`header-${theme}`, svg);
}

async function makeAbout(theme) {
  const c = themes[theme];
  let lines = '';
  config.about.forEach((commit, index) => {
    const y = 93 + index * 47;
    const nextY = index === config.about.length - 1 ? y + 20 : y + 47;
    const sha = hash(`${commit.message}|${commit.period}`);
    lines += `<path d="M47 ${y} V${nextY}" pathLength="1" fill="none" stroke="${c.palette[2]}" stroke-width="2" class="branch-cycle" style="--delay:${index * 180}ms"/>`;
    lines += rect(43, y - 4, 8, 8, c.palette[3], `rx="1" class="tile-cycle" style="--delay:${index * 120}ms"`);
    lines += text(69, y + 4, sha, 12, c.palette.at(-2));
    lines += text(157, y + 4, commit.message, 13, c.text);
    const dateLabel = index === 0
      ? `${commit.period.toUpperCase()} (HEAD -> main)`
      : commit.period.toUpperCase();
    lines += text(1248, y + 4, dateLabel, 10, c.secondary, 'text-anchor="end"');
  });
  const svg = `${frame(theme, 1280, 285, 'About — git log')}
    ${text(32, 66, '$ git log --graph --oneline', 12, c.secondary)}
    ${lines}
  </g></svg>`;
  await saveSvg(`about-${theme}`, svg);
}

function iconPath(label) {
  const icon = simpleIcons[logoExports[label]];
  return icon?.path ?? null;
}

function iconGraphic(label, x, y, size, color) {
  const pathData = iconPath(label);
  if (pathData) {
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${pathData}" fill="${color}"/></svg>`;
  }
  if (label === 'LinkedIn') {
    return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2" y="2" width="20" height="20" rx="3"/><path d="M7 10v7m0-10h.01M11 17v-7m0 3c0-2 5-2 5 0v4"/>
    </g>`;
  }
  if (label === 'Email') {
    return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>
    </g>`;
  }
  return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="4"/><path d="m9 8-4 4 4 4m6-8 4 4-4 4"/>
  </g>`;
}

async function makeStack(theme) {
  const c = themes[theme];
  const items = config.stack.map((label, index) => {
    const col = index % 8;
    const row = Math.floor(index / 8);
    const x = 32 + col * 152;
    const y = 66 + row * 145;
    const delay = index * 58;
    return `<g class="flip-cycle" style="--delay:${delay}ms">
      ${rect(x, y, 136, 132, c.background, `rx="12" stroke="${c.border}" stroke-width="1"`)}
      ${iconGraphic(label, x + 53, y + 28, 30, c.palette[3])}
      ${text(x + 68, y + 94, label, 12, c.text, 'text-anchor="middle"')}
    </g>`;
  }).join('');
  const svg = `${frame(theme, 1280, 365, 'Stack — tools and languages')}
    ${items}
  </g></svg>`;
  await saveSvg(`stack-${theme}`, svg);
}

function statItems() {
  return [
    ['COMMITS', githubData.commits],
    ['PULL REQS', githubData.pullRequests],
    ['ISSUES', githubData.issues],
    ['STARS', githubData.stars],
    ['REPOS', githubData.repos]
  ];
}

async function makeStats(theme) {
  const c = themes[theme];
  const metrics = statItems();
  const maximum = Math.max(1, ...metrics.map(([, value]) => Number(value) || 0));
  const groups = metrics.map(([label, rawValue], index) => {
    const value = Number(rawValue) || 0;
    const blocks = value === 0 ? 0 : Math.max(1, Math.round((Math.log1p(value) / Math.log1p(maximum)) * 8));
    const x = 68 + index * 108;
    const blockSize = 17;
    const blockGap = 4;
    const baseY = 238;
    let tower = '';
    for (let block = 0; block < blocks; block += 1) {
      const y = baseY - (block + 1) * (blockSize + blockGap);
      tower += rect(x, y, blockSize, blockSize, c.palette[Math.min(4, 1 + Math.floor((block / 8) * 4))], `rx="3" class="drop-cycle" style="--delay:${index * 120 + block * 80}ms"`);
    }
    const topY = baseY - blocks * (blockSize + blockGap);
    return `${text(x + 9, Math.max(90, topY - 13), String(value), 12, c.text, 'text-anchor="middle"')}
      ${tower}${text(x + 9, 266, label, 9, c.secondary, 'text-anchor="middle"')}`;
  }).join('');
  const svg = `${frame(theme, 630, 300, 'GitHub stats', githubData.sample)}
    ${groups}
    ${text(32, 283, 'LOG SCALE · PUBLIC CONTRIBUTIONS SINCE 2022', 8, c.secondary)}
  </g></svg>`;
  await saveSvg(`stats-${theme}`, svg);
}

function languageEntries() {
  const sizes = Object.entries(githubData.languageSizes || {})
    .filter(([, size]) => Number(size) > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]));
  if (!sizes.length) {
    return [['No language data', 100]];
  }

  const top = sizes.slice(0, 5);
  const otherSize = sizes.slice(5).reduce((sum, [, size]) => sum + Number(size), 0);
  if (otherSize > 0) {
    top.push(['Other', otherSize]);
  }
  const total = top.reduce((sum, [, size]) => sum + Number(size), 0);
  const fractions = top.map(([name, size], index) => {
    const exact = (Number(size) / total) * 100;
    return { name, count: Math.floor(exact), remainder: exact - Math.floor(exact), index };
  });
  let left = 100 - fractions.reduce((sum, item) => sum + item.count, 0);
  [...fractions].sort((a, b) => b.remainder - a.remainder).slice(0, left).forEach((item) => {
    fractions[item.index].count += 1;
    left -= 1;
  });
  return fractions.filter((item) => item.count > 0).map((item) => [item.name, item.count]);
}

async function makeLanguages(theme) {
  const c = themes[theme];
  const entries = languageEntries();
  const legendPalette = [c.palette[3], c.palette[2], c.palette[4], c.palette[1], c.palette[3], c.secondary];
  const gridX = 34;
  const gridY = 75;
  const cell = 12;
  const gap = 4;
  let squares = '';
  for (let index = 0; index < 100; index += 1) {
    let cumulative = 0;
    let languageIndex = entries.length - 1;
    for (let item = 0; item < entries.length; item += 1) {
      cumulative += entries[item][1];
      if (index < cumulative) {
        languageIndex = item;
        break;
      }
    }
    const x = gridX + (index % 10) * (cell + gap);
    const y = gridY + Math.floor(index / 10) * (cell + gap);
    squares += rect(x, y, cell, cell, legendPalette[languageIndex % legendPalette.length], `rx="2" class="tile-cycle" style="--delay:${index * 9}ms"`);
  }
  const legend = entries.map(([name, percent], index) => {
    const y = 84 + index * 30;
    return `${rect(230, y - 10, 11, 11, legendPalette[index % legendPalette.length], 'rx="2"')}
      ${text(252, y, name, 10, c.text)}
      ${text(575, y, `${percent}%`, 10, c.secondary, 'text-anchor="end"')}`;
  }).join('');
  const svg = `${frame(theme, 630, 300, 'Languages', githubData.sample)}
    ${text(34, 62, '1 SQUARE = 1%', 9, c.secondary)}
    ${squares}
    ${legend}
  </g></svg>`;
  await saveSvg(`languages-${theme}`, svg);
}

function sampleCalendar() {
  const today = new Date();
  const daysInYear = Math.floor((Date.UTC(today.getUTCFullYear() + 1, 0, 1) - Date.UTC(today.getUTCFullYear(), 0, 1)) / 86400000);
  const todayIndex = Math.floor((Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - Date.UTC(today.getUTCFullYear(), 0, 1)) / 86400000);
  const days = [];
  for (let dayIndex = 0; dayIndex <= todayIndex && dayIndex < daysInYear; dayIndex += 1) {
    const date = new Date(Date.UTC(today.getUTCFullYear(), 0, 1) + dayIndex * 86400000);
    const active = dayIndex % 9 < 5 || dayIndex >= todayIndex - 4;
    days.push({
      date: date.toISOString().slice(0, 10),
      contributionCount: active ? 1 + (dayIndex % 4 === 0 ? 2 : 0) : 0
    });
  }
  return days;
}

function streakData() {
  if (githubData.contributionCalendar?.weeks) {
    const days = githubData.contributionCalendar.weeks.flatMap((week) => week.contributionDays);
    const filtered = days.filter((day) => day.date.startsWith(`${new Date().getUTCFullYear()}-`));
    return { days: filtered, total: githubData.contributionCalendar.totalContributions, sample: githubData.sample };
  }
  const days = sampleCalendar();
  return {
    days,
    total: days.reduce((sum, day) => sum + day.contributionCount, 0),
    sample: true
  };
}

function streakSummary(days) {
  let current = 0;
  let longest = 0;
  let runStart = null;
  let longestStart = null;
  let longestEnd = null;
  for (const day of days) {
    if (day.contributionCount > 0) {
      if (runStart === null) {
        runStart = day.date;
      }
      current += 1;
      if (current > longest) {
        longest = current;
        longestStart = runStart;
        longestEnd = day.date;
      }
    } else {
      current = 0;
      runStart = null;
    }
  }
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  current = 0;
  for (const day of [...days].reverse()) {
    if (day.date === today && day.contributionCount === 0) {
      continue;
    }
    if (day.date < yesterday || day.contributionCount === 0) {
      break;
    }
    current += 1;
  }
  return { current, longest, longestStart, longestEnd };
}

async function makeStreak(theme) {
  const c = themes[theme];
  const { days, total, sample } = streakData();
  const summary = streakSummary(days);
  const sortedDays = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const displayDays = [...sortedDays];
  if (sortedDays.length) {
    const lastDate = new Date(`${sortedDays.at(-1).date}T00:00:00Z`);
    const yearEnd = new Date(Date.UTC(lastDate.getUTCFullYear(), 11, 31));
    for (lastDate.setUTCDate(lastDate.getUTCDate() + 1); lastDate <= yearEnd; lastDate.setUTCDate(lastDate.getUTCDate() + 1)) {
      displayDays.push({ date: lastDate.toISOString().slice(0, 10), contributionCount: 0 });
    }
  }
  const longestDays = new Set();
  if (summary.longestStart && summary.longestEnd) {
    for (const day of sortedDays) {
      if (day.date >= summary.longestStart && day.date <= summary.longestEnd) {
        longestDays.add(day.date);
      }
    }
  }
  const firstDay = new Date(`${sortedDays[0]?.date || new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const firstSunday = new Date(firstDay);
  firstSunday.setUTCDate(firstSunday.getUTCDate() - firstSunday.getUTCDay());
  const cell = 11;
  const gap = 4;
  const graphX = 34;
  const graphY = 88;
  const highlightedDays = sortedDays.filter((day) => longestDays.has(day.date));
  const highlightOrder = new Map(highlightedDays.map((day, index) => [day.date, index]));
  let cells = '';
  let monthLabel = '';
  let lastMonth = -1;
  for (const day of displayDays) {
    const date = new Date(`${day.date}T00:00:00Z`);
    const future = day.date > new Date().toISOString().slice(0, 10);
    const dayOffset = Math.floor((date - firstSunday) / 86400000);
    const col = Math.floor(dayOffset / 7);
    const row = date.getUTCDay();
    const x = graphX + col * (cell + gap);
    const y = graphY + row * (cell + gap);
    const level = day.contributionCount === 0 ? 0 : Math.min(4, Math.ceil(Math.log2(day.contributionCount + 1)));
    const highlightIndex = highlightOrder.get(day.date) ?? -1;
    const delay = highlightIndex >= 0
      ? Math.round((highlightIndex / Math.max(1, highlightedDays.length - 1)) * 1000)
      : (dayOffset * 11) % 1300;
    const extraClass = future ? '' : 'tile-cycle';
    const fill = future ? c.palette[0] : c.palette[level];
    cells += rect(x, y, cell, cell, fill, `rx="2" class="${extraClass}" style="--delay:${delay}ms"`);
    if (date.getUTCMonth() !== lastMonth && row < 4) {
      monthLabel += text(x, 76, date.toLocaleString('en', { month: 'short', timeZone: 'UTC' }), 8, c.secondary);
      lastMonth = date.getUTCMonth();
    }
  }
  const summaryX = 925;
  const summaries = [
    ['TOTAL CONTRIBUTIONS', String(total)],
    ['CURRENT STREAK', `${summary.current} DAYS`],
    ['LONGEST STREAK', `${summary.longest} DAYS`],
    ['LONGEST DATES', summary.longestStart ? `${summary.longestStart} — ${summary.longestEnd}` : 'No streak yet']
  ];
  const summaryText = summaries.map(([label, value], index) => {
    const y = 98 + index * 53;
    return `${text(summaryX, y, label, 9, c.secondary, 'letter-spacing=".6"')}
      ${text(summaryX, y + 25, value, index === 3 ? 11 : 17, c.text)}`;
  }).join('');
  const svg = `${frame(theme, 1280, 300, 'Contribution streak', sample)}
    ${text(34, 63, `${new Date().getUTCFullYear()} CONTRIBUTION CALENDAR`, 9, c.secondary)}
    ${monthLabel}
    ${cells}
    ${summaryText}
    ${text(925, 292, 'Longest run highlighted in red', 8, c.secondary)}
  </g></svg>`;
  await saveSvg(`streak-${theme}`, svg);
}

async function makeProjectHeading(theme) {
  const c = themes[theme];
  const svg = `${frame(theme, 1280, 104, 'Selected projects')}
    ${text(32, 74, 'SELECTED PROJECTS', 22, c.text, 'letter-spacing="1"')}
    ${text(1248, 74, 'FOUR BUILDS · OPEN SOURCE', 10, c.secondary, 'text-anchor="end"')}
  </g></svg>`;
  await saveSvg(`projects-heading-${theme}`, svg);
}

async function makeProject(theme, project, index) {
  const c = themes[theme];
  const tags = project.tags.map((tag, tagIndex) => {
    const x = 32 + tagIndex * 142;
    return `${rect(x, 178, Math.min(130, Math.max(76, tag.length * 8 + 22)), 27, c.empty, 'rx="7"')}
      ${text(x + 11, 196, tag, 9, c.secondary)}`;
  }).join('');
  const svg = `${frame(theme, 630, 228, `Project: ${project.name}`)}
    ${text(32, 79, project.name, 18, c.text)}
    ${text(32, 111, project.description, 10, c.secondary)}
    ${rect(32, 137, 9, 9, c.palette[3], 'rx="3"')}
    ${text(50, 146, project.language, 10, c.text)}
    ${tags}
    ${text(598, 207, `REPO 0${index + 1} ↗`, 8, c.secondary, 'text-anchor="end"')}
  </g></svg>`;
  await saveSvg(`project-${index + 1}-${theme}`, svg);
}

async function makeLink(theme, item, index) {
  const c = themes[theme];
  const iconLabel = item.label === 'Email' ? 'Email' : item.label;
  const svg = `${frame(theme, 280, 88, item.label)}
    ${iconGraphic(iconLabel, 24, 45, 22, c.palette[3])}
    ${text(58, 61, item.label, 12, c.text)}
    ${text(256, 61, '↗', 13, c.secondary, 'text-anchor="end"')}
  </g></svg>`;
  await saveSvg(`link-${index + 1}-${theme}`, svg);
}

async function makeFooter(theme) {
  const c = themes[theme];
  const squares = Array.from({ length: 38 }, (_, index) => {
    const x = 382 + index * 14;
    return rect(x, 64, 10, 10, c.palette[(index % 5)], `rx="2" class="tile-cycle" style="--delay:${index * 28}ms"`);
  }).join('');
  const svg = `${frame(theme, 1280, 104, 'Git push status')}
    ${text(32, 69, '$ git push origin main', 12, c.text)}
    ${squares}
    ${text(1248, 69, 'Everything up-to-date', 11, c.secondary, 'text-anchor="end"')}
  </g></svg>`;
  await saveSvg(`footer-${theme}`, svg);
}

function picture(name, alt, width) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" alt="${escapeXml(alt)}" width="${width}"></picture>`;
}

function readmeMarkup() {
  const sections = [];
  sections.push(picture('header', `${config.name}, ${config.role} in ${config.location}`, '100%'));
  sections.push(picture('about', 'About me shown as a git log graph', '100%'));
  sections.push(picture('stack', `Technology stack: ${config.stack.join(', ')}`, '100%'));
  sections.push(`<p align="center">${picture('stats', 'GitHub contribution statistics', '49%')} ${picture('languages', 'Programming language distribution', '49%')}</p>`);
  sections.push(picture('streak', 'GitHub contribution calendar and streaks', '100%'));
  sections.push(picture('projects-heading', 'Selected projects', '100%'));
  for (let index = 0; index < config.projects.length; index += 2) {
    const pair = config.projects.slice(index, index + 2).map((project, offset) => {
      const projectIndex = index + offset + 1;
      const image = picture(`project-${projectIndex}`, `${project.name}: ${project.description}`, '49%');
      return `<a href="${escapeXml(project.url)}">${image}</a>`;
    }).join(' ');
    sections.push(`<p align="center">${pair}</p>`);
  }
  const links = config.links.map((item, index) => {
    const image = picture(`link-${index + 1}`, `${item.label} link`, '23%');
    return `<a href="${escapeXml(item.url)}">${image}</a>`;
  }).join(' ');
  sections.push(`<p align="center">${links}</p>`);
  sections.push(picture('footer', 'Git push complete: Everything up-to-date', '100%'));
  return `<!-- Generated by profile/render.mjs. Edit profile/config.json instead. -->\n${sections.join('\n\n')}\n`;
}

function previewPage() {
  const cards = [
    ['header', 'profile header', 'full'],
    ['about', 'about / git log', 'full'],
    ['stack', 'technology stack', 'full'],
    ['stats', 'GitHub statistics', 'half'],
    ['languages', 'languages', 'half'],
    ['streak', 'contribution streak', 'full'],
    ['projects-heading', 'selected projects', 'full'],
    ...config.projects.map((project, index) => [`project-${index + 1}`, project.name, 'half']),
    ...config.links.map((link, index) => [`link-${index + 1}`, link.label, 'button']),
    ['footer', 'git push status', 'full']
  ];
  const variants = ['light', 'dark'].map((theme) => {
    const elements = cards.map(([name, alt, size]) => {
      const width = size === 'full' ? '100%' : size === 'half' ? '49%' : '23%';
      return `<img class="${size}" src="cards/${name}-${theme}.svg" alt="${escapeXml(alt)}" style="width:${width}">`;
    });
    const paired = [];
    for (let index = 0; index < elements.length; index += 1) {
      const [, , size] = cards[index];
      if (size === 'half' || size === 'button') {
        const groupSize = size === 'half' ? 2 : 4;
        const group = elements.slice(index, index + groupSize);
        paired.push(`<div class="row ${size === 'button' ? 'buttons' : ''}">${group.join('')}</div>`);
        index += group.length - 1;
      } else {
        paired.push(elements[index]);
      }
    }
    return `<section class="theme ${theme}" aria-label="${theme} theme preview"><h2>${theme} theme</h2>${paired.join('')}</section>`;
  });
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeXml(config.name)} profile cards preview</title>
  <style>
    *{box-sizing:border-box}
    body{margin:0;padding:24px 0;background:#ddd;font:14px system-ui,sans-serif}
    main{width:1280px;max-width:100%;margin:auto}
    h1{margin:0 0 24px;padding:0 12px;color:#1e0b0c}
    h2{margin:0 16px 14px;text-transform:capitalize}
    .theme{padding:24px 0;margin:0 0 28px;border-radius:20px;overflow:hidden}
    .light{background:#fff;color:#1e0b0c}
    .dark{background:#140a0b;color:#fbf3ec}
    img{display:block;height:auto;max-width:100%;margin:0 0 12px}
    .row{display:flex;justify-content:space-between;gap:2%;margin:0 0 12px}
    .row img{margin:0}
    .buttons{gap:2%}
    @media(max-width:700px){body{padding:10px 0}.theme{padding:12px 0}.row{flex-wrap:wrap}.row img{width:100%!important;margin-bottom:8px}}
  </style>
</head>
<body>
  <main>
    <h1>${escapeXml(config.name)} · GitHub profile README preview</h1>
    ${variants.join('\n')}
  </main>
</body>
</html>\n`;
}

await mkdir(outputDir, { recursive: true });
for (const theme of Object.keys(themes)) {
  await makeHeader(theme);
  await makeAbout(theme);
  await makeStack(theme);
  await makeStats(theme);
  await makeLanguages(theme);
  await makeStreak(theme);
  await makeProjectHeading(theme);
  for (const [index, project] of config.projects.entries()) {
    await makeProject(theme, project, index);
  }
  for (const [index, item] of config.links.entries()) {
    await makeLink(theme, item, index);
  }
  await makeFooter(theme);
}

await writeFile(path.join(root, 'README.md'), readmeMarkup());
await writeFile(path.join(here, 'preview.html'), previewPage());
const svgFiles = await readdir(outputDir);
if (svgFiles.length !== writtenSvgs.length) {
  throw new Error(`Expected ${writtenSvgs.length} SVG cards, found ${svgFiles.length}.`);
}
console.log(`Rendered and validated ${writtenSvgs.length} SVG cards, README.md, and profile/preview.html.`);
