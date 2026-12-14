import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('out', { recursive: true });
// A baby's left foot in a box of about 200 x 300: wide ball, soft arch, round heel, five toes.
const foot = `<path d="M52 118 C50 84 78 70 108 72 C146 74 168 98 166 134 C164 164 150 180 148 208 C146 244 138 284 104 286 C72 288 62 258 64 228 C66 192 54 156 52 118 Z"/>
<ellipse cx="62" cy="50" rx="23" ry="27" transform="rotate(-14 62 50)"/>
<ellipse cx="101" cy="33" rx="16" ry="19"/>
<ellipse cx="133" cy="39" rx="14.5" ry="17" transform="rotate(14 133 39)"/>
<ellipse cx="160" cy="56" rx="13" ry="15.5" transform="rotate(26 160 56)"/>
<ellipse cx="179" cy="81" rx="11.5" ry="14" transform="rotate(36 179 81)"/>`;
// Two steps going up. Centre of the pair is (0,0); about 420 wide and 520 tall.
const pair = (a, b) => `<g fill="${a}" transform="translate(-112 78) rotate(-10) scale(-0.98 0.98) translate(-112 -160)"><g>${foot}</g></g>
<g fill="${b}" transform="translate(112 -78) rotate(10) scale(0.98) translate(-112 -160)">${foot}</g>`;
const defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A8B"/><stop offset=".52" stop-color="#E0607E"/><stop offset="1" stop-color="#9B7BF2"/></linearGradient></defs>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${defs}${body}</svg>`;
const png = (name, s, width) => writeFileSync(`out/${name}`, new Resvg(s, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng());
const bg = '<rect width="1024" height="1024" fill="url(#g)"/>';
const feet = (k, a = '#fff', b = '#fff') => `<g transform="translate(512 512) scale(${k})">${pair(a, b)}</g>`;
const full = svg(1024, 1024, bg + feet(1.75, '#FFF1EC', '#fff'));
png('icon.png', full, 1024);
png('store-icon-512.png', full, 512);
png('favicon.png', svg(1024, 1024, `<rect width="1024" height="1024" rx="230" fill="url(#g)"/>` + feet(1.75)), 96);
png('android-icon-background.png', svg(1024, 1024, bg), 1024);
png('android-icon-foreground.png', svg(1024, 1024, feet(1.0, '#FFF1EC', '#fff')), 1024);
png('android-icon-monochrome.png', svg(1024, 1024, feet(1.0)), 1024);
png('splash-icon.png', svg(1024, 1024, feet(1.15, '#E0607E', '#F08A9A')), 1024);
// How a round launcher shows it (middle 72 of 108).
png('check-round.png', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="170.7 170.7 682.6 682.6">${defs}<clipPath id="c"><circle cx="512" cy="512" r="341"/></clipPath><g clip-path="url(#c)">${bg}${feet(1.0, '#FFF1EC', '#fff')}</g></svg>`, 256);
png('notification-icon.png', svg(1024, 1024, feet(1.8)), 96);
