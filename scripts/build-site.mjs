/**
 * Builds the public website (home, privacy policy, delete account) into dist/site.
 * The policy text comes straight from the notice in the app, so the two can't drift apart.
 * No scripts, cookies, fonts or images from anywhere else.
 *
 *   npm run site
 */
import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

import { CONTACT_EMAIL, noticeFull, NOTICE_VERSION } from '../src/features/privacy/notice.ts';

const out = new URL('../dist/site/', import.meta.url);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mail = `<a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`;
const updated = new Date(`${NOTICE_VERSION.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const css = `
:root{--bg:#fff6f4;--card:#fff;--text:#2b1f2e;--muted:#6d5c70;--pink:#b8365a;--line:#f1dde2;color-scheme:light dark}
@media(prefers-color-scheme:dark){:root{--bg:#17131c;--card:#221c29;--text:#f6eef7;--muted:#b3a3b8;--pink:#ff9db4;--line:#3a3143}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 Nunito,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
header,main,footer{max-width:44rem;margin:0 auto;padding:1.25rem}
header{display:flex;flex-wrap:wrap;gap:.5rem 1.25rem;align-items:center}
header a:first-child{display:flex;gap:.6rem;align-items:center;font-weight:800;color:var(--text);text-decoration:none;margin-right:auto}
header img{width:36px;height:36px;border-radius:10px}
a{color:var(--pink)}
h1{font-size:2rem;line-height:1.2;margin:.5rem 0}
h2{font-size:1.2rem;margin:2rem 0 .25rem}
p,ul,ol{margin:.4rem 0}
li{margin:.35rem 0}
.muted,footer{color:var(--muted)}
.card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:1rem 1.25rem;margin:1.25rem 0}
.card h2{margin-top:.25rem}
footer{font-size:.9rem;border-top:1px solid var(--line);margin-top:2rem}
`;

function page(path, title, description, body) {
  const up = path ? '../' : './';
  const dir = new URL(path, out);
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    new URL('index.html', dir),
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="${up}icon.png">
<style>${css}</style>
</head>
<body>
<header>
<a href="${up}"><img src="${up}icon.png" alt="">Little Steps</a>
<a href="${up}privacy/">Privacy</a>
<a href="${up}delete-account/">Delete my account</a>
</header>
<main>
${body}
</main>
<footer>
<p>Questions? Write to ${mail}.</p>
<p>This website sets no cookies and counts no visitors. It is hosted by GitHub, which sees your internet address when you open it.</p>
</footer>
</body>
</html>
`
  );
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
copyFileSync(new URL('../assets/favicon.png', import.meta.url), new URL('icon.png', out));

page(
  '',
  'Little Steps',
  'A private diary for pregnancy and your baby’s first years, shared by both parents.',
  `<h1>A private diary for pregnancy and baby</h1>
<p>Little Steps is an app for expecting and new parents. Note down kicks, visits, feeds, naps and firsts, and share them with your partner if you like.</p>
<ul>
<li><strong>Private.</strong> What you write is stored encrypted on your phone. We can’t read it.</li>
<li><strong>Works offline.</strong> No signal needed in the hospital or at 3 in the morning.</li>
<li><strong>No ads.</strong> And nothing is sold.</li>
</ul>
<div class="card"><p>Little Steps is a diary, not medical advice. It does not diagnose or interpret. Always follow the guidance of your doctor or midwife.</p></div>
<p>The app is for Android phones and is being tested now.</p>`
);

page(
  'privacy/',
  'Privacy policy · Little Steps',
  'What the Little Steps app stores, why, where, and your rights.',
  `<h1>Privacy policy</h1>
<p class="muted">For the app Little Steps (com.littlesteps.parenting). Last changed on ${updated}. The same text is in the app under More → Privacy &amp; consent.</p>
${noticeFull
  .map((s) => `<h2>${esc(s.heading)}</h2>\n<p>${esc(s.body).replaceAll(CONTACT_EMAIL, mail)}</p>`)
  .join('\n')}
<h2>Deleting your account</h2>
<p>In the app, or by email. <a href="../delete-account/">How to delete your account</a>.</p>`
);

page(
  'delete-account/',
  'Delete my account · Little Steps',
  'How to delete your Little Steps account and the data on our server.',
  `<h1>Delete your Little Steps account</h1>
<div class="card">
<h2>In the app</h2>
<ol>
<li>Open <strong>More</strong> → <strong>Your account</strong>.</li>
<li>Tap <strong>Delete my account</strong> and confirm.</li>
</ol>
<p>It happens at once. To erase what is on your phone too, use <strong>More</strong> → <strong>Delete everything</strong>.</p>
</div>
<div class="card">
<h2>Without the app</h2>
<p>Write to ${mail} <strong>from the email address of your account</strong>, with the subject “Delete my account”. We may send one email back to be sure it was you. We delete it within 30 days, usually sooner, and tell you when it is done.</p>
<p>Please don’t include health details.</p>
</div>
<h2>What is deleted</h2>
<ul>
<li>Your email address, the day you signed up, your last sign-in, and in which weeks you used the app.</li>
<li>The day you started a trial, and your address on our gift list, if there is one.</li>
<li>Your family’s encrypted copy on our server, unless your partner still uses it.</li>
</ul>
<h2>What stays</h2>
<ul>
<li>What is on your phone, until you delete it there.</li>
<li>If your partner still uses the family’s encrypted copy, it stays for them. Either of you can delete it for both under <strong>More</strong> → <strong>Backup &amp; partner sync</strong>.</li>
<li>The server company’s own backup copies are overwritten after about a week.</li>
<li>Anonymous usage statistics, if you turned them on. They are not linked to you, so we can’t pick yours out. They are kept for up to a year.</li>
</ul>
<h2>Delete only some of your data</h2>
<p>You don’t need to delete your account for that. In the app you can delete any entry, or only the encrypted copy on our server under <strong>More</strong> → <strong>Backup &amp; partner sync</strong> → <strong>Delete the cloud copy</strong>.</p>`
);

console.log('Website written to dist/site');
