'use strict';
(function(){
 const host=document.getElementById('communityVideos');
 if(!host)return;
 const seen=new WeakSet();
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   const card=entry.target,video=card.querySelector('video');
   if(!video)continue;
   if(entry.isIntersecting&&entry.intersectionRatio>=0.65){
    document.querySelectorAll('#communityVideos video').forEach(other=>{if(other!==video)other.pause()});
    video.muted=true;
    const play=video.play();
    if(play&&typeof play.catch==='function')play.catch(()=>{});
    card.classList.add('is-active');
   }else{
    video.pause();
    card.classList.remove('is-active');
   }
  }
 },{threshold:[0,.25,.65,1]});
 function icon(path){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'}
 function enhance(card){
  if(seen.has(card))return;
  const video=card.querySelector('video');
  if(!video)return;
  seen.add(card);
  card.classList.add('short-feed-card');
  video.muted=true;video.autoplay=true;video.playsInline=true;video.loop=true;video.controls=false;video.preload='metadata';
  const stage=document.createElement('div');stage.className='short-video-stage';
  video.parentNode.insertBefore(stage,video);stage.append(video);
  const controls=document.createElement('div');controls.className='short-video-controls';
  const sound=document.createElement('button');sound.type='button';sound.className='short-control';sound.setAttribute('aria-label','Turn sound on');sound.innerHTML=icon('M11 5 6 9H3v6h3l5 4z M15 9a5 5 0 0 1 0 6 M18 6a9 9 0 0 1 0 12');
  sound.addEventListener('click',()=>{video.muted=!video.muted;sound.classList.toggle('selected',!video.muted);sound.setAttribute('aria-label',video.muted?'Turn sound on':'Mute video');});
  const playback=document.createElement('button');playback.type='button';playback.className='short-control';playback.setAttribute('aria-label','Pause video');playback.innerHTML=icon('M8 5v14M16 5v14');
  playback.addEventListener('click',()=>{if(video.paused){video.play().catch(()=>{});playback.innerHTML=icon('M8 5v14M16 5v14');playback.setAttribute('aria-label','Pause video')}else{video.pause();playback.innerHTML=icon('M8 5l11 7-11 7z');playback.setAttribute('aria-label','Play video')}});
  controls.append(sound,playback);stage.append(controls);
  video.addEventListener('click',()=>{if(video.paused)video.play().catch(()=>{});else video.pause()});
  observer.observe(card);
 }
 function scan(){host.querySelectorAll('.community-video-card').forEach(enhance)}
 scan();
 new MutationObserver(scan).observe(host,{childList:true,subtree:true});
 const refresh=document.getElementById('refreshVideos');
 refresh?.addEventListener('click',()=>{document.querySelectorAll('#communityVideos video').forEach(v=>v.pause())});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)document.querySelectorAll('#communityVideos video').forEach(v=>v.pause())});
})();
