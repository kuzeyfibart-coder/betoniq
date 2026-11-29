// Renders the BetonIQ brand SVGs (brand/*.svg) into the PNG assets the apps use.
// Usage: node scripts/render-brand.mjs
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

function render(svgFile, outFile, size) {
  const svg = readFileSync(`brand/${svgFile}`, 'utf8');
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size }, background: 'rgba(0,0,0,0)' }).render().asPng();
  writeFileSync(outFile, png);
  console.log(`${outFile} (${size}px, ${Math.round(png.length / 1024)} KB)`);
}

const m = 'apps/mobile/assets/images';
render('icon.svg', `${m}/icon.png`, 1024);
render('adaptive-foreground.svg', `${m}/android-icon-foreground.png`, 1024);
render('adaptive-background.svg', `${m}/android-icon-background.png`, 1024);
render('adaptive-monochrome.svg', `${m}/android-icon-monochrome.png`, 1024);
render('splash.svg', `${m}/splash-icon.png`, 1024);
render('icon-rounded.svg', `${m}/favicon.png`, 96);

// Web (Next.js app directory conventions: icon.svg + apple-icon.png)
const w = 'apps/admin/src/app';
copyFileSync('brand/icon-rounded.svg', `${w}/icon.svg`);
render('icon.svg', `${w}/apple-icon.png`, 180);
console.log(`${w}/icon.svg (copied)`);
