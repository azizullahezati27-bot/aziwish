'use strict';
(function(){
 const $=id=>document.getElementById(id);
 const cfg=window.AZI_SUPABASE_CONFIG;
 let db=null,session=null;
 const bucketFeed='aziwish-feed-media',bucketMoments='aziwish-moments',bucketAvatar='aziwish-avatars',bucketMessages='aziwish-private-media';
 const fa=n=>Number(n||0).toLocaleString('fa-AF');
 function say(message){const el=$('myPhotosStatus');if(el)el.textContent=message}
 function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
 async function signed(bucket,path){const {data,error}=await db.storage.from(bucket).createSignedUrl(path,3600);if(error)throw error;return data.signedUrl}
 function showPhoto(url,label){$('myPhotoViewerImage').src=url;$('myPhotoViewerCaption').textContent=label;$('myPhotoViewer').showModal()}
 async function loadSummary(){
  const {data:profile,error}=await db.from('profiles').select('display_name,username,bio').eq('id',session.user.id).maybeSingle();
  if(error)throw error;
  $('profileDisplayName').textContent=profile?.display_name||session.user.user_metadata?.display_name||'کاربر AZi Wish';
  $('profileUsername').textContent='@'+(profile?.username||session.user.email?.split('@')[0]||'member');
  $('profileBio').textContent=profile?.bio||'به AZi Wish خوش آمدید.';
  const [posts,videos]=await Promise.all([
   db.from('posts').select('id',{count:'exact',head:true}).eq('author_id',session.user.id),
   db.from('azi_user_videos').select('id',{count:'exact',head:true}).eq('user_id',session.user.id)
  ]);
  if(posts.error)throw posts.error;if(videos.error)throw videos.error;
  $('profilePostCount').textContent=fa(posts.count);
  $('profileVideoCount').textContent=fa(videos.count);
  const {data:avatar,error:avatarError}=await db.from('azi_profile_avatars').select('object_path').eq('user_id',session.user.id).maybeSingle();
  if(avatarError)throw avatarError;
  const host=$('profileMainAvatar');host.replaceChildren();
  if(avatar?.object_path){try{const url=await signed(bucketAvatar,avatar.object_path);const img=element('img');img.src=url;img.alt='عکس پروفایل';host.append(img)}catch{host.textContent='👤'}}
  else host.textContent='👤';
 }
 async function loadPhotos(){
  const grid=$('myPhotosGrid');grid.replaceChildren();say('در حال جمع‌آوری عکس‌های شما…');
  const photos=[];
  const {data:posts,error:postsError}=await db.from('posts').select('id,media_path,media_type,created_at').eq('author_id',session.user.id).order('created_at',{ascending:false}).limit(500);
  if(postsError)throw postsError;
  const postIds=(posts||[]).map(x=>x.id);
  (posts||[]).filter(x=>x.media_type==='image'&&x.media_path).forEach(x=>photos.push({bucket:bucketFeed,path:x.media_path,label:'عکس پست',date:x.created_at}));
  if(postIds.length){
   const {data:media,error}=await db.from('post_media').select('id,media_path,created_at').in('post_id',postIds).eq('media_type','image').order('created_at',{ascending:false}).limit(500);
   if(error)throw error;
   (media||[]).forEach(x=>photos.push({bucket:bucketFeed,path:x.media_path,label:'عکس پست',date:x.created_at}));
  }
  const {data:moments,error:momentsError}=await db.from('azi_moments').select('id,media_path,caption,created_at').eq('user_id',session.user.id).eq('media_type','image').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(100);
  if(momentsError)throw momentsError;
  (moments||[]).forEach(x=>photos.push({bucket:bucketMoments,path:x.media_path,label:x.caption||'لحظه',date:x.created_at}));
  const now=new Date().toISOString();
  const {data:messagePhotos,error:messagePhotoError}=await db.from('direct_message_media')
   .select('object_path,original_name,created_at,delete_after,fallback_delete_at')
   .eq('sender_id',session.user.id).eq('media_kind','image')
   .order('created_at',{ascending:false}).limit(100);
  if(messagePhotoError)throw messagePhotoError;
  (messagePhotos||[]).filter(x=>(!x.delete_after||new Date(x.delete_after)>new Date(now))&&(!x.fallback_delete_at||new Date(x.fallback_delete_at)>new Date(now))).forEach(x=>photos.push({bucket:bucketMessages,path:x.object_path,label:'عکس پیام',date:x.created_at}));
  const {data:avatar,error:avatarError}=await db.from('azi_profile_avatars').select('object_path,updated_at').eq('user_id',session.user.id).maybeSingle();
  if(avatarError)throw avatarError;
  if(avatar?.object_path)photos.push({bucket:bucketAvatar,path:avatar.object_path,label:'عکس پروفایل',date:avatar.updated_at});
  photos.sort((a,b)=>new Date(b.date||0)-new Date(a.date||0));
  $('profilePhotoCount').textContent=fa(photos.length);
  if(!photos.length){say('هنوز عکسی در پست‌ها، لحظه‌ها یا عکس پروفایل شما پیدا نشد.');return}
  let rendered=0,failed=0;
  for(const photo of photos){
   try{
    const url=await signed(photo.bucket,photo.path);
    const card=element('article','my-photo-card');
    const button=element('button');button.type='button';button.setAttribute('aria-label','نمایش '+photo.label);
    const img=element('img');img.src=url;img.alt=photo.label;img.loading='lazy';button.append(img);button.addEventListener('click',()=>showPhoto(url,photo.label));
    const caption=element('small','',photo.label+' · '+(photo.date?new Date(photo.date).toLocaleDateString('fa-AF'):''));
    card.append(button,caption);grid.append(card);rendered++;
   }catch(error){failed++;console.warn('AZi Wish gallery image unavailable:',error)}
  }
  say(rendered+' عکس در گالری شما نمایش داده شد.'+(failed?' '+failed+' فایل فعلاً قابل دریافت نبود.':''));
 }
 async function init(){
  if(!window.supabase||!cfg?.url||!cfg?.anonKey){say('تنظیمات اتصال به پایگاه داده پیدا نشد.');return}
  db=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data,error}=await db.auth.getSession();
  if(error||!data.session){say('برای دیدن گالری عکس‌ها ابتدا وارد حساب شوید.');return}
  session=data.session;
  try{await loadSummary();await loadPhotos()}catch(error){say('بارگذاری پروفایل یا گالری ناموفق بود: '+(error.message||'خطای اتصال'))}
 }
 $('refreshMyPhotos').addEventListener('click',()=>loadPhotos().catch(e=>say('تازه‌سازی گالری ناموفق بود: '+e.message)));
 document.querySelectorAll('.profile-tabs a[href="#myVideos"]').forEach(a=>a.addEventListener('click',()=>{const settings=$('profileSettings');if(settings)settings.open=true;}));
 $('closeMyPhotoViewer').addEventListener('click',()=>$('myPhotoViewer').close());
 $('myPhotoViewer').addEventListener('click',e=>{if(e.target===$('myPhotoViewer'))$('myPhotoViewer').close()});
 init();
})();