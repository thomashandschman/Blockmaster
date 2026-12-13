const { chromium } = require('playwright'); const fs=require('fs');
const [svgPath,outDir]=process.argv.slice(2);
(async()=>{const b=await chromium.launch();
const src='data:image/svg+xml;base64,'+fs.readFileSync(svgPath).toString('base64');
for (const s of [16,32,180,192,512]) {
  const p=await b.newPage({viewport:{width:s,height:s}});
  await p.setContent(`<style>*{margin:0}img{width:${s}px;height:${s}px;display:block;image-rendering:${s<64?'auto':'pixelated'}}</style><img src="${src}">`);
  await p.waitForTimeout(150);
  const name = s===180?'apple-touch-icon.png':`icon-${s}.png`;
  await p.screenshot({path:`${outDir}/${name}`}); await p.close();
}
await b.close();})();
