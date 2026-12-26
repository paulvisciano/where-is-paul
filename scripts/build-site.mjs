import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const output = 'dist';
const publicEntries = [
  '404.html', 'index.html', 'manifest.json', 'LICENSE', 'README.md', 'VISION.md',
  'assets', 'characters', 'components', 'fonts', 'icons', 'lib', 'moments'
];
const imageDirectory = 'optimized-images';
const r2Images = /https:\/\/pub-9466bb5132e74aeba333004ad0c21f21\.r2\.dev\/[^"'\s<>)]+?\.(?:png|jpe?g)(?=["'\s<>)?#]|$)/gi;
const rasterImage = /\.(png|jpe?g)$/i;

async function listFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const results = await Promise.all(entries.map(entry => {
    const name = directory + '/' + entry.name;
    return entry.isDirectory() ? listFiles(name) : name;
  }));
  return results.flat();
}

async function collectImages(files) {
  const sources = files.filter(name => rasterImage.test(name))
    .map(name => ({ key: '/' + name, file: name }));
  const references = await Promise.all(
    files.filter(name => /\.(?:js|json)$|\/content\.html$/.test(name))
      .map(async name => (await readFile(name, 'utf8')).match(r2Images) || [])
  );
  const remote = [...new Set(references.flat())].sort();
  return sources.concat(remote.map(key => ({ key })));
}

async function optimizeImage({ key, file }) {
  let input;
  let size;
  if (file) {
    size = (await stat(file)).size;
    if (size < 32_768) return null;
    input = file;
  } else {
    const response = await fetch(key, { signal: AbortSignal.timeout(12_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    input = Buffer.from(await response.arrayBuffer());
    size = input.length;
    if (size < 32_768) return null;
  }

  const webp = await sharp(input, { animated: true })
    .autoOrient()
    .webp({ quality: 88, effort: 4 })
    .toBuffer();
  if (webp.length >= size * 0.9) return null;

  const hash = createHash('sha256').update(webp).digest('hex').slice(0, 24);
  const destination = `/${imageDirectory}/${hash}.webp`;
  await writeFile(path.join(output, destination), webp);
  return { key, destination, bytesSaved: size - webp.length };
}


async function buildAtlasTexture() {
  const root = 'https://cdn.jsdelivr.net/npm/three-globe/example/img/';
  const w = 4096, h = 2048;
  const load = async url => {
    const response = await fetch(url, {signal: AbortSignal.timeout(20_000)});
    if (!response.ok) throw new Error('HTTP ' + response.status + ': ' + url);
    return Buffer.from(await response.arrayBuffer());
  };
  const day = await load(root + 'earth-blue-marble.jpg');
  let night = null;
  try { night = await load(root + 'earth-night.jpg'); }
  catch (e) { console.warn('Atlas night lights unavailable: ' + e.message); }
  const raw = input => sharp(input).resize(w,h,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
  const dayPixels = await raw(day), nightPixels = night ? await raw(night) : null;
  const rgb = Buffer.alloc(w*h*3);
  for (let i=0; i<rgb.length; i+=3) {
    const r=dayPixels[i],g=dayPixels[i+1],b=dayPixels[i+2];
    const ocean=b>g*1.10 && b>r*1.13;
    const lum=.2126*r+.7152*g+.0722*b;
    // Balanced twilight: preserve enough midtone contrast to read coastlines,
    // mountains and deserts against the black sky, without clipping snow.
    let rr=ocean?12+r*.34:24+r*.57+lum*.035;
    let gg=ocean?30+g*.53:29+g*.62+lum*.035;
    let bb=ocean?55+b*.65:32+b*.56+lum*.025;
    if(nightPixels){
      const nr=nightPixels[i],ng=nightPixels[i+1],nb=nightPixels[i+2];
      // Isolate actual neutral/warm lights; reject blue ocean and broad
      // background illumination in the source composite.
      const bright=Math.max(0,Math.min(1,(Math.min(nr,ng)-95)/160));
      const neutral=Math.max(0,Math.min(1,(Math.min(nr,ng)-nb*.45)/80));
      const light=Math.pow(bright,1.7)*neutral*.68;
      rr+=(246-rr)*light;gg+=(214-gg)*light;bb+=(153-bb)*light;
    }
    rgb[i]=Math.min(228,Math.round(rr));rgb[i+1]=Math.min(220,Math.round(gg));rgb[i+2]=Math.min(220,Math.round(bb));
  }
  let image = sharp(rgb,{raw:{width:w,height:h,channels:3}});
  try {
    // Natural Earth 1:50m Admin 0 country outlines match the atlas label dataset.
    // Rasterized boundaries cannot cover or intercept the interactive photo pins.
    const detailedUrl='https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_50m_admin_0_countries.geojson';
    const fallbackUrl='https://cdn.jsdelivr.net/gh/vasturiano/globe.gl@master/example/datasets/ne_110m_admin_0_countries.geojson';
    let data;
    try { data=JSON.parse((await load(detailedUrl)).toString('utf8')); }
    catch(e) {
      console.warn('Detailed borders unavailable; using 1:110m Natural Earth: '+e.message);
      data=JSON.parse((await load(fallbackUrl)).toString('utf8'));
    }
    const parts=[];
    for(const feature of data.features || []){
      const geom=feature.geometry;
      if(!geom)continue;
      const polys=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[];
      for(const poly of polys){
        for(const ring of poly){
          let d='',prev=null;
          for(const coord of ring){
            const lon=coord[0],lat=coord[1];
            const x=((lon+180)/360*w).toFixed(1),y=((90-lat)/180*h).toFixed(1);
            d+=(prev===null||Math.abs(lon-prev)>180?'M':'L')+x+' '+y+' ';
            prev=lon;
          }
          if(d)parts.push('<path d="'+d+'"/>');
        }
      }
    }
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><g fill="none" stroke="#c4d9da" stroke-opacity=".34" stroke-width="1.15" stroke-linejoin="round">'+parts.join('')+'</g></svg>';
    image=image.composite([{input:Buffer.from(svg)}]);
  }catch(e){console.warn('Atlas boundary layer unavailable: '+e.message);}
  await image.webp({quality:88,effort:4}).toFile(path.join(output,'assets','atlas-earth-v6.webp'));
  console.log('Generated 4096×2048 balanced twilight geographic Atlas Earth texture.');
}

await rm(output, { recursive: true, force: true });
await mkdir(path.join(output, imageDirectory), { recursive: true });
await Promise.all(publicEntries.map(entry => cp(entry, path.join(output, entry), { recursive: true })));
await buildAtlasTexture().catch(error => console.warn('Atlas texture fallback: ' + error.message));

const files = (await Promise.all(['assets', 'characters', 'components', 'moments'].map(listFiles))).flat().sort();
const sources = await collectImages(files);
const results = new Array(sources.length);
let next = 0;
const unavailable = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < sources.length) {
    const index = next++;
    const source = sources[index];
    try {
      results[index] = await optimizeImage(source);
    } catch (error) {
      if (source.file) throw error;
      unavailable.push(`${source.key} (${error.message})`);
    }
  }
}));

const optimized = results.filter(Boolean);
const images = Object.fromEntries(optimized.map(({ key, destination }) => [key, destination]));
const scriptPath = path.join(output, 'lib/basePath.js');
const script = `window.optimizedImages = ${JSON.stringify(images)};\n${await readFile(scriptPath, 'utf8')}`;
const version = createHash('sha256').update(script).digest('hex').slice(0, 12);
await writeFile(scriptPath, script);

const indexPath = path.join(output, 'index.html');
const html = await readFile(indexPath, 'utf8');
await writeFile(indexPath, html.replace(/lib\/basePath\.js\?v=[^"]+/, `lib/basePath.js?v=${version}`));

const bytesSaved = optimized.reduce((total, asset) => total + asset.bytesSaved, 0);
console.log(`Generated WebP references for ${optimized.length} images, saving ${(bytesSaved / 1e6).toFixed(1)} MB across their URLs.`);
if (unavailable.length) {
  console.warn(`Using original URLs for ${unavailable.length} unavailable R2 images:\n${unavailable.sort().join('\n')}`);
}
