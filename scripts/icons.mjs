// Собирает из набора Phosphor (лицензия MIT) только нужные значки: components/icons.ts
import { readFileSync, writeFileSync } from 'node:fs';
/** Имя в приложении → значок Phosphor. Вид: duotone — контур с полупрозрачной заливкой (по умолчанию), regular — обычный, bold — жирный контур, fill — залитый */
const UI = {
  home: 'house:regular', homeOn: 'house:fill', list: 'list-bullets:regular', listOn: 'list-bullets:fill', chart: 'chart-bar:regular', chartOn: 'chart-bar:fill', bars: 'chart-bar', rows: 'list-bullets', more: 'squares-four',
  plus: 'plus:bold', left: 'caret-left:bold', right: 'caret-right:bold', down: 'caret-down:bold', x: 'x:bold', check: 'check:bold', search: 'magnifying-glass:bold', filter: 'sliders-horizontal:bold',
  eye: 'eye', eyeOff: 'eye-slash', bell: 'bell', qr: 'qr-code', file: 'file-text', cash: 'money-wavy', wallet: 'wallet', up: 'trend-up:bold', downTrend: 'trend-down:bold', warn: 'warning', cal: 'calendar-dots', user: 'user', users: 'users-three',
  mic: 'microphone', upload: 'upload-simple', download: 'download-simple', camera: 'camera', image: 'image', repeat: 'repeat', lock: 'lock-key', gear: 'gear-six', sun: 'sun', moon: 'moon', auto: 'circle-half', globe: 'globe-simple', trash: 'trash',
  bulb: 'lightbulb', target: 'target', hand: 'hand-coins', gift: 'gift', chat: 'chat-circle-text', exit: 'sign-out', copy: 'copy', shield: 'shield-check', info: 'info', keys: 'calculator', back: 'backspace', skip: 'arrow-bend-double-up-right', magic: 'magic-wand', save: 'piggy-bank', pencil: 'pencil-simple', swap: 'arrows-left-right', pin: 'map-pin', out: 'arrow-square-out', shop: 'storefront', heart: 'heart', work: 'briefcase', ai: 'sparkle:regular', aiOn: 'sparkle:fill', send: 'arrow-up:bold', stop: 'stop:fill', split: 'arrows-split', coins: 'coins', undo: 'arrow-counter-clockwise:bold',
};
const CATS = {
  food: 'basket', cafe: 'fork-knife', rest: 'chef-hat', transport: 'car-profile', market: 'carrot', shop: 'handbag', home: 'house-line', phone: 'device-mobile', health: 'first-aid-kit', beauty: 'barbell', fun: 'film-slate', subs: 'monitor-play', study: 'graduation-cap', work: 'briefcase-metal', travel: 'airplane-tilt',
  transfer: 'paper-plane-tilt', family: 'heart', gift: 'gift', charity: 'hand-heart', loan: 'credit-card', gov: 'bank', debt: 'hand-coins', fee: 'percent', withdraw: 'money-wavy', other: 'tag', coffee: 'coffee', fuel: 'gas-pump',
  salary: 'briefcase', side: 'laptop', stipend: 'student', 'people-in': 'user-plus', 'gift-in': 'gift', 'debt-in': 'hand-coins', refund: 'arrow-u-up-left', 'other-in': 'coins',
};
const read = (spec, base = 'regular') => {
  const [name, w = base] = spec.split(':'), s = readFileSync(`node_modules/@phosphor-icons/core/assets/${w}/${name}${w === 'regular' ? '' : '-' + w}.svg`, 'utf8');
  const d = [...s.matchAll(/<path d="([^"]+)"( opacity)?/g)], pick = ghost => d.filter(m => !!m[2] === ghost).map(m => m[1]).join('');
  if (!d.length || /<(circle|rect|line|poly)/.test(s)) throw new Error('Значок устроен иначе: ' + spec);
  // Полупрозрачная часть двухтонового значка стоит первой, до черты
  return pick(true) ? pick(true) + '|' + pick(false) : pick(false);
};
const out = (o, base) => Object.entries(o).map(([k, v]) => `  '${k}': '${read(v, base)}',`).join('\n');
writeFileSync('components/icons.ts', `// Создано командой npm run icons. Значки Phosphor Icons, лицензия MIT, https://phosphoricons.com\nexport const UI: Record<string, string> = {\n${out(UI, 'duotone')}\n};\nexport const CATS: Record<string, string> = {\n${out(CATS, 'fill')}\n};\n`);
