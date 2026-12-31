/* Real elevation-displaced satellite meshes and a bounded terrain camera. */
(function installAtlas3D(root){
  'use strict';
  const EARTH=6371008.8,BASE=.00065,EXAGGERATION=3,RAD=Math.PI/180;
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const wrapLng=lng=>((lng+180)%360+360)%360-180;
  const deltaLng=(lng,center)=>wrapLng(lng-center);
  function altitude(m){return BASE+EXAGGERATION*clamp(Number.isFinite(m)?m:0,0,9000)/EARTH;}
  function tileUV(tile,lat,lng){
    const u=deltaLng(lng,tile.lng)/tile.width+.5,v=(tile.lat-lat)/tile.height+.5;
    return {u,v};
  }
  function terrainMeshData(tile,sample,segments=32,radius=100){
    const n=Math.max(2,Math.floor(segments)),side=n+1,positions=[],uvs=[],indices=[],heights=new Float32Array(side*side);
    const point=(u,v,h)=>{
      const lat=(tile.lat+tile.height*(.5-v))*RAD,lng=(tile.lng+tile.width*(u-.5))*RAD,r=radius*(1+h),c=Math.cos(lat);
      positions.push(r*c*Math.sin(lng),r*Math.sin(lat),r*c*Math.cos(lng));uvs.push(u,1-v);
    };
    for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
      const u=i/n,v=j/n,lat=tile.lat+tile.height*(.5-v),lng=tile.lng+tile.width*(u-.5);
      const h=altitude(sample?sample(lat,lng):0);
      heights[j*side+i]=h;point(u,v,h);
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=j*side+i,b=a+1,c=a+side,d=c+1;
      // North-west, south-west, north-east: outward-facing winding.
      indices.push(a,c,b,b,c,d);
    }
    // Small, textured skirts close cracks at adjacent LOD/DEM boundaries.
    // They terminate below the lowest imagery patch, not below the globe.
    const edges=[Array.from({length:side},(_,i)=>i),Array.from({length:side},(_,i)=>i*side+n),Array.from({length:side},(_,i)=>n*side+n-i),Array.from({length:side},(_,i)=>(n-i)*side)];
    for(const edge of edges){
      const offset=positions.length/3;
      for(const index of edge)point((index%side)/n,Math.floor(index/side)/n,.00005);
      for(let k=0;k<n;k++)indices.push(edge[k],edge[k+1],offset+k,edge[k+1],offset+k+1,offset+k);
    }
    function heightAt(lat,lng){
      const {u,v}=tileUV(tile,lat,lng);
      if(u<-.000001||u>1.000001||v<-.000001||v>1.000001)return null;
      const x=clamp(u*n,0,n),y=clamp(v*n,0,n),i=Math.min(n-1,Math.floor(x)),j=Math.min(n-1,Math.floor(y)),a=j*side+i,fx=x-i,fy=y-j;
      // Same two triangles as the geometry, so pins follow the actual mesh.
      const A=heights[a],B=heights[a+1],C=heights[a+side],D=heights[a+side+1];
      return fx+fy<=1?A+(B-A)*fx+(C-A)*fy:D+(C-D)*(1-fx)+(B-D)*(1-fy);
    }
    return {positions:new Float32Array(positions),uvs:new Float32Array(uvs),indices:new Uint16Array(indices),heightAt};
  }
  root.atlasTerrain3DMath={altitude,tileUV,terrainMeshData,BASE,EXAGGERATION};
  root.createAtlasTerrainMesh=(tile,material,mobile,radius,sample)=>{
    const segments=mobile?(tile.z>=8?40:32):(tile.z>=8?56:40);
    const data=terrainMeshData(tile,sample,segments,radius);
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(data.positions,3));
    geometry.setAttribute('uv',new THREE.BufferAttribute(data.uvs,2));
    geometry.setIndex(new THREE.BufferAttribute(data.indices,1));
    geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,material);
    // Globe.GL's base sphere remains the navigation hit target.
    mesh.raycast=()=>{};
    mesh.userData.atlasTerrain=true;
    return {mesh,heightAt:data.heightAt};
  };
  root.createAtlasTerrainCamera=(g,viz,onMode)=>{
    const controls=g.controls(),camera=g.camera(),radius=g.getGlobeRadius();
    let enabled=false,saved=null,focus=null,distance=.028,disposed=false,drag=null;
    const pointers=new Map(),tilt=50*RAD,min=.0095,max=.05;
    const vec=(lat,lng,alt)=>{const p=g.getCoords(lat,lng,alt);return new THREE.Vector3(p.x,p.y,p.z);};
    const mode=value=>{enabled=value;viz.dataset.terrainTilt=value?'true':'false';onMode?.(value);};
    function syncDistance(){if(enabled)distance=clamp(camera.position.distanceTo(controls.target)/radius,min,max);}
    function position(){
      if(!enabled||!focus)return;
      const target=vec(focus.lat,focus.lng,0);
      const up=target.clone().normalize();
      const north=vec(clamp(focus.lat+.01,-89.99,89.99),focus.lng,0).sub(target);
      north.addScaledVector(up,-north.dot(up)).normalize();
      const offset=up.clone().multiplyScalar(Math.cos(tilt)*radius*distance).addScaledVector(north,-Math.sin(tilt)*radius*distance);
      controls.target.copy(target);camera.position.copy(target).add(offset);
      controls.autoRotate=false;controls.update();
    }
    function enter(){
      if(enabled||disposed)return;
      const p=g.pointOfView(),hit=g.toGlobeCoords?.(viz.clientWidth/2,viz.clientHeight/2);
      focus={lat:clamp(hit?.lat??p.lat,-83,83),lng:wrapLng(hit?.lng??p.lng)};
      distance=clamp(p.altitude,min,max);
      saved={min:controls.minDistance,max:controls.maxDistance,rotate:controls.enableRotate,pan:controls.enablePan,damping:controls.enableDamping,zoom:controls.enableZoom,cursor:controls.zoomToCursor};
      controls.autoRotate=false;controls.enableRotate=false;controls.enablePan=false;controls.enableDamping=false;
      controls.enableZoom=true;controls.zoomToCursor=false;controls.minDistance=radius*min;controls.maxDistance=radius*max;
      mode(true);position();
    }
    function exit(recenter=true){
      if(!enabled)return;
      syncDistance();const p=focus,old=saved;mode(false);pointers.clear();drag=null;
      controls.minDistance=old.min;controls.maxDistance=old.max;controls.enableRotate=old.rotate;controls.enablePan=old.pan;
      controls.enableDamping=old.damping;controls.enableZoom=old.zoom;controls.zoomToCursor=old.cursor;
      controls.target.set(0,0,0);
      if(recenter&&p)camera.position.copy(vec(p.lat,p.lng,Math.max(root.ATLAS_MIN_ALTITUDE,distance)));
      controls.update();focus=null;saved=null;
    }
    function zoom(factor){if(!enabled)return false;syncDistance();distance=clamp(distance*factor,min,max);position();return true;}
    const accepts=e=>enabled&&!e.target.closest?.('.globe-photo-pin,.atlas-globe-tools,.atlas-imagery-credit,.filter-drawer,.popover,.wip-footer');
    function down(e){
      if(!accepts(e))return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size===1){syncDistance();drag={id:e.pointerId,x:e.clientX,y:e.clientY};}
      else drag=null;
    }
    function move(e){
      if(!enabled||!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(pointers.size!==1||!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
      if(Math.abs(dx)+Math.abs(dy)<.1)return;
      syncDistance();
      const radiansPerPx=2*distance*Math.tan((camera.fov||45)*RAD/2)/Math.max(1,viz.clientHeight);
      focus.lat=clamp(focus.lat+dy*radiansPerPx/RAD/Math.cos(tilt),-83,83);
      focus.lng=wrapLng(focus.lng-dx*radiansPerPx/RAD/Math.max(.12,Math.cos(focus.lat*RAD)));
      position();
    }
    function up(e){pointers.delete(e.pointerId);if(pointers.size===1){const [id,p]=pointers.entries().next().value;drag={id,x:p.x,y:p.y};}else drag=null;}
    function clear(){pointers.clear();drag=null;}
    viz.addEventListener('pointerdown',down,true);window.addEventListener('pointermove',move,true);
    window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',up,true);window.addEventListener('blur',clear);
    return {toggle(){if(enabled)exit();else enter();},exit,zoom,get active(){return enabled;},dispose(){exit();disposed=true;viz.removeEventListener('pointerdown',down,true);window.removeEventListener('pointermove',move,true);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',up,true);window.removeEventListener('blur',clear);delete viz.dataset.terrainTilt;}};
  };
})(window);
