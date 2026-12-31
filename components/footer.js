window.YEAR_TICK_POS = {
  1988: 8.3, 1994: 12.5,
  2004: 25, 2005: 29.5,
  2022: 41.7, 2023: 46,
  2024: 58.3,
  2025: 75,
  2026: 91.7
};

window.minimapDateToPercent = (date) => {
  const pos = window.YEAR_TICK_POS;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return 50;
  const t = d.getTime();
  const keys = Object.keys(pos).map(Number).sort((a, b) => a - b);
  const times = keys.map((y) => Date.UTC(y, 0, 1));
  if (t <= times[0]) return pos[keys[0]];
  if (t >= times[times.length - 1]) return pos[keys[keys.length - 1]];
  for (let i = 0; i < keys.length - 1; i += 1) {
    if (t >= times[i] && t <= times[i + 1]) {
      const u = (t - times[i]) / (times[i + 1] - times[i]);
      return pos[keys[i]] + (pos[keys[i + 1]] - pos[keys[i]]) * u;
    }
  }
  return 50;
};

window.MINIMAP_EDGE = 1.8;

window.minimapUToLeft = (u) => {
  const edge = window.MINIMAP_EDGE;
  return edge + Math.max(0, Math.min(1, u)) * (100 - edge * 2);
};

window.minimapLeftToU = (leftPercent) => {
  const edge = window.MINIMAP_EDGE;
  return Math.max(0, Math.min(1, (leftPercent - edge) / (100 - edge * 2)));
};

window.scrubTimelineToMinimapU = (u, smooth = true) => {
  const t = Math.max(0, Math.min(1, u));
  const container = document.querySelector('.timeline-scroll');
  if (!container) return;
  const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
  container.scrollTo({ left: t * maxScroll, behavior: smooth ? 'smooth' : 'auto' });
};

window.scrubTimelineToMinimapEvent = (event, smooth = true) => {
  const wrap = document.querySelector('.era-band-wrap');
  if (!wrap) return;
  const rect = wrap.getBoundingClientRect();
  if (rect.width <= 0) return;
  const clientX = (event.clientX != null) ? event.clientX
    : (event.changedTouches && event.changedTouches[0] ? event.changedTouches[0].clientX : null);
  if (clientX == null) return;
  const leftPercent = ((clientX - rect.left) / rect.width) * 100;
  window.scrubTimelineToMinimapU(window.minimapLeftToU(leftPercent), smooth);
};

window.syncMinimapPlayhead = (container) => {
  const playhead = document.querySelector('.era-playhead');
  if (!playhead || !container) return;

  const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
  const u = maxScroll <= 0 ? 1 : Math.max(0, Math.min(1, container.scrollLeft / maxScroll));
  playhead.style.left = `${window.minimapUToLeft(u)}%`;

  const yearEl = playhead.querySelector('.era-playhead__year');
  if (!yearEl || yearEl.offsetParent === null) return;
  const entries = container.querySelectorAll('.tl-entry[data-date]');
  if (entries.length === 0) return;
  const idx = Math.round(u * (entries.length - 1));
  const date = entries[idx].getAttribute('data-date');
  if (date) {
    yearEl.textContent = String(new Date(date).getUTCFullYear());
  }
};

window.resolveTimelineImg = (src) => {
  if (!src) return '';
  if (src.indexOf('attachment://') === 0) src = src.replace('attachment://', '');
  if (/^(https?:)?\/\//.test(src) || src.indexOf('data:') === 0) return src;
  return window.withBase ? window.withBase(src) : src;
};

window.collectMomentGallery = (moment) => {
  const items = [];
  const seen = {};
  const push = (photo, fallbackAlt) => {
    if (!photo) return;
    const raw = typeof photo === 'string' ? photo : photo.src;
    if (!raw) return;
    const src = window.resolveTimelineImg(raw);
    if (!src || seen[src]) return;
    seen[src] = true;
    items.push({
      src: src,
      alt: (typeof photo === 'string' ? fallbackAlt : photo.alt) || fallbackAlt || '',
      credit: typeof photo === 'string' ? '' : (photo.credit || '')
    });
  };
  if (moment && moment.image) {
    push({ src: moment.image, alt: moment.imageAlt || moment.title, credit: moment.caption || '' }, moment.title);
  }
  (moment && moment.gallery ? moment.gallery : []).forEach((p) => push(p, moment.title));
  return items;
};

window.Footer = ({ handleTimelineClick, selectedId, setSelectedId, selectedTag, selectedYear }) => {
  const [isExpanded, setIsExpanded] = React.useState(
    () => document.documentElement.classList.contains('touch-ui')
  );

  const motionRef=React.useRef({active:false,timer:null,until:0});
  const holdTimelineMotion=React.useCallback((ms=220)=>{
    if(!document.documentElement.classList.contains('touch-ui'))return;
    const motion=motionRef.current,now=Date.now();
    if(!motion.active){motion.active=true;window.dispatchEvent(new Event('wip-timeline-motion-start'));}
    motion.until=Math.max(motion.until,now+ms);
    if(motion.timer!==null)return;
    const release=()=>{
      const remaining=motion.until-Date.now();
      if(remaining>0){motion.timer=setTimeout(release,remaining);return;}
      motion.active=false;motion.timer=null;motion.until=0;
      window.dispatchEvent(new Event('wip-timeline-motion-end'));
    };
    motion.timer=setTimeout(release,Math.max(0,motion.until-now));
  },[]);
  const setTimelineExpanded=React.useCallback(next=>{
    holdTimelineMotion(530);
    setIsExpanded(next);
  },[holdTimelineMotion]);
  React.useEffect(()=>{
    window.dispatchEvent(new CustomEvent('wip-timeline-expanded',{detail:isExpanded}));
  },[isExpanded]);
  React.useEffect(()=>()=>{const motion=motionRef.current;if(motion.timer!==null)clearTimeout(motion.timer);if(motion.active)window.dispatchEvent(new Event('wip-timeline-motion-end'));},[]);
  React.useEffect(() => {
    const collapse = () => setTimelineExpanded(false);
    const expand = () => setTimelineExpanded(true);
    window.addEventListener('wip-footer-collapse', collapse);
    window.addEventListener('wip-footer-expand', expand);
    return () => {
      window.removeEventListener('wip-footer-collapse', collapse);
      window.removeEventListener('wip-footer-expand', expand);
    };
  }, []);

  // Filter moments by selectedTag and selectedYear
  const filteredMoments = React.useMemo(()=>window.momentsInTime.filter(moment => {
    const tagMatch = selectedTag === "All" || moment.tags.includes(selectedTag);
    const yearMatch = selectedYear === "All" || new Date(moment.date).getUTCFullYear().toString() === selectedYear;
    return tagMatch && yearMatch;
  }),[selectedTag,selectedYear]);

  // Group moments by year while preserving original order
  const momentsByYear = React.useMemo(()=>filteredMoments.reduce((acc, moment) => {
    const startDate = new Date(moment.date);
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + moment.stayDuration - 1);
    const startYear = startDate.getUTCFullYear().toString();
    const endYear = endDate.getUTCFullYear().toString();
    
    // Only add moment to its start year
    if (!acc[startYear]) {
      acc[startYear] = [];
    }
    acc[startYear].push(moment);
    
    return acc;
  }, {}),[filteredMoments]);

  // Get unique years from filtered moments
  const years = React.useMemo(()=>filteredMoments.length > 0 
    ? [...new Set(filteredMoments.map(moment => {
        const startDate = new Date(moment.date);
        return startDate.getUTCFullYear();
      }))].sort((a, b) => a - b)
    : [],[filteredMoments]);

  // Update timeline line width to span all entries (runs on layout change and resize/orientation)
  const updateTimelineLineWidth = React.useCallback(() => {
    const timelineLine = document.querySelector('.timeline-rail');
    if (timelineLine) timelineLine.style.width = ''; // use the actual track bounds
  }, []);

  // UseEffect to dynamically set timeline-line width and scroll to selected moment
  React.useEffect(() => {
    const timeline = document.querySelector('.timeline-track');
    const timelineLine = document.querySelector('.timeline-rail');
    const timelineContainer = document.querySelector('.timeline-scroll');

    const runUpdateLine = () => {
      updateTimelineLineWidth();
    };

    if (timeline && timelineLine) {
      runUpdateLine();
      requestAnimationFrame(runUpdateLine);
      const t = setTimeout(runUpdateLine, 150);
      const onOrientationChange = () => {
        setTimeout(runUpdateLine, 100);
        setTimeout(runUpdateLine, 400);
      };
      window.addEventListener('resize', runUpdateLine);
      window.addEventListener('orientationchange', onOrientationChange);
      return () => {
        clearTimeout(t);
        window.removeEventListener('resize', runUpdateLine);
        window.removeEventListener('orientationchange', onOrientationChange);
      };
    }
  }, [updateTimelineLineWidth, filteredMoments.length, years.length]);

  React.useEffect(() => {
    const container = document.querySelector('.timeline-scroll');
    if (!container) return;
    const scrollToLatest = () => {
      container.scrollTo({ left: container.scrollWidth, behavior: 'auto' });
    };
    const t = setTimeout(scrollToLatest, 300);
    return () => clearTimeout(t);
  }, []);

  React.useEffect(() => {
    const container=document.querySelector('.timeline-scroll');
    if(!container)return;
    const isTouch=document.documentElement.classList.contains('touch-ui');
    const minScale=isTouch?.88:.72;
    let entries=[],centers=[],viewportWidth=0,maxScroll=0,slot=190;
    let active=new Set(),focus=null,raf=null,settle=null,lastLeft=-1,lastPlayhead=-1;
    let lastUpdate=0,touching=false,userFling=false,touchStartLeft=0;
    const supportsScrollEnd='onscrollend' in container;
    const playhead=document.querySelector('.era-playhead'),compactDate=document.querySelector('.atlas-compact-date');
    const groups=[
      {nodes:Array.from(document.querySelectorAll('.era-tick')),key:'year',cls:'is-current',value:null},
      {nodes:Array.from(document.querySelectorAll('.era-seg,.atlas-era-preview-card')),key:'era',cls:'active',value:null}
    ];
    const setScale=(el,scale)=>{
      if(el._focusScale===scale)return;
      el._focusScale=scale;
      if(isTouch){if(el._media)el._media.style.setProperty('--atlas-card-scale',String(scale));}
      else el.style.setProperty('--focus-scale',String(scale));
    };
    const measure=()=>{
      entries=Array.from(container.querySelectorAll('.tl-entry'));
      const track=container.querySelector('.timeline-track'),origin=track?track.offsetLeft:0;
      viewportWidth=container.clientWidth;maxScroll=Math.max(0,container.scrollWidth-viewportWidth);
      if(entries[0])slot=entries[0].offsetWidth+(parseFloat(getComputedStyle(entries[0]).marginRight)||18);
      centers=entries.map(el=>{
        el._media=el.querySelector('.tl-entry__media');
        el._compactDate=new Date(el.dataset.date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
        return origin+el.offsetLeft+el.offsetWidth/2;
      });
      lastLeft=-1;
    };
    const nearestIndex=value=>{
      let lo=0,hi=centers.length;
      while(lo<hi){const mid=(lo+hi)>>1;if(centers[mid]<value)lo=mid+1;else hi=mid;}
      if(lo<=0)return 0;
      if(lo>=centers.length)return centers.length-1;
      return value-centers[lo-1]<=centers[lo]-value?lo-1:lo;
    };
    const syncFocus=el=>{
      if(focus===el&&el?.classList.contains('is-focus-0'))return;
      if(focus)focus.classList.remove('is-focus-0');
      focus=el;if(!el)return;
      el.classList.add('is-focus-0');
      for(const group of groups){
        const value=el.dataset[group.key];
        if(value===group.value)continue;
        group.value=value;
        for(const node of group.nodes){
          const selected=node.dataset[group.key]===value;
          node.classList.toggle(group.cls,selected);
          if(selected)node.setAttribute('aria-current','true');else node.removeAttribute('aria-current');
        }
      }
      if(compactDate)compactDate.textContent=el._compactDate;
    };
    const update=()=>{
      raf=null;lastUpdate=performance.now();
      const left=container.scrollLeft;if(left===lastLeft)return;lastLeft=left;
      if(!entries.length)return;
      const center=left+viewportWidth/2,index=nearestIndex(center);
      // Touch cards keep fixed cover geometry. Let the browser composite the
      // native fling without per-frame scale/style writes or shadow changes.
      if(!isTouch){
        const next=new Set();
        for(let j=Math.max(0,index-3);j<=Math.min(entries.length-1,index+3);j++){
          const el=entries[j],distance=(centers[j]-center)/slot;
          const scale=Math.round((minScale+(1-minScale)*Math.exp(-distance*distance/(2*.9*.9)))*100)/100;
          next.add(el);setScale(el,scale);
        }
        for(const el of active)if(!next.has(el))setScale(el,minScale);
        active=next;
      }
      syncFocus(entries[index]);
      if(playhead){
        const u=maxScroll<=0?1:Math.max(0,Math.min(1,left/maxScroll));
        const percent=window.minimapUToLeft(u);
        if(Math.abs(percent-lastPlayhead)>.08){lastPlayhead=percent;playhead.style.left=percent+'%';}
      }
    };
    const alignEra=()=>{
      if(!isTouch)return;
      for(const group of groups){
        for(const node of group.nodes){
          if(node.dataset[group.key]!==group.value)continue;
          const row=node.parentElement;if(!row||row.scrollWidth<=row.clientWidth)continue;
          const left=node.offsetLeft,right=left+node.offsetWidth;
          if(left<row.scrollLeft||right>row.scrollLeft+row.clientWidth)
            row.scrollTo({left:Math.max(0,left-(row.clientWidth-node.offsetWidth)/2),behavior:'smooth'});
        }
      }
    };
    const kick=()=>{if(raf===null)raf=requestAnimationFrame(update);};
    const finishScroll=()=>{
      if(settle!==null){clearTimeout(settle);settle=null;}
      if(touching)return;
      if(raf!==null){cancelAnimationFrame(raf);raf=null;}
      // Once native momentum is finished, gently center the closest card.
      // There is no JS-driven fling or per-card snapping during motion.
      if(isTouch&&userFling&&entries.length){
        userFling=false;
        const left=container.scrollLeft,index=nearestIndex(left+viewportWidth/2);
        const target=Math.max(0,Math.min(maxScroll,centers[index]-viewportWidth/2));
        if(Math.abs(target-left)>3&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
          holdTimelineMotion(340);
          container.scrollTo({left:target,behavior:'smooth'});
          return;
        }
      }
      lastLeft=-1;update();alignEra();
    };
    const debounceFinish=()=>{
      if(settle!==null)clearTimeout(settle);
      settle=setTimeout(finishScroll,180);
    };
    const onScroll=()=>{
      if(touching&&Math.abs(container.scrollLeft-touchStartLeft)>6)userFling=true;
      holdTimelineMotion(220);
      // Scroll-driven metadata is deliberately decoupled from the compositor.
      if(!isTouch||performance.now()-lastUpdate>=90)kick();
      if(!supportsScrollEnd)debounceFinish();
    };
    const onTouchStart=()=>{
      touching=true;userFling=false;touchStartLeft=container.scrollLeft;
      holdTimelineMotion(300);
      if(settle!==null){clearTimeout(settle);settle=null;}
    };
    const onTouchEnd=()=>{
      touching=false;
      if(!supportsScrollEnd&&userFling)debounceFinish();
    };
    const onResize=()=>{measure();kick();};
    measure();update();
    const eraRows=Array.from(document.querySelectorAll('.atlas-era-preview,.era-ticks'));
    const onEraScroll=()=>holdTimelineMotion(220);
    container.addEventListener('scroll',onScroll,{passive:true});
    container.addEventListener('scrollend',finishScroll,{passive:true});
    container.addEventListener('touchstart',onTouchStart,{passive:true});
    container.addEventListener('touchend',onTouchEnd,{passive:true});
    container.addEventListener('touchcancel',onTouchEnd,{passive:true});
    for(const row of eraRows)row.addEventListener('scroll',onEraScroll,{passive:true});
    window.addEventListener('resize',onResize);
    return ()=>{
      container.removeEventListener('scroll',onScroll);window.removeEventListener('resize',onResize);
      container.removeEventListener('scrollend',finishScroll);
      container.removeEventListener('touchstart',onTouchStart);
      container.removeEventListener('touchend',onTouchEnd);
      container.removeEventListener('touchcancel',onTouchEnd);
      for(const row of eraRows)row.removeEventListener('scroll',onEraScroll);
      if(raf!==null)cancelAnimationFrame(raf);if(settle!==null)clearTimeout(settle);
    };
  }, [filteredMoments,years,holdTimelineMotion]);

  React.useEffect(() => {
    const timelineContainer = document.querySelector('.timeline-scroll');
    if (!timelineContainer) return;

    // Selected cards are centered once. Do not run React state setters on
    // every scroll event; the timeline itself is the native scrolling surface.
    if (selectedId && !window.wipNative?.keepTimeline(selectedId)) {
      const selectedEntry = document.querySelector(`.tl-entry[data-id="${selectedId}"]`);
      if (selectedEntry) {
        const entryRect = selectedEntry.getBoundingClientRect();
        const containerRect = timelineContainer.getBoundingClientRect();
        const scrollOffset = entryRect.left + (entryRect.width / 2) - containerRect.left - (containerRect.width / 2);
        timelineContainer.scrollTo({
          left: timelineContainer.scrollLeft + scrollOffset,
          behavior: 'smooth'
        });
      }
    }

  }, [selectedId]);

  React.useEffect(() => {
    let dir = 0;
    let raf = null;
    let lastTs = 0;
    let holdTimer = null;
    const pxPerSec = 920;
    const holdDelay = 200;

    const getContainer = () => document.querySelector('.timeline-scroll');

    const setSnap = (on) => {
      const container = getContainer();
      if (!container) return;
      container.style.scrollSnapType = on ? '' : 'none';
    };

    const stepOneCard = (stepDir) => {
      const container = getContainer();
      if (!container) return;
      const entries = Array.from(container.querySelectorAll('.tl-entry'));
      if (entries.length === 0) return;
      const current = container.querySelector('.tl-entry.is-focus-0') || entries[0];
      const idx = entries.indexOf(current);
      const next = entries[Math.max(0, Math.min(entries.length - 1, idx + stepDir))];
      if (!next || next === current) return;
      const entryRect = next.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      container.scrollTo({
        left: container.scrollLeft + entryRect.left + entryRect.width / 2 - containerRect.width / 2,
        behavior: 'smooth'
      });
    };

    const tick = (now) => {
      const container = getContainer();
      if (!container || dir === 0) {
        raf = null;
        lastTs = 0;
        return;
      }
      const dt = lastTs ? Math.min(0.05, (now - lastTs) / 1000) : 1 / 60;
      lastTs = now;
      container.scrollLeft += dir * pxPerSec * dt;
      raf = requestAnimationFrame(tick);
    };

    const isTyping = (event) => {
      const tag = event.target && event.target.tagName;
      return /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(tag || '') || (event.target && (event.target.isContentEditable || event.target.closest('[role="button"]')));
    };

    const onKeyDown = (event) => {
      if (isTyping(event)) return;
      if (document.body.classList.contains('comic-is-open')) return;
      if (document.querySelector('.popover-backdrop')) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        if (event.repeat) return;
        dir = event.key === 'ArrowRight' ? 1 : -1;
        if (holdTimer) clearTimeout(holdTimer);
        holdTimer = setTimeout(() => {
          holdTimer = null;
          setSnap(false);
          lastTs = 0;
          if (!raf) raf = requestAnimationFrame(tick);
        }, holdDelay);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const current = document.querySelector('.tl-entry.is-focus-0');
        if (current) current.click();
      }
    };

    const onKeyUp = (event) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      const wasDir = dir;
      if ((event.key === 'ArrowRight' && dir === 1) || (event.key === 'ArrowLeft' && dir === -1)) {
        dir = 0;
      }
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
        if (wasDir !== 0) stepOneCard(wasDir);
      }
      setSnap(true);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dir = 0;
      if (holdTimer) clearTimeout(holdTimer);
      setSnap(true);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [handleTimelineClick]);

  // Pointer-driven scrub (desktop) + swipe to reveal eras (touch).
  React.useEffect(() => {
    const bandWrap = document.querySelector('.era-band-wrap');
    const footer = document.querySelector('.wip-footer');
    if (!footer) return;

    const isTouch = document.documentElement.classList.contains('touch-ui');

    let bandPointerId = null;
    let bandStartX = 0;
    let bandStartY = 0;
    let bandDragging = false;

    const bandScrubTo = (clientX, smooth) => {
      const rect = bandWrap.getBoundingClientRect();
      if (rect.width <= 0) return;
      const leftPercent = ((clientX - rect.left) / rect.width) * 100;
      window.scrubTimelineToMinimapU(window.minimapLeftToU(leftPercent), smooth);
    };

    const onBandPointerDown = (event) => {
      if (isTouch && footer.classList.contains('is-expanded')) return;
      event.stopPropagation();
      if (bandPointerId !== null) return;
      bandPointerId = event.pointerId;
      bandStartX = event.clientX;
      bandStartY = event.clientY;
      bandDragging = false;
      try { bandWrap.setPointerCapture(event.pointerId); } catch (_) {}
      bandScrubTo(event.clientX, true);
    };

    const onBandPointerMove = (event) => {
      if (event.pointerId !== bandPointerId) return;
      event.stopPropagation();
      const dx = event.clientX - bandStartX;
      const dy = event.clientY - bandStartY;
      if (!bandDragging && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
        bandDragging = Math.abs(dx) >= Math.abs(dy);
      }
      if (bandDragging) bandScrubTo(event.clientX, false);
    };

    const onBandPointerUp = (event) => {
      if (event.pointerId !== bandPointerId) return;
      event.stopPropagation();
      try { bandWrap.releasePointerCapture(event.pointerId); } catch (_) {}
      bandPointerId = null;
      bandDragging = false;
    };

    // The timeline owns only gestures that BEGIN on its interactive surface.
    // Preserve finger identity, cancel multi-touch and let horizontal
    // swipes keep scrubbing instead of toggling the panel.
    let swipe=null,suppressClickUntil=0;
    const clearDrag=()=>{
      footer.classList.remove('is-dragging');
      footer.style.removeProperty('--atlas-story-offset');
    };
    const onTouchStart=event=>{
      if(!isTouch||event.touches.length!==1||!event.target.closest('.atlas-sheet-handle,.timeline-scroll,.era-minimap,.atlas-era-preview')){
        swipe=null;return;
      }
      const t=event.touches[0];
      holdTimelineMotion(240);
      const drawer=footer.querySelector('.atlas-story-drawer'),handle=footer.querySelector('.atlas-sheet-handle');
      swipe={id:t.identifier,x:t.clientX,y:t.clientY,axis:null,
        expanded:footer.classList.contains('is-expanded'),height:drawer&&handle?drawer.offsetHeight-handle.offsetHeight:0};
    };
    const onTouchMove=event=>{
      if(!swipe)return;
      if(event.touches.length!==1){swipe=null;clearDrag();return;}
      const t=Array.from(event.touches).find(t=>t.identifier===swipe.id);
      if(!t){swipe=null;clearDrag();return;}
      const dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;
      if(!swipe.axis&&Math.max(Math.abs(dx),Math.abs(dy))>10)
        swipe.axis=Math.abs(dy)>Math.abs(dx)*1.2?'y':'x';
      if(swipe.axis==='y'){
        holdTimelineMotion(240);
        // CSS touch-action owns the axis; no blocking touchmove listener.
        if(swipe.height){
          footer.classList.add('is-dragging');
          const offset=Math.max(0,Math.min(swipe.height,(swipe.expanded?0:swipe.height)+dy));
          footer.style.setProperty('--atlas-story-offset',offset+'px');
        }
      }
    };
    const onTouchEnd=event=>{
      if(!swipe)return;
      const t=Array.from(event.changedTouches).find(t=>t.identifier===swipe.id);
      if(!t)return;
      const dx=t.clientX-swipe.x,dy=t.clientY-swipe.y;
      if(swipe.axis==='y'&&Math.abs(dy)>=30&&Math.abs(dy)>Math.abs(dx)*1.2){
        suppressClickUntil=Date.now()+350;
        setTimelineExpanded(dy<0);
      }
      swipe=null;
      footer.classList.remove('is-dragging');
      holdTimelineMotion(530);
      requestAnimationFrame(clearDrag);
    };
    const onTouchCancel=()=>{swipe=null;clearDrag();};
    const onGestureClick=event=>{
      if(Date.now()<suppressClickUntil){event.preventDefault();event.stopPropagation();}
    };
    footer.addEventListener('click',onGestureClick,true);
    footer.addEventListener('touchstart',onTouchStart,{capture:true,passive:true});
    footer.addEventListener('touchmove',onTouchMove,{capture:true,passive:true});
    footer.addEventListener('touchend',onTouchEnd,{capture:true,passive:true});
    footer.addEventListener('touchcancel',onTouchCancel,{capture:true,passive:true});

    if (bandWrap) {
      bandWrap.addEventListener('pointerdown', onBandPointerDown);
      bandWrap.addEventListener('pointermove', onBandPointerMove);
      bandWrap.addEventListener('pointerup', onBandPointerUp);
      bandWrap.addEventListener('pointercancel', onBandPointerUp);
    }

    return () => {
      clearDrag();
      footer.removeEventListener('touchstart',onTouchStart,true);
      footer.removeEventListener('touchmove',onTouchMove,true);
      footer.removeEventListener('touchend',onTouchEnd,true);
      footer.removeEventListener('touchcancel',onTouchCancel,true);
      footer.removeEventListener('click',onGestureClick,true);
      if (bandWrap) {
        bandWrap.removeEventListener('pointerdown', onBandPointerDown);
        bandWrap.removeEventListener('pointermove', onBandPointerMove);
        bandWrap.removeEventListener('pointerup', onBandPointerUp);
        bandWrap.removeEventListener('pointercancel', onBandPointerUp);
      }
    };
  }, []);

  // Helper function for tooltip full date
  const formatFullDateRange = (startDate, duration) => {
    const start = new Date(startDate);
    const end = new Date(start);
    end.setDate(start.getDate() + duration - 1);
    const options = { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
    return `${start.toLocaleDateString('en-US', options)} – ${end.toLocaleDateString('en-US', options)}`;
  };

  // Era for a given year
  const ERA_DEFS = [
    { key: 'varna',       label: 'Varna',       years: "'88–'94",          start: '1988-01-01', end: '1994-11-23' },
    { key: 'sofia',       label: 'Sofia',       years: "'94–'04",          start: '1994-11-24', end: '2004-07-31' },
    { key: 'osseo',       label: 'Osseo',       years: "'04",              start: '2004-08-01', end: '2005-01-31' },
    { key: 'chicago',     label: 'Chicago',     years: "'05–'21",          start: '2005-02-01', end: '2021-12-31' },
    { key: 'medellin',    label: 'Medellín',    years: "'22",              start: '2022-07-01', end: '2022-12-31' },
    { key: 'florida',     label: 'Florida',     years: "Jan–Aug '23",      start: '2023-01-01', end: '2023-08-08' },
    { key: 'odyssey',     label: 'Odyssey',     years: "Aug–Oct '23",      start: '2023-08-09', end: '2023-10-31' },
    { key: 'americas',    label: 'Americas',    years: "May '24–Aug '25",  start: '2024-05-01', end: '2025-08-12' },
    { key: 'runner',      label: 'Runner',      years: "Aug–Sep '25",      start: '2025-08-13', end: '2025-09-23' },
    { key: 'return',      label: 'Return',      years: "Sep–Nov '25",      start: '2025-09-24', end: '2025-11-03' },
    { key: 'islands',     label: 'Islands',     years: "Nov '25–Feb '26",  start: '2025-11-04', end: '2026-02-27' },
    { key: 'sovereignty', label: 'Sovereign',   years: "Feb '26–",         start: '2026-02-28', end: '2026-12-31' }
  ];
  window.ERA_DEFS = ERA_DEFS;
  const eraForDate = (dateStr) => {
    const d = new Date(dateStr).getTime();
    for (const era of ERA_DEFS) {
      if (d >= new Date(era.start).getTime() && d <= new Date(era.end).getTime()) return era.label;
    }
    return 'Nomad';
  };
  const eraKeyForDate = (dateStr) => {
    const d = new Date(dateStr).getTime();
    for (const era of ERA_DEFS) {
      if (d >= new Date(era.start).getTime() && d <= new Date(era.end).getTime()) return era.key;
    }
    return 'nomad';
  };

  // ISO 3166-ish country / US-state code map for the short location badge
  const COUNTRY_CODES = {
    'bulgaria': 'BG', 'greece': 'GR', 'lebanon': 'LB', 'jordan': 'JO',
    'turkey': 'TR', 'thailand': 'TH', 'vietnam': 'VN', 'philippines': 'PH',
    'indonesia': 'ID', 'spain': 'ES', 'portugal': 'PT', 'mexico': 'MX',
    'colombia': 'CO', 'brazil': 'BR', 'singapore': 'SG',
    'united arab emirates': 'AE', 'japan': 'JP',
    'texas': 'TX', 'colorado': 'CO', 'florida': 'FL', 'california': 'CA',
    'illinois': 'IL', 'wisconsin': 'WI', 'louisiana': 'LA', 'utah': 'UT',
    'hawaii': 'HI', 'tennessee': 'TN'
  };
  const shortLocation = (name) => {
    if (!name) return '';
    const parts = name.split(',').map(s => s.trim());
    if (parts.length < 2) return name;
    const city = parts[0];
    const region = parts.slice(1).join(',').trim();
    const key = region.toLowerCase();
    const code = COUNTRY_CODES[key];
    if (code) return `${city}, ${code}`;
    if (region.length <= 3) return `${city}, ${region}`;
    return `${city}, ${region}`;
  };

  // Short month + 2-digit year: "Nov '88"
  const formatShortMonthYear = (dateStr) => {
    const d = new Date(dateStr);
    const month = d.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }).toUpperCase();
    return `${month} ${d.getUTCDate()}`;
  };

  // Short duration from formattedDuration: "6 years" -> "6 yrs", "30 d" stays, "1 day" -> "1 d"
  const formatShortDuration = (formattedDuration) => {
    if (!formattedDuration) return '';
    const s = String(formattedDuration);
    return s
      .replace(/\byears?\b/gi, 'yrs')
      .replace(/\bmonths?\b/gi, 'mo')
      .replace(/\bdays?\b/gi, 'd')
      .replace(/\band\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  // Resolve an image URL the same way the old render did (attachment:// -> withBase)
  const resolveImg = (src) => {
    if (!src) return '';
    if (src.indexOf('attachment://') === 0) src = src.replace('attachment://', '');
    if (/^(https?:)?\/\//.test(src) || src.indexOf('data:') === 0) return src;
    return window.withBase ? window.withBase(src) : src;
  };

  // Jump the timeline scroll to the first entry of a given year
  const jumpToYear = (year) => {
    const container = document.querySelector('.timeline-scroll');
    if (!container) return;
    const target = container.querySelector(`.tl-entry[data-year="${year}"]`) ||
                   container.querySelector(`.tl-year[data-year="${year}"]`);
    if (target) {
      const targetRect = target.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const offset = targetRect.left + (targetRect.width / 2) - (containerRect.width / 2);
      container.scrollTo({ left: container.scrollLeft + offset, behavior: 'smooth' });
    }
  };

  // Jump to the first entry of an era (by its starting year)
  const jumpToEra = (era) => {
    const container = document.querySelector('.timeline-scroll');
    if (!container) return;
    const target = Array.from(container.querySelectorAll('.tl-entry')).find(el => el.dataset.era === era.key);
    if (!target) return;
    const rect = target.getBoundingClientRect(), viewport = container.getBoundingClientRect();
    container.scrollTo({ left: container.scrollLeft + rect.left + rect.width / 2 - viewport.left - viewport.width / 2, behavior: 'smooth' });
  };

  // Era definitions for the minimap
  const ERAS = ERA_DEFS;
  const eraArt = React.useMemo(()=>Object.fromEntries(ERAS.map(era => {
    const moments = (window.momentsInTime || []).filter(m => eraKeyForDate(m.date) === era.key && !m.isComic && m.image);
    const m = moments.find(m => m.stayDuration >= 30) || moments[0];
    return [era.key, m ? resolveImg(m.image) : null];
  })),[]);
  // Years that get a tick on the minimap (every year that has entries, deduped)
  const minimapYears = years.length > 0
    ? [...new Set(years)].sort((a, b) => a - b)
    : [];
  const minYear = minimapYears.length > 0 ? minimapYears[0] : 1988;
  const maxYear = minimapYears.length > 0 ? minimapYears[minimapYears.length - 1] : 2026;
  const yearToPercent = (y) => window.YEAR_TICK_POS[y] != null ? window.YEAR_TICK_POS[y] : 50;

  // Determine the active era based on the currently selected moment
  const selectedMoment = selectedId && (
    filteredMoments.find((x) => x.id === selectedId) ||
    (window.momentsInTime || []).find((x) => x.id === selectedId)
  );
  const playheadMoment = selectedMoment || (filteredMoments.length ? filteredMoments[filteredMoments.length - 1] : null);
  const activeEraKey = playheadMoment ? eraKeyForDate(playheadMoment.date) : 'nomad';
  const playheadPercent = playheadMoment ? window.minimapDateToPercent(playheadMoment.date) : null;
  const playheadYear = playheadMoment ? new Date(playheadMoment.date).getUTCFullYear() : null;

  // Memoize the entire card track; opening the drawer does not reconstruct
  // dates, gallery metadata, image props, or hundreds of React elements.
  const selectMomentRef=React.useRef(handleTimelineClick);
  selectMomentRef.current=handleTimelineClick;
  const cardTrack=React.useMemo(()=>React.createElement(
        'div',
        { className: 'timeline-track' },
        React.createElement('div', { className: 'timeline-rail' }),
        filteredMoments.length === 0
          ? React.createElement('div', { className: 'timeline-empty' }, 'No adventures found for the selected filters')
          : years.map((year, index) => {
              const yearMoments = momentsByYear[year] || [];
              if (yearMoments.length === 0) return null;
              return [
                React.createElement(
                  'div',
                  {
                    key: `year-${year}`,
                    className: 'tl-year',
                    'data-year': year,
                    style: { '--i': index }
                  },
                  React.createElement('div', { className: 'tl-year__label' }, String(year)),
                  React.createElement('div', { className: 'tl-year__node' },
                    React.createElement('div', { className: 'tl-year__dot' })
                  )
                ),
                ...yearMoments.map((moment, mIdx) => {
                  const fullDateRange = formatFullDateRange(moment.date, moment.stayDuration);
                  const isComic = moment.isComic && moment.fullLink !== '#';
                  const isPost = !moment.isComic && moment.fullLink !== '#';
                  const coverThumb = isComic
                    ? resolveImg((moment.cover || moment.fullLink.replace(/\/$/, '') + '/cover.webp').replace(/cover\.webp$/, 'cover-thumb.webp'))
                    : null;
                  const coverFull = isComic
                    ? resolveImg(moment.cover || (moment.fullLink.replace(/\/$/, '') + '/cover.webp'))
                    : null;
                  const imgSrc = coverThumb || resolveImg(moment.image);
                  const galleryCount = !isComic ? window.collectMomentGallery(moment).length : 0;

                  return React.createElement(
                    'article',
                    {
                      key: `${moment.id}-${year}`,
                      className: `tl-entry ${isComic ? 'tl-entry--comic' : ''} ${selectedId === moment.id ? 'selected' : ''}`,
                      'data-id': moment.id,
                      'data-year': year,
                      'data-era': eraKeyForDate(moment.date),
                      'data-date': new Date(moment.date).toISOString(),
                      role:'button', tabIndex:0,
                      'aria-label':[moment.timelineHighlight || moment.title,moment.location && moment.location.name,fullDateRange].filter(Boolean).join(', '),
                      onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();selectMomentRef.current(moment);}},
                      onClick: () => { selectMomentRef.current(moment); },
                      style: { '--i': index + 1 + mIdx }
                    },

                    React.createElement(
                      'div',
                      { className: 'tl-entry__media' },
                      isComic && React.createElement('span', { className: 'comic-ribbon' }, 'Comic'),
                      isPost && !moment.image && React.createElement('span', { className: 'tl-entry__post-badge' }, 'Read'),
                      imgSrc
                        ? React.createElement('img', {
                            src: window.timelineCardImages?.[moment.id] ? window.withBase(window.timelineCardImages[moment.id]) : window.imageUrl(imgSrc),
                            decoding: 'async',
                            alt: moment.imageAlt || moment.title,
                            width: 640,
                            height: 1000,
                            loading: 'lazy',
                            onError: function(e) {
                              const fallback = window.imageUrl(coverFull || imgSrc);
                              if (fallback && e.target.getAttribute('src') !== fallback && !e.target.dataset.coverRetried) {
                                e.target.dataset.coverRetried='true';
                                e.target.src = fallback;
                              } else {
                                var media = e.target.parentElement;
                                if (media) media.classList.add('tl-entry__media-fallback');
                                e.target.style.display = 'none';
                              }
                            }
                          })
                        : React.createElement('div', { className: 'tl-entry__placeholder' }, '✦'),
                      !isComic && moment.location && moment.location.name && React.createElement('span', {className:'atlas-location-chip',title:moment.location.name},
                        React.createElement('svg',{width:13,height:13,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,'aria-hidden':'true'},React.createElement('path',{d:'M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z'}),React.createElement('circle',{cx:12,cy:10,r:2})),
                        React.createElement('span',null,shortLocation(moment.location.name))),
                      galleryCount > 1 && React.createElement('span',{className:'atlas-photo-count','aria-label':galleryCount+' photos'},
                        React.createElement('svg',{width:13,height:13,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.7,'aria-hidden':'true'},React.createElement('rect',{x:3,y:3,width:18,height:18,rx:2}),React.createElement('circle',{cx:8.5,cy:8.5,r:1.5}),React.createElement('path',{d:'m21 15-5-5L5 21'})),String(galleryCount)),
                      React.createElement(
                        'div',
                        { className: 'tl-entry__card' },
                        React.createElement(
                          'div',
                          { className: 'tl-entry__title', title: fullDateRange },
                          moment.timelineHighlight || moment.title
                        ),
                        !isComic && moment.tags && moment.tags.length > 0 && React.createElement('div',{className:'atlas-card-tags'},moment.tags.slice(0,3).join(' · ')),
                        React.createElement(
                          'div',
                          { className: 'tl-entry__meta' },
                          React.createElement('span', { className: 'atlas-card-date' }, new Date(moment.date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'})),
                          !isComic && moment.formattedDuration && React.createElement('span', { className: 'tl-entry__meta-sep' }),
                          !isComic && moment.formattedDuration && React.createElement('span', null, formatShortDuration(moment.formattedDuration))
                        )
                      )
                    ),

                    React.createElement('div', { className: 'tl-entry__node' },
                      React.createElement('div', { className: 'tl-entry__dot' }),
                      React.createElement('time', { className: 'tl-entry__date', dateTime:new Date(moment.date).toISOString().slice(0,10), title:fullDateRange }, formatShortMonthYear(moment.date))
                    )
                  );
                })
              ];
            }).flat()
      ),[filteredMoments,years,momentsByYear,selectedId]);
  const eraPreview=React.createElement('div',{className:'atlas-era-preview',role:'navigation','aria-label':'Explore eras',inert:!isExpanded?'':undefined,'aria-hidden':!isExpanded?true:undefined},
    ERAS.map(era=>React.createElement('button',{
      key:era.key,type:'button',className:'atlas-era-preview-card era-seg--'+era.key+(activeEraKey===era.key?' active':''),
      'data-era':era.key,disabled:!filteredMoments.some(m=>eraKeyForDate(m.date)===era.key),
      onClick:()=>jumpToEra(era),'aria-label':'Jump to '+era.label
    },eraArt[era.key]&&React.createElement('img',{src:window.imageUrl(eraArt[era.key]),loading:'lazy',decoding:'async',alt:''}),
    React.createElement('span',{className:'atlas-era-preview-title'},era.label),
    React.createElement('span',{className:'atlas-era-preview-years'},era.years))));
  return React.createElement(React.Fragment,null,
    React.createElement('div',{className:'atlas-timeline-backdrop'+(isExpanded?' is-expanded':''),'aria-hidden':'true',onClick:()=>setTimelineExpanded(false)}),
    React.createElement('footer',{className:'wip-footer'+(isExpanded?' is-expanded':'')},
      React.createElement('div',{className:'atlas-story-viewport'},
        React.createElement('div',{className:'atlas-story-drawer'},
          React.createElement('button',{type:'button',className:'atlas-sheet-handle','aria-expanded':isExpanded,'aria-label':isExpanded?'Collapse timeline':'Expand timeline',onClick:()=>setTimelineExpanded(v=>!v)},
            React.createElement('span',{className:'atlas-sheet-grip','aria-hidden':'true'}),
            React.createElement('span',{className:'atlas-compact-date'},playheadMoment?new Date(playheadMoment.date).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}):'Timeline')),
          React.createElement('div',{className:'timeline-scroll',inert:!isExpanded&&document.documentElement.classList.contains('touch-ui')?'':undefined,'aria-hidden':!isExpanded&&document.documentElement.classList.contains('touch-ui')?true:undefined},cardTrack),
          eraPreview
        )
      ),

    React.createElement(
      'div',
      { className: 'era-minimap', role: 'navigation', 'aria-label': 'Lifetime eras' },
      React.createElement(
        'div',
        { className: 'era-ticks' },
        minimapYears.map(y => React.createElement(
          'button',
          {
            key: `tick-${y}`,
            type: 'button',
            className: `era-tick ${playheadYear === Number(y) ? 'is-current' : ''}`,
            'data-year':y,
            style: { left: `${yearToPercent(y)}%` },
            onClick: (event) => { event.stopPropagation(); setTimelineExpanded(true); jumpToYear(y); },
            'aria-label': `Jump to ${y}`
          },
          String(y)
        ))
      ),
      React.createElement(
        'div',
        {
          className: 'era-band-wrap',
          style: { touchAction: document.documentElement.classList.contains('touch-ui') ? 'pan-x' : 'none' },
          onClick: (event) => {
            if (document.documentElement.classList.contains('touch-ui')) return;
            window.scrubTimelineToMinimapEvent(event);
          }
        },
        React.createElement(
          'div',
          { className: 'era-band' },
          ...ERAS.map(era => React.createElement(
            'button',
            {
              key: era.key,
              type: 'button',
              className: `era-seg era-seg--${era.key} ${activeEraKey === era.key ? 'active' : ''}`,
              'data-era':era.key,
              disabled:!filteredMoments.some(m=>eraKeyForDate(m.date)===era.key),
              onClick: (event) => { event.stopPropagation(); setTimelineExpanded(true); jumpToEra(era); },
              'aria-label': `Jump to ${era.label}`
            },
            eraArt[era.key] && React.createElement('img',{className:'atlas-era-art',src:window.imageUrl(eraArt[era.key]),loading:'lazy',decoding:'async',alt:'',onError:e=>{e.currentTarget.style.display='none';}}),
            React.createElement('span', { className: 'era-seg__label' }, era.label),
            React.createElement('span', { className: 'era-seg__years' }, era.years)
          ))
        ),
        playheadPercent != null && React.createElement(
          'div',
          {
            className: 'era-playhead',
            style: { left: `${playheadPercent}%` },
            title: playheadMoment ? `Now: ${playheadMoment.title}` : undefined,
            'aria-hidden': true
          },
          playheadYear != null && React.createElement('span', { className: 'era-playhead__year' }, String(playheadYear))
        )
      )
    )
  ));
};
