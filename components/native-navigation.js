/* Native-feeling moment navigation: one compositor-driven photo transition, no
   layout writes during timeline scrolling. Timeline thumbnails are pre-cropped,
   so blend into the full-resolution hero rather than stretching either image. */
(function(){
  'use strict';
  const D=document;
  const mobile=()=>matchMedia('(max-width: 767px), (pointer: coarse)').matches;
  const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  const viewport=()=>({w:D.documentElement.clientWidth,h:window.innerHeight});
  const sourceSelector='.tl-entry[data-id]';
  const tapSelector='button,a[href],[role="button"],.atlas-era-preview-card';
  let pending=null,active=null,press=null,blocked=null;
  const usable=im=>im instanceof HTMLImageElement&&im.complete&&im.naturalWidth>0;
  const url=im=>im.currentSrc||im.src;
  const rect=el=>{
    if(!el?.isConnected)return null;
    const r=el.getBoundingClientRect(),v=viewport();
    const bounds={left:Math.max(0,r.left),top:Math.max(0,r.top),right:Math.min(v.w,r.right),bottom:Math.min(v.h,r.bottom)};
    for(let p=el.parentElement;p&&p!==D.body;p=p.parentElement){
      const css=getComputedStyle(p),b=p.getBoundingClientRect();
      if(/hidden|clip|auto|scroll/.test(css.overflowX)){bounds.left=Math.max(bounds.left,b.left);bounds.right=Math.min(bounds.right,b.right);}
      if(/hidden|clip|auto|scroll/.test(css.overflowY)){bounds.top=Math.max(bounds.top,b.top);bounds.bottom=Math.min(bounds.bottom,b.bottom);}
    }
    if(r.width<24||r.height<24||bounds.right-bounds.left<24||bounds.bottom-bounds.top<24)return null;
    const css=getComputedStyle(el);
    const radius=css.borderRadius==='0px'?getComputedStyle(el.parentElement).borderTopLeftRadius:css.borderTopLeftRadius;
    return {r,bounds,radius,fit:css.objectFit,pos:css.objectPosition};
  };
  const axis=(s,free)=>{
    if(s==='left'||s==='top')return 0;
    if(s==='right'||s==='bottom')return free;
    if(s?.endsWith('%'))return free*parseFloat(s)/100;
    if(s?.endsWith('px'))return parseFloat(s);
    return free/2;
  };
  function geometry(box,w,h,fitOverride){
    const {r}=box,fit=fitOverride||box.fit;
    const scale=fit==='contain'?Math.min(r.width/w,r.height/h):Math.max(r.width/w,r.height/h);
    const width=w*scale,height=h*scale,pos=(box.pos||'50% 50%').split(/\s+/);
    return {x:r.left+axis(pos[0],r.width-width),y:r.top+axis(pos[1],r.height-height),width,height};
  }
  const clip=box=>{
    const v=viewport(),b=box.bounds;
    return 'inset('+[b.top,v.w-b.right,v.h-b.bottom,b.left].map(n=>Math.max(0,n)+'px').join(' ')+' round '+(box.radius||'0px')+')';
  };
  const transform=(g,w,h)=>'translate3d('+g.x+'px,'+g.y+'px,0) scale('+g.width/w+','+g.height/h+')';
  function clearPress(){
    if(press?.el)press.el.classList.remove('wip-pressed');
    press=null;
  }
  D.addEventListener('pointerdown',e=>{
    blocked=null;clearPress();
    if(!mobile()||e.pointerType==='mouse'||!e.isPrimary)return;
    const el=e.target.closest?.(tapSelector);
    if(!el||el.matches(':disabled')||el.closest('#globeViz')&&!el.closest('.globe-photo-pin'))return;
    press={id:e.pointerId,el,x:e.clientX,y:e.clientY,moved:false};
    el.classList.add('wip-pressed');
  },{capture:true,passive:true});
  D.addEventListener('pointermove',e=>{
    if(!press||e.pointerId!==press.id)return;
    if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>10){
      press.moved=true;press.el.classList.remove('wip-pressed');
    }
  },{capture:true,passive:true});
  function endPress(e){
    if(!press||e.pointerId!==press.id)return;
    if(press.moved||e.type==='pointercancel')blocked={el:press.el,until:performance.now()+350};
    clearPress();
  }
  D.addEventListener('pointerup',endPress,{capture:true,passive:true});
  D.addEventListener('pointercancel',endPress,{capture:true,passive:true});
  window.addEventListener('blur',clearPress);
  D.addEventListener('click',e=>{
    if(!mobile()||!e.isTrusted)return;
    if(blocked&&e.detail!==0&&performance.now()<blocked.until&&blocked.el.contains(e.target)){
      e.preventDefault();e.stopImmediatePropagation();blocked=null;return;
    }
    const card=e.target.closest?.(sourceSelector);
    if(!card||e.detail===0)return;
    const photo=card.querySelector('.tl-entry__media img');
    const box=usable(photo)?rect(photo):null;
    // Keep the same scroll position even if the image has not decoded yet.
    pending={id:card.dataset.id,card,photo,box,time:performance.now()};
    const row=card.closest('.timeline-scroll');
    if(row)row.scrollTo({left:row.scrollLeft,behavior:'instant'});
  },true);
  function keepTimeline(id){
    return mobile()&&((pending?.id===String(id)&&performance.now()-pending.time<800)||active?.id===String(id));
  }
  function take(id){
    const next=pending;pending=null;
    return next?.id===String(id)&&performance.now()-next.time<800?next:null;
  }
  function attach(panel,id,onClose){
    const root=panel?.closest('.popover-backdrop');
    if(!root||!mobile())return null;
    const origin=take(id);
    const session={id:String(id),origin};
    active=origin?session:null;
    const hero=()=>panel.querySelector('.popover-image-enhanced');
    const scroll=panel.querySelector('.popover-content');
    const closeButton=panel.querySelector('.close-button');
    const edge=panel.querySelector('.wip-native-edge');
    let animations=[],layer=null,timer=0,epoch=0,closing=false,gesture=null,disposed=false,restore=false;
    const priorFocus=D.activeElement;
    const clear=()=>{
      epoch++;clearTimeout(timer);timer=0;
      animations.forEach(a=>a.cancel());animations=[];
      layer?.remove();layer=null;
      root.classList.remove('wip-native-moving','wip-native-edge-active');
      panel.style.removeProperty('--wip-edge-x');
      root.style.removeProperty('--wip-edge-opacity');
    };
    function run(list,ms,done){
      animations=list;
      const token=++epoch;
      const end=()=>{if(!disposed&&token===epoch){epoch++;clearTimeout(timer);done();}};
      timer=setTimeout(end,ms+90);
      Promise.allSettled(list.map(a=>a.finished)).then(end);
    }
    const add=(list,el,frames,ms,easing)=>{
      if(el?.animate)list.push(el.animate(frames,{duration:ms,easing,fill:'both'}));
    };
    function texture(im,from,to,ms,easing,list,opacityFrames,fromFit,toFit){
      const nw=im.naturalWidth,nh=im.naturalHeight;
      const a=geometry(from,nw,nh,fromFit),b=geometry(to,nw,nh,toFit);
      const w=Math.min(1600,Math.max(a.width,b.width)),h=w*nh/nw;
      const image=D.createElement('img');
      image.src=url(im);image.alt='';image.draggable=false;
      Object.assign(image.style,{width:w+'px',height:h+'px',transform:transform(a,w,h)});
      layer.appendChild(image);
      add(list,image,[{transform:transform(a,w,h)},{transform:transform(b,w,h)}],ms,easing);
      if(opacityFrames)add(list,image,opacityFrames,ms,'linear');
    }
    function morph(reverse){
      const im=hero(),src=origin?.photo;
      const cardBox=reverse?rect(src):origin?.box,heroBox=rect(im);
      if(!usable(src)||!cardBox||!heroBox||!panel.animate)return false;
      // If the reader has scrolled away from the hero, or switched gallery
      // photos, use the page slide rather than morphing unrelated content.
      if(reverse&&(scroll.scrollTop>24||im.dataset.wipOriginal!=='true'))return false;
      clear();root.classList.add('wip-native-moving');
      const from=reverse?heroBox:cardBox,to=reverse?cardBox:heroBox;
      const ms=reverse?320:410,easing='cubic-bezier(.22,.75,.18,1)',list=[];
      layer=D.createElement('div');layer.className='wip-native-photo-flight';layer.setAttribute('aria-hidden','true');
      layer.style.clipPath=clip(from);root.appendChild(layer);
      try{
        add(list,layer,[{clipPath:clip(from)},{clipPath:clip(to)}],ms,easing);
        // The timeline WebP is already center-cropped; preserve its aspect.
        texture(src,from,to,ms,easing,list,null,reverse?heroBox.fit:'cover',reverse?'cover':heroBox.fit);
        if(usable(im)){
          texture(im,from,to,ms,easing,list,reverse?[{opacity:1,offset:0},{opacity:1,offset:.2},{opacity:0,offset:.82},{opacity:0,offset:1}]:[{opacity:0,offset:0},{opacity:0,offset:.2},{opacity:1,offset:.75},{opacity:1,offset:1}],reverse?heroBox.fit:'cover',reverse?'cover':heroBox.fit);
        }
        add(list,layer,reverse?[{opacity:0,offset:0},{opacity:1,offset:.16},{opacity:1,offset:1}]:[{opacity:1,offset:0},{opacity:1,offset:.72},{opacity:0,offset:1}],ms,'linear');
        add(list,panel,reverse?[{opacity:1,offset:0},{opacity:.8,offset:.14},{opacity:0,offset:.8},{opacity:0,offset:1}]:[{opacity:0,offset:0},{opacity:0,offset:.12},{opacity:1,offset:.83},{opacity:1,offset:1}],ms,'linear');
        if(!reverse){
          for(const el of panel.querySelectorAll('.popover-title-enhanced,.popover-body-enhanced,.popover-footer-enhanced,.close-button,.popover-nav')){
            add(list,el,[{opacity:0,transform:'translate3d(0,12px,0)',offset:0},{opacity:0,transform:'translate3d(0,12px,0)',offset:.2},{opacity:1,transform:'translate3d(0,0,0)',offset:1}],ms,easing);
          }
        }
        run(list,ms,reverse?finish:clear);
        return true;
      }catch(_){list.forEach(a=>a.cancel());clear();return false;}
    }
    function finish(){
      restore=true;onClose();
      // Keep the final keyframe until React removes the modal.
      requestAnimationFrame(()=>{
        const card=origin?.card;
        if(card?.isConnected)card.focus({preventScroll:true});
        else if(priorFocus instanceof HTMLElement&&priorFocus.isConnected&&!root.contains(priorFocus))priorFocus.focus({preventScroll:true});
      });
    }
    function slide(reverse,x=0){
      clear();
      if(reduced()||!panel.animate){if(reverse)finish();return;}
      root.classList.add('wip-native-moving');
      const list=[],ms=reverse?260:300,w=viewport().w;
      add(list,panel,reverse?[{transform:'translate3d('+x+'px,0,0)',opacity:1},{transform:'translate3d('+w+'px,0,0)',opacity:1}]:[{transform:'translate3d(24px,0,0)',opacity:0},{transform:'translate3d(0,0,0)',opacity:1}],ms,'cubic-bezier(.22,.75,.18,1)');
      run(list,ms,reverse?finish:clear);
    }
    function requestClose(){
      if(closing||disposed)return;
      closing=true;
      if(reduced()){finish();return;}
      // A rapid close during entrance should not start from a stale rect.
      if(animations.length){slide(true);return;}
      if(!morph(true))slide(true);
    }
    const moveEdge=x=>{
      const w=viewport().w;
      root.classList.add('wip-native-edge-active');
      panel.style.setProperty('--wip-edge-x',clamp(x,0,w)+'px');
    };
    const down=e=>{
      if(closing||animations.length||e.pointerType==='mouse'||!e.isPrimary||reduced())return;
      gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastT:performance.now(),v:0,axis:null,dx:0};
    };
    const move=e=>{
      if(!gesture||e.pointerId!==gesture.id)return;
      const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
      if(!gesture.axis&&Math.max(Math.abs(dx),Math.abs(dy))>9){
        gesture.axis=dx>Math.abs(dy)*1.25?'x':'y';
        if(gesture.axis==='x'){try{edge.setPointerCapture(e.pointerId);}catch(_){}}
      }
      if(gesture.axis!=='x')return;
      const now=performance.now();
      gesture.v=(e.clientX-gesture.lastX)/Math.max(1,now-gesture.lastT);
      gesture.lastX=e.clientX;gesture.lastT=now;gesture.dx=Math.max(0,dx);
      moveEdge(gesture.dx);
    };
    function endEdge(e,cancelled){
      if(!gesture||e.pointerId!==gesture.id)return;
      const g=gesture;gesture=null;
      if(g.axis!=='x')return;
      if(!cancelled&&(g.dx>viewport().w*.33||(g.dx>44&&g.v>.55&&performance.now()-g.lastT<100))){
        closing=true;slide(true,g.dx);return;
      }
      clear();
      if(!panel.animate)return;
      const list=[];
      add(list,panel,[{transform:'translate3d('+g.dx+'px,0,0)'},{transform:'translate3d(0,0,0)'}],230,'cubic-bezier(.22,.75,.18,1)');
      root.classList.add('wip-native-moving');run(list,230,clear);
    }
    const up=e=>endEdge(e,false),cancel=e=>endEdge(e,true);
    edge?.addEventListener('pointerdown',down,{passive:true});
    edge?.addEventListener('pointermove',move,{passive:true});
    edge?.addEventListener('pointerup',up,{passive:true});
    edge?.addEventListener('pointercancel',cancel,{passive:true});
    function trap(e){
      if(e.key!=='Tab')return;
      const nodes=Array.from(panel.querySelectorAll('button:not(:disabled),a[href],[tabindex="0"]')).filter(el=>el.getClientRects().length);
      if(!nodes.length)return;
      if(e.shiftKey&&(D.activeElement===nodes[0]||!panel.contains(D.activeElement))){e.preventDefault();nodes[nodes.length-1].focus();}
      else if(!e.shiftKey&&(D.activeElement===nodes[nodes.length-1]||!panel.contains(D.activeElement))){e.preventDefault();nodes[0].focus();}
    }
    panel.addEventListener('keydown',trap);
    const im=hero();
    if(im&&usable(origin?.photo)){
      // Show the already decoded timeline art underneath a loading full image.
      const host=im.parentElement;
      host.style.backgroundImage='url('+JSON.stringify(url(origin.photo))+')';
      const removeFallback=()=>host.style.removeProperty('background-image');
      if(usable(im))removeFallback();else im.addEventListener('load',removeFallback,{once:true});
    }
    if(!reduced()&&!morph(false))slide(false);
    closeButton?.focus({preventScroll:true});
    return {requestClose,dispose(){
      disposed=true;clear();
      if(active===session)active=null;
      panel.removeEventListener('keydown',trap);
      edge?.removeEventListener('pointerdown',down);edge?.removeEventListener('pointermove',move);
      edge?.removeEventListener('pointerup',up);edge?.removeEventListener('pointercancel',cancel);
    }};
  }
  window.wipNative={attach,keepTimeline,mobile};
})();