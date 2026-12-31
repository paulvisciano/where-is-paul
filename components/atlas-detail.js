/* Progressive regional imagery, bounded close-up color grading and elevation-driven relief. */
(function(){
  const rad=Math.PI/180;
  const geoDot=(lat,lng,pov)=>Math.sin(lat*rad)*Math.sin(pov.lat*rad)+Math.cos(lat*rad)*Math.cos(pov.lat*rad)*Math.cos((lng-pov.lng)*rad);
  window.atlasGeoDot=geoDot;

  const detailEnter=1.45,detailExit=1.58;
  window.atlasVisibleDetailTiles=(manifest,pov,project,width,height,limit=12)=>{
    if(!manifest?.available||!pov||pov.altitude>detailExit||width<=0||height<=0)return [];
    const stepX=360/manifest.cols,stepY=180/manifest.rows;
    const horizon=Math.acos(1/(1+Math.max(.01,pov.altitude)));
    const margin=Math.hypot(stepX,stepY)*rad*.65;
    const threshold=Math.cos(Math.min(Math.PI,horizon+margin));
    const candidates=[];
    for(let row=0;row<manifest.rows;row++)for(let col=0;col<manifest.cols;col++){
      const lat=90-(row+.5)*stepY,lng=-180+(col+.5)*stepX;
      const dot=geoDot(lat,lng,pov);
      const focusLng=((pov.lng+180)%360+360)%360-180;
      const cameraTile=col===Math.min(manifest.cols-1,Math.floor((focusLng+180)/stepX))&&row===Math.min(manifest.rows-1,Math.max(0,Math.floor((90-pov.lat)/stepY)));
      if(!cameraTile&&dot<threshold)continue;
      // Include edge midpoints and the center so partially visible tiles
      // are not rejected simply because their corners fall outside the view.
      const samples=[-1,0,1].flatMap(dy=>[-1,0,1].map(dx=>[lat+dy*stepY/2,lng+dx*stepX/2]));
      const projected=samples.filter(([a,b])=>geoDot(a,b,pov)>Math.cos(horizon)-.04).map(([a,b])=>project(a,b,.001)).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
      if(!projected.length){if(cameraTile)candidates.push({id:col+'-'+row,col,row,lat,lng,width:stepX,height:stepY,dot,coverage:width*height});continue;}
      const minX=Math.min(...projected.map(p=>p.x)),maxX=Math.max(...projected.map(p=>p.x)),minY=Math.min(...projected.map(p=>p.y)),maxY=Math.max(...projected.map(p=>p.y));
      if(!cameraTile&&(maxX<-32||minX>width+32||maxY<-32||minY>height+32))continue;
      const coverage=Math.max(0,Math.min(maxX,width)-Math.max(minX,0))*Math.max(0,Math.min(maxY,height)-Math.max(minY,0));
      candidates.push({id:col+'-'+row,col,row,lat,lng,width:stepX,height:stepY,dot,coverage:cameraTile?Math.max(coverage,width*height):coverage});
    }
    // Prioritize the visible viewport, including corners, before prefetching
    // tiles outside the screen.
    return candidates.sort((a,b)=>b.coverage-a.coverage||b.dot-a.dot||a.row-b.row||a.col-b.col).slice(0,limit);
  };

  window.atlasRenderRatio=(width,height,dpr,mobile,moving=false,altitude=Infinity,memory=4)=>{
    const near=altitude<=detailExit,low=memory<=2;
    const cap=mobile?(near?(moving?(low?1.4:1.85):(low?1.85:2.5)):(moving?1.25:1.8)):2.5;
    const budget=mobile?(near?(moving?(low?650000:1350000):(low?1100000:2300000)):(moving?650000:1200000)):4000000;
    return Math.max(.75,Math.min(dpr||1,cap,Math.sqrt(budget/Math.max(1,width*height))));
  };

  // WGS84 geographic tiles map directly onto latitude/longitude sphere patches.
  const wrap=(v,n)=>((v%n)+n)%n;
  const wrapLng=(lng,center)=>center+wrap(lng-center+180,360)-180;
  window.atlasSatelliteTiles=(pov,hits,width,height,cap=28,dpr=1)=>{
    if(!pov||pov.altitude>.78||width<=0||height<=0)return [];
    const center=pov.lng,valid=(hits||[]).filter(p=>p&&Number.isFinite(p.lat)&&Number.isFinite(p.lng));
    if(valid.length<4)return [];
    let south=Math.min(...valid.map(p=>p.lat)),north=Math.max(...valid.map(p=>p.lat));
    let west=Math.min(...valid.map(p=>wrapLng(p.lng,center))),east=Math.max(...valid.map(p=>wrapLng(p.lng,center)));
    const latPad=Math.max(.001,(north-south)*.05),lngPad=Math.max(.001,(east-west)*.05);
    south=Math.max(-89.999999,south-latPad);north=Math.min(89.999999,north+latPad);
    west-=lngPad;east+=lngPad;
    if(east-west>=359){west=center-179.99;east=center+179.99;}
    const ratio=Math.min(2.5,Math.max(1,dpr||1));
    const desired=Math.max((east-west)*256/(width*ratio),(north-south)*256/(height*ratio),.0001);
    let z=Math.max(3,Math.min(13,Math.ceil(Math.log2(180/desired))));
    let bounds;
    for(;z>=0;z--){
      const rows=2**z,cols=rows*2,step=180/rows;
      const x0=Math.floor((west+180)/step),x1=Math.floor((east+180)/step);
      const y0=Math.max(0,Math.floor((90-north)/step)),y1=Math.min(rows-1,Math.floor((90-south)/step));
      bounds={z,rows,cols,step,x0,x1,y0,y1};
      if((x1-x0+1)*(y1-y0+1)<=cap||z===0)break;
    }
    const {rows,cols,step,x0,x1,y0,y1}=bounds;
    const result=[],seen=new Set();
    for(let row=y0;row<=y1;row++)for(let x=x0;x<=x1;x++){
      const col=wrap(x,cols),id='s-'+z+'-'+row+'-'+col;
      if(seen.has(id))continue;seen.add(id);
      const lat=90-(row+.5)*step,lng=-180+(col+.5)*step;
      result.push({id,z,row,col,lat,lng,width:step,height:step,remote:true,
        altitude:.00038+z*.00002,dot:geoDot(lat,lng,pov)});
    }
    return result.sort((a,b)=>b.dot-a.dot);
  };
  window.atlasSatelliteUrl=tile=>'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless/default/WGS84/'+tile.z+'/'+tile.row+'/'+tile.col+'.jpg';

  window.createAtlasDetailLayer=(g,viz,onTerrainChanged)=>{
    if(!g||typeof g.tilesData!=='function'||!viz)return null;
    const mobile=document.documentElement.classList.contains('touch-ui');
    const memory=navigator.deviceMemory||4;
    const cap=mobile?(memory<=2?8:16):24, satelliteCap=mobile?(memory<=2?16:32):48;
    const concurrency=mobile?4:6;
    const based=path=>window.withBase?window.withBase(path):path;
    const terrain=window.createAtlasTerrainProcessor?.({based,mobile,memory});
    const terrainMeshes=typeof g.customLayerData==='function'&&typeof window.createAtlasTerrainMesh==='function';
    const radius=g.getGlobeRadius();
    if(terrainMeshes)g.customThreeObject(d=>d.mesh).customThreeObjectUpdate(()=>{});
    let terrainJobs=0;
    const terrainLimit=mobile?(memory<=2?1:2):3;
    const root=based('/assets/atlas-detail-v4/').replace(/\/$/,'')+'/';
    let manifest=null,disposed=false,suspended=false,timer=null,frame=null,latest=null,enabled=false,satelliteEnabled=false;
    let lastUpdate=0;
    const active=new Map(),pending=new Set(),failed=new Map();
    let wanted=new Map(),retired=[];
    const loader=new THREE.TextureLoader();
    loader.setCrossOrigin('anonymous');
    g.tileLat('lat').tileLng('lng').tileWidth('width').tileHeight('height')
      .tileAltitude(t=>t.altitude||.00012).tileUseGlobeProjection(true).tileCurvatureResolution(.32)
      .tileMaterial(tile=>tile.material).tilesTransitionDuration(0);
    const credit=document.createElement('div');
    credit.className='atlas-imagery-credit';credit.hidden=true;
    const source=document.createElement('a');source.href='https://s2maps.eu';source.target='_blank';source.rel='noopener noreferrer';source.textContent='Sentinel-2 cloudless';
    const eox=document.createElement('a');eox.href='https://eox.at';eox.target='_blank';eox.rel='noopener noreferrer';eox.textContent='EOX IT Services GmbH';
    const terrainCredit=document.createElement('span');terrainCredit.hidden=true;
    const terrainSource=document.createElement('a');terrainSource.href='https://github.com/tilezen/joerd/blob/master/docs/attribution.md';terrainSource.target='_blank';terrainSource.rel='noopener noreferrer';terrainSource.textContent='Terrain: Mapzen / USGS / NOAA + sources';
    terrainCredit.append(' · ',terrainSource);
    const imageryLicense=document.createElement('a');imageryLicense.href='https://creativecommons.org/licenses/by-sa/4.0/';imageryLicense.target='_blank';imageryLicense.rel='noopener noreferrer';imageryLicense.textContent='CC BY-SA 4.0';
    credit.append(source,' · ',eox,' · modified Copernicus Sentinel data 2016 & 2017 · ',imageryLicense,terrainCredit);
    viz.appendChild(credit);
    function updateCredits(){
      const values=Array.from(active.values());
      credit.hidden=!values.some(t=>t.remote);
      terrainCredit.hidden=!values.some(t=>t.terrainState==='ready');
    }
    const disposeTile=tile=>{
      tile?.meshData?.mesh?.geometry?.dispose();
      if(tile?.material){if(tile.material.map)tile.material.map.dispose();tile.material.dispose();}
    };
    function surfaceAltitude(lat,lng){
      let best=null;
      for(const tile of active.values()){
        if(!tile.heightAt)continue;
        const h=tile.heightAt(lat,lng);
        if(h!==null&&(!best||tile.z>best.z||(tile.z===best.z&&tile.terrainState==='ready')))best={z:tile.z,h};
      }
      return best?.h??null;
    }
    function remove(id){const tile=active.get(id);if(tile){active.delete(id);retired.push(tile);}}
    function trim(){
      const complete=Array.from(wanted.values()).filter(t=>t.remote).every(t=>active.has(t.id));
      const stale=Array.from(active.values()).filter(t=>!wanted.has(t.id));
      for(const t of stale)if(!t.remote||!satelliteEnabled||complete)remove(t.id);
      const remaining=Array.from(active.values()).filter(t=>!wanted.has(t.id));
      while(remaining.length>satelliteCap){remove(remaining.shift().id);}
    }
    function publish(){
      if(suspended||frame!==null)return;
      frame=requestAnimationFrame(()=>{
        frame=null;if(disposed||suspended)return;
        const values=Array.from(active.values());
        g.tilesData(values.filter(t=>!t.meshData));
        if(terrainMeshes)g.customLayerData(values.filter(t=>t.meshData).map(t=>t.meshData));
        updateCredits();
        onTerrainChanged?.();
        const old=retired;retired=[];old.forEach(disposeTile);
      });
    }
    function pumpTerrain(){
      if(!terrain||disposed||suspended)return;
      for(const tile of active.values()){
        if(terrainJobs>=terrainLimit)break;
        if(!tile.remote||!tile.terrainCanvas||tile.terrainState||!wanted.has(tile.id))continue;
        tile.terrainState='loading';terrainJobs++;
        const current=()=>!disposed&&active.get(tile.id)===tile&&wanted.has(tile.id);
        terrain.relief(tile.terrainCanvas,tile,current).then(relief=>{
          if(active.get(tile.id)!==tile||disposed)return;
          if(relief){
            if(tile.meshData&&relief.sample){
              const elevated=window.createAtlasTerrainMesh(tile,tile.material,mobile,radius,relief.sample);
              const mesh=tile.meshData.mesh,oldGeometry=mesh.geometry;
              mesh.geometry=elevated.mesh.geometry;
              oldGeometry.dispose();tile.heightAt=elevated.heightAt;
            }
            tile.terrainState='ready';
            tile.material.map.needsUpdate=true;
            updateCredits();onTerrainChanged?.();
          }else tile.terrainState=current()?'unavailable':null;
        }).catch(()=>{if(active.get(tile.id)===tile)tile.terrainState='unavailable';}).finally(()=>{
          terrainJobs--;pumpTerrain();
        });
      }
    }
    function pump(){
      if(disposed||suspended)return;
      for(const [id,tile] of wanted){
        if(pending.size>=concurrency)break;
        if(active.has(id)||pending.has(id)||(failed.get(id)||0)>Date.now())continue;
        pending.add(id);
        const success=texture=>{
          pending.delete(id);
          if(disposed||!wanted.has(id)){texture.dispose();pump();return;}
          if(THREE.SRGBColorSpace===undefined&&THREE.sRGBEncoding!==undefined)texture.encoding=THREE.sRGBEncoding;
          texture.colorSpace='srgb';
          // The global NASA layer is already graded at build time.
          const terrainCanvas=tile.remote&&terrain?terrain.grade(texture.image):null;
          if(terrainCanvas){texture.image=terrainCanvas;texture.needsUpdate=true;}
          const image=texture.image,pot=image&&image.width&&image.height&&!(image.width&(image.width-1))&&!(image.height&(image.height-1));
          texture.generateMipmaps=!!pot;
          texture.minFilter=pot?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
          const renderer=g.renderer&&g.renderer();
          if(renderer?.capabilities)texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
          const material=new THREE.MeshBasicMaterial({map:texture,color:0xffffff,toneMapped:false});
          const record={...wanted.get(id),material,terrainCanvas,terrainState:null};
          // Remote imagery starts as a curved mesh and upgrades in place
          // when DEM arrives; native imagery remains the fallback underneath.
          if(record.remote&&terrainMeshes){
            try{
              const flat=window.createAtlasTerrainMesh(record,material,mobile,radius,null);
              record.meshData={mesh:flat.mesh};record.heightAt=flat.heightAt;
            }catch(e){console.warn('Atlas terrain mesh unavailable:',e);}
          }
          active.set(id,record);
          failed.delete(id);trim();publish();pump();pumpTerrain();
        };
        const fail=()=>{pending.delete(id);failed.set(id,Date.now()+60000);pump();};
        if(tile.remote){
          loader.load(window.atlasSatelliteUrl(tile),success,undefined,()=>{
            if(disposed||!wanted.has(id)){pending.delete(id);pump();return;}
            loader.load(based('/assets/atlas-sentinel-v1/'+tile.z+'/'+tile.row+'/'+tile.col+'.jpg'),success,undefined,fail);
          });
        }else loader.load(root+'t-'+tile.col+'-'+tile.row+'.webp',success,undefined,fail);
      }
    }
    function update(){
      timer=null;if(disposed||suspended||!latest)return;
      lastUpdate=performance.now();
      enabled=latest.altitude<=(enabled?detailExit:detailEnter);
      satelliteEnabled=latest.altitude<=(satelliteEnabled?.78:.68);
      const w=viz.clientWidth,h=viz.clientHeight;
      const native=enabled&&manifest?window.atlasVisibleDetailTiles(manifest,latest,(a,b,c)=>g.getScreenCoords(a,b,c),w,h,cap):[];
      let satellite=[];
      if(satelliteEnabled&&typeof g.toGlobeCoords==='function'){
        const hits=[];
        const samples=viz.dataset.terrainTilt==='true'?[0,.25,.5,.75,1]:[0,.5,1];
        for(const y of samples)for(const x of samples){
          try{const hit=g.toGlobeCoords(Math.max(1,Math.min(w-1,x*w)),Math.max(1,Math.min(h-1,y*h)));if(hit)hits.push(hit);}catch(_){}
        }
        const renderer=g.renderer&&g.renderer();
        satellite=window.atlasSatelliteTiles(latest,hits,w,h,satelliteCap,renderer?.getPixelRatio?.()||window.devicePixelRatio||1);
      }
      wanted=new Map([...satellite,...native].map(t=>[t.id,t]));
      trim();publish();pump();pumpTerrain();
    }
    function schedule(pov){
      if(disposed||!pov)return;
      latest={...pov};
      if(suspended)return;
      if(pov.altitude>detailExit&&!enabled&&!satelliteEnabled&&!active.size&&!pending.size)return;
      const delay=Math.max(0,140-(performance.now()-lastUpdate));
      if(timer!==null)return;
      if(delay===0)update();else timer=setTimeout(update,delay);
    }
    fetch(root+'manifest.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{
      if(disposed||!data.available||!Number.isInteger(data.cols)||!Number.isInteger(data.rows)||data.cols!==data.rows*2)return;
      manifest=data;if(latest)schedule(latest);
    }).catch(()=>{});
    return {schedule,surfaceAltitude,setSuspended(value){
      if(disposed||suspended===!!value)return;
      suspended=!!value;
      if(suspended){
        if(timer!==null){clearTimeout(timer);timer=null;}
        if(frame!==null){cancelAnimationFrame(frame);frame=null;}
      }else{
        if(latest)schedule(latest);
        publish();pump();pumpTerrain();
      }
    },dispose(){
      disposed=true;if(timer!==null)clearTimeout(timer);if(frame!==null)cancelAnimationFrame(frame);
      terrain?.dispose();g.tilesData([]);if(terrainMeshes)g.customLayerData([]);active.forEach(disposeTile);retired.forEach(disposeTile);active.clear();retired=[];wanted.clear();credit.remove();
    }};
  };
})();
