/* Geographic zoom and Natural Earth city labels. All coordinates are
   cartographic points from the source dataset, never synthetic locations. */
(function(){
  const RAD=Math.PI/180,CELL=10;
  window.ATLAS_MIN_ALTITUDE=.065;
  window.ATLAS_MAX_ALTITUDE=3.5;
  window.atlasClampAltitude=value=>Math.max(window.ATLAS_MIN_ALTITUDE,Math.min(window.ATLAS_MAX_ALTITUDE,value));
  window.atlasNextZoomAltitude=value=>window.atlasClampAltitude(value*.52);
  window.atlasCityZoomThresholds=[0,0,0,3.8,5.4,6.8,8.3,12];
  const wrap=lng=>((lng+180)%360+360)%360-180;
  const cmp=(a,b)=>a.minZoom-b.minZoom||b.capital-a.capital||b.population-a.population||a.id.localeCompare(b.id);
  window.buildAtlasCityIndex=rows=>{
    const buckets=new Map();
    for(const row of rows||[]){
      if(!Array.isArray(row)||row.length<7)continue;
      const [id,name,lat,lng,minZoom,capital,population]=row;
      if(typeof name!=='string'||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||!Number.isFinite(minZoom))continue;
      const y=Math.min(17,Math.max(0,Math.floor((lat+90)/CELL)));
      const x=Math.min(35,Math.max(0,Math.floor((wrap(lng)+180)/CELL)));
      const key=y*36+x;
      let bucket=buckets.get(key);
      if(!bucket){bucket={lat:-90+(y+.5)*CELL,lng:-180+(x+.5)*CELL,places:[]};buckets.set(key,bucket);}
      bucket.places.push({id:'city-'+id,name,lat,lng:wrap(lng),minZoom,capital:capital===1,population:population||0,kind:'city',size:1});
    }
    for(const bucket of buckets.values())bucket.places.sort(cmp);
    return Array.from(buckets.values());
  };
  const geoDot=(lat,lng,pov)=>Math.sin(lat*RAD)*Math.sin(pov.lat*RAD)+Math.cos(lat*RAD)*Math.cos(pov.lat*RAD)*Math.cos((lng-pov.lng)*RAD);
  window.atlasNearbyCities=(index,pov,tier)=>{
    if(!Array.isArray(index)||!pov||tier<3)return [];
    const zoom=window.atlasCityZoomThresholds[Math.min(7,tier)],horizon=Math.acos(1/(1+Math.max(.001,pov.altitude)));
    // Conservative bucket test includes all its corners, across the date
    // line and near the poles. Only camera-facing places are projected.
    const bucketThreshold=Math.cos(Math.min(Math.PI,horizon+CELL*RAD));
    const placeThreshold=Math.cos(horizon);
    const result=[];
    for(const bucket of index){
      if(geoDot(bucket.lat,bucket.lng,pov)<bucketThreshold)continue;
      for(const city of bucket.places){
        if(city.minZoom>zoom)break;
        if(geoDot(city.lat,city.lng,pov)>=placeThreshold-.004)result.push(city);
      }
    }
    return result.sort(cmp);
  };
})();
