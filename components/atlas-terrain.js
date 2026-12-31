/* Elevation-driven relief for close satellite tiles. Mapzen Terrarium (EPSG:3857) is resampled into the existing WGS84 tile grid. The sampled DEM drives both shading and mesh elevation. */
(function installAtlasTerrain(root){
  'use strict';
  const SIZE=256,RAD=Math.PI/180,EARTH=6371008.8,MAX_LAT=85.05112878;
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const wrap=(n,m)=>((n%m)+m)%m;
  const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
  const luminance=(r,g,b)=>r*.2126+g*.7152+b*.0722;
  const water=(r,g,b)=>b>r*1.14&&b>g*.99;
  // Control the bright shoulder and warm chroma in display-referred RGB.
  function gradePixel(r,g,b){
    if(water(r,g,b))return [r,g,b];
    const l=luminance(r,g,b),v=l/255;
    const warm=smooth(.08,.5,(r-b)/255)*smooth(.32,.8,v);
    const target=l-255*(.075*smooth(.53,.98,v)+.115*warm*smooth(.38,.86,v));
    const chroma=1-.36*warm;
    return [r,g,b].map(c=>clamp(target+(c-l)*chroma,0,255));
  }
  function terrarium(r,g,b){return r*256+g+b/256-32768;}
  function mercator(lat,lng,z){
    const n=SIZE*2**z,s=Math.sin(clamp(lat,-MAX_LAT,MAX_LAT)*RAD);
    return {x:(lng+180)/360*n-.5,y:clamp((.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n-.5,0,n-1)};
  }
  function demKey(z,x,y){return z+'/'+wrap(x,2**z)+'/'+clamp(y,0,2**z-1);}
  // Halo for central differences and bilinear sampling across tile edges.
  function terrainPlan(tile,width,height){
    if(!tile.remote||!Number.isFinite(tile.z))return null;
    const north=tile.lat+tile.height/2,south=tile.lat-tile.height/2;
    if(south>=MAX_LAT||north<=-MAX_LAT)return null;
    const west=tile.lng-tile.width/2,east=tile.lng+tile.width/2;
    const dx=tile.width/width,dy=tile.height/height;
    for(let z=clamp(tile.z+1,1,13);z>=0;z--){
      const a=mercator(north+dy,west-dx,z),b=mercator(south-dy,east+dx,z);
      const n=2**z,keys=new Set();
      for(let y=Math.max(0,Math.floor((a.y-1)/SIZE));y<=Math.min(n-1,Math.floor((b.y+1)/SIZE));y++){
        for(let x=Math.floor((a.x-1)/SIZE);x<=Math.floor((b.x+1)/SIZE);x++)keys.add(demKey(z,x,y));
      }
      if(keys.size<=8)return {z,keys:[...keys],north,west,dx,dy};
    }
    return null;
  }
  function readHeight(grids,z,x,y){
    const n=SIZE*2**z;
    x=wrap(x,n);y=clamp(y,0,n-1);
    const g=grids.get(demKey(z,Math.floor(x/SIZE),Math.floor(y/SIZE)));
    return g?g[(y%SIZE)*SIZE+x%SIZE]:NaN;
  }
  function sampleHeight(grids,z,x,y){
    const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const a=readHeight(grids,z,ix,iy),b=readHeight(grids,z,ix+1,iy),c=readHeight(grids,z,ix,iy+1),d=readHeight(grids,z,ix+1,iy+1);
    return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
  }
  // North-west light, actual slopes in metres/metre, not image contrast.
  function shadeSlope(eastSlope,northSlope,exaggeration=3){
    const nx=-eastSlope*exaggeration,ny=-northSlope*exaggeration;
    const dot=(nx*(-.53)+ny*.53+.662)/Math.hypot(nx,ny,1);
    return clamp(1+(dot-.662)*.65,.64,1.13);
  }
  function applyShading(pixels,width,height,grid,plan){
    const stride=width+2,dy=EARTH*RAD*plan.dy;
    for(let y=0;y<height;y++){
      const latitude=plan.north-(y+.5)*plan.dy;
      const dx=Math.max(1,EARTH*RAD*plan.dx*Math.cos(latitude*RAD));
      if(Math.abs(latitude)>MAX_LAT)continue;
      for(let x=0;x<width;x++){
        const i=(y*width+x)*4,k=(y+1)*stride+x+1;
        const h=grid[k],r=pixels[i],g=pixels[i+1],b=pixels[i+2];
        if(!Number.isFinite(h)||h<=1||water(r,g,b))continue;
        const a=grid[k-1],c=grid[k+1],n=grid[k-stride],s=grid[k+stride];
        if(!Number.isFinite(a)||!Number.isFinite(c)||!Number.isFinite(n)||!Number.isFinite(s))continue;
        const e=(c-a)/(2*dx),north=(n-s)/(2*dy);
        const factor=shadeSlope(e,north);
        const l=luminance(r,g,b),maxLight=1+(1-clamp(l/235,0,1))*.3;
        const gain=Math.min(factor,maxLight);
        pixels[i]=clamp(r*gain,0,255);pixels[i+1]=clamp(g*gain,0,255);pixels[i+2]=clamp(b*gain,0,255);
      }
    }
  }
  root.atlasTerrainMath={gradePixel,terrarium,mercator,terrainPlan,sampleHeight,shadeSlope,applyShading};
  root.createAtlasTerrainProcessor=({based,mobile=false,memory=4}={})=>{
    const cache=new Map(),maxCache=mobile?(memory<=2?24:48):96;
    const requests=[],requestLimit=mobile?3:5;
    let requestCount=0,disposed=false;
    const canvasFor=(width,height)=>{
      const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
      return canvas;
    };
    async function fetchBlob(url){
      const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),10000);
      try{const res=await fetch(url,{signal:ctrl.signal});if(!res.ok)throw Error('HTTP '+res.status);return await res.blob();}
      finally{clearTimeout(timeout);}
    }
    async function decode(blob){
      if(typeof createImageBitmap==='function'){
        try{return await createImageBitmap(blob,{colorSpaceConversion:'none',premultiplyAlpha:'none'});}catch(_){}
      }
      const url=URL.createObjectURL(blob);
      try{return await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=url;});}
      finally{URL.revokeObjectURL(url);}
    }
    async function load(key){
      let blob;
      try{blob=await fetchBlob('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+key+'.png');}
      catch(e){if(disposed||!based)throw e;blob=await fetchBlob(based('/assets/atlas-elevation-v1/'+key+'.png'));}
      const image=await decode(blob);
      try{
        if(image.width!==SIZE||image.height!==SIZE)throw Error('Unexpected terrain tile size');
        const canvas=canvasFor(SIZE,SIZE),ctx=canvas.getContext('2d',{willReadFrequently:true});
        if(!ctx)throw Error('Canvas unavailable');
        ctx.drawImage(image,0,0);const pixels=ctx.getImageData(0,0,SIZE,SIZE).data;
        const values=new Int16Array(SIZE*SIZE);
        for(let i=0,j=0;i<pixels.length;i+=4,j++)values[j]=Math.round(clamp(terrarium(pixels[i],pixels[i+1],pixels[i+2]),-12000,10000));
        return values;
      }finally{image.close?.();}
    }
    function pumpRequests(){
      while(!disposed&&requestCount<requestLimit&&requests.length){
        const job=requests.shift();requestCount++;
        load(job.key).then(job.resolve,job.reject).finally(()=>{requestCount--;pumpRequests();});
      }
    }
    function trim(){
      for(const [key,value] of cache){
        if(cache.size<=maxCache)break;
        if(value.settled)cache.delete(key);
      }
    }
    function elevation(key){
      let entry=cache.get(key);
      if(entry){cache.delete(key);cache.set(key,entry);return entry.promise;}
      if(disposed)return Promise.reject(Error('Terrain disposed'));
      entry={settled:false};
      entry.promise=new Promise((resolve,reject)=>{requests.push({key,resolve,reject});});
      cache.set(key,entry);
      entry.promise.then(()=>{entry.settled=true;trim();},()=>{if(cache.get(key)===entry)cache.delete(key);});
      pumpRequests();return entry.promise;
    }
    function grade(image){
      if(disposed||!image?.width||!image?.height)return null;
      try{
        const canvas=canvasFor(image.width,image.height),ctx=canvas.getContext('2d',{willReadFrequently:true});
        if(!ctx)return null;
        ctx.drawImage(image,0,0);
        const data=ctx.getImageData(0,0,canvas.width,canvas.height),p=data.data;
        for(let i=0;i<p.length;i+=4){
          const [r,g,b]=gradePixel(p[i],p[i+1],p[i+2]);p[i]=r;p[i+1]=g;p[i+2]=b;
        }
        ctx.putImageData(data,0,0);return canvas;
      }catch(_){return null;}
    }
    async function relief(canvas,tile,isCurrent){
      if(disposed||!canvas||!isCurrent())return false;
      const w=canvas.width,h=canvas.height,plan=terrainPlan(tile,w,h);
      if(!plan)return false;
      const results=await Promise.allSettled(plan.keys.map(key=>elevation(key)));
      if(disposed||!isCurrent())return false;
      const grids=new Map();
      results.forEach((r,i)=>{if(r.status==='fulfilled')grids.set(plan.keys[i],r.value);});
      if(grids.size!==plan.keys.length)return false;
      const grid=new Float32Array((w+2)*(h+2));
      const xs=Array.from({length:w+2},(_,x)=>mercator(0,plan.west+(x-.5)*plan.dx,plan.z).x);
      for(let y=0;y<h+2;y++){
        const lat=plan.north-(y-.5)*plan.dy,py=mercator(lat,0,plan.z).y;
        for(let x=0;x<w+2;x++)grid[y*(w+2)+x]=sampleHeight(grids,plan.z,xs[x],py);
      }
      if(disposed||!isCurrent())return false;
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      if(!ctx)return false;
      const data=ctx.getImageData(0,0,w,h);
      applyShading(data.data,w,h,grid,plan);ctx.putImageData(data,0,0);
      // Vertex samples share the same resampled DEM and halo as the texture.
      return {sample(lat,lng){
        const center=plan.west+w*plan.dx/2;
        const longitude=center+wrap(lng-center+180,360)-180;
        const x=clamp((longitude-plan.west)/plan.dx+.5,0,w+1),y=clamp((plan.north-lat)/plan.dy+.5,0,h+1);
        if(Math.abs(lat)>MAX_LAT)return 0;
        const i=Math.min(w,Math.floor(x)),j=Math.min(h,Math.floor(y)),fx=x-i,fy=y-j,stride=w+2,k=j*stride+i;
        const a=grid[k],b=grid[k+1],c=grid[k+stride],d=grid[k+stride+1];
        return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
      }};
    }
    return {grade,relief,dispose(){disposed=true;cache.clear();while(requests.length)requests.shift().reject(Error('Terrain disposed'));}};
  };
})(window);
