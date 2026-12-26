/* Progressive, bounded regional imagery. No additional tile service or
   client-side image processing; tiles are immutable first-party WebP assets. */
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

  window.createAtlasDetailLayer=(g,viz)=>{
    if(!g||typeof g.tilesData!=='function'||!viz)return null;
    const mobile=document.documentElement.classList.contains('touch-ui');
    const memory=navigator.deviceMemory||4;
    const cap=mobile?(memory<=2?8:16):24;
    const concurrency=mobile?3:4;
    const base=window.withBase?window.withBase('/assets/atlas-detail-v2/'):'/assets/atlas-detail-v2/';
    // withBase strips trailing slashes on some routes.
    const root=base.replace(/\/$/,'')+'/';
    let manifest=null,disposed=false,timer=null,frame=null,latest=null,enabled=false;
    let lastUpdate=0;
    const active=new Map(),pending=new Set(),failed=new Set();
    let wanted=new Map(),retired=[];
    const loader=new THREE.TextureLoader();
    g.tileLat('lat').tileLng('lng').tileWidth('width').tileHeight('height')
      .tileAltitude(.001).tileUseGlobeProjection(true).tileCurvatureResolution(.45)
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
      lastUpdate=performance.now();
      enabled=latest.altitude<=(enabled?detailExit:detailEnter);
      const tiles=enabled?window.atlasVisibleDetailTiles(manifest,latest,(a,b,c)=>g.getScreenCoords(a,b,c),viz.clientWidth,viz.clientHeight,cap):[];
      wanted=new Map(tiles.map(t=>[t.id,t]));
      let changed=false;
      for(const [id,tile] of active)if(!wanted.has(id)){active.delete(id);retired.push(tile);changed=true;}
      if(changed)publish();
      pump();
    }
    function schedule(pov){
      if(disposed||!pov)return;
      latest={...pov};
      if(!manifest)return;
      if(pov.altitude>detailExit&&!enabled&&!active.size&&!pending.size)return;
      // Leading/trailing throttle: start requesting visible detail as soon
      // as zoom enters the region, and keep updating during camera motion.
      // A timer is never reset by successive camera events.
      const delay=Math.max(0,110-(performance.now()-lastUpdate));
      if(timer!==null)return;
      if(delay===0)update();
      else timer=setTimeout(update,delay);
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
