'use strict';
(function(){
 const $=id=>document.getElementById(id),cfg=window.AZI_SUPABASE_CONFIG;
 const bucket='aziwish-user-videos',host=$('communityVideos');
 let db=null;
 if(!host)return;
 function el(tag,cls,text){const x=document.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x}
 function showCounts(node,views,downloads){node.textContent='تماشا: '+Number(views||0).toLocaleString()+' کاربر · دانلود: '+Number(downloads||0).toLocaleString()+' کاربر'}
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
  const original=button.textContent;button.disabled=true;button.textContent='در حال آماده‌سازی دانلود…';
  try{
   const {data:blob,error}=await db.storage.from(bucket).download(item.object_path);
   if(error)throw error;
   const stats=await recordEvent(item.id,'download');
   showCounts(counts,stats?.views_count,stats?.downloads_count);
   saveBlob(blob,item.title,item.mime_type);
   button.textContent='دانلود آغاز شد';
  }catch(e){button.textContent='دانلود ناموفق بود';button.title=e.message||'خطا در دانلود'}
  finally{button.disabled=false;setTimeout(()=>{if(button.isConnected)button.textContent=original},2500)}
 }
 async function shareVideo(item,button){const original=button.textContent;button.disabled=true;button.textContent='آماده‌سازی…';try{const {data,error}=await db.storage.from(bucket).createSignedUrl(item.object_path,7*24*60*60);if(error||!data?.signedUrl)throw error||new Error('پیوند ساخته نشد');const payload={title:item.title||'ویدئوی AZi Wish',text:item.description||'ویدئو در AZi Wish',url:data.signedUrl};if(navigator.share)await navigator.share(payload);else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(data.signedUrl);button.textContent='پیوند کپی شد'}else{const field=el('input','community-video-share-link');field.type='text';field.readOnly=true;field.value=data.signedUrl;field.setAttribute('aria-label','پیوند اشتراک‌گذاری ویدئو');button.parentElement.append(field);field.focus();field.select();button.textContent='پیوند آماده است'}}catch(e){if(e?.name!=='AbortError'){button.title=e.message||'خطا در اشتراک‌گذاری';button.textContent='تلاش دوباره'}}finally{button.disabled=false;setTimeout(()=>{if(button.isConnected)button.textContent=original},2500)}}
 async function init(){
  if(!window.supabase||!cfg?.url||!cfg?.anonKey){host.textContent='اتصال به ویدئوهای جامعه در دسترس نیست.';return}
  db=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data:auth,error:authError}=await db.auth.getSession();
  if(authError||!auth.session){host.textContent='برای دیدن ویدئوهای منتشرشده وارد حساب شوید.';return}
  const {data:videos,error}=await db.from('azi_user_videos')
   .select('id,user_id,object_path,title,description,mime_type,file_size,created_at,views_count,downloads_count')
   .eq('visibility','public').order('created_at',{ascending:false}).limit(40);
  if(error){host.textContent='دریافت ویدئوهای منتشرشده ناموفق بود: '+error.message;return}
  if(!videos?.length){host.textContent='هنوز ویدئوی عمومی نشر نشده است.';return}
  const ids=[...new Set(videos.map(v=>v.user_id))];
  const {data:profiles}=await db.from('profiles').select('id,display_name,username').in('id',ids);
  const people=new Map((profiles||[]).map(p=>[p.id,p.display_name||p.username||'عضو AZi Wish']));
  host.replaceChildren();
  for(const item of videos){
   const card=el('article','community-video-card');
   card.append(el('h3','',item.title||'ویدئوی بدون عنوان'));
   card.append(el('p','community-video-meta',(people.get(item.user_id)||'عضو AZi Wish')+' · '+new Date(item.created_at).toLocaleString()));
   if(item.description)card.append(el('p','community-video-description',item.description));
   const counts=el('p','community-video-counts');showCounts(counts,item.views_count,item.downloads_count);card.append(counts);
   const {data:signed,error:signError}=await db.storage.from(bucket).createSignedUrl(item.object_path,3600);
   if(signError||!signed?.signedUrl){card.append(el('p','community-video-meta','این ویدئو فعلاً قابل پخش نیست.'))}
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
   const download=el('button','community-video-download','دانلود ویدئو');download.type='button';download.addEventListener('click',()=>downloadVideo(item,download,counts));const share=el('button','community-video-share','اشتراک‌گذاری');share.type='button';share.addEventListener('click',()=>shareVideo(item,share));actions.append(download,share);
   card.append(actions);host.append(card);
  }
 }
 init();
})();