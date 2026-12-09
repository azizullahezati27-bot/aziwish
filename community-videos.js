'use strict';
(function(){
 const $=id=>document.getElementById(id),cfg=window.AZI_SUPABASE_CONFIG;
 const bucket='aziwish-user-videos',host=$('communityVideos');
 let db=null;
 if(!host)return;
 function el(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x}
 function addIcon(button,path){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','icon');svg.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',path);svg.append(p);button.prepend(svg)}
 function showCounts(node,views,downloads){node.textContent='Views: '+Number(views||0).toLocaleString()+' · Downloads: '+Number(downloads||0).toLocaleString()+''}
 async function recordEvent(videoId,eventKind){
  const {data,error}=await db.rpc('record_azi_user_video_event',{target_video:videoId,event_kind:eventKind});
  if(error)throw error;
  return Array.isArray(data)?data[0]:data;
 }
 function saveBlob(blob,title,mimeType){
  const url=URL.createObjectURL(blob),a=el('a');
  const safe=(title||'aziwish-video').replaceAll('/','-').replaceAll('\\','-').slice(0,80);
  const ext=({'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'}[mimeType]||'mp4');
  a.href=url;a.download=safe+'.'+ext;a.style.display='none';document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async function downloadVideo(item,button,counts){
  const original=button.textContent;button.disabled=true;button.textContent='Preparing download…';
  try{
   const {data:blob,error}=await db.storage.from(bucket).download(item.object_path);
   if(error)throw error;
   const stats=await recordEvent(item.id,'download');
   showCounts(counts,stats?.views_count,stats?.downloads_count);
   saveBlob(blob,item.title,item.mime_type);
   button.textContent='Download started';
  }catch(e){button.textContent='Download failed';button.title=e.message||'خطا در دانلود'}
  finally{button.disabled=false;setTimeout(()=>{if(button.isConnected)button.textContent=original},2500)}
 }
 async function shareVideo(item,button){const original=button.textContent;button.disabled=true;button.textContent='Preparing…';try{const {data,error}=await db.storage.from(bucket).createSignedUrl(item.object_path,7*24*60*60);if(error||!data?.signedUrl)throw error||new Error('پیوند ساخته نشد');const payload={title:item.title||'ویدئوی AZi Wish',text:item.description||'ویدئو در AZi Wish',url:data.signedUrl};if(navigator.share)await navigator.share(payload);else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(data.signedUrl);button.textContent='Link copied'}else{const field=el('input','community-video-share-link');field.type='text';field.readOnly=true;field.value=data.signedUrl;field.setAttribute('aria-label','پیوند Share ویدئو');button.parentElement.append(field);field.focus();field.select();button.textContent='Link ready'}}catch(e){if(e?.name!=='AbortError'){button.title=e.message||'خطا در Share';button.textContent='Try again'}}finally{button.disabled=false;setTimeout(()=>{if(button.isConnected)button.textContent=original},2500)}}
 async function init(){
  if(!window.supabase||!cfg?.url||!cfg?.anonKey){host.textContent='Community videos are unavailable.';return}
  db=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data:auth,error:authError}=await db.auth.getSession();
  if(authError||!auth.session){host.textContent='Sign in to view community videos.';return}
  const {data:videos,error}=await db.from('azi_user_videos')
   .select('id,user_id,object_path,title,description,mime_type,file_size,created_at,views_count,downloads_count')
   .eq('visibility','public').order('created_at',{ascending:false}).limit(40);
  if(error){host.textContent='Could not load published videos: '+error.message;return}
  if(!videos?.length){host.textContent='No public videos have been published yet.';return}
  const ids=[...new Set(videos.map(v=>v.user_id))];
  const {data:profiles}=await db.from('profiles').select('id,display_name,username').in('id',ids);
  const people=new Map((profiles||[]).map(p=>[p.id,p.display_name||p.username||'AZi creator']));
  host.replaceChildren();
  for(const item of videos){
   const card=el('article','community-video-card');
   card.append(el('h3','',item.title||'Untitled video'));
   card.append(el('p','community-video-meta',(people.get(item.user_id)||'AZi creator')+' · '+new Date(item.created_at).toLocaleString()));
   if(item.description)card.append(el('p','community-video-description',item.description));
   const counts=el('p','community-video-counts');showCounts(counts,item.views_count,item.downloads_count);card.append(counts);
   const {data:signed,error:signError}=await db.storage.from(bucket).createSignedUrl(item.object_path,3600);
   if(signError||!signed?.signedUrl){card.append(el('p','community-video-meta','This video is currently unavailable.'))}
   else {
    const video=el('video','community-video-player');video.src=signed.signedUrl;video.controls=true;video.preload='metadata';video.playsInline=true;
    let counted=false,busyCount=false;
    video.addEventListener('timeupdate',async()=>{
     if(counted||busyCount||video.currentTime<3)return;
     counted=true;busyCount=true;
     try{const stats=await recordEvent(item.id,'view');showCounts(counts,stats?.views_count,stats?.downloads_count)}
     catch(e){counted=false;console.warn('AZi video view count:',e)}
     finally{busyCount=false}
    });
    card.append(video);
   }
   const actions=el('div','community-video-actions');
   const download=el('button','community-video-download','Download');addIcon(download,'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4');download.type='button';download.addEventListener('click',()=>downloadVideo(item,download,counts));const share=el('button','community-video-share','Share');addIcon(share,'M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7');share.type='button';share.addEventListener('click',()=>shareVideo(item,share));actions.append(download,share);
   card.append(actions);host.append(card);
  }
 }
 init();
})();