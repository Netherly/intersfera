import fs from 'node:fs';

const s = fs.readFileSync(
  'Интерсфера/SED-ZHIS-server-handoff-v77-2026-11-23/source/shell.html',
  'utf8',
);
const start = s.indexOf('<style>');
const end = s.indexOf('</style>');
const css = s.slice(start + 7, end);
const keys = ['--deep:', 'body{', '.jl-nav-count', '.u-modules', '.jl-side-bottom'];
for (const k of keys) {
  const i = css.indexOf(k);
  console.log('\n## ' + k + ' @' + i);
  if (i >= 0) console.log(css.slice(i, i + 420));
}
