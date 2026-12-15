import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('out', { recursive: true });

// "Curled up": a little one curled up safe inside the bump. Drawn around the middle of a 1024 box,
// inside the round launcher's safe area (radius about 290).
const EGG = '<ellipse cx="512" cy="522" rx="226" ry="262"/>';
const BABY = `<circle cx="560" cy="398" r="82"/>
<path d="M478 446 C392 486 362 588 412 660 C466 738 588 744 648 676 C696 622 676 540 618 520 C572 504 532 534 540 578 C560 560 596 572 596 606 C596 650 540 672 500 650 C452 624 446 552 486 510 C500 494 506 470 478 446 Z"/>`;

const defs = `<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A8B"/><stop offset=".52" stop-color="#E0607E"/><stop offset="1" stop-color="#9B7BF2"/></linearGradient>
<mask id="hole"><rect width="1024" height="1024" fill="#fff"/><g fill="#000">${BABY}</g></mask>`;
const svg = (body, viewBox = '0 0 1024 1024') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}"><defs>${defs}</defs>${body}</svg>`;
const png = (name, s, width) => writeFileSync(`out/${name}`, new Resvg(s, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: false } }).render().asPng());

const bg = '<rect width="1024" height="1024" fill="url(#g)"/>';
/** The mark at a size `k` around the middle: a cream bump with the little one in pink. */
const mark = (k = 1, egg = '#FFF4EE', baby = '#E0607E') =>
  `<g transform="translate(512 512) scale(${k}) translate(-512 -512)"><g fill="${egg}">${EGG}</g><g fill="${baby}">${BABY}</g></g>`;
/** One colour, the little one cut out: for Android's themed icon and the notification icon. */
const solid = (k = 1) => `<g transform="translate(512 512) scale(${k}) translate(-512 -512)"><g fill="#fff" mask="url(#hole)">${EGG}</g></g>`;

const full = svg(bg + mark(1.15));
png('icon.png', full, 1024);
png('store-icon-512.png', full, 512);
png('favicon.png', svg(`<rect width="1024" height="1024" rx="230" fill="url(#g)"/>` + mark(1.12)), 96);
png('android-icon-background.png', svg(bg), 1024);
// Android shows only the middle 72 of 108 parts of the foreground: the mark fills that middle part.
png('android-icon-foreground.png', svg(mark(1)), 1024);
png('android-icon-monochrome.png', svg(solid(1)), 1024);
// Splash: on light and dark backgrounds, so the bump carries the colours itself.
png('splash-icon.png', svg(`<g transform="translate(512 512) scale(1.4) translate(-512 -512)"><g fill="url(#g)">${EGG}</g><g fill="#FFF4EE">${BABY}</g></g>`), 1024);
// How a round launcher shows it.
png('check-round.png', svg(`<clipPath id="c"><circle cx="512" cy="512" r="341"/></clipPath><g clip-path="url(#c)">${bg}${mark(1)}</g>`, '170.7 170.7 682.6 682.6'), 256);
// The mark alone, for the store banner.
png('mark.png', svg(mark(1.7)), 1024);
png('notification-icon.png', svg(solid(1.6)), 96);
