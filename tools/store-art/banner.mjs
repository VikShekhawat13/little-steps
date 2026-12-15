import sharp from 'sharp'; import { Resvg } from '@resvg/resvg-js';
const F = '../../node_modules/@expo-google-fonts/nunito';
const font = { loadSystemFonts: false, fontFiles: [`${F}/800ExtraBold/Nunito_800ExtraBold.ttf`, `${F}/700Bold/Nunito_700Bold.ttf`], defaultFontFamily: 'Nunito' };
const draw = (w, h, body) => new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`, { font }).render().asPng();
// Banner 1024 x 500: nothing important near the edges, no small text.
const mark = await sharp('out/mark.png').resize(400).toBuffer();
const banner = draw(1024, 500, `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A8B"/><stop offset=".52" stop-color="#E0607E"/><stop offset="1" stop-color="#9B7BF2"/></linearGradient></defs><rect width="1024" height="500" fill="url(#g)"/><circle cx="930" cy="60" r="190" fill="#fff" fill-opacity=".09"/><circle cx="60" cy="470" r="150" fill="#fff" fill-opacity=".08"/>
  <text x="80" y="236" font-family="Nunito" font-weight="800" font-size="96" fill="#fff">Little Steps</text><text x="84" y="306" font-family="Nunito" font-weight="700" font-size="40" fill="#fff">Your private pregnancy</text><text x="84" y="358" font-family="Nunito" font-weight="700" font-size="40" fill="#fff">and baby diary</text>`);
await sharp(banner).composite([{ input: mark, left: 620, top: 50 }]).flatten().removeAlpha().png().toFile('../../store/banner-1024x500.png');
