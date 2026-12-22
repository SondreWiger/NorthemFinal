// Renders public/og/<site>.png (1200x630 share images) from the house logos.
// Run from the repo root: node apps/web/scripts/share-images.js apps/web/public
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const pub = process.argv[2];
const H = [
  ['landing','northem','#ff5a1f','Films and software from Larvik, Norway.','northem.group'],
  ['prod','productions','#e0b25e','Short films from Larvik, Norway.','prod.northem.group'],
  ['dev','development','#5fc8e6','Websites, apps, tools and platforms. Many of ours are built for people who make films.','dev.northem.group'],
  ['specprod','specprod','#ff6a2b','Shots that need ropes, drones and people who know bad weather. Being set up now.','specprod.northem.group'],
  ['so','sonorthem','#ff4d8d','Series made for the phone. Being set up now.','so.northem.group'],
];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  fs.mkdirSync(path.join(pub,'og'),{recursive:true});
  for (const [key, brand, acc, line, host] of H) {
    const svg = fs.readFileSync(path.join(pub,'brand',brand,`${brand}-horizontal-on-dark.svg`),'utf8');
    await p.setContent(`<html><body style="margin:0;width:1200px;height:630px;background:#0e0d0c;color:#efe9e1;font-family:Inter,Helvetica,Arial,sans-serif;position:relative;overflow:hidden">
      <div style="position:absolute;left:0;top:0;width:24px;height:630px;background:${acc}"></div>
      <div style="position:absolute;left:96px;top:96px;height:150px;display:flex;align-items:center" id="l">${svg}</div>
      <p style="position:absolute;left:96px;right:96px;top:310px;margin:0;font-size:46px;line-height:1.15;font-weight:800;letter-spacing:-.02em">${line}</p>
      <p style="position:absolute;left:96px;bottom:64px;margin:0;font-family:ui-monospace,Menlo,monospace;font-size:22px;color:${acc};letter-spacing:.08em;text-transform:uppercase">${host}</p>
      <style>#l svg{height:150px;width:auto;max-width:900px}</style></body></html>`);
    await p.screenshot({ path: path.join(pub,'og',`${key}.png`) });
  }
  await b.close();
})();
