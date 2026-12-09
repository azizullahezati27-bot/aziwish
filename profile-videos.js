'use strict';
(function(){
  const $=id=>document.getElementById(id);
  const cfg=window.AZI_SUPABASE_CONFIG;
  const bucket='aziwish-user-videos';
  const maxBytes=50*1024*1024;
  const allowed=['video/mp4','video/webm','video/quicktime'];
  let db=null,session=null,busy=false;

  function status(message){const el=$('userVideosStatus');if(el)el.textContent=message}
  function node(tag,className,text){const el=document.createElement(tag);if(className)el.className=className;if(text!==undefined)el.textContent=text;return el}
  function addIcon(button,path){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('class','icon');svg.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',path);svg.append(p);button.prepend(svg)}
  function sizeLabel(bytes){return (bytes/1024/1024).toFixed(1)+' MB'}
  function dateLabel(value){try{return new Date(value).toLocaleString()}catch{return ''}}
  function setBusy(value){busy=value;['userVideoFile','userVideoTitle','userVideoDescription','userVideoVisibility','publishUserVideo'].forEach(id=>{const el=$(id);if(el)el.disabled=value});$('publishUserVideo').textContent=value?'در حال بارگذاری…':'بارگذاری و نشر ویدئو'}

  async function signedUrl(path,expires=3600){
    const {data,error}=await db.storage.from(bucket).createSignedUrl(path,expires);
    if(error)throw error;
    return data.signedUrl;
  }

  async function removeVideo(item){
    if(!confirm('Permanently delete this video and its stored file?'))return;
    status('Deleting video…');
    const removed=await db.storage.from(bucket).remove([item.object_path]);
    if(removed.error)return status('Could not delete file: '+removed.error.message);
    const deleted=await db.from('azi_user_videos').delete().eq('id',item.id).eq('user_id',session.user.id);
    if(deleted.error)return status('File deleted, but its record could not be removed: '+deleted.error.message);
    status('Video deleted.');
    await render();
  }

  async function shareVideo(item){
    if(item.visibility!=='public')return;
    try{
      const url=await signedUrl(item.object_path,7*24*60*60);
      if(navigator.share){await navigator.share({title:item.title||'ویدئوی AZi Wish',text:item.description||'Video on AZi',url});}
      else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);status('7-day video link copied.');}
      else {const field=node('input','user-video-share-link');field.type='text';field.readOnly=true;field.value=url;field.setAttribute('aria-label','پیوند اشتراک‌گذاری ویدئو');const host=$('userVideosStatus');if(host){host.replaceChildren(document.createTextNode('Select and copy this sharing link: '),field);field.focus();field.select();}}
    }catch(e){if(e?.name!=='AbortError')status('Could not create sharing link: '+e.message)}
  }

  async function render(){
    const host=$('userVideosList');host.replaceChildren();
    const {data,error}=await db.from('azi_user_videos')
      .select('id,user_id,object_path,title,description,visibility,mime_type,file_size,created_at,views_count,downloads_count')
      .order('created_at',{ascending:false});
    if(error){host.append(node('p','user-videos-muted','Could not load videos: '+error.message));return}
    if(!data?.length){host.append(node('p','user-videos-muted','You have not saved or published any videos yet.'));return}
    for(const item of data){
      const card=node('article','user-video-card');
      const heading=node('h3','',item.title||'Untitled video');
      const meta=node('p','user-video-meta',(item.visibility==='public'?'Published':'Private — only you')+' · '+sizeLabel(item.file_size)+' · '+dateLabel(item.created_at));
      const counts=node('p','user-video-meta','Views: '+Number(item.views_count||0).toLocaleString()+' · Downloads: '+Number(item.downloads_count||0).toLocaleString()+'');
      const desc=node('p','user-video-description',item.description||'No description');
      card.append(heading,meta,counts,desc);
      try{
        const url=await signedUrl(item.object_path,3600);
        const video=node('video','user-video-player');video.controls=true;video.preload='metadata';video.playsInline=true;video.src=url;
        card.append(video);
      }catch(e){card.append(node('p','user-videos-muted','Video playback is currently unavailable: '+e.message))}
      const actions=node('div','user-video-actions');
      if(item.user_id===session.user.id){
        if(item.visibility==='public'){
          const share=node('button','outline','Share link');addIcon(share,'M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7');share.type='button';share.addEventListener('click',()=>shareVideo(item));actions.append(share);
        }
        const download=node('button','outline','Download video');addIcon(download,'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4');download.type='button';download.addEventListener('click',async()=>{download.disabled=true;download.textContent='Preparing…';try{const {data:blob,error}=await db.storage.from(bucket).download(item.object_path);if(error)throw error;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;const ext=({'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'}[item.mime_type]||'mp4');a.download=(item.title||'aziwish-video').replaceAll('/','-').replaceAll('\\','-')+'.'+ext;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);status('Download video آغاز شد.')}catch(e){status('Download video ناموفق بود: '+e.message)}finally{download.disabled=false;download.textContent='Download video'}});actions.append(download);
        const del=node('button','outline','Delete video');addIcon(del,'M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3');del.type='button';del.addEventListener('click',()=>removeVideo(item));actions.append(del);
      }
      card.append(actions);host.append(card);
    }
  }

  async function resumableUpload(file,path){
    if(!window.tus?.Upload){
      const {error}=await db.storage.from(bucket).upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
      if(error)throw error;
      return;
    }
    return new Promise((resolve,reject)=>{
      const upload=new window.tus.Upload(file,{
        endpoint:'https://vwapnekvffclveogeqkm.storage.supabase.co/storage/v1/upload/resumable',
        retryDelays:[0,3000,5000,10000,20000],
        headers:{authorization:'Bearer '+session.access_token,apikey:cfg.anonKey},
        uploadDataDuringCreation:true,
        removeFingerprintOnSuccess:true,
        chunkSize:6*1024*1024,
        metadata:{bucketName:bucket,objectName:path,contentType:file.type,cacheControl:'3600'},
        fingerprint:async (f,options)=>[f.name,f.size,f.type,f.lastModified,options.metadata.objectName].join('-'),
        onError:error=>reject(error),
        onProgress:(sent,total)=>status('بارگذاری ویدئو: '+Math.floor(sent/total*100)+'٪'),
        onSuccess:()=>resolve()
      });
      upload.findPreviousUploads().then(previous=>{
        if(previous.length)upload.resumeFromPreviousUpload(previous[0]);
        upload.start();
      }).catch(reject);
    });
  }

  async function upload(){
    if(busy)return;
    const file=$('userVideoFile').files?.[0];
    const title=$('userVideoTitle').value.trim();
    const description=$('userVideoDescription').value.trim();
    const visibility=$('userVideoVisibility').value;
    if(!file)return status('ابتدا یک فایل ویدئویی انتخاب کنید.');
    if(!allowed.includes(file.type))return status('فقط فایل‌های MP4، WebM یا MOV پذیرفته می‌شوند.');
    if(file.size>maxBytes)return status('حجم ویدئو نباید بیشتر از ۵۰ مگابایت باشد.');
    if(!title)return status('برای ویدئو یک عنوان بنویسید.');
    setBusy(true);
    const ext=({'video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov'})[file.type];
    const path=session.user.id+'/'+crypto.randomUUID()+'.'+ext;
    try{
      status('در حال بارگذاری فایل ویدئو…');
      await resumableUpload(file,path);
      status('فایل بارگذاری شد؛ در حال ثبت در حساب شما…');
      const saved=await db.from('azi_user_videos').insert({
        user_id:session.user.id,object_path:path,title,description,visibility,
        mime_type:file.type,file_size:file.size
      });
      if(saved.error){await db.storage.from(bucket).remove([path]);throw saved.error}
      $('userVideoFile').value='';$('userVideoTitle').value='';$('userVideoDescription').value='';
      status(visibility==='public'?'ویدئو نشر شد و برای اعضای واردشده قابل مشاهده است.':'ویدئو به‌صورت خصوصی در حساب شما ذخیره شد.');
      await render();
    }catch(e){status('بارگذاری یا ذخیره ویدئو ناموفق بود: '+(e.message||'خطای ناشناخته'))}
    finally{setBusy(false)}
  }

  async function init(){
    if(!window.supabase||!cfg?.url||!cfg?.anonKey){status('تنظیمات اتصال به پایگاه داده پیدا نشد.');return}
    db=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    const {data,error}=await db.auth.getSession();
    if(error||!data.session){status('برای مدیریت ویدئوها ابتدا وارد حساب شوید.');return}
    session=data.session;
    $('publishUserVideo').addEventListener('click',upload);
    try{await render()}catch(e){status('بارگذاری فهرست ویدئوها ناموفق بود: '+e.message)}
  }
  init();
})();