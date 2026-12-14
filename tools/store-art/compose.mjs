import sharp from 'sharp'; import { Resvg } from '@resvg/resvg-js'; import { mkdirSync, rmSync } from 'node:fs';
const F = '../../node_modules/@expo-google-fonts/nunito';
const font = { loadSystemFonts: false, fontFiles: [`${F}/800ExtraBold/Nunito_800ExtraBold.ttf`, `${F}/700Bold/Nunito_700Bold.ttf`], defaultFontFamily: 'Nunito' };
const out = '../../store/screenshots'; rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const draw = (w, h, body) => new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`, { font }).render().asPng();
const shots = [
  ['expect-today', ['Every week,', 'a little closer'], '#2F7D4F', '#1F5A3A'],
  ['expect-kicks', ['Count kicks', 'with one tap'], '#E8764A', '#B23F14'],
  ['baby-baby', ['Feeds, naps, nappies.', 'One tap each'], '#E0607E', '#9B5FD0'],
  ['expect-names', ['Find a name', 'you both love'], '#3F8F8A', '#1F5A5E'],
  ['baby-highlights', ['Look back on', 'your week together'], '#7C6CF2', '#B8568F'],
  ['expect-calendar', ['Visits, and what', 'you want to ask'], '#2F7D4F', '#1F5A3A'],
  ['crayon-today', ['Pick the look', 'that feels like you'], '#2B57C8', '#1B3A8C'],
];
const W = 1080, H = 1920, w = 900, top = 400, r = 64, h = H - top;
let n = 0;
for (const [file, lines, a, b] of shots) {
  const bg = draw(W, H, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>
    ${lines.map((l, i) => `<text x="540" y="${158 + i * 100}" text-anchor="middle" font-family="Nunito" font-weight="800" font-size="84" fill="#fff">${l}</text>`).join('')}
    <rect x="${(W - w) / 2 - 12}" y="${top - 12}" width="${w + 24}" height="${h + 200}" rx="${r + 12}" fill="#fff" fill-opacity=".28"/>`);
  const mask = draw(w, h, `<path d="M0 ${h} V${r} Q0 0 ${r} 0 H${w - r} Q${w} 0 ${w} ${r} V${h} Z" fill="#fff"/>`);
  const shot = await sharp(`raw/${file}.png`).resize({ width: w }).extract({ left: 0, top: 0, width: w, height: h }).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  await sharp(bg).composite([{ input: shot, left: (W - w) / 2, top }]).flatten().removeAlpha().png().toFile(`${out}/${++n}-${file.split('-')[1]}${file.startsWith('crayon') ? '-crayon' : ''}.png`);
}
// Banner 1024 x 500: nothing important near the edges, no small text.
const icon = await sharp('out/icon.png').resize(1024).toBuffer();
const foot = await sharp('out/android-icon-monochrome.png').resize(620).toBuffer();
const banner = draw(1024, 500, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A8B"/><stop offset=".52" stop-color="#E0607E"/><stop offset="1" stop-color="#9B7BF2"/></linearGradient></defs><rect width="1024" height="500" fill="url(#g)"/><circle cx="930" cy="60" r="190" fill="#fff" fill-opacity=".09"/><circle cx="60" cy="470" r="150" fill="#fff" fill-opacity=".08"/>
  <text x="80" y="236" font-family="Nunito" font-weight="800" font-size="96" fill="#fff">Little Steps</text><text x="84" y="306" font-family="Nunito" font-weight="700" font-size="40" fill="#fff">Your private pregnancy</text><text x="84" y="358" font-family="Nunito" font-weight="700" font-size="40" fill="#fff">and baby diary</text>`);
const feet = await sharp(foot).extract({ left: 110, top: 60, width: 400, height: 500 }).toBuffer();
await sharp(banner).composite([{ input: feet, left: 590, top: 0 }]).flatten().removeAlpha().png().toFile('../../store/banner-1024x500.png');
