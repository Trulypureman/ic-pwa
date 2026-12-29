/**
 * Pictures for the ad video, drawn in a browser so they use the app's own fonts:
 * - ink impressions for the stamps (blue, slightly uneven like real ink)
 * - captions for each shot and the end card (transparent PNGs)
 *
 *   node tools/ad-video/assets.cjs <out-folder>
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT = path.resolve(process.argv[2] || 'ad-assets');
fs.mkdirSync(OUT, { recursive: true });
const font = (f) =>
  'data:font/woff2;base64,' +
  fs.readFileSync(path.join(__dirname, '../../public/fonts', f)).toString('base64');

const FACES = `
@font-face{font-family:B;src:url(${font('bricolage-grotesque.woff2')});font-weight:200 800}
@font-face{font-family:A;src:url(${font('atkinson-400.woff2')});font-weight:400}
@font-face{font-family:A;src:url(${font('atkinson-700.woff2')});font-weight:700}`;

// ink: canvas text with a speckled mask so it looks stamped, not printed
const INK = `
function ink(c){const x=c.getContext('2d');const d=x.getImageData(0,0,c.width,c.height);let s=7;
const r=()=>((s=(s*16807)%2147483647)/2147483647);
for(let i=0;i<d.data.length;i+=4){if(d.data[i+3]){const k=r();d.data[i+3]*=k<0.06?0.25:k<0.2?0.75:1;}}x.putImageData(d,0,0)}
`;

const pages = {
  'imp-rect.png': [
    1400,
    520,
    `
<canvas id=c width=1400 height=520></canvas><script>${INK}
const c=document.getElementById('c'),x=c.getContext('2d');x.fillStyle='#1f3fa8';x.strokeStyle='#1f3fa8';
x.lineWidth=10;x.strokeRect(30,30,1340,460);x.textAlign='center';x.textBaseline='middle';
x.font='700 76px "Times New Roman",serif';x.fillText('SYNLY TRADING & BOOKSTORE',700,160);
x.font='700 58px "Times New Roman",serif';x.fillText('SDN BHD',700,265);
x.font='600 50px "Times New Roman",serif';x.fillText('PARKCITY COMMERCE SQUARE, BINTULU',700,370);ink(c)</script>`,
  ],
  'imp-round.png': [
    900,
    900,
    `
<canvas id=c width=900 height=900></canvas><script>${INK}
const c=document.getElementById('c'),x=c.getContext('2d'),C=450;x.fillStyle=x.strokeStyle='#1f3fa8';
x.lineWidth=14;x.beginPath();x.arc(C,C,420,0,7);x.stroke();x.lineWidth=6;x.beginPath();x.arc(C,C,395,0,7);x.stroke();
x.beginPath();x.arc(C,C,270,0,7);x.stroke();
const t='SYNLY TRADING & BOOKSTORE SDN BHD • BINTULU • ';x.font='700 62px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';
const step=(2*Math.PI)/t.length;[...t].forEach((ch,i)=>{const a=-Math.PI/2+i*step;x.save();x.translate(C+335*Math.cos(a),C+335*Math.sin(a));x.rotate(a+Math.PI/2);x.fillText(ch,0,0);x.restore()});
x.beginPath();for(let i=0;i<10;i++){const r=i%2?50:120,a=-Math.PI/2+i*Math.PI/5;x.lineTo(C+r*Math.cos(a),C-40+r*Math.sin(a))}x.fill();
x.font='700 70px Arial,sans-serif';x.fillText('APPROVED',C,C+130);ink(c)</script>`,
  ],
};

const cap = (title, sub) => `
<div style="position:absolute;left:0;right:0;bottom:150px;text-align:center;padding:0 48px">
<div style="display:inline-block;padding:22px 34px 26px;border-radius:34px;background:rgba(10,22,40,.62);border:2px solid rgba(255,255,255,.18)">
<div style="font:760 64px/1.05 B,sans-serif;letter-spacing:-.02em;color:#fff">${title}</div>
${sub ? `<div style="margin-top:10px;font:400 34px/1.3 A,sans-serif;color:#cfe8dc">${sub}</div>` : ''}</div></div>`;
const caps = {
  'cap-1.png': cap('Custom self-ink stamps', 'Shiny and Trodat, made to order'),
  'cap-2.png': cap('Any shape', 'Rectangle, round or combination, with your text or logo'),
  'cap-3.png': cap('Name tags', 'Engraved or epoxy with emblem'),
  'end.png': `
<div style="position:absolute;inset:0;background:radial-gradient(120% 80% at 50% 20%,#2a6b52,#0c1626 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 60px;color:#fff">
<div style="font:760 88px/1.02 B,sans-serif;letter-spacing:-.03em">Design yours<br>in the app</div>
<div style="margin-top:28px;font:400 38px/1.35 A,sans-serif;color:#cfe8dc">Stamps, name tags, IC copies,<br>PDF and printing tools</div>
<div style="margin-top:56px;padding:20px 34px;border-radius:999px;background:#5fd69a;color:#04140b;font:700 36px A,sans-serif">trulypureman.github.io/ic-pwa</div>
<div style="margin-top:70px;font:700 42px/1.3 A,sans-serif">Synly Trading &amp; Bookstore</div>
<div style="font:400 32px/1.4 A,sans-serif;color:#cfe8dc">Parkcity Commerce Square, Bintulu</div></div>`,
};

(async () => {
  const b = await chromium.launch();
  for (const [name, [w, h, body]] of Object.entries(pages)) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(`<style>${FACES}body{margin:0;background:transparent}</style>${body}`);
    await p.waitForTimeout(300);
    await p.locator('canvas').screenshot({ path: path.join(OUT, name), omitBackground: true });
    await p.close();
  }
  for (const [name, html] of Object.entries(caps)) {
    const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
    await p.setContent(
      `<style>${FACES}body{margin:0;background:transparent;width:720px;height:1280px;position:relative}</style>${html}`,
    );
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    await p.screenshot({ path: path.join(OUT, name), omitBackground: true });
    await p.close();
  }
  await b.close();
  console.log('assets in', OUT);
})();
