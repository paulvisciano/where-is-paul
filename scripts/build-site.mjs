import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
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


// Blue Marble Next Generation: native global 21600x10800 NASA Earth
// Observatory composite, with topography and bathymetry. The overview and
// the detail pyramid share the same color grade and Natural Earth boundaries.
const atlasSourceUrl = 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/january/world.topo.bathy.200401.3x21600x10800.jpg';
const atlasFallbackUrl = 'https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/january/world.topo.bathy.200401.3x5400x2700.jpg';
const atlasDetailFolder = 'assets/atlas-detail-v4';
const atlasDetailSize = 1024;
async function buildAtlasTexture() {
  const root = 'https://cdn.jsdelivr.net/npm/three-globe/example/img/';
  const load = async (url, timeout=20_000) => {
    const response = await fetch(url, {signal: AbortSignal.timeout(timeout)});
    if (!response.ok) throw new Error('HTTP ' + response.status + ': ' + url);
    return Buffer.from(await response.arrayBuffer());
  };
  let day, dayUrl, meta;
  for (const url of [atlasSourceUrl, atlasFallbackUrl, root+'earth-blue-marble.jpg']) {
    try {
      const candidate = await load(url, url===atlasSourceUrl?75_000:30_000);
      const info = await sharp(candidate).metadata();
      if (!info.width || !info.height || Math.abs(info.width/info.height-2)>.02) throw Error('Expected a 2:1 geographic raster');
      day=candidate;dayUrl=url;meta=info;break;
    } catch(e) { console.warn('Atlas imagery source unavailable: '+e.message); }
  }
  if(!day)throw Error('No usable Earth imagery');
  console.log('Atlas native source: '+meta.width+'x'+meta.height+' '+dayUrl);
  let night=null;
  try{night=await load(root+'earth-night.jpg');}catch(e){console.warn('Atlas night lights unavailable: '+e.message);}
  // Keep Natural Earth administrative land borders as geographic vector lines.
  let borders=null;
  for(const url of [
    'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_50m_admin_0_boundary_lines_land.geojson',
    'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@master/geojson/ne_110m_admin_0_boundary_lines_land.geojson'
  ]){
    try{borders=JSON.parse((await load(url)).toString('utf8'));break;}catch(e){console.warn('Atlas boundary source unavailable: '+e.message);}
  }
  const borderLines=[];
  for(const feature of borders?.features||[]){
    const geom=feature.geometry;
    const lines=geom?.type==='LineString'?[geom.coordinates]:geom?.type==='MultiLineString'?geom.coordinates:[];
    for(const line of lines){
      let segment=[];
      for(const [lng,lat] of line){
        if(!Number.isFinite(lat)||!Number.isFinite(lng))continue;
        if(segment.length&&Math.abs(lng-segment[segment.length-1][1])>180){
          if(segment.length>1)borderLines.push(segment);segment=[];
        }
        segment.push([Math.round(lat*100000)/100000,Math.round(lng*100000)/100000]);
      }
      if(segment.length>1)borderLines.push(segment);
    }
  }
  await writeFile(path.join(output,'assets','atlas-borders-v1.json'),JSON.stringify(borderLines));
  const lightTable=Float32Array.from({length:256},(_,n)=>Math.pow(Math.max(0,Math.min(1,(n-95)/160)),1.7)*.68);
  const renderGrade=async(w)=>{
    const h=w/2;
    const raw=input=>sharp(input).resize(w,h,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer();
    const dayPixels=await raw(day),nightPixels=night?await raw(night):null;
    const rgb=Buffer.allocUnsafe(w*h*3);
    for(let i=0;i<rgb.length;i+=3){
      const r=dayPixels[i],g=dayPixels[i+1],b=dayPixels[i+2],ocean=b>g*1.10&&b>r*1.13,lum=.2126*r+.7152*g+.0722*b;
      // Preserve natural daylight detail and deep water; use the same grade at all LODs.
      let rr=ocean?4+r*.70:10+r*.88+lum*.025;
      let gg=ocean?12+g*.79:12+g*.90+lum*.025;
      let bb=ocean?24+b*.88:14+b*.88+lum*.025;
      if(nightPixels){
        const nr=nightPixels[i],ng=nightPixels[i+1],nb=nightPixels[i+2],mn=Math.min(nr,ng);
        const light=lightTable[mn]*Math.max(0,Math.min(1,(mn-nb*.45)/80))*.27*(1-lum/255);
        rr+=(246-rr)*light;gg+=(214-gg)*light;bb+=(153-bb)*light;
      }
      rgb[i]=Math.min(248,Math.round(rr));rgb[i+1]=Math.min(248,Math.round(gg));rgb[i+2]=Math.min(248,Math.round(bb));
    }
    const image=sharp(rgb,{raw:{width:w,height:h,channels:3}});
    return image;
  };
  const folder=path.join(output,atlasDetailFolder);
  await mkdir(folder,{recursive:true});
  const manifest={available:false,source:dayUrl,sourceWidth:meta.width,sourceHeight:meta.height,tileSize:atlasDetailSize,cols:0,rows:0,credit:'NASA Earth Observatory, Blue Marble Next Generation; Natural Earth'};
  await writeFile(path.join(folder,'manifest.json'),JSON.stringify(manifest));
  await (await renderGrade(4096)).webp({quality:89,effort:4}).toFile(path.join(output,'assets','atlas-earth-v9.webp'));
  console.log('Generated 4096x2048 atlas overview.');
  // Never advertise interpolated pixels as native high-resolution detail.
  const detailWidth=meta.width>=20480?20480:meta.width>=16384?16384:meta.width>=8192?8192:0;
  if(!detailWidth){console.warn('Atlas detail unavailable: native imagery below 8192 pixels.');return;}
  try{
    const w=detailWidth,h=w/2,size=atlasDetailSize;
    const raster=await (await renderGrade(w)).removeAlpha().raw().toBuffer();
    const cols=w/size,rows=h/size;
    const tasks=Array.from({length:cols*rows},(_,i)=>[i%cols,Math.floor(i/cols)]);
    let next=0;
    await Promise.all(Array.from({length:3},async()=>{
      while(next<tasks.length){
        const [col,row]=tasks[next++];
        const tile=Buffer.allocUnsafe(size*size*3);
        for(let y=0;y<size;y++){
          const from=((row*size+y)*w+col*size)*3;
          raster.copy(tile,y*size*3,from,from+size*3);
        }
        await sharp(tile,{raw:{width:size,height:size,channels:3}}).webp({quality:88,effort:3}).toFile(path.join(folder,'t-'+col+'-'+row+'.webp'));
      }
    }));
    Object.assign(manifest,{available:true,cols,rows,width:w,height:h});
    await writeFile(path.join(folder,'manifest.json'),JSON.stringify(manifest));
    console.log('Generated '+tasks.length+' native-resolution atlas detail tiles from '+w+'x'+h+' raster.');
  }catch(e){console.warn('Atlas detail build unavailable; overview preserved: '+e.message);}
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
async function buildTimelineCards(optimizedImages) {
  const context={window:{}};
  runInNewContext(await readFile('moments/moments.js','utf8'),context,{timeout:1000});
  const moments=context.window.momentsInTime||[];
  const normalize=value=>String(value||'').replace(/^attachment:\/\//,'');
  const remotePrefix='https://pub-9466bb5132e74aeba333004ad0c21f21.r2.dev/';
  async function readImage(source){
    const key=normalize(source);
    if(optimizedImages[key])return path.join(output,optimizedImages[key]);
    if(key.startsWith(remotePrefix)){
      const response=await fetch(key,{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error('HTTP '+response.status);
      return Buffer.from(await response.arrayBuffer());
    }
    if(/^\/(moments|characters|assets)\//.test(key))return path.join(output,key.slice(1));
    throw Error('Unsupported cover path');
  }
  const cards=Object.create(null);let cursor=0;
  await Promise.all(Array.from({length:6},async()=>{
    while(cursor<moments.length){
      const moment=moments[cursor++];
      const cover=moment.cover||((moment.fullLink&&moment.fullLink!=='#')?moment.fullLink.replace(/\/$/,'')+'/cover.webp':'');
      const candidates=moment.isComic?[cover.replace(/cover\.webp$/,'cover-thumb.webp'),cover,moment.image]:[moment.image];
      for(const source of [...new Set(candidates.filter(Boolean))]){
        try{
          const input=await readImage(source);
          const webp=await sharp(input).autoOrient().resize({width:640,height:1000,fit:'cover',position:'centre',withoutEnlargement:true}).webp({quality:84,effort:3}).toBuffer();
          const hash=createHash('sha256').update(webp).digest('hex').slice(0,24);
          const destination='/'+imageDirectory+'/card-'+hash+'.webp';
          await writeFile(path.join(output,destination),webp);
          cards[moment.id]=destination;break;
        }catch(error){/* Keep existing image URLs as a resilient fallback. */}
      }
    }
  }));
  console.log('Generated '+Object.keys(cards).length+' of '+moments.length+' lightweight timeline cover images.');
  return cards;
}
const timelineCards=await buildTimelineCards(images).catch(error=>{console.warn('Timeline cover fallback: '+error.message);return {};});
const scriptPath = path.join(output, 'lib/basePath.js');
const script = `window.optimizedImages = ${JSON.stringify(images)};\nwindow.timelineCardImages = ${JSON.stringify(timelineCards)};\n${await readFile(scriptPath, 'utf8')}`;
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
