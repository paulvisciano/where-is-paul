/* Progressive, bounded regional imagery. No additional tile service or
   client-side image processing; tiles are immutable first-party WebP assets. */
(function(){
  const rad=Math.PI/180;
  const geoDot=(lat,lng,pov)=>Math.sin(lat*rad)*Math.sin(pov.lat*rad)+Math.cos(lat*rad)*Math.cos(pov.lat*rad)*Math.cos((lng-pov.lng)*rad);
  window.atlasGeoDot=geoDot;

  window.atlasVisibleDetailTiles=(manifest,pov,project,width,height,limit=12)=>{
    if(!manifest?.available||!pov||pov.altitude>1.08||width<=0||height<=0)return [];
    const stepX=360/manifest.cols,stepY=180/manifest.rows;
    const horizon=Math.acos(1/(1+Math.max(.01,pov.altitude)));
    const margin=Math.hypot(stepX,stepY)*rad*.65;
    const threshold=Math.cos(Math.min(Math.PI,horizon+margin));
    const candidates=[];
    for(let row=0;row<manifest.rows;row++)for(let col=0;col<manifest.cols;col++){
      const lat=90-(row+.5)*stepY,lng=-180+(col+.5)*stepX;
      const dot=geoDot(lat,lng,pov);
      if(dot<threshold)continue;
      const samples=[[lat,lng],[lat-stepY/2,lng-stepX/2],[lat+stepY/2,lng-stepX/2],[lat-stepY/2,lng+stepX/2],[lat+stepY/2,lng+stepX/2]];
      const projected=samples.filter(([a,b])=>geoDot(a,b,pov)>Math.cos(horizon)-.04).map(([a,b])=>project(a,b,.001)).filter(p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y));
      if(!projected.length)continue;
      const minX=Math.min(...projected.map(p=>p.x)),maxX=Math.max(...projected.map(p=>p.x)),minY=Math.min(...projected.map(p=>p.y)),maxY=Math.max(...projected.map(p=>p.y));
      if(maxX<-32||minX>width+32||maxY<-32||minY>height+32)continue;
      candidates.push({id:col+'-'+row,col,row,lat,lng,width:stepX,height:stepY,dot});
    }
    return candidates.sort((a,b)=>b.dot-a.dot||a.row-b.row||a.col-b.col).slice(0,limit);
  };

  window.atlasRenderRatio=(width,height,dpr,mobile,moving=false)=>{
    const cap=mobile?(moving?1.15:1.65):2;
    const budget=mobile?(moving?550000:1050000):3000000;
    return Math.max(.75,Math.min(dpr||1,cap,Math.sqrt(budget/Math.max(1,width*height))));
  };

  window.createAtlasDetailLayer=(g,viz)=>{
    if(!g||typeof g.tilesData!=='function'||!viz)return null;
    const mobile=document.documentElement.classList.contains('touch-ui');
    const memory=navigator.deviceMemory||4;
    const cap=mobile?(memory<=2?6:12):20;
    const concurrency=mobile?2:3;
    const base=window.withBase?window.withBase('/assets/atlas-detail-v1/'):'/assets/atlas-detail-v1/';
    // withBase strips trailing slashes on some routes.
    const root=base.replace(/\/$/,'')+'/';
    let manifest=null,disposed=false,timer=null,frame=null,latest=null;
    const active=new Map(),pending=new Set(),failed=new Set();
    let wanted=new Map(),retired=[];
    const loader=new THREE.TextureLoader();
    g.tileLat('lat').tileLng('lng').tileWidth('width').tileHeight('height')
      .tileAltitude(.0012).tileUseGlobeProjection(true).tileCurvatureResolution(1.1)
      .tileMaterial(tile=>tile.material).tilesTransitionDuration(0);
    const disposeTile=tile=>{if(tile?.material){if(tile.material.map)tile.material.map.dispose();tile.material.dispose();}};
    function publish(){
      if(frame!==null)return;
      frame=requestAnimationFrame(()=>{
        frame=null;if(disposed)return;
        g.tilesData(Array.from(active.values()));
        // Let Globe.GL detach old meshes before releasing their resources.
        const old=retired;retired=[];
        old.forEach(disposeTile);
      });
    }
    function pump(){
      if(disposed)return;
      for(const [id,tile] of wanted){
        if(pending.size>=concurrency)break;
        if(active.has(id)||pending.has(id)||failed.has(id))continue;
        pending.add(id);
        loader.load(root+'t-'+tile.col+'-'+tile.row+'.webp',texture=>{
          pending.delete(id);
          if(disposed||!wanted.has(id)){texture.dispose();pump();return;}
          if(THREE.SRGBColorSpace===undefined&&THREE.sRGBEncoding!==undefined)texture.encoding=THREE.sRGBEncoding;
          texture.colorSpace='srgb';texture.generateMipmaps=true;
          texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;
          const renderer=g.renderer&&g.renderer();
          if(renderer?.capabilities)texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
          const material=new THREE.MeshBasicMaterial({map:texture,color:0xffffff,toneMapped:false});
          active.set(id,{...wanted.get(id),material});
          publish();pump();
        },undefined,()=>{pending.delete(id);failed.add(id);pump();});
      }
    }
    function update(){
      timer=null;if(disposed||!manifest||!latest)return;
      const tiles=window.atlasVisibleDetailTiles(manifest,latest,(a,b,c)=>g.getScreenCoords(a,b,c),viz.clientWidth,viz.clientHeight,cap);
      wanted=new Map(tiles.map(t=>[t.id,t]));
      let changed=false;
      for(const [id,tile] of active)if(!wanted.has(id)){active.delete(id);retired.push(tile);changed=true;}
      if(changed)publish();
      pump();
    }
    function schedule(pov){
      if(disposed||!pov)return;
      // Auto-rotation at overview must not continuously reset a timer.
      if(latest&&latest.altitude>1.08&&pov.altitude>1.08&&!active.size&&!pending.size){latest={...pov};return;}
      latest={...pov};
      if(timer!==null)clearTimeout(timer);
      timer=setTimeout(update,180);
    }
    fetch(root+'manifest.json').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{
      if(disposed||!data.available||!Number.isInteger(data.cols)||!Number.isInteger(data.rows)||data.cols!==data.rows*2)return;
      manifest=data;if(latest)schedule(latest);
    }).catch(()=>{});
    return {schedule,dispose(){
      disposed=true;if(timer!==null)clearTimeout(timer);if(frame!==null)cancelAnimationFrame(frame);
      g.tilesData([]);active.forEach(disposeTile);retired.forEach(disposeTile);active.clear();retired=[];wanted.clear();
    }};
  };
})();
