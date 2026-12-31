window.MomentRevealOverlay = ({ title, snippet, fullLink, onClose, id, image, imageAlt, isComic, carouselDir, overlayRef, onOpenPost, gallery, dismissRef }) => {
  const [photoIdx, setPhotoIdx] = React.useState(0);
  const nativeRef = React.useRef(null);
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  const requestClose = () => nativeRef.current ? nativeRef.current.requestClose() : onCloseRef.current();
  React.useLayoutEffect(function () {
    nativeRef.current = window.wipNative?.attach(overlayRef.current, id, () => onCloseRef.current()) || null;
    if (dismissRef) dismissRef.current = requestClose;
    return () => { nativeRef.current?.dispose(); nativeRef.current = null; if (dismissRef) dismissRef.current = null; };
  }, [id]);
  React.useEffect(function () { setPhotoIdx(0); }, [id]);

  const photos = (!isComic && gallery && gallery.length)
    ? gallery
    : (image ? [{ src: image, alt: imageAlt || title, credit: '' }] : []);
  const current = photos.length ? (photos[Math.min(photoIdx, photos.length - 1)] || photos[0]) : null;
  const showStrip = !isComic && photos.length > 1;
  const hasPost = !!fullLink && fullLink !== '#';
  const moments = window.momentsInTime || [];
  const momentIndex = moments.findIndex(m => m.id === id);
  const icon = (path, size = 22) => React.createElement('svg', { width:size, height:size, viewBox:'0 0 24 24', fill:'none', stroke:'currentColor', strokeWidth:2, strokeLinecap:'round', strokeLinejoin:'round', 'aria-hidden':true }, React.createElement('path',{d:path}));

  const media = current && React.createElement(
    'div',
    { className: 'popover-image-container' + (showStrip ? ' popover-image-container--gallery' : '') },
    React.createElement('img', {
      src: window.imageUrl(current.src),
      decoding: 'async',
      alt: current.alt || imageAlt || title,
      className: 'popover-image-enhanced',
      'data-wip-original': photoIdx === 0 ? 'true' : 'false',
      loading: 'eager',
      onError: function (e) {
        if (photos.length > 1) {
          const next = (photoIdx + 1) % photos.length;
          if (next !== photoIdx) setPhotoIdx(next);
        }
      }
    }),
    showStrip && React.createElement(
      'div',
      { className: 'popover-filmstrip' },
      photos.slice(0, 5).map(function (photo, i) {
        return React.createElement(
          'button',
          {
            key: photo.src + i,
            type: 'button',
            className: 'popover-filmstrip-btn' + (i === photoIdx ? ' is-active' : ''),
            onClick: function (e) {
              e.stopPropagation();
              setPhotoIdx(i);
            },
            'aria-label': photo.alt || ('Photo ' + (i + 1))
          },
          React.createElement('img', {
            src: window.imageUrl(photo.src),
            loading: 'lazy',
            decoding: 'async',
            alt: '',
            onError: function (err) {
              var btn = err.target.closest('.popover-filmstrip-btn');
              if (btn) btn.style.display = 'none';
            }
          })
        );
      })
    ),
    showStrip && current.credit && React.createElement(
      'p',
      { className: 'popover-filmstrip-credit' },
      current.credit
    )
  );

  return React.createElement(
    'div',
    { className: 'popover-backdrop', onClick: e => { if(e.target===e.currentTarget&&!e.currentTarget.classList.contains('wip-native-moving')) requestClose(); } },
    React.createElement(
      'div',
      {
        className: 'popover popover-reveal' + (isComic ? ' popover-reveal--comic' : ''),
        role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'wip-moment-title',
        ref: overlayRef,
        onClick: function(e) { e.stopPropagation(); }
      },
      React.createElement(
        'div',
        { className:'wip-moment-toolbar' },
        React.createElement(
          'div', { className:'wip-moment-nav', role:'group', 'aria-label':'Browse stories' },
          React.createElement(
            'button',
            {
              className: 'popover-nav popover-nav--prev',
              type: 'button', 'aria-label': 'Previous story',
              disabled: momentIndex <= 0,
              onClick: function(e) { e.stopPropagation(); window.stepOpenCard(-1); }
            },
            icon('m15 18-6-6 6-6')
          ),
          React.createElement(
            'button',
            {
              className: 'popover-nav popover-nav--next',
              type: 'button', 'aria-label': 'Next story',
              disabled: momentIndex < 0 || momentIndex >= moments.length-1,
              onClick: function(e) { e.stopPropagation(); window.stepOpenCard(1); }
            },
            icon('m9 18 6-6-6-6')
          )
        ),
        React.createElement('span', {className:'wip-moment-toolbar-label','aria-hidden':true}, isComic ? 'Comic preview' : 'Story preview'),
        React.createElement(
          'button',
          { className: 'close-button', onClick: requestClose, type: 'button', 'aria-label': 'Close story' },
          icon('M18 6 6 18M6 6l12 12')
        )
      ),
      React.createElement('div', {className:'wip-native-edge','aria-hidden':true}),
      React.createElement(
        'div',
        { className: 'popover-viewport' },
        React.createElement(
          'div',
          {
            key: id,
            className: 'popover-content' + (carouselDir > 0 ? ' is-in-right' : carouselDir < 0 ? ' is-in-left' : '')
          },
          media,
          React.createElement('h2', { id:'wip-moment-title', className: 'popover-title-enhanced' }, title),
          snippet && React.createElement(
            'div',
            { className: 'popover-body-enhanced' },
            React.createElement('p', null, snippet)
          ),
          hasPost && React.createElement(
            'div',
            { className: 'popover-footer-enhanced wip-desktop-action' },
            React.createElement(
              'button',
              {
                className: 'popover-link',
                type: 'button',
                onClick: function() { onOpenPost(id); }
              },
              isComic ? 'Read Comic' : 'View Full Post'
            )
          )
        )
      ),
      hasPost && React.createElement(
        'div',
        {className:'wip-moment-action-bar'},
        React.createElement(
          'button',
          {type:'button',className:'wip-moment-primary',onClick:()=>onOpenPost(id)},
          icon(isComic?'M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z':'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8ZM14 2v6h6M8 13h8M8 17h8',20),
          React.createElement('span',null,isComic?'Read comic':'Read full story'),
          icon('M5 12h14m-7-7 7 7-7 7',20)
        )
      )
    )
  );
};

window.formatClusterDate = (dateStr) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
};

window.resolveGlobeImage = (m) => {
  if (!m) return null;
  let src = m.isComic
    ? ((m.cover || ((m.fullLink && m.fullLink !== '#') ? m.fullLink.replace(/\/$/, '') + '/cover.webp' : '')).replace(/cover\.webp$/, 'cover-thumb.webp'))
    : m.image;
  if (!src) return null;
  if (src.indexOf('attachment://') === 0) src = src.replace('attachment://', '');
  if (src.indexOf('https://') === 0 || src.indexOf('http://') === 0) return src;
  return window.withBase ? window.withBase(src) : src;
};

// Natural Earth supplies cartographic label points, so island groups and
// countries with disconnected territory do not need approximate centroids.
window.ATLAS_CONTINENT_LABELS = [
  {id:'na',lat:55,lng:-109,name:'NORTH AMERICA'},
  {id:'sa',lat:-14,lng:-61,name:'SOUTH AMERICA'},
  {id:'eu',lat:54,lng:26,name:'EUROPE'},
  {id:'af',lat:6,lng:22,name:'AFRICA'},
  {id:'as',lat:53,lng:97,name:'ASIA'},
  {id:'au',lat:-25,lng:134,name:'AUSTRALIA'},
  {id:'an',lat:-78,lng:20,name:'ANTARCTICA'},
  {id:'atl',lat:27,lng:-40,name:'ATLANTIC'},
  {id:'pac',lat:10,lng:-151,name:'PACIFIC'},
  {id:'ind',lat:-23,lng:80,name:'INDIAN OCEAN'}
].map(label=>({...label,kind:'continent',size:1.55}));

window.atlasLabelTier = altitude => {
  if (altitude > 1.95) return 0;
  if (altitude > 1.25) return 1;
  if (altitude > 0.8) return 2;
  if (altitude > 0.52) return 3;
  if (altitude > 0.32) return 4;
  if (altitude > 0.18) return 5;
  if (altitude > 0.095) return 6;
  return 7;
};

window.atlasCountryLabelCandidates = (countries,tier) => {
  if (tier===0 || !countries.length) return window.ATLAS_CONTINENT_LABELS;
  const maxLabel=[0,2.7,3.5,4.7,7,7,7,7][tier];
  const size=[1.55,1.35,1.0,0.75,0.54,0.54,0.54,0.54][tier];
  return countries.filter(c=>c.minLabel<=maxLabel)
    .map(c=>({...c,size}));
};

// Only show country labels facing the camera and within the usable globe
// viewport. Reserve space for other labels; larger countries take priority.
window.selectAtlasCountryLabels = (candidates,pov,project,width,height,tier,reserved=[]) => {
  if(!pov||!Number.isFinite(pov.altitude)||width<=0||height<=0)return [];
  const rad=Math.PI/180,cameraLat=pov.lat*rad,horizon=1/(1+Math.max(.001,pov.altitude));
  const boxes=reserved.slice(),visible=[],cap=[8,14,20,26,32,36,40,44][tier]||44;
  const collides=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const fits=box=>box.left>=5&&box.right<=width-5&&box.top>=58&&box.bottom<=height-18&&!boxes.some(other=>collides(box,other));
  // Country names still orient the user at regional zooms, but cities take
  // priority at closer views. Keep a few country labels as context.
  let countryCount=0;
  for(const label of candidates){
    if(label.kind==='country'&&tier>=5&&countryCount>=3)continue;
    const lat=label.lat*rad;
    const dot=Math.sin(cameraLat)*Math.sin(lat)+Math.cos(cameraLat)*Math.cos(lat)*Math.cos((label.lng-pov.lng)*rad);
    if(dot<horizon-(tier>=5?.002:.0)+(tier>=5?0:.025))continue;
    let p;
    try{p=project(label.lat,label.lng,.0015);}catch(e){continue;}
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
    const city=label.kind==='city',fontPx=city?12:tier===0?13:12;
    const textWidth=Math.max(25,label.name.length*fontPx*.63);
    const positions=city?[
      {side:'right',box:{left:p.x-4,right:p.x+textWidth+13,top:p.y-9,bottom:p.y+9}},
      {side:'left',box:{left:p.x-textWidth-13,right:p.x+4,top:p.y-9,bottom:p.y+9}},
      {side:'below',box:{left:p.x-textWidth/2-4,right:p.x+textWidth/2+4,top:p.y-4,bottom:p.y+22}}
    ]:[{side:'center',box:{left:p.x-textWidth/2-5,right:p.x+textWidth/2+5,top:p.y-10,bottom:p.y+10}}];
    const fit=positions.find(pos=>fits(pos.box));
    if(!fit)continue;
    boxes.push(fit.box);
    visible.push({...label,x:p.x,y:p.y,side:fit.side});
    if(label.kind==='country')countryCount++;
    if(visible.length>=cap)break;
  }
  return visible;
};

// Count unique recorded calendar days, not photos or overlapping comic entries.
window.atlasStayDays = posts => {
  const dayMs = 86400000;
  const intervals = (posts || []).flatMap(post => {
    const duration = Number(post.stayDuration);
    const start = Math.floor(new Date(post.date).getTime() / dayMs);
    if (!Number.isFinite(start) || !Number.isFinite(duration) || duration <= 0) return [];
    return [[start, start + Math.max(1, Math.round(duration))]];
  }).sort((a,b) => a[0] - b[0]);
  let total = 0, start = null, end = null;
  for (const [a,b] of intervals) {
    if (start === null) { start = a; end = b; }
    else if (a <= end) end = Math.max(end,b);
    else { total += end-start; start = a; end = b; }
  }
  return total + (start === null ? 0 : end-start);
};
window.atlasCompactStay = days => {
  if (!days) return '';
  if (days < 30) return days + ' d';
  const unit = days >= 365 ? 365 : 30;
  const rounded = Math.round(days / unit * 10) / 10;
  return rounded + (unit === 365 ? ' yr' : ' mo');
};

window.atlasMomentCameraTarget = (post,pov) => {
  const loc=post?.location||post;
  if(!loc||loc.lat==null||loc.lng==null)return null;
  const lat=Number(loc.lat),lng=Number(loc.lng);
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90)return null;
  const rad=Math.PI/180,oldLat=(pov?.lat||0)*rad;
  const dot=Math.sin(oldLat)*Math.sin(lat*rad)+Math.cos(oldLat)*Math.cos(lat*rad)*Math.cos((lng-(pov?.lng||0))*rad);
  const distance=Math.acos(Math.max(-1,Math.min(1,dot)))/rad;
  const oldAltitude=Number.isFinite(pov?.altitude)?pov.altitude:.85;
  const altitude=Math.min(.85,Math.max(.065,oldAltitude,distance>30?.65:distance>8?.28:.065));
  return {lat:Math.max(-89.9,Math.min(89.9,lat)),lng:((lng+180)%360+360)%360-180,altitude};
};

// Country-aware photo pin hierarchy. Legacy location names are normalized here;

// new moments may supply an ISO alpha-2 location.countryCode directly.

window.ATLAS_PIN_COUNTRIES = {"BG":"Bulgaria","US":"United States","CO":"Colombia","LB":"Lebanon","GR":"Greece","ES":"Spain","AE":"United Arab Emirates","MX":"Mexico","BR":"Brazil","PH":"Philippines","TH":"Thailand","ID":"Indonesia","TR":"Turkey","JO":"Jordan","PT":"Portugal","SG":"Singapore","VN":"Vietnam"};

window.ATLAS_US_STATES = new Set("alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming|district of columbia|usa|us|u.s.|united states of america".split('|'));

window.atlasPinCountry = function atlasPinCountry(location) {
  const names=window.ATLAS_PIN_COUNTRIES;
  const name=String(location?.name||'').trim();
  const last=name.split(',').pop().trim().toLowerCase();
  let code=String(location?.countryCode||location?.country_code||'').toUpperCase();
  const explicit=String(location?.country||'').trim();
  if(!/^[A-Z]{2}$/.test(code)){
    const match=Object.keys(names).find(key=>[last,explicit.toLowerCase()].includes(names[key].toLowerCase()));
    code=match||(/^[a-z]{2}$/i.test(explicit)?explicit.toUpperCase():'');
  }
  if(!code){
    if(last==='bali'||last==='indonesia')code='ID';
    else if(last==='türkiye'||last==='turkiye')code='TR';
    else if(last==='uae')code='AE';
    else if(window.ATLAS_US_STATES.has(last)||name==='Miami International Airport')code='US';
  }
  if(!code)return null;
  let country=names[code]||explicit;
  if(!country||country.length===2){
    try{country=new Intl.DisplayNames(['en'],{type:'region'}).of(code);}catch(e){country=code;}
  }
  return {code,name:country,flag:Array.from(code,c=>String.fromCodePoint(127397+c.charCodeAt(0))).join('')};
};

window.atlasPinLocationLabel = function atlasPinLocationLabel(name) {
  const label=String(name||'').split(',')[0].trim();
  return ({'Davao':'Davao City','Siargao (General Luna)':'Siargao','Miami International Airport':'Miami'})[label]||label;
};

window.atlasPinTier = function atlasPinTier(altitude,previous) {
  // Use different enter/exit thresholds so pinch gestures cannot flicker
  // between country and city layers near the boundary.
  if(altitude>=(previous==='country'?0.76:0.96))return 'country';
  return 'city';
};

window.atlasPinDistance = function atlasPinDistance(a,b){
  const rad=Math.PI/180,dLat=(a.lat-b.lat)*rad,dLng=(a.lng-b.lng)*rad;
  const h=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2;
  return 12742*Math.asin(Math.min(1,Math.sqrt(Math.max(0,h))));
};

window.atlasPinCenter = function atlasPinCenter(locations) {
  const rad=Math.PI/180;
  let x=0,y=0,z=0;
  for(const loc of locations){
    const lat=Number(loc.lat)*rad,lng=Number(loc.lng)*rad;
    x+=Math.cos(lat)*Math.cos(lng);y+=Math.cos(lat)*Math.sin(lng);z+=Math.sin(lat);
  }
  if(Math.hypot(x,y,z)<1e-8)return {lat:Number(locations[0].lat),lng:Number(locations[0].lng)};
  return {lat:Math.atan2(z,Math.hypot(x,y))/rad,lng:Math.atan2(y,x)/rad};
};

window.atlasCountryCameraTarget = function atlasCountryCameraTarget(pin,aspect=1) {
  const spread=(pin.spreadKm||0)/6371;
  const fit=spread*(aspect<.8?5.5:3.3);
  // A single-city country still drills down to the city. Compact countries
  // zoom more deeply than continental countries.
  const altitude=pin.cityCount>1?Math.max(.035,Math.min(.67,fit)):.18;
  return {...pin.focus,altitude};
};

window.buildGlobePhotoPins = function buildGlobePhotoPins(posts,tier='city') {
  const groups=new Map();
  for(const post of posts||[]){
    const loc=post?.location;
    if(!loc||loc.lat==null||loc.lng==null||!Number.isFinite(Number(loc.lat))||!Number.isFinite(Number(loc.lng)))continue;
    const country=window.atlasPinCountry(loc);
    const city=window.atlasPinLocationLabel(loc.name);
    const coordinate=Number(loc.lat).toFixed(3)+','+Number(loc.lng).toFixed(3);
    const cityKey=(country?.code||String(loc.name||'').split(',').pop().trim().toLowerCase())+':'+(city?city.toLowerCase():coordinate);
    // Unknown countries remain separate city pins rather than merging into a
    // misleading country. The city tier never merges across national borders.
    const isCountry=tier==='country'&&!!country;
    const key=isCountry?'country:'+country.code:'city:'+cityKey;
    if(!groups.has(key))groups.set(key,{posts:[],country,city,isCountry,locations:new Map()});
    const group=groups.get(key);
    group.posts.push(post);
    if(!group.locations.has(cityKey))group.locations.set(cityKey,loc);
  }
  const pins=[];
  for(const [key,group] of groups){
    const sorted=group.posts.slice().sort((a,b)=>new Date(b.date)-new Date(a.date));
    const locations=Array.from(group.locations.values());
    const focus=window.atlasPinCenter(locations);
    // The pin tip remains attached to an actual visited place. Use the
    // nearest visited city to the country center as its stable anchor.
    const anchor=locations.slice().sort((a,b)=>window.atlasPinDistance(a,focus)-window.atlasPinDistance(b,focus))[0];
    let chosen=sorted[0],image=null;
    for(const candidate of sorted){
      const candidateImage=window.resolveGlobeImage(candidate);
      if(candidateImage){chosen=candidate;image=candidateImage;break;}
    }
    const label=group.isCountry?group.country.name:group.city;
    pins.push({
      key,lat:Number(anchor.lat),lng:Number(anchor.lng),id:chosen.id,image,
      title:chosen.title||chosen.timelineHighlight||'',
      anchorLocation:group.isCountry?label:anchor.name||label,
      locationLabel:label,locationName:group.isCountry?label:anchor.name||label,
      isCountry:group.isCountry,countryCode:group.country?.code||'',
      flag:group.isCountry?group.country.flag:'',
      cityCount:locations.length,focus,
      spreadKm:Math.max(...locations.map(loc=>window.atlasPinDistance(loc,focus))),
      count:sorted.length,stayDays:window.atlasStayDays(sorted),ids:sorted.map(p=>p.id),
      moments:sorted.map(p=>({id:p.id,image:window.resolveGlobeImage(p),title:p.title||p.timelineHighlight||'',date:p.date})).filter(m=>!!m.image)
    });
  }
  return pins;
};

window.atlasPhotoPinSize = function atlasPhotoPinSize(pin,mobile,altitude){
  return pin.isCountry?(altitude>1.95?(mobile?64:62):(mobile?74:72)):
    altitude>.3?(mobile?61:56):(mobile?72:66);
};

window.atlasLayoutPhotoPins = function atlasLayoutPhotoPins(items,width,height,obstacles=[]){
  const occupied=obstacles.slice(),results=[];
  const overlapArea=(a,b)=>Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top));
  const ordered=items.slice().sort((a,b)=>Number(!!b.selected)-Number(!!a.selected)||b.count-a.count||String(a.key).localeCompare(String(b.key)));
  // Keep markers close to their actual projected location. In dense regions,
  // smaller faces are preferable to moving a country across the map.
  for(const item of ordered){
    const {x,y,size,label}=item;
    const minSize=Math.min(size,item.isCountry?42:40);
    const sizes=[...new Set([size,Math.max(minSize,Math.round(size*.83)),minSize])];
    const maxShift=Math.min(28,Math.round(size*.42));
    const step=Math.max(6,Math.floor(maxShift/2));
    const offsets=[{dx:0,dy:0}];
    for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      if(!dx&&!dy)continue;
      const ox=dx*step,oy=dy*step;
      if(Math.hypot(ox,oy)<=maxShift)offsets.push({dx:ox,dy:oy});
    }
    offsets.sort((a,b)=>Math.hypot(a.dx,a.dy)-Math.hypot(b.dx,b.dy)||a.dy-b.dy||a.dx-b.dx);
    let best=null;
    for(const faceSize of sizes){
      const compact=faceSize<50;
      // Budget for the small rim badges, short tail and centered name.
      const half=Math.max(faceSize/2+5,Math.min(77,(label||'').length*(compact?2.85:3.15)+5));
      const head=faceSize+17,bottom=compact?16:20;
      for(const {dx,dy} of offsets){
        const box={left:x+dx-half,right:x+dx+half,top:y+dy-head,bottom:y+dy+bottom};
        const outside=Math.max(0,5-box.left)+Math.max(0,box.right-width+5)+Math.max(0,58-box.top)+Math.max(0,box.bottom-height+5);
        const overlap=occupied.reduce((sum,other)=>sum+overlapArea(box,other),0);
        const score=outside*1000+overlap*5+Math.hypot(dx,dy)*2+(size-faceSize)*(item.selected?4:2.5);
        if(!best||score<best.score)best={key:item.key,dx,dy,size:faceSize,box,score};
        if(!score)break;
      }
      if(best?.score===0)break;
    }
    if(best){occupied.push(best.box);results.push(best);}
  }
  return results;
};

window.createGlobePhotoPin = (d) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'globe-photo-pin' + (d.isCountry ? ' is-country' : '') + (d.selected ? ' is-selected' : '');
  d.element=el;
  el.dataset.id = d.id || '';
  el.dataset.ids = (d.ids || []).join(',');
  const stay = window.atlasCompactStay(d.stayDays);
  const exactStay = d.stayDays ? d.stayDays + (d.stayDays === 1 ? ' recorded day' : ' recorded days') : '';
  const description = [d.anchorLocation || d.locationName, exactStay, d.isCountry ? d.cityCount + (d.cityCount===1?' city':' cities') : '', d.count > 1 ? d.count + ' moments' : d.title, d.isCountry?'Zoom to cities':''].filter(Boolean);
  el.setAttribute('aria-label', description.join(', '));
  el.title = description.join(' · ');
  if (d.stayDays) {
    const strength = Math.min(1, Math.log1p(d.stayDays) / Math.log1p(365));
    el.style.setProperty('--atlas-stay-glow', (0.13 + strength * 0.36).toFixed(3));
    el.style.setProperty('--atlas-stay-ring', (1 + strength * 1.8).toFixed(2) + 'px');
  }
  // CSS2DRenderer already centers the outer element at the projected
  // geographic coordinate. A zero-size outer anchor makes the tail tip
  // (not the photo center) the geographic reference. The face is the hit area.
  const face = document.createElement('span');
  face.className = 'globe-photo-pin-face';
  const inner = document.createElement('span');
  inner.className = 'globe-photo-pin-inner';
  const fallback = () => {
    inner.classList.add('atlas-pin-no-image');
    inner.textContent = (d.locationLabel || '•').slice(0,2).toUpperCase();
  };
  if (d.image) {
    const img = document.createElement('img');
    img.decoding = 'async';img.src = window.imageUrl(d.image);
    img.alt = '';img.draggable = false;
    img.addEventListener('error',fallback,{once:true});inner.appendChild(img);
  } else fallback();
  face.appendChild(inner);
  if(d.flag){
    const flag=document.createElement('span');
    flag.className='atlas-pin-flag';
    flag.textContent=d.flag;flag.setAttribute('aria-hidden','true');
    face.appendChild(flag);
  }
  const tail = document.createElement('span');
  tail.className = 'atlas-pin-tail';
  tail.setAttribute('aria-hidden','true');
  face.appendChild(tail);
  if (d.locationLabel) {
    const label = document.createElement('span');
    label.className = 'atlas-pin-location';label.textContent = d.locationLabel;
    label.setAttribute('aria-hidden','true');face.appendChild(label);
  }
  if (stay) {
    const badge = document.createElement('span');
    badge.className = 'atlas-pin-duration';
    const [value,unit]=stay.split(' ');
    const amount=document.createElement('span');
    amount.className='atlas-pin-duration-value';amount.textContent=value;
    badge.appendChild(amount);
    if(unit){
      const suffix=document.createElement('span');
      suffix.className='atlas-pin-duration-unit';suffix.textContent=unit;
      badge.appendChild(suffix);
    }
    badge.setAttribute('aria-hidden','true');
    face.appendChild(badge);
  }
  if (d.count > 1) {
    const count = document.createElement('span');
    count.className = 'globe-photo-pin-count';
    count.textContent = '×' + d.count;
    count.setAttribute('aria-hidden','true');
    face.appendChild(count);
  }
  el.appendChild(face);
  el.addEventListener('pointerdown', function(e) { e.stopPropagation(); });
  el.addEventListener('mouseenter', function(e) {
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return;
    if (window.showGlobePinGallery) window.showGlobePinGallery(d, e.clientX, e.clientY);
  });
  el.addEventListener('mousemove', function(e) {
    if (window.moveGlobePinGallery) window.moveGlobePinGallery(e.clientX, e.clientY);
  });
  el.addEventListener('mouseleave', function() {
    if (window.hideGlobePinGallery) window.hideGlobePinGallery();
  });
  el.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    if (window.handleGlobePhotoClick) window.handleGlobePhotoClick(d);
  });
  return el;
};

window.GlobePinGallery = ({ moments, x, y, locationName, onSelect, onEnter, onLeave }) => {
  if (!moments || !moments.length) return null;
  const left = Math.max(12, Math.min(x + 16, window.innerWidth - 28));
  const top = Math.max(12, Math.min(y, window.innerHeight - 28));
  return React.createElement(
    'div',
    {
      className: 'globe-pin-gallery',
      style: { left: left + 'px', top: top + 'px' },
      onMouseEnter: onEnter,
      onMouseLeave: onLeave
    },
    locationName ? React.createElement('div', { className: 'globe-pin-gallery-label' }, locationName) : null,
    React.createElement(
      'div',
      { className: 'globe-pin-gallery-row' },
      moments.map(function(m) {
        return React.createElement(
          'button',
          {
            key: m.id,
            type: 'button',
            className: 'globe-pin-gallery-item',
            title: m.title,
            onClick: function(e) {
              e.preventDefault();
              e.stopPropagation();
              onSelect(m);
            }
          },
          React.createElement('img', { src: window.imageUrl(m.image), decoding: 'async', alt: m.title || '', draggable: false })
        );
      })
    )
  );
};

window.applyGlobePixelRatio = (globe, el) => {
  if (!globe || !el) return;
  const w = el.clientWidth;
  const h = el.clientHeight;
  if (w <= 0 || h <= 0) return;
  const renderer = typeof globe.renderer === 'function' ? globe.renderer() : globe.renderer;
  if (typeof globe.width === 'function' && typeof globe.height === 'function') {
    globe.width(w);
    globe.height(h);
  } else if (renderer && typeof renderer.setSize === 'function') {
    renderer.setSize(w, h);
  }
  if (renderer && typeof renderer.setPixelRatio === 'function') {
    const mobile=document.documentElement.classList.contains('touch-ui');
    const altitude=typeof globe.pointOfView==='function'?globe.pointOfView().altitude:Infinity;
    const ratio=window.atlasRenderRatio?window.atlasRenderRatio(w,h,window.devicePixelRatio,mobile,false,altitude,navigator.deviceMemory||4):Math.min(window.devicePixelRatio||1,2);
    if(!renderer.getPixelRatio||Math.abs(renderer.getPixelRatio()-ratio)>.01)renderer.setPixelRatio(ratio);
  }
  const camera = typeof globe.camera === 'function' ? globe.camera() : globe.camera;
  if (camera && typeof camera.updateProjectionMatrix === 'function') {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
};

window.HexClusterSheet = ({ moments, onClose, onSelect, sheetRef }) => {
  return React.createElement(
    'div',
    { className: 'hex-cluster-backdrop', onClick: onClose },
    React.createElement(
      'div',
      {
        className: 'hex-cluster-sheet',
        ref: sheetRef,
        role: 'dialog',
        'aria-label': 'Moments in this location',
        onClick: function(e) { e.stopPropagation(); }
      },
      React.createElement('div', { className: 'hex-cluster-handle', 'aria-hidden': 'true' }),
      React.createElement(
        'div',
        { className: 'hex-cluster-head' },
        React.createElement(
          'h2',
          { className: 'hex-cluster-title' },
          moments.length + ' moment' + (moments.length === 1 ? '' : 's')
        ),
        React.createElement(
          'button',
          { className: 'close-button', onClick: onClose, type: 'button', 'aria-label': 'Close' },
          '×'
        )
      ),
      React.createElement(
        'div',
        { className: 'hex-cluster-list' },
        moments.map(function(m) {
          return React.createElement(
            'button',
            {
              key: m.id,
              type: 'button',
              className: 'hex-cluster-row',
              onClick: function() { onSelect(m); }
            },
            m.image
              ? React.createElement('img', { src: window.imageUrl(m.image), decoding: 'async', alt: '', className: 'hex-cluster-thumb' })
              : React.createElement('div', { className: 'hex-cluster-thumb hex-cluster-thumb--empty' }),
            React.createElement(
              'div',
              { className: 'hex-cluster-row-body' },
              React.createElement('div', { className: 'hex-cluster-row-title' }, m.title),
              React.createElement(
                'div',
                { className: 'hex-cluster-row-meta' },
                [m.locationName, window.formatClusterDate(m.date)].filter(Boolean).join(' · ')
              )
            )
          );
        })
      )
    )
  );
};

window.GlobeComponent = ({ handleTimelineClick, selectedId, setSelectedId, selectedTag, setSelectedTag, selectedYear, setSelectedYear, setZoomCallback, onLatest }) => {
  if (typeof window.momentsInTime === 'undefined') {
    return React.createElement('div', null, 'Error: Data not loaded');
  }

  const TAG_ORDER = ["origins", "family", "tribe", "volleyball", "love", "body", "work", "building", "sovereignty", "comic", "nightlife", "travel"];
  const regularTags = ["All", ...[...new Set(window.momentsInTime.flatMap(post => post.tags))].sort((a, b) => {
    const ia = TAG_ORDER.indexOf(a);
    const ib = TAG_ORDER.indexOf(b);
    if (ia === -1 && ib === -1) return String(a).localeCompare(String(b));
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  })];
  const yearTags = ["All", ...new Set(window.momentsInTime.map(post => new Date(post.date).getUTCFullYear().toString()))].sort((a, b) => b - a);
  const [characters, setCharacters] = React.useState(window.characters || []);
  
  // Update characters when they become available (polling for async load)
  React.useEffect(() => {
    // Check immediately
    if (window.characters && window.characters.length > 0) {
      setCharacters(window.characters);
      return;
    }
    
    // Poll for characters.js to load (in case it loads after component renders)
    const checkCharacters = setInterval(() => {
      if (window.characters && window.characters.length > 0) {
        setCharacters(window.characters);
        clearInterval(checkCharacters);
      }
    }, 100);
    
    // Stop polling after 5 seconds
    setTimeout(() => {
      clearInterval(checkCharacters);
    }, 5000);
    
    return () => clearInterval(checkCharacters);
  }, []);
  
  // Function to open character comic book (via its moment id).
  // If characterId is provided and that character has a page in the comic, navigates to that slide.
  const handleOpenCharacterComic = (characterId) => {
    if (window.handleOpenBlogPost) {
      let initialSlide = null;
      if (characterId && window.characterComicBook?.pages) {
        const idx = window.characterComicBook.pages.findIndex(p => p.character === characterId);
        if (idx >= 0) {
          initialSlide = (window.characterComicBook.pageSlugs && window.characterComicBook.pageSlugs[idx])
            || (idx + 1);
        }
      }
      window.handleOpenBlogPost('characters-comic-book-2025-09-15', { initialSlide });
      setIsDrawerOpen(false);
    }
  };
  const [popoverContent, setPopoverContent] = React.useState(null);
  window.setPopoverContent = setPopoverContent;
  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [searchCursor, setSearchCursor] = React.useState(0);
  const searchInputRef = React.useRef(null);
  
    // Check for characters when drawer opens
    React.useEffect(() => {
      if (isDrawerOpen && window.characters && window.characters.length > 0) {
        setCharacters(window.characters);
      }
    }, [isDrawerOpen]);
    const [isBlogDrawerOpen, setIsBlogDrawerOpen] = React.useState(false);
    const [blogPostContent, setBlogPostContent] = React.useState(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState(null);
  const globeInstance = React.useRef(null);
  const popoverRef = React.useRef(null);
  const dismissPopoverRef = React.useRef(null);
  const drawerRef = React.useRef(null);
  const blogDrawerRef = React.useRef(null);
  const isZooming = React.useRef(false);
  const timelineFlightTimer = React.useRef(null);
  const touchStartX = React.useRef(null);
  const touchStartY = React.useRef(null);
  const selectedIdRef = React.useRef(selectedId);
  selectedIdRef.current = selectedId;
  const timelineBusyRef = React.useRef(false);
  const timelineOpenRef = React.useRef(false);
  const pinLodRef = React.useRef({ tier: null, posts: [], pins: [] });
  const atlasDetailRef=React.useRef(null);
  const terrainCameraRef=React.useRef(null);
  const [terrainTilt,setTerrainTilt]=React.useState(false);
  function pinAltitude(pin){
    const g=globeInstance.current;
    const altitude=g?.pointOfView().altitude??1;
    if(altitude>.78)return .0018;
    const surface=atlasDetailRef.current?.surfaceAltitude(pin.lat,pin.lng);
    return surface==null?.00018:surface+.000035;
  }
  function syncTerrainPins(){
    const g=globeInstance.current;if(!g)return;
    const pins=pinLodRef.current.pins;
    let changed=false;
    for(const pin of pins){
      const alt=pinAltitude(pin);
      if(!Number.isFinite(pin.terrainAltitude)||Math.abs(pin.terrainAltitude-alt)>.000002){pin.terrainAltitude=alt;changed=true;}
    }
    if(changed)g.htmlElementsData(pins.slice());
  }
  const atlasQualityRef=React.useRef(null);
  const atlasLabelsRef = React.useRef({ ready:false, countries:[], cityIndex:null, citiesRequested:false, tier:-1, candidates:[], lastUpdate:0, timer:null, overlay:null, nodes:[] });
  const hexClusterRef = React.useRef(null);
  const hexClusterSheetRef = React.useRef(null);
  const [hexCluster, setHexCluster] = React.useState(null);
  hexClusterRef.current = hexCluster;
  const [pinGallery, setPinGallery] = React.useState(null);
  const pinGalleryHideRef = React.useRef(null);

    // Keep drawer state accessible globally
    React.useEffect(() => {
      window.isBlogDrawerOpen = isBlogDrawerOpen;
      return () => {
        delete window.isBlogDrawerOpen;
      };
    }, [isBlogDrawerOpen]);

    // Provide a global helper to close any open drawer/comic content
    React.useEffect(() => {
      window.closeContentDrawer = () => {
        setIsBlogDrawerOpen(false);
        setBlogPostContent(null);
        if (typeof document !== 'undefined' && document.body) {
          document.body.classList.remove('blog-drawer-open');
          document.body.classList.remove('comic-is-open');
        }
      };

      return () => {
        delete window.closeContentDrawer;
      };
    }, []);

  // Expose state setters and refs to window for BlogPostDrawer
  window.setBlogPostContent = setBlogPostContent;
  window.isLoading = isLoading;
  window.error = error;
  window.blogDrawerRef = blogDrawerRef;

  // Function to determine if a post is an interactive episode
  const isInteractiveEpisode = (postId, title) => {
    const post = window.momentsInTime.find(p => p.id === postId);
    return post && post.isInteractive === true;
  };

  // Function to determine if a post is a comic episode
  const isComicEpisode = (postId, title) => {
    const post = window.momentsInTime.find(p => p.id === postId);
    return post && post.isComic === true;
  };

  // Update body class when blog drawer is open/closed to hide footer on mobile
  // Only hide timeline for non-comic blog posts (comic episodes use comic-is-open class)
  React.useEffect(() => {
    // Don't add blog-drawer-open for comic episodes - they use comic-is-open class instead
    const isComic = blogPostContent && isComicEpisode(blogPostContent.postId || '', blogPostContent.title);
    
    if (isBlogDrawerOpen && !isComic) {
      document.body.classList.add('blog-drawer-open');
    } else {
      document.body.classList.remove('blog-drawer-open');
    }
    return () => {
      document.body.classList.remove('blog-drawer-open');
    };
  }, [isBlogDrawerOpen, blogPostContent]);

  // Color interpolator for ripple rings (orange theme with fade)
  const ringColorInterpolator = t => `rgba(255, 165, 0, ${Math.sqrt(1 - t)})`;

  const waitForZoom = (duration) => new Promise(resolve => setTimeout(resolve, duration));

  React.useEffect(() => {
    const handleClickOutside = (event) => {
      // Prevent dismissing popover when interacting with the globe
      if (event.target.closest('#globeViz')) {
        return;
      }
      if (popoverRef.current && !popoverRef.current.contains(event.target) && !event.target.closest('.overlay,.popover-backdrop')) {
        if (dismissPopoverRef.current) dismissPopoverRef.current();
        else setPopoverContent(null);
        setSelectedId(null);
      }
      if (!event.target.closest('.filter-topbar')) {
        setSearchOpen(false);
        setSearchQuery('');
      }
      if (isDrawerOpen && drawerRef.current && !drawerRef.current.querySelector('.filter-drawer-inner')?.contains(event.target) && !event.target.closest('.filter-toggle') && !event.target.closest('.filter-active-chips')) {
        setIsDrawerOpen(false);
      }
      if (isBlogDrawerOpen && blogDrawerRef.current && !blogDrawerRef.current.contains(event.target) && !event.target.closest('.blog-post-drawer') && !event.target.closest('.comic-episode-overlay')) {
        setIsBlogDrawerOpen(false);
      }
    };

    // OrbitControls handles map dragging and pinch zoom. A separate
    // stationary-tap recognizer supports repeated, focal double taps.
    let tap=null,lastTap=null;
    const mapTarget=target=>target&&typeof target.closest==='function'&&target.closest('#globeViz')&&!target.closest('.globe-photo-pin,.overlay,.popover,.filter-drawer,.blog-post-drawer,.comic-episode-overlay,.hex-cluster-backdrop,.hex-cluster-sheet,.wip-footer,.atlas-globe-tools,.filter-topbar');
    const handleTouchStart=event=>{
      if(event.touches.length!==1||!mapTarget(event.target)){
        tap=null;lastTap=null;touchStartX.current=null;touchStartY.current=null;return;
      }
      const t=event.touches[0];
      tap={id:t.identifier,x:t.clientX,y:t.clientY,time:Date.now()};
      touchStartX.current=t.clientX;touchStartY.current=t.clientY;
    };
    const handleTouchMove=event=>{
      if(!tap)return;
      const t=event.touches.length===1?Array.from(event.touches).find(t=>t.identifier===tap.id):null;
      if(!t||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>10){tap=null;lastTap=null;}
    };
    const handleTouchEnd=event=>{
      const t=tap&&Array.from(event.changedTouches||[]).find(t=>t.identifier===tap.id);
      if(t&&event.touches.length===0&&Date.now()-tap.time<300&&Math.hypot(t.clientX-tap.x,t.clientY-tap.y)<=10){
        const now=Date.now(),previous=lastTap;
        if(previous&&now-previous.time<310&&Math.hypot(t.clientX-previous.x,t.clientY-previous.y)<38){
          const g=globeInstance.current,viz=document.getElementById('globeViz');
          lastTap=null;
          if(g&&viz){
            if(terrainCameraRef.current?.active){terrainCameraRef.current.zoom(.65);return;}
            const pov=g.pointOfView(),rect=viz.getBoundingClientRect();
            const hit=typeof g.toGlobeCoords==='function'?g.toGlobeCoords(t.clientX-rect.left,t.clientY-rect.top):null;
            const altitude=window.atlasNextZoomAltitude(pov.altitude);
            if(altitude<pov.altitude-.0001){
              if(event.cancelable)event.preventDefault();
              if(g.controls())g.controls().autoRotate=false;
              g.pointOfView({lat:hit?.lat??pov.lat,lng:hit?.lng??pov.lng,altitude},450);
            }
          }
        }else lastTap={x:t.clientX,y:t.clientY,time:now};
      }else if(tap)lastTap=null;
      tap=null;touchStartX.current=null;touchStartY.current=null;
    };
    const handleTouchCancel=()=>{tap=null;lastTap=null;touchStartX.current=null;touchStartY.current=null;};
    document.addEventListener('mousedown', handleClickOutside);
    const globeContainer = document.getElementById('globeViz');
    globeContainer?.addEventListener('touchstart', handleTouchStart, { passive: true });
    globeContainer?.addEventListener('touchmove', handleTouchMove, { passive: true });
    globeContainer?.addEventListener('touchend', handleTouchEnd, { passive: false });
    globeContainer?.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    // Temporarily disable double-click to prevent errors
    // if (globeContainer) {
    //   globeContainer.addEventListener('dblclick', handleDoubleZoom, { passive: false });
    // }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      globeContainer?.removeEventListener('touchstart', handleTouchStart);
      globeContainer?.removeEventListener('touchmove', handleTouchMove);
      globeContainer?.removeEventListener('touchend', handleTouchEnd);
      globeContainer?.removeEventListener('touchcancel', handleTouchCancel);
      // Temporarily disabled double-click
      // if (globeContainer) {
      //   globeContainer.removeEventListener('dblclick', handleDoubleZoom);
      // }
    };
  }, [popoverContent, setSelectedId, isDrawerOpen, isBlogDrawerOpen]);

  React.useEffect(() => {
    if (!popoverContent && !hexCluster) return;
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      if (hexCluster) {
        hexClusterRef.current = null;
        setHexCluster(null);
        return;
      }
      if (dismissPopoverRef.current) dismissPopoverRef.current();
      else { setPopoverContent(null); setSelectedId(null); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [popoverContent, hexCluster, setSelectedId]);

  React.useEffect(() => {
    setZoomCallback(() => (post) => {
      const globe=globeInstance.current;
      if(!globe||!post)return;
      const full=(window.momentsInTime||[]).find(m=>m.id===post.id)||post;
      if(timelineFlightTimer.current!==null)clearTimeout(timelineFlightTimer.current);
      if(full.id)selectedIdRef.current=full.id;
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const fly=()=>{
        timelineFlightTimer.current=null;
        terrainCameraRef.current?.exit();
        const target=window.atlasMomentCameraTarget(full,globe.pointOfView());
        if(!target){isZooming.current=false;return;}
        isZooming.current=true;
        try{
          window.atlasResumeTimelineGlobe?.();
          if(typeof globe.resumeAnimation==='function')globe.resumeAnimation();
          const controls=globe.controls();
          controls.autoRotate=false;
          const duration=reduced?0:850;
          globe.pointOfView(target,duration);
          timelineFlightTimer.current=setTimeout(()=>{
            timelineFlightTimer.current=null;isZooming.current=false;
            window.atlasPauseTimelineGlobe?.();
          },duration+60);
        }catch(error){isZooming.current=false;}
      };
      // Do not compete with the 410ms shared-cover transition for GPU time.
      // The globe still flies to the selected moment underneath the reader.
      if(!reduced&&window.wipNative?.keepTimeline(full.id))timelineFlightTimer.current=setTimeout(fly,440);
      else fly();
    });
    return ()=>{if(timelineFlightTimer.current!==null)clearTimeout(timelineFlightTimer.current);};
  }, [setZoomCallback]);

  const refreshAtlasLabels = (force=false) => {
    const g=globeInstance.current,state=atlasLabelsRef.current;
    if(!g||!state.ready||!state.overlay||typeof g.getScreenCoords!=='function')return;
    const viz=state.overlay.parentElement;
    if(!viz||!viz.clientWidth||!viz.clientHeight)return;
    const pov=g.pointOfView();
    if(!pov||!Number.isFinite(pov.altitude))return;
    const tier=window.atlasLabelTier(pov.altitude),now=performance.now();
    if(!force&&tier===state.tier&&now-state.lastUpdate<42){
      if(state.timer===null)state.timer=setTimeout(()=>{state.timer=null;refreshAtlasLabels(true);},48);
      return;
    }
    if(state.timer!==null){clearTimeout(state.timer);state.timer=null;}
    state.lastUpdate=now;
    if(tier!==state.tier){state.tier=tier;state.candidates=window.atlasCountryLabelCandidates(state.countries,tier);}
    if(tier>=3&&!state.citiesRequested&&window.buildAtlasCityIndex){
      state.citiesRequested=true;
      const url=window.withBase?window.withBase('/assets/atlas-cities-v1.json'):'/assets/atlas-cities-v1.json';
      fetch(url).then(response=>{
        if(!response.ok)throw new Error('HTTP '+response.status);
        return response.json();
      }).then(data=>{
        if(!state.ready||globeInstance.current!==g||!Array.isArray(data.cities))return;
        state.cityIndex=window.buildAtlasCityIndex(data.cities);
        refreshAtlasLabels(true);
      }).catch(error=>{
        if(state.ready)console.warn('Atlas cities unavailable; retaining country labels:',error);
      });
    }
    const cityCandidates=tier>=3&&state.cityIndex?window.atlasNearbyCities(state.cityIndex,pov,tier):[];
    const candidates=tier>=5?[...cityCandidates,...state.candidates]:[...state.candidates,...cityCandidates];
    const project=(lat,lng,alt)=>g.getScreenCoords(lat,lng,pov.altitude<=.78?(atlasDetailRef.current?.surfaceAltitude(lat,lng)??Math.min(alt,.00018))+.000035:alt);
    const mobile=document.documentElement.classList.contains('touch-ui');
    const horizon=1/(1+Math.max(.01,pov.altitude));
    const reserved=mobile?[{left:viz.clientWidth-62,right:viz.clientWidth,top:60,bottom:268}]:[];
    const footer = document.querySelector('.wip-footer');
    if (footer) {
      const handle=footer.querySelector('.atlas-sheet-handle');
      const visibleTop=mobile&&handle?handle.getBoundingClientRect().top:footer.getBoundingClientRect().top;
      const top = visibleTop - viz.getBoundingClientRect().top;
      if (top > 0 && top < viz.clientHeight) reserved.push({left:0,right:viz.clientWidth,top,bottom:viz.clientHeight});
    }
    // Layout visible avatars in screen space without changing their geographic
    // coordinates. This also reserves their actual enlarged footprint for labels.
    const vizRect=viz.getBoundingClientRect();
    const tools=document.querySelector('.atlas-globe-tools');
    if(tools){
      const r=tools.getBoundingClientRect();
      if(r.width&&r.height)reserved.push({left:r.left-vizRect.left-5,right:r.right-vizRect.left+5,top:r.top-vizRect.top-5,bottom:r.bottom-vizRect.top+5});
    }
    const visiblePins=[];
    const resetPin=pin=>{
      const el=pin.element;if(!el)return;
      if(el.dataset.layoutOffset===undefined)return;
      delete el.dataset.layoutOffset;
      el.classList.remove('is-compact');
      el.style.removeProperty('--atlas-pin-offset-x');el.style.removeProperty('--atlas-pin-offset-y');
      el.style.removeProperty('--atlas-pin-size');
    };
    for(const pin of pinLodRef.current.pins){
      if(window.atlasGeoDot&&window.atlasGeoDot(pin.lat,pin.lng,pov)<horizon-.015){resetPin(pin);continue;}
      const p=g.getScreenCoords(pin.lat,pin.lng,pin.terrainAltitude??pinAltitude(pin));
      if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>viz.clientWidth||p.y<0||p.y>viz.clientHeight){resetPin(pin);continue;}
      const size=window.atlasPhotoPinSize(pin,mobile,pov.altitude);
      visiblePins.push({key:pin.key,x:p.x,y:p.y,size,label:pin.locationLabel,count:pin.count,isCountry:pin.isCountry,selected:!!selectedIdRef.current&&pin.ids.includes(selectedIdRef.current)});
    }
    const layout=window.atlasLayoutPhotoPins(visiblePins,viz.clientWidth,viz.clientHeight,reserved);
    const pinsByKey=new Map(pinLodRef.current.pins.map(pin=>[pin.key,pin]));
    for(const item of layout){
      reserved.push(item.box);
      const el=pinsByKey.get(item.key)?.element;if(!el)continue;
      const dx=Math.round(item.dx),dy=Math.round(item.dy);
      const key=dx+','+dy+','+item.size;
      if(el.dataset.layoutOffset===key)continue;
      el.dataset.layoutOffset=key;
      el.style.setProperty('--atlas-pin-offset-x',dx+'px');el.style.setProperty('--atlas-pin-offset-y',dy+'px');
      el.style.setProperty('--atlas-pin-size',item.size+'px');
      el.classList.toggle('is-compact',item.size<50);
    }
    const selected=window.selectAtlasCountryLabels(candidates,pov,project,viz.clientWidth,viz.clientHeight,tier,reserved);
    for(let i=0;i<state.nodes.length;i++){
      const node=state.nodes[i],label=selected[i];
      if(!label){if(!node.hidden)node.hidden=true;continue;}
      if(node.textContent!==label.name)node.textContent=label.name;
      if(node.dataset.kind!==label.kind)node.dataset.kind=label.kind;
      if(node.dataset.side!==label.side)node.dataset.side=label.side;
      const anchor=label.side==='right'?'translate(0,-50%)':label.side==='left'?'translate(-100%,-50%)':label.side==='below'?'translate(-50%,0)':'translate(-50%,-50%)';
      node.style.transform='translate3d('+Math.round(label.x)+'px,'+Math.round(label.y)+'px,0) '+anchor;
      if(node.hidden)node.hidden=false;
    }
  };

  const onZoomHandler = () => {
    if (!globeInstance.current) return;

    const altitude = globeInstance.current.pointOfView().altitude;
    const previousTier = pinLodRef.current.tier;
    const tier = window.atlasPinTier(altitude,previousTier);
    const viz = document.getElementById('globeViz');
    if(viz){
      const sizeTier=altitude>1.95?'world':altitude>.3?'regional':'close';
      if(viz.dataset.pinSizeTier!==sizeTier)viz.dataset.pinSizeTier=sizeTier;
    }
    if(tier!==previousTier){
      pinLodRef.current.tier=tier;
      const pins=window.buildGlobePhotoPins(pinLodRef.current.posts,tier);
      pins.forEach(pin=>{pin.selected=!!selectedIdRef.current&&pin.ids.includes(selectedIdRef.current);pin.terrainAltitude=pinAltitude(pin);});
      pinLodRef.current.pins=pins;
      globeInstance.current.htmlElementsData(pins);
      setPinGallery(null);
    }
    const canRotate = altitude > 2.0 && !timelineBusyRef.current && !timelineOpenRef.current && !isZooming.current && !selectedIdRef.current && !hexClusterRef.current;
    const controls=globeInstance.current.controls();
    if(controls.autoRotate!==canRotate)controls.autoRotate=canRotate;
    if(atlasDetailRef.current)atlasDetailRef.current.schedule(globeInstance.current.pointOfView());
    syncTerrainPins();
    if(atlasQualityRef.current)atlasQualityRef.current.onZoom(altitude);
    refreshAtlasLabels();
  };

  React.useEffect(() => {
    try {
      globeInstance.current = Globe({
        rendererConfig: { antialias: true, alpha: true, powerPreference: 'high-performance' }
      })
        .globeImageUrl('https://cdn.jsdelivr.net/npm/three-globe/example/img/earth-night.jpg')
        .backgroundColor('rgba(0,0,0,0)')
        .pointOfView({ lat: 0, lng: 0, altitude: document.documentElement.classList.contains('touch-ui') ? 2.8 : 2.2 }, 0)
        .htmlElementsData([])
        .htmlLat('lat')
        .htmlLng('lng')
        .htmlAltitude(pin=>pin.terrainAltitude??.0018)
        .htmlTransitionDuration(0)
        .htmlElement(window.createGlobePhotoPin)
        .ringsData([])
        .ringColor(() => ringColorInterpolator)
        .ringMaxRadius(4)
        .ringPropagationSpeed(1)
        .ringRepeatPeriod(2000)
        .onZoom(onZoomHandler)
        (document.getElementById('globeViz'));

      // Expose globe instance to window
      window.globeInstance = globeInstance.current;

      const atlasGlobe = globeInstance.current;
      // The authored texture already contains lighting. Use an unlit
      // material so the renderer cannot double-light it or clip highlights.
      // Keep the original night Earth visible if the local asset fails.
      const atlasTextureUrl = window.withBase ? window.withBase('/assets/atlas-earth-v9.webp') : '/assets/atlas-earth-v9.webp';
      let atlasSurface = null;
      let atlasDisposed = false;
      let qualityTimer=null,qualityControls=null,qualityMoving=false,qualityNear=null;
      const viz=document.getElementById('globeViz');
      let timelinePaused=false;
      const resumeTimelineGlobe=()=>{
        if(timelinePaused){
          timelinePaused=false;
          atlasDetailRef.current?.setSuspended?.(false);
          atlasGlobe.resumeAnimation?.();
        }
      };
      const pauseTimelineGlobe=()=>{
        if(!document.documentElement.classList.contains('touch-ui')||(!timelineOpenRef.current&&!timelineBusyRef.current))return;
        atlasGlobe.controls().autoRotate=false;
        if(!timelinePaused&&!qualityMoving&&!isZooming.current&&window.__wipGlobeReady&&typeof atlasGlobe.pauseAnimation==='function'){
          atlasGlobe.pauseAnimation();timelinePaused=true;
          atlasDetailRef.current?.setSuspended?.(true);
        }
      };
      const onTimelineMotionStart=()=>{
        timelineBusyRef.current=true;
        pauseTimelineGlobe();
      };
      const onTimelineMotionEnd=()=>{
        timelineBusyRef.current=false;
        if(timelineOpenRef.current)pauseTimelineGlobe();
        else {resumeTimelineGlobe();onZoomHandler();}
      };
      const onTimelineExpanded=event=>{
        timelineOpenRef.current=!!event.detail;
        if(timelineOpenRef.current)pauseTimelineGlobe();
        else if(!timelineBusyRef.current){resumeTimelineGlobe();onZoomHandler();}
      };
      // Allow two frames for the first ready Earth texture before freezing
      // an initially expanded timeline; the map remains live when collapsed.
      let readyPauseFrame=null;
      const onReadyForTimeline=()=>{
        if(readyPauseFrame!==null)cancelAnimationFrame(readyPauseFrame);
        readyPauseFrame=requestAnimationFrame(()=>{
          readyPauseFrame=requestAnimationFrame(()=>{readyPauseFrame=null;pauseTimelineGlobe();});
        });
      };
      window.addEventListener('wip-globe-ready',onReadyForTimeline);
      const onMapInput=event=>{
        if(event.target?.closest?.('#globeViz,.atlas-globe-tools'))resumeTimelineGlobe();
      };
      window.addEventListener('wip-timeline-motion-start',onTimelineMotionStart);
      window.addEventListener('wip-timeline-motion-end',onTimelineMotionEnd);
      window.addEventListener('wip-timeline-expanded',onTimelineExpanded);
      document.addEventListener('pointerdown',onMapInput,true);
      document.addEventListener('wheel',onMapInput,{capture:true,passive:true});
      timelineOpenRef.current=!!document.querySelector('.wip-footer.is-expanded');
      // A selected timeline moment must be allowed to fly even if momentum
      // scrolling has temporarily suspended the globe's render loop.
      window.atlasResumeTimelineGlobe=resumeTimelineGlobe;
      window.atlasPauseTimelineGlobe=pauseTimelineGlobe;
      if(window.__wipGlobeReady)onReadyForTimeline();
      const updateQuality=moving=>{
        if(atlasDisposed||!viz||!window.atlasRenderRatio)return;
        const renderer=atlasGlobe.renderer();
        const mobile=document.documentElement.classList.contains('touch-ui');
        if(!mobile||!renderer?.setPixelRatio)return;
        const altitude=atlasGlobe.pointOfView().altitude;
        qualityNear=altitude<=1.58;
        const ratio=window.atlasRenderRatio(viz.clientWidth,viz.clientHeight,window.devicePixelRatio,mobile,moving,altitude,navigator.deviceMemory||4);
        if(!renderer.getPixelRatio||Math.abs(renderer.getPixelRatio()-ratio)>.04)renderer.setPixelRatio(ratio);
      };
      const qualityStart=()=>{resumeTimelineGlobe();if(qualityTimer!==null){clearTimeout(qualityTimer);qualityTimer=null;}qualityMoving=true;updateQuality(true);};
      const qualityEnd=()=>{if(qualityTimer!==null)clearTimeout(qualityTimer);qualityTimer=setTimeout(()=>{qualityTimer=null;qualityMoving=false;if(!timelinePaused)updateQuality(false);pauseTimelineGlobe();},180);};
      atlasQualityRef.current={onZoom:altitude=>{if((altitude<=1.58)!==qualityNear)updateQuality(qualityMoving);}};
      const useAtlasTexture = (texture) => {
        if (atlasDisposed || globeInstance.current !== atlasGlobe) { texture.dispose(); return; }
        // globe.gl 2.29 bundles a modern renderer, but this project also
        // loads Three r128. Its Texture lacks the newer colorSpace enum.
        // Set the actual modern property explicitly, plus the old encoding
        // when appropriate. Both paths must interpret the authored RGB as sRGB.
        const renderer = atlasGlobe.renderer && atlasGlobe.renderer();
        if (THREE.SRGBColorSpace === undefined && THREE.sRGBEncoding !== undefined) texture.encoding = THREE.sRGBEncoding;
        texture.colorSpace = 'srgb';
        if (renderer && 'outputColorSpace' in renderer) renderer.outputColorSpace = 'srgb';
        else if (renderer && 'outputEncoding' in renderer && THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
        const image = texture.image;
        const pot = image && image.width > 0 && image.height > 0 && (image.width & (image.width-1)) === 0 && (image.height & (image.height-1)) === 0;
        texture.generateMipmaps = !!pot;
        texture.minFilter = pot ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        if (renderer && renderer.capabilities) texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        atlasSurface = new THREE.MeshBasicMaterial({map:texture,color:0xffffff,toneMapped:false});
        atlasGlobe.globeMaterial(atlasSurface);
        window.__wipGlobeReady = true;
        window.dispatchEvent(new Event('wip-globe-ready'));
      };
      new THREE.TextureLoader().load(atlasTextureUrl,useAtlasTexture,undefined,() => {});
      if (typeof atlasGlobe.atmosphereColor === 'function') atlasGlobe.atmosphereColor('#68b5ee');
      if (typeof atlasGlobe.atmosphereAltitude === 'function') atlasGlobe.atmosphereAltitude(0.06);
      if(viz&&typeof atlasGlobe.getScreenCoords==='function'){
        // Reuse a fixed DOM pool, rather than generating new WebGL text
        // geometry/materials whenever the camera crosses a country boundary.
        if(typeof atlasGlobe.labelsData==='function')atlasGlobe.labelsData([]);
        const state=atlasLabelsRef.current;
        const overlay=document.createElement('div');overlay.className='atlas-label-overlay';overlay.setAttribute('aria-hidden','true');
        const fragment=document.createDocumentFragment();
        state.nodes=Array.from({length:44},()=>{const node=document.createElement('span');node.className='atlas-map-label';node.hidden=true;fragment.appendChild(node);return node;});
        overlay.appendChild(fragment);viz.appendChild(overlay);state.overlay=overlay;state.ready=true;
        const labelUrl=window.withBase?window.withBase('/assets/atlas-countries-v1.json'):'/assets/atlas-countries-v1.json';
        fetch(labelUrl).then(response=>{
          if(!response.ok)throw new Error('HTTP '+response.status);
          return response.json();
        }).then(data=>{
          if(atlasDisposed||globeInstance.current!==atlasGlobe||!Array.isArray(data.countries))return;
          atlasLabelsRef.current.countries=data.countries.filter(label=>label.name&&Number.isFinite(label.lat)&&Number.isFinite(label.lng)&&Number.isFinite(label.minLabel));
          atlasLabelsRef.current.tier=-1;
          refreshAtlasLabels(true);
        }).catch(error=>{if(!atlasDisposed)console.warn('Atlas country labels unavailable:',error);});
      }
      if(window.createAtlasDetailLayer)atlasDetailRef.current=window.createAtlasDetailLayer(atlasGlobe,viz,()=>{syncTerrainPins();refreshAtlasLabels(true);});
      // Screen-space borders do not become thick white stripes as users zoom.
      if(typeof atlasGlobe.pathsData==='function'){
        const borderUrl=window.withBase?window.withBase('/assets/atlas-borders-v1.json'):'/assets/atlas-borders-v1.json';
        fetch(borderUrl).then(response=>{if(!response.ok)throw Error('HTTP '+response.status);return response.json();}).then(lines=>{
          if(atlasDisposed||!Array.isArray(lines)||globeInstance.current!==atlasGlobe)return;
          atlasGlobe.pathPointLat(p=>p[0]).pathPointLng(p=>p[1]).pathPointAlt(.00085)
            .pathStroke(null).pathColor(()=> 'rgba(219,233,231,0.57)').pathResolution(.35).pathTransitionDuration(0).pathsData(lines);
        }).catch(error=>{if(!atlasDisposed)console.warn('Atlas boundaries unavailable:',error);});
      }
      window.applyGlobePixelRatio(atlasGlobe, viz);
      onZoomHandler();

      const signalGlobeReady = function() {
        if (window.__wipGlobeReady) return;
        window.__wipGlobeReady = true;
        window.dispatchEvent(new Event('wip-globe-ready'));
      };
      const sharpenGlobeTexture = function() {
        const g = globeInstance.current;
        if (!g) return;
        const mat = typeof g.globeMaterial === 'function' ? g.globeMaterial() : null;
        if (!mat || !mat.map) return false;
        if ('shininess' in mat) mat.shininess = 0;
        if (mat.specular && mat.specular.setHex) mat.specular.setHex(0x000000);
        const image = mat.map.image;
        const pot = image && image.width > 0 && image.height > 0 && (image.width & (image.width - 1)) === 0 && (image.height & (image.height - 1)) === 0;
        mat.map.generateMipmaps = !!pot;
        mat.map.minFilter = pot ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
        mat.map.magFilter = THREE.LinearFilter;
        const renderer = g.renderer && g.renderer();
        if (renderer && renderer.capabilities) mat.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        mat.map.needsUpdate = true;
        return true;
      };
      if (sharpenGlobeTexture()) {
        signalGlobeReady();
      } else {
        let tries = 0;
        const waitForMap = setInterval(function() {
          tries += 1;
          if (sharpenGlobeTexture() || tries > 40) {
            clearInterval(waitForMap);
            signalGlobeReady();
          }
        }, 100);
      }

      try {
        globeInstance.current.controls().autoRotate = !timelineOpenRef.current;
        globeInstance.current.controls().autoRotateSpeed = 0.1;
        globeInstance.current.controls().enableZoom = true;
        const radius=typeof atlasGlobe.getGlobeRadius==='function'?atlasGlobe.getGlobeRadius():100;
        globeInstance.current.controls().minDistance = radius*(1+window.ATLAS_MIN_ALTITUDE);
        globeInstance.current.controls().maxDistance = radius*(1+window.ATLAS_MAX_ALTITUDE);
        // Keep the camera's near plane small enough for close geographic
        // exploration, while avoiding below-surface navigation.
        const camera=atlasGlobe.camera();
        camera.near=.012;camera.updateProjectionMatrix();
        if(window.createAtlasTerrainCamera)terrainCameraRef.current=window.createAtlasTerrainCamera(atlasGlobe,viz,setTerrainTilt);
        qualityControls=globeInstance.current.controls();
        qualityControls.addEventListener('start',qualityStart);
        qualityControls.addEventListener('end',qualityEnd);
      } catch (error) {
      }

      const globeContainer = document.getElementById('globeViz');
      const preventScroll = (event) => {
        event.preventDefault();
        event.stopPropagation();
      };
      globeContainer.addEventListener('wheel', preventScroll, { passive: false });

      return () => {
        atlasDisposed = true;
        resumeTimelineGlobe();
        delete window.atlasResumeTimelineGlobe;
        delete window.atlasPauseTimelineGlobe;
        window.removeEventListener('wip-globe-ready',onReadyForTimeline);
        if(readyPauseFrame!==null)cancelAnimationFrame(readyPauseFrame);
        window.removeEventListener('wip-timeline-motion-start',onTimelineMotionStart);
        window.removeEventListener('wip-timeline-motion-end',onTimelineMotionEnd);
        window.removeEventListener('wip-timeline-expanded',onTimelineExpanded);
        document.removeEventListener('pointerdown',onMapInput,true);
        document.removeEventListener('wheel',onMapInput,true);
        const labelState=atlasLabelsRef.current;
        labelState.ready=false;
        if(labelState.timer!==null){clearTimeout(labelState.timer);labelState.timer=null;}
        if(labelState.overlay)labelState.overlay.remove();
        labelState.overlay=null;labelState.nodes=[];
        if(terrainCameraRef.current){terrainCameraRef.current.dispose();terrainCameraRef.current=null;}
        if(atlasDetailRef.current){atlasDetailRef.current.dispose();atlasDetailRef.current=null;}
        atlasQualityRef.current=null;
        if(qualityTimer!==null)clearTimeout(qualityTimer);
        if(qualityControls){qualityControls.removeEventListener('start',qualityStart);qualityControls.removeEventListener('end',qualityEnd);}
        if (atlasSurface) { if (atlasSurface.map) atlasSurface.map.dispose(); atlasSurface.dispose(); }
        globeContainer.removeEventListener('wheel', preventScroll);
        // Temporarily disabled double-click
        // if (globeContainer) {
        //   globeContainer.removeEventListener('dblclick', handleDoubleZoom);
        // }
        if (globeInstance.current && typeof globeInstance.current.destroy === 'function') {
          globeInstance.current.destroy();
        }
      };
    } catch (error) {
      console.error('Globe init failed', error);
      if (!window.__wipGlobeReady) {
        window.__wipGlobeReady = true;
        window.dispatchEvent(new Event('wip-globe-ready'));
      }
    }
  }, []);

  // Resize globe canvas and re-run zoom logic when viewport/orientation changes.
  // Update camera aspect ratio so the globe doesn't stretch; then setSize and render.
  React.useEffect(() => {
    const resizeGlobe = () => {
      const el = document.getElementById('globeViz');
      if (!globeInstance.current || !el) return;
      try {
        window.atlasResumeTimelineGlobe?.();
        window.applyGlobePixelRatio(globeInstance.current, el);
        const g = globeInstance.current;
        if (typeof g.render === 'function') {
          g.render();
        }
      } catch (err) {}
      onZoomHandler();
    };
    const onOrientationChange = () => {
      resizeGlobe();
      setTimeout(resizeGlobe, 100);
      setTimeout(resizeGlobe, 400);
    };
    window.addEventListener('resize', resizeGlobe);
    window.addEventListener('orientationchange', onOrientationChange);
    return () => {
      window.removeEventListener('resize', resizeGlobe);
      window.removeEventListener('orientationchange', onOrientationChange);
    };
  }, []);

  // Photo pin selection and the existing geographic ripple.
  React.useEffect(() => {
    selectedIdRef.current = selectedId;

    document.querySelectorAll('.globe-photo-pin').forEach(function(el) {
      const ids = (el.dataset.ids || el.dataset.id || '').split(',');
      el.classList.toggle('is-selected', !!(selectedId && ids.indexOf(selectedId) >= 0));
    });

    if (globeInstance.current) {
      if (selectedId) {
        const selectedPost = window.momentsInTime.find(post => post.id === selectedId);
        if (selectedPost) {
          const ringData = [{
            lat: selectedPost.location.lat,
            lng: selectedPost.location.lng,
            maxR: 5,
            propagationSpeed: 3,
            repeatPeriod: 1000
          }];
          globeInstance.current.ringsData(ringData);
        } else {
          globeInstance.current.ringsData([]);
        }
      } else {
        globeInstance.current.ringsData([]);
      }
    }
  }, [selectedId]);

  React.useEffect(() => {
    const filteredPosts = window.momentsInTime.filter(post => {
      const tagMatch = selectedTag === "All" || post.tags.includes(selectedTag);
      const yearMatch = !selectedYear || selectedYear === "All" || new Date(post.date).getUTCFullYear().toString() === selectedYear;
      return tagMatch && yearMatch;
    });
    if (globeInstance.current) {
      pinLodRef.current.posts = filteredPosts;
      pinLodRef.current.tier = null;
      onZoomHandler();
    }
  }, [selectedTag, selectedYear]);

  React.useEffect(() => {
    setSelectedId(null);
    setPopoverContent(null);
    setHexCluster(null);
    if (globeInstance.current) {
      globeInstance.current.ringsData([]); // Clear rings when filters change
    }
  }, [selectedTag, selectedYear, setSelectedId]);

  const useTravelLogComicLayout = (post) => {
    if (!post || post.isComic || post.isInteractive) return false;
    return post.travelLogComicLayout === true;
  };

  const handleOpenBlogPost = async (postId, options = {}) => {
    const post = window.momentsInTime.find(p => p.id === postId);

    if (post) {
      // Update moment selection (URL and globe zoom) if not already selected
      let intendedPath = post.fullLink && post.fullLink !== "#" ? post.fullLink : `/moments/${postId}`;
      if (postId === 'characters-comic-book-2025-09-15' && options.initialSlide) {
        const slideHash = typeof options.initialSlide === 'string'
          ? '#' + options.initialSlide
          : '#slide-' + options.initialSlide;
        intendedPath = intendedPath.replace(/#.*$/, '') + slideHash;
      }
      if (selectedId !== postId) {
        setSelectedId(postId);
        const currentBase = (window.stripBase ? window.stripBase(window.location.pathname) : window.location.pathname || '').replace(/\/$/, '');
        const intendedBase = (intendedPath || '').replace(/#.*$/, '').replace(/\/$/, '');
        // Push when navigating to a different base path, or when setting/updating slide hash for character comic
        if (currentBase !== intendedBase || options.initialSlide) {
          window.history.pushState({ momentId: postId }, '', window.withBase ? window.withBase(intendedPath) : intendedPath);
        }
        // Globe zoom will be handled automatically by React state change
      } else if (options.initialSlide) {
        // Already on this moment; still push URL with slide hash so ComicReader opens to correct slide
        window.history.pushState({ momentId: postId }, '', window.withBase ? window.withBase(intendedPath) : intendedPath);
      }
      
      setIsLoading(true);
      setError(null);

      try {
        // Comic episodes don't need to fetch HTML - they use React components directly
        if (isComicEpisode(postId, post.title)) {
          console.log('Comic episode detected, skipping HTML fetch');
          
          // For character comic book, ensure currentCharacterComicBook is set for ComicReader
          if (postId === 'characters-comic-book-2025-09-15' && window.characterComicBook) {
            window.currentCharacterComicBook = window.characterComicBook;
          }
          
          // Set up comic episode content directly
          const blogPostContent = {
            title: post.title || "No Title",
            content: '', // No HTML content needed for comics
            snippet: post.snippet || "No Snippet",
            fullLink: post.fullLink || "#",
            lat: post.lat,
            lng: post.lng,
            location: post.location,
            mapText: post.mapText,
            isInteractive: false,
            isComic: true,
            postId: postId,
            skipCover: true
          };
          
          setPopoverContent(null);
          setBlogPostContent(blogPostContent);
          setIsLoading(false);
          
          // Only open drawer if it's not already open
          if (!isBlogDrawerOpen) {
            setIsBlogDrawerOpen(true);
          }
          return;
        }
        
        let htmlFile;
        if (isInteractiveEpisode(postId, post.title)) {
          // For interactive episodes, load the interactive-episode.html component
          htmlFile = '/components/interactive-episode.html';
        } else {
          htmlFile = post.contentFile || (post.fullLink && post.fullLink !== "#" ? post.fullLink : `${post.id}.html`);
        }
        
        // Add cache-busting parameter for interactive episodes only
        if (isInteractiveEpisode(postId, post.title)) {
          const separator = htmlFile.includes('?') ? '&' : '?';
          htmlFile += `${separator}t=${Date.now()}`;
        }
        
        const response = await fetch(window.withBase ? window.withBase(htmlFile) : htmlFile);

        if (!response.ok) {
          throw new Error('Failed to load post content');
        }

        const htmlContent = await response.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlContent, 'text/html');
        
        // Special handling for interactive episodes (cards with JavaScript)
        let bodyContent;
        if (isInteractiveEpisode(postId, post.title)) {
          // Use contentFile for data path, fallback to data.json
          let dataPath = post.contentFile || 'data.json';
          if (window.withBase) dataPath = window.withBase(dataPath);

          // Inject the data path into the HTML content
          let htmlWithDataPath = htmlContent.replace(
            /function getEpisodeDataPath\(\)\s*\{[\s\S]*?\}/,
            `function getEpisodeDataPath() { return '${dataPath}'; }`
          );
          
          // Re-parse the modified HTML
          const modifiedDoc = parser.parseFromString(htmlWithDataPath, 'text/html');
          
          // For interactive episodes, we need to execute the JavaScript after content is loaded
          bodyContent = modifiedDoc.body.innerHTML;
          
          // Store the styles to inject later
          const styles = modifiedDoc.querySelectorAll('style');
          const styleContents = Array.from(styles).map(style => style.textContent).filter(content => content);
          
          // Store the scripts to execute later
          const scripts = modifiedDoc.querySelectorAll('script');
          const scriptContents = Array.from(scripts).map(script => script.textContent).filter(content => content);
          
          // Execute scripts and inject styles after the content is inserted into the DOM
          setTimeout(() => {
            // Inject styles first
            styleContents.forEach(styleContent => {
              try {
                const newStyle = document.createElement('style');
                newStyle.textContent = styleContent;
                document.head.appendChild(newStyle);
              } catch (error) {
                console.error('Error injecting interactive episode styles:', error);
              }
            });
            
            // Then execute scripts
            scriptContents.forEach(scriptContent => {
              try {
                const newScript = document.createElement('script');
                newScript.textContent = scriptContent;
                document.head.appendChild(newScript);
                document.head.removeChild(newScript);
              } catch (error) {
                console.error('Error executing interactive episode script:', error);
              }
            });
          }, 100);
        } else {
          // Keep relative URLs rooted at the fetched post after its body moves into the app.
          doc.body.querySelectorAll('[src], a[href]').forEach((element) => {
            const attribute = element.hasAttribute('src') ? 'src' : 'href';
            const value = element.getAttribute(attribute).trim();
            if (!value || /^(?:[\/#]|[a-z][a-z\d+.-]*:)/i.test(value)) return;
            element.setAttribute(attribute, new URL(value, response.url).href);
          });
          doc.body.querySelectorAll('img').forEach((image, index) => {
            if (index >= 2 && !image.hasAttribute('loading')) image.loading = 'lazy';
            if (!image.hasAttribute('decoding')) image.decoding = 'async';
            if (image.hasAttribute('src')) image.setAttribute('src', window.imageUrl(image.getAttribute('src')));
          });
          bodyContent = doc.body.innerHTML;
        }

        setBlogPostContent({
          postId: postId,
          title: post.title,
          content: bodyContent,
          image: post.image ? (window.withBase ? window.withBase(post.image.replace('attachment://', '')) : post.image.replace('attachment://', '')) : null,
          imageAlt: post.imageAlt,
          caption: post.caption,
          mapLink: post.mapLink,
          mapText: post.mapText,
          location: post.location,
          gallery: typeof window.collectMomentGallery === 'function' ? window.collectMomentGallery(post) : (post.gallery || []),
          travelLogComicLayout: useTravelLogComicLayout(post),
          isInteractive: isInteractiveEpisode(postId, post.title),
          isComic: isComicEpisode(postId, post.title)
        });
        // Only open drawer if it's not already open
        if (!isBlogDrawerOpen) {
          setIsBlogDrawerOpen(true);
        }
        setPopoverContent(null);
        
        // Remove transitioning class and loading overlay after content is loaded
        setTimeout(() => {
          const contentElement = document.querySelector('.blog-post-drawer-content') || 
                                document.querySelector('.interactive-episode-body');
          if (contentElement) {
            contentElement.classList.remove('transitioning');
          }
          
          // Remove loading overlay
          const loadingOverlay = document.querySelector('.episode-loading-overlay');
          if (loadingOverlay) {
            loadingOverlay.remove();
          }
          
          // Ensure drawer is scrolled to top
          const drawer = document.querySelector('.blog-post-drawer');
          if (drawer) {
            drawer.scrollTop = 0;
          }
        }, 600); // Longer delay to show loading indicator
        
        // Add Urban Runner navigation if this is an Urban Runner episode
        if (post.title && post.title.includes('Urban Runner')) {
          setTimeout(() => {
            window.addUrbanRunnerNavigation(post.id);
          }, 100);
        }
      } catch (err) {
        setError('Failed to load the full post. Please try again.');

        setBlogPostContent({
          postId: postId,
          title: post.title,
          content: `<p>${err.message}</p>`,
          image: post.image ? (window.withBase ? window.withBase(post.image.replace('attachment://', '')) : post.image.replace('attachment://', '')) : null,
          imageAlt: post.imageAlt,
          caption: post.caption,
          mapLink: post.mapLink,
          mapText: post.mapText,
          location: post.location,
          travelLogComicLayout: useTravelLogComicLayout(post)
        });
        // Only open drawer if it's not already open
        if (!isBlogDrawerOpen) {
          setIsBlogDrawerOpen(true);
        }
        setPopoverContent(null);
        
        // Remove transitioning class and loading overlay after error content is loaded
        setTimeout(() => {
          const contentElement = document.querySelector('.blog-post-drawer-content') || 
                                document.querySelector('.interactive-episode-body');
          if (contentElement) {
            contentElement.classList.remove('transitioning');
          }
          
          // Remove loading overlay
          const loadingOverlay = document.querySelector('.episode-loading-overlay');
          if (loadingOverlay) {
            loadingOverlay.remove();
          }
          
          // Ensure drawer is scrolled to top
          const drawer = document.querySelector('.blog-post-drawer');
          if (drawer) {
            drawer.scrollTop = 0;
          }
        }, 600); // Longer delay to show loading indicator
      } finally {
        setIsLoading(false);
      }
    }
  };

  // Expose handleOpenBlogPost globally after it's defined
  window.handleOpenBlogPost = handleOpenBlogPost;

  const popoverContentRef = React.useRef(null);
  popoverContentRef.current = popoverContent;
  const [carouselDir, setCarouselDir] = React.useState(0);

  const resolveMomentImage = (m) => {
    if (!m) return null;
    let src;
    if (m.isComic) {
      src = m.cover || ((m.fullLink && m.fullLink !== '#') ? m.fullLink.replace(/\/$/, '') + '/cover.webp' : '');
    } else {
      src = (m.image || '')
        .replace(/image-thumb\.webp$/, 'image.jpg');
    }
    if (!src) return null;
    if (src.indexOf('attachment://') === 0) src = src.replace('attachment://', '');
    if (src.indexOf('https://') === 0 || src.indexOf('http://') === 0) return src;
    return window.withBase ? window.withBase(src) : src;
  };

  const scrollTimelineToMoment = (id) => {
    const el = document.querySelector('.tl-entry[data-id="' + id + '"]');
    const container = document.querySelector('.timeline-scroll');
    if (!el || !container) return;
    const er = el.getBoundingClientRect();
    const cr = container.getBoundingClientRect();
    container.scrollTo({
      left: container.scrollLeft + er.left + er.width / 2 - cr.width / 2,
      behavior: 'smooth'
    });
  };

  const showMomentCard = (m) => {
    if (!m) return;
    const full = ((window.momentsInTime || []).find(x => x.id === m.id)) || m;
    setSelectedId(full.id);
    const hero = resolveMomentImage(full);
    let gallery = !full.isComic && typeof window.collectMomentGallery === 'function'
      ? window.collectMomentGallery(full).slice()
      : [];
    if (hero && gallery.length) {
      gallery[0] = Object.assign({}, gallery[0], { src: hero });
    }
    setPopoverContent({
      title: full.title || full.timelineHighlight || '',
      snippet: full.snippet || '',
      fullLink: full.fullLink || '#',
      id: full.id,
      image: hero,
      imageAlt: full.imageAlt || full.title,
      isComic: !!full.isComic,
      gallery: gallery
    });
    if (!window.wipNative?.keepTimeline(full.id)) scrollTimelineToMoment(full.id);
    let path = full.fullLink;
    if (!path || path === '#') {
      path = null;
    } else if (path.charAt(0) !== '/') {
      path = '/moments/' + path;
    }
    if (path) {
      const current = window.stripBase ? window.stripBase(window.location.pathname) : window.location.pathname;
      const a = current.replace(/\/$/, '');
      const b = path.replace(/\/$/, '');
      if (a !== b) {
        window.history.pushState({ momentId: full.id }, '', window.withBase ? window.withBase(path) : path);
      }
    }
  };

  const focusClusterMoment = (m) => {
    if (!m) return;
    setHexCluster(null);
    const full = (window.momentsInTime || []).find(x => x.id === m.id) || m;
    showMomentCard(full);
    if (!globeInstance.current) return;
    terrainCameraRef.current?.exit();
    isZooming.current = true;
    globeInstance.current.controls().autoRotate = false;
    const lat = (full.location && full.location.lat) || m.lat;
    const lng = (full.location && full.location.lng) || m.lng;
    const isMobile = window.innerWidth <= 640;
    globeInstance.current.pointOfView({
      lat: lat - (isMobile ? 8 : 12),
      lng: lng,
      altitude: isMobile ? 0.65 : 0.7
    }, 1200);
    waitForZoom(1200).then(() => {
      isZooming.current = false;
    });
  };

  const closeHexCluster = () => {
    hexClusterRef.current = null;
    setHexCluster(null);
    onZoomHandler();
  };

  // Android swipe-back / hardware back = Escape: dismiss one overlay, stay in the app.
  const androidBackStateRef = React.useRef({});
  androidBackStateRef.current = {
    isBlogDrawerOpen,
    blogPostContent,
    hexCluster,
    popoverContent,
    searchOpen,
    searchQuery
  };
  const androidBackClosedViaPopRef = React.useRef(false);
  React.useEffect(() => {
    if (!/Android/i.test(navigator.userAgent || '')) return undefined;

    const comicOpen = document.body.classList.contains('comic-is-open')
      || (blogPostContent && isComicEpisode(blogPostContent.postId || '', blogPostContent.title));
    if (comicOpen) return undefined;

    const layerOpen = !!(isBlogDrawerOpen || hexCluster || popoverContent || searchOpen);

    if (!layerOpen) {
      if (androidBackClosedViaPopRef.current) {
        androidBackClosedViaPopRef.current = false;
        return undefined;
      }
      if (window.history.state && window.history.state.escLayer) {
        window.overlayConsumedBack = true;
        window.history.back();
      }
      return undefined;
    }

    if (androidBackClosedViaPopRef.current) {
      androidBackClosedViaPopRef.current = false;
    }
    if (!(window.history.state && window.history.state.escLayer)) {
      const state = Object.assign({}, window.history.state || {}, { escLayer: true });
      window.history.pushState(state, '', window.location.href);
    }

    const handlePopState = () => {
      if (document.body.classList.contains('comic-is-open')) return;
      const s = androidBackStateRef.current;
      androidBackClosedViaPopRef.current = true;
      window.overlayConsumedBack = true;

      if (s.isBlogDrawerOpen) {
        const postId = s.blogPostContent && s.blogPostContent.postId;
        setIsBlogDrawerOpen(false);
        setBlogPostContent(null);
        const moment = postId && (window.momentsInTime || []).find((m) => m.id === postId);
        if (moment && typeof window.showMomentCard === 'function') {
          window.showMomentCard(moment);
        }
        return;
      }
      if (s.hexCluster) {
        closeHexCluster();
        return;
      }
      if (s.popoverContent) {
        if (dismissPopoverRef.current) dismissPopoverRef.current();
        else { setPopoverContent(null); setSelectedId(null); }
        return;
      }
      if (s.searchOpen) {
        if (s.searchQuery) setSearchQuery('');
        else {
          setSearchOpen(false);
          if (searchInputRef.current) searchInputRef.current.blur();
        }
      }
    };

    window.addEventListener('popstate', handlePopState, true);
    return () => window.removeEventListener('popstate', handlePopState, true);
  }, [isBlogDrawerOpen, blogPostContent, hexCluster, popoverContent, searchOpen, searchQuery, setSelectedId]);

  window.showMomentCard = showMomentCard;
  window.showGlobePinGallery = function(d, x, y) {
    if (pinGalleryHideRef.current) {
      clearTimeout(pinGalleryHideRef.current);
      pinGalleryHideRef.current = null;
    }
    if (!d || !d.moments || !d.moments.length) return;
    setPinGallery({
      moments: d.moments,
      locationName: d.locationName || '',
      x: x,
      y: y
    });
  };
  window.moveGlobePinGallery = function(x, y) {
    setPinGallery(function(prev) {
      if (!prev) return prev;
      return {
        moments: prev.moments,
        locationName: prev.locationName,
        x: x,
        y: y
      };
    });
  };
  window.hideGlobePinGallery = function() {
    if (pinGalleryHideRef.current) clearTimeout(pinGalleryHideRef.current);
    pinGalleryHideRef.current = setTimeout(function() {
      setPinGallery(null);
    }, 160);
  };
  window.handleGlobePhotoClick = (d) => {
    if (!d) return;
    terrainCameraRef.current?.exit();
    if(d.isCountry&&globeInstance.current){
      const g=globeInstance.current,viz=document.getElementById('globeViz');
      const aspect=viz&&viz.clientHeight?viz.clientWidth/viz.clientHeight:1;
      window.atlasResumeTimelineGlobe?.();
      setPinGallery(null);setPopoverContent(null);setHexCluster(null);
      g.controls().autoRotate=false;
      g.pointOfView(window.atlasCountryCameraTarget(d,aspect),800);
      return;
    }
    const ids = d.ids && d.ids.length ? d.ids : (d.id ? [d.id] : []);
    const points = (window.momentsInTime || []).filter(function(m) {
      return ids.indexOf(m.id) >= 0;
    }).map(function(m) {
      return {
        id: m.id,
        date: m.date,
        lat: m.location && m.location.lat,
        lng: m.location && m.location.lng,
        label: m.location && m.location.name,
        title: m.title,
        image: m.image
      };
    });
    if (!points.length) return;
    globeInstance.current && globeInstance.current.controls() && (globeInstance.current.controls().autoRotate = false);
    if (points.length > 1) {
      window.openHexCluster(points);
      // Center the selected cluster's actual displayed representative,
      // not the oldest moment in the list.
      const focus = {lat:d.lat,lng:d.lng};
      if (globeInstance.current && focus.lat != null) {
        const isMobile = window.innerWidth <= 640;
        const currentAlt = globeInstance.current.pointOfView().altitude;
        globeInstance.current.pointOfView({
          lat: focus.lat - (isMobile ? 10 : 8),
          lng: focus.lng,
          altitude: Math.min(currentAlt, 1.15)
        }, 800);
      }
      return;
    }
    focusClusterMoment(points[0]);
  };
  window.openHexCluster = (points) => {
    if (!points || !points.length) return;
    setPopoverContent(null);
    const moments = points.map(function(p) {
      const full = (window.momentsInTime || []).find(x => x.id === p.id) || p;
      return {
        id: full.id,
        title: full.title || full.timelineHighlight || '',
        date: full.date,
        locationName: (full.location && full.location.name) || p.label || '',
        image: window.resolveGlobeImage(full),
        stayDuration: full.stayDuration || p.weight,
        isComic: !!full.isComic,
        lat: (full.location && full.location.lat) || p.lat,
        lng: (full.location && full.location.lng) || p.lng
      };
    });
    setHexCluster({ moments: moments, lat: moments[0].lat, lng: moments[0].lng });
  };
  window.stepOpenCard = (dir, opts) => {
    const moments = window.momentsInTime || [];
    if (!moments.length) return null;
    const currentId = (opts && opts.currentId) || (popoverContentRef.current && popoverContentRef.current.id) || selectedId;
    let idx = moments.findIndex(m => m.id === currentId);
    if (idx < 0) return null;
    const next = moments[idx + dir];
    if (!next) return null;
    if (opts && opts.fromComic) {
      setIsBlogDrawerOpen(false);
      setBlogPostContent(null);
      setCarouselDir(dir);
      showMomentCard(next);
      return next;
    }
    setCarouselDir(dir);
    showMomentCard(next);
    return next;
  };

  const foldSearch = (s) => (s || '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const searchResults = React.useMemo(() => {
    const q = foldSearch(searchQuery).trim();
    if (!q || !searchOpen) return [];
    const out = [];
    (window.characters || []).forEach((c) => {
      const hay = foldSearch([c.name, c.nickname, c.role, c.description, c.bio, (c.tags || []).join(' ')].join(' '));
      if (hay.includes(q)) {
        out.push({ kind: 'people', id: 'p-' + c.id, title: c.name, subtitle: c.role || '', thumb: c.avatar, characterId: c.id });
      }
    });
    (window.ERA_DEFS || []).forEach((e) => {
      if (foldSearch([e.label, e.years, e.key].join(' ')).includes(q)) {
        out.push({ kind: 'eras', id: 'e-' + e.key, title: e.label, subtitle: e.years, era: e });
      }
    });
    const tagCounts = {};
    (window.momentsInTime || []).forEach((m) => {
      (m.tags || []).forEach((raw) => {
        const tag = String(raw || '').trim();
        if (!tag) return;
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });
    Object.keys(tagCounts).forEach((tag) => {
      const ft = foldSearch(tag);
      if (ft.includes(q) || ('#' + ft).includes(q)) {
        const n = tagCounts[tag];
        out.push({
          kind: 'tags',
          id: 't-' + ft,
          title: '#' + tag,
          subtitle: n + (n === 1 ? ' moment' : ' moments'),
          tag
        });
      }
    });
    const seenPlace = new Set();
    (window.momentsInTime || []).forEach((m) => {
      const loc = (m.location && m.location.name) || '';
      const hay = foldSearch([m.title, m.timelineHighlight, m.snippet, loc, (m.tags || []).join(' ')].join(' '));
      if (!hay.includes(q)) return;
      const isStory = !!(m.isComic || m.isInteractive || m.contentFile);
      if (isStory) {
        out.push({ kind: 'blogs', id: 'b-' + m.id, title: m.title, subtitle: loc, momentId: m.id, isComic: !!m.isComic });
      }
      if (loc) {
        const pk = foldSearch(loc);
        if (!seenPlace.has(pk) && (foldSearch(loc).includes(q) || !isStory)) {
          seenPlace.add(pk);
          out.push({ kind: 'places', id: 'l-' + pk, title: loc, subtitle: m.title, momentId: m.id });
        }
      }
    });
    return out.slice(0, 32);
  }, [searchQuery, searchOpen]);

  React.useEffect(() => { setSearchCursor(0); }, [searchQuery, searchOpen]);

  React.useEffect(() => {
    if (searchOpen && searchInputRef.current) searchInputRef.current.focus();
  }, [searchOpen]);

  React.useEffect(() => {
    const onKey = (event) => {
      const metaK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
      if (metaK) {
        event.preventDefault();
        setIsDrawerOpen(false);
        setSearchOpen(true);
        if (searchInputRef.current) searchInputRef.current.focus();
        return;
      }
      if (event.key === '/' && !searchOpen && event.target && !/input|textarea/i.test(event.target.tagName)) {
        event.preventDefault();
        setSearchOpen(true);
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  const openSearchResult = (item) => {
    if (!item) return;
    setSearchOpen(false);
    setSearchQuery('');
    if (item.kind === 'people') {
      handleOpenCharacterComic(item.characterId);
    } else if (item.kind === 'eras' && item.era) {
      const start = new Date(item.era.start).getTime();
      const end = new Date(item.era.end).getTime();
      const m = (window.momentsInTime || []).find((x) => {
        const t = new Date(x.date).getTime();
        return t >= start && t <= end;
      });
      if (m) showMomentCard(m);
      if (window.minimapDateToPercent && window.scrubTimelineToMinimapU) {
        window.scrubTimelineToMinimapU(window.minimapDateToPercent(item.era.start) / 100, true);
      }
    } else if (item.kind === 'blogs') {
      handleOpenBlogPost(item.momentId, item.isComic ? { skipCover: true } : {});
    } else if (item.kind === 'places') {
      const m = (window.momentsInTime || []).find((x) => x.id === item.momentId);
      if (m) showMomentCard(m);
    } else if (item.kind === 'tags' && item.tag) {
      setSelectedTag(item.tag);
    }
  };

  React.useEffect(() => {
    if (!popoverContent) return;
    const onKeyDown = (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Enter') return;
      if (event.key === 'Enter' && event.target?.closest?.('button,a,input,textarea,select')) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) return;
      if (event.key === 'Enter') {
        const m = (window.momentsInTime || []).find(x => x.id === popoverContent.id);
        if (m && m.isComic) handleOpenBlogPost(m.id, { skipCover: true });
        else if (m && m.fullLink && m.fullLink !== '#') handleOpenBlogPost(m.id);
        return;
      }
      window.stepOpenCard(event.key === 'ArrowRight' ? 1 : -1);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [popoverContent, selectedId]);

  const activeFilters = [
    selectedYear && selectedYear !== 'All'
      ? { type: 'year', label: selectedYear, display: `Year: ${selectedYear}` }
      : null,
    selectedTag && selectedTag !== 'All'
      ? { type: 'tag', label: selectedTag, display: `Tag: ${selectedTag}` }
      : null
  ].filter(Boolean);

  return React.createElement(
    'div',
    { className: 'container mx-auto main-content' },
      React.createElement(
        'div',
        { className: 'filter-topbar' },
        React.createElement('div',{className:'atlas-brand'},
          React.createElement('h1',null,'Where is ',React.createElement('em',null,'Paul?'))),
        React.createElement('div',{className:'atlas-header-actions'},
          React.createElement('button',{type:'button',className:'search-toggle atlas-search-toggle'+(searchOpen?' is-open':''),'aria-label':searchOpen?'Close search':'Search','aria-expanded':searchOpen,'aria-controls':searchOpen?'atlas-search-panel':undefined,title:'Search',onClick:()=>{setIsDrawerOpen(false);setSearchOpen(v=>!v);setSearchQuery('');}},
            React.createElement('svg',{width:21,height:21,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round','aria-hidden':'true'},React.createElement('circle',{cx:11,cy:11,r:7}),React.createElement('path',{d:'m16 16 5 5'}))),
          React.createElement(
            'button',
            {
              className: `filter-toggle filter-toggle--icon ${isDrawerOpen ? 'is-open' : ''} ${activeFilters.length > 0 ? 'is-active' : ''}`,
              onClick: () => { setIsDrawerOpen(!isDrawerOpen); setSearchOpen(false); setSearchQuery(''); },
              'aria-label': 'Filters',
              'aria-expanded': isDrawerOpen ? 'true' : 'false',
              'aria-controls': 'filter-drawer',
              type: 'button'
            },
            React.createElement('span', { className: 'filter-toggle-icon' },
              React.createElement('svg', { width: 21, height: 21, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
                React.createElement('path', { d: 'M3 4h18l-7 8v7l-4 2v-9L3 4z' })
              )
            ),
            activeFilters.length > 0 ? React.createElement('span', { className: 'filter-toggle-badge' }, activeFilters.length) : null
          )
        ),
        searchOpen && React.createElement(
          'div',
          { className: 'search-combo is-open atlas-search-panel', id: 'atlas-search-panel' },
          React.createElement('span', { className: 'search-combo__icon', 'aria-hidden': 'true' },
            React.createElement('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
              React.createElement('circle', { cx: 11, cy: 11, r: 7 }),
              React.createElement('line', { x1: 16.5, y1: 16.5, x2: 21, y2: 21 })
            )
          ),
          React.createElement('input', {
            ref: searchInputRef,
            className: 'search-combo__input',
            type: 'search',
            placeholder: 'Places, people, stories, eras, tags',
            value: searchQuery,
            'aria-label': 'Search places, people, stories, eras, tags',
            onFocus: () => { setSearchOpen(true); setIsDrawerOpen(false); },
            onChange: (e) => { setSearchQuery(e.target.value); setSearchOpen(true); },
            onKeyDown: (e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                if (searchQuery) setSearchQuery('');
                else { setSearchOpen(false); e.target.blur(); }
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSearchCursor((i) => Math.min(i + 1, Math.max(0, searchResults.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSearchCursor((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                openSearchResult(searchResults[searchCursor]);
              }
            }
          }),
          React.createElement('button',{type:'button',className:'atlas-search-close','aria-label':'Close search',onClick:()=>{setSearchOpen(false);setSearchQuery('');}},
            React.createElement('svg',{width:19,height:19,viewBox:'0 0 24 24',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round','aria-hidden':'true'},React.createElement('path',{d:'M6 6l12 12M18 6 6 18'}))),
          searchOpen && searchQuery.trim() ? React.createElement(
            'div',
            { className: 'search-palette search-palette--docked', onMouseDown: (e) => e.preventDefault() },
            React.createElement(
              'div',
              { className: 'search-palette__list' },
              searchResults.length === 0
                ? React.createElement('div', { className: 'search-palette__empty' }, 'Nothing matches')
                : searchResults.map((item, i) =>
                    React.createElement(
                      'button',
                      {
                        key: item.id,
                        type: 'button',
                        className: 'search-palette__row' + (i === searchCursor ? ' is-active' : ''),
                        onMouseEnter: () => setSearchCursor(i),
                        onClick: () => openSearchResult(item)
                      },
                      item.thumb
                        ? React.createElement('img', { className: 'search-palette__thumb', src: window.imageUrl(item.thumb), loading: 'lazy', decoding: 'async', alt: '' })
                        : React.createElement('span', { className: 'search-palette__kind' }, item.kind),
                      React.createElement(
                        'span',
                        { className: 'search-palette__text' },
                        React.createElement('span', { className: 'search-palette__title' }, item.title),
                        item.subtitle ? React.createElement('span', { className: 'search-palette__sub' }, item.subtitle) : null
                      )
                    )
                  )
            )
          ) : null
        ),
      activeFilters.length > 0 && React.createElement(
        'div',
        { className: 'filter-active-chips' },
        activeFilters.map(filter =>
          React.createElement(
            'span',
            { key: `${filter.type}-${filter.label}`, className: 'filter-chip' },
            React.createElement('span', { className: 'filter-chip-kind' }, filter.type.toUpperCase()),
            React.createElement('span', { className: 'filter-chip-value' }, filter.label),
            React.createElement(
              'button',
              {
                className: 'filter-chip-close',
                'aria-label': `Clear ${filter.type} filter`,
                onClick: () => {
                  if (filter.type === 'year') {
                    setSelectedYear('All');
                  } else if (filter.type === 'tag') {
                    setSelectedTag('All');
                  }
                }
              },
              React.createElement('svg', { width: 11, height: 11, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinecap: 'round' },
                React.createElement('line', { x1: 6, y1: 6, x2: 18, y2: 18 }),
                React.createElement('line', { x1: 18, y1: 6, x2: 6, y2: 18 })
              )
            )
          )
        ),
        React.createElement(
          'button',
          {
            className: 'filter-clear-all',
            onClick: () => { setSelectedYear('All'); setSelectedTag('All'); }
          },
          'Clear all'
        )
      )
    ),
    React.createElement('div',{className:'atlas-globe-tools',role:'group','aria-label':'Globe controls'},
      React.createElement('button',{type:'button',title:'Toggle timeline','aria-label':'Toggle timeline',onClick:()=>{const f=document.querySelector('.wip-footer');window.dispatchEvent(new Event(f && f.classList.contains('is-expanded')?'wip-footer-collapse':'wip-footer-expand'));}},
        React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.6,strokeLinejoin:'round','aria-hidden':'true'},React.createElement('path',{d:'m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5'}))),
      React.createElement('button',{type:'button',title:'Zoom in','aria-label':'Zoom in',onClick:()=>{const g=globeInstance.current;if(!g)return;if(terrainCameraRef.current?.zoom(.62))return;const p=g.pointOfView();g.pointOfView({...p,altitude:window.atlasNextZoomAltitude(p.altitude)},380);}},
        React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round','aria-hidden':'true'},React.createElement('path',{d:'M12 5v14M5 12h14'}))),
      React.createElement('button',{type:'button',title:'Zoom out','aria-label':'Zoom out',onClick:()=>{const g=globeInstance.current;if(!g)return;if(terrainCameraRef.current?.zoom(1/.62))return;const p=g.pointOfView();g.pointOfView({...p,altitude:window.atlasClampAltitude(p.altitude/.52)},380);}},
        React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinecap:'round','aria-hidden':'true'},React.createElement('path',{d:'M5 12h14'}))),
      React.createElement('button',{type:'button',className:'atlas-terrain-toggle',title:terrainTilt?'Return to overhead view':'Explore 3D terrain','aria-label':terrainTilt?'Return to overhead view':'Explore 3D terrain','aria-pressed':terrainTilt,onClick:()=>{window.atlasResumeTimelineGlobe?.();terrainCameraRef.current?.toggle();}},
        React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.5,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':'true'},React.createElement('path',{d:'M2 17 9 5l5 8 3-4 5 8H2Z M7 9l2 2 2-2 M13 21h7'})),
        React.createElement('span',null,terrainTilt?'2D':'3D')),
      React.createElement('button',{type:'button',title:'World view','aria-label':'Zoom out to world view',onClick:()=>{const g=globeInstance.current;if(!g)return;terrainCameraRef.current?.exit();const p=g.pointOfView();g.pointOfView({lat:p.lat,lng:p.lng,altitude:document.documentElement.classList.contains('touch-ui')?2.8:2.2},650);}},
        React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.6,'aria-hidden':'true'},React.createElement('circle',{cx:12,cy:12,r:9}),React.createElement('ellipse',{cx:12,cy:12,rx:4,ry:9}),React.createElement('path',{d:'M3 12h18M5 7h14M5 17h14'}))),
      React.createElement('button',{type:'button',title:'Latest story','aria-label':'Open latest story',onClick:()=>{window.dispatchEvent(new Event('wip-footer-expand'));if(onLatest)onLatest();}},
        React.createElement('svg',{width:20,height:20,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,strokeLinejoin:'round','aria-hidden':'true'},React.createElement('path',{d:'m21 3-7 18-3.5-7.5L3 10l18-7Z'})))
    ),
    React.createElement(
      'div',
      { className: `filter-drawer ${isDrawerOpen ? 'is-open' : ''}`, ref: drawerRef, id: 'filter-drawer', role: 'region', 'aria-label': 'Filters' },
      React.createElement(
        'div',
        { className: 'filter-drawer-inner' },
        React.createElement(
          'div',
          { className: 'filter-drawer-head' },
          React.createElement(
            'div',
            { className: 'filter-drawer-title' },
            React.createElement('span', { className: 'filter-drawer-eyebrow' }, 'Field Log'),
            'Filters'
          ),
          React.createElement(
            'button',
            {
              className: 'filter-close-btn',
              'aria-label': 'Close filters',
              onClick: () => setIsDrawerOpen(false)
            },
            React.createElement('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' },
              React.createElement('line', { x1: 6, y1: 6, x2: 18, y2: 18 }),
              React.createElement('line', { x1: 18, y1: 6, x2: 6, y2: 18 })
            )
          )
        ),
        React.createElement(
          'div',
          { className: 'filter-drawer-body' },
          characters.length > 0 && React.createElement(
            'div',
            { className: 'filter-section' },
            React.createElement(
              'div',
              { className: 'filter-section-head' },
              React.createElement('span', { className: 'filter-section-icon' },
                React.createElement('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
                  React.createElement('circle', { cx: 12, cy: 8, r: 4 }),
                  React.createElement('path', { d: 'M4 21c0-4 4-6 8-6s8 2 8 6' })
                )
              ),
              React.createElement('span', { className: 'filter-section-label' }, 'People'),
              React.createElement('span', { className: 'filter-section-hint' }, 'The tribe')
            ),
            React.createElement(
              'div',
              { className: 'filter-char-row' },
              characters
                .filter(character => character.avatar)
                .map(character =>
                  React.createElement(
                    'button',
                    {
                      key: `character-${character.id}`,
                      className: 'character-avatar-button',
                      title: character.name,
                      onClick: () => {
                        handleOpenCharacterComic(character.id);
                      }
                    },
                    React.createElement('span', { className: 'character-avatar-img-wrapper' },
                      React.createElement('img', {
                        src: window.imageUrl(character.avatar),
                        decoding: 'async',
                        alt: character.name,
                        className: 'character-avatar-img',
                        onError: (e) => {
                          const item = e.target.closest('.character-avatar-button');
                          if (item) {
                            item.style.display = 'none';
                          }
                        }
                      })
                    ),
                    React.createElement('span', { className: 'character-avatar-name' }, character.name),
                    character.nickname
                      ? React.createElement('span', { className: 'character-avatar-nickname' }, character.nickname)
                      : null
                  )
                ),
              React.createElement(
                'button',
                {
                  className: 'character-comic-button',
                  onClick: () => handleOpenCharacterComic(),
                  title: 'Open the Character Bible'
                },
                React.createElement('img', {
                  src: 'https://pub-9466bb5132e74aeba333004ad0c21f21.r2.dev/characters/cover-thumb.webp',
                  alt: '',
                  className: 'character-comic-button__cover'
                }),
                React.createElement('span', { className: 'character-comic-button__label' }, 'Bible')
              )
            )
          ),
          React.createElement(
            'div',
            { className: 'filter-section' },
            React.createElement(
              'div',
              { className: 'filter-section-head' },
              React.createElement('span', { className: 'filter-section-icon' },
                React.createElement('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
                  React.createElement('rect', { x: 3, y: 5, width: 18, height: 16, rx: 2 }),
                  React.createElement('line', { x1: 3, y1: 10, x2: 21, y2: 10 }),
                  React.createElement('line', { x1: 8, y1: 3, x2: 8, y2: 7 }),
                  React.createElement('line', { x1: 16, y1: 3, x2: 16, y2: 7 })
                )
              ),
              React.createElement('span', { className: 'filter-section-label' }, 'Year'),
              React.createElement('span', { className: 'filter-section-hint' },
                selectedYear && selectedYear !== 'All'
                  ? ['Exploring ', React.createElement('b', { key: 'year-hint-b' }, selectedYear)]
                  : 'All years'
              )
            ),
            React.createElement(
              'div',
              { className: 'filter-pills filter-pills-scroll' },
              yearTags.map(year =>
                React.createElement(
                  'button',
                  {
                    key: `year-${year}`,
                    onClick: () => setSelectedYear(year),
                    className: `filter-pill ${selectedYear === year ? 'is-active' : ''}`
                  },
                  year
                )
              )
            )
          ),
          React.createElement(
            'div',
            { className: 'filter-section' },
            React.createElement(
              'div',
              { className: 'filter-section-head' },
              React.createElement('span', { className: 'filter-section-icon' },
                React.createElement('svg', { width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' },
                  React.createElement('path', { d: 'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z' }),
                  React.createElement('circle', { cx: 7.5, cy: 7.5, r: 1.5 })
                )
              ),
              React.createElement('span', { className: 'filter-section-label' }, 'Tag'),
              React.createElement('span', { className: 'filter-section-hint' },
                selectedTag && selectedTag !== 'All'
                  ? ['Tracking ', React.createElement('b', { key: 'tag-hint-b' }, selectedTag)]
                  : 'All tags'
              )
            ),
            React.createElement(
              'div',
              { className: 'filter-pills filter-pills-wrap' },
              regularTags.map(tag =>
                React.createElement(
                  'button',
                  {
                    key: `tag-${tag}`,
                    onClick: () => setSelectedTag(tag),
                    className: `filter-pill ${selectedTag === tag ? 'is-active' : ''}`
                  },
                  tag === 'All' ? 'All' : '#' + tag
                )
              )
            )
          )
        )
      )
    ),
    pinGallery && React.createElement(window.GlobePinGallery, {
      moments: pinGallery.moments,
      x: pinGallery.x,
      y: pinGallery.y,
      locationName: pinGallery.locationName,
      onEnter: function() {
        if (pinGalleryHideRef.current) {
          clearTimeout(pinGalleryHideRef.current);
          pinGalleryHideRef.current = null;
        }
      },
      onLeave: function() {
        if (window.hideGlobePinGallery) window.hideGlobePinGallery();
      },
      onSelect: function(m) {
        setPinGallery(null);
        focusClusterMoment(m);
      }
    }),
    hexCluster && React.createElement(window.HexClusterSheet, {
      moments: hexCluster.moments,
      sheetRef: hexClusterSheetRef,
      onClose: closeHexCluster,
      onSelect: focusClusterMoment
    }),
    popoverContent && React.createElement(window.MomentRevealOverlay, {
      title: popoverContent.title,
      snippet: popoverContent.snippet,
      fullLink: popoverContent.fullLink,
      onClose: () => { setPopoverContent(null); setCarouselDir(0); },
      id: popoverContent.id,
      image: popoverContent.image,
      imageAlt: popoverContent.imageAlt,
      isComic: popoverContent.isComic,
      gallery: popoverContent.gallery,
      carouselDir: carouselDir,
      overlayRef: popoverRef,
      dismissRef: dismissPopoverRef,
      onOpenPost: function(id) { handleOpenBlogPost(id, { skipCover: true }); }
    }),
    isBlogDrawerOpen && blogPostContent && (
      isComicEpisode(blogPostContent.postId || '', blogPostContent.title)
        ? React.createElement(
            window.ComicReader, 
            {
              content: blogPostContent,
              onClose: () => setIsBlogDrawerOpen(false)
            }
          )
        : isInteractiveEpisode(blogPostContent.postId || '', blogPostContent.title) 
          ? React.createElement(window.InteractiveEpisodeDrawer, {
              content: blogPostContent,
              onClose: () => setIsBlogDrawerOpen(false)
            })
          : React.createElement(window.BlogPostDrawer, {
              content: blogPostContent,
              onClose: () => setIsBlogDrawerOpen(false)
            })
    )
  );
};