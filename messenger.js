(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const BUCKET='aziwish-private-media';
 const say=message=>{const el=$('dmStatus');if(el)el.textContent=message};
 let db=null,session=null,currentId=null,currentName='',channel=null,recorder=null,recordedChunks=[];
 window.AZI_GET_ACTIVE_CONVERSATION=()=>({db,session,currentId});
 const escapeText=s=>String(s??'');
 const makeId=()=>crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2);
 const extFor=mime=>mime.includes('pdf')?'pdf':mime.includes('wordprocessingml')?'docx':mime.includes('msword')?'doc':mime.includes('spreadsheetml')?'xlsx':mime.includes('excel')?'xls':mime.includes('text/plain')?'txt':mime.includes('ogg')?'ogg':mime.includes('mp4')?'m4a':mime.includes('mpeg')?'mp3':mime.includes('png')?'png':mime.includes('webp')?'webp':mime.includes('gif')?'gif':mime.includes('video')?'mp4':mime.includes('jpeg')?'jpg':'webm';

 function addMessageRow(message,authorName){
  const wrap=document.createElement('div');
  wrap.style.cssText='padding:9px 11px;margin:8px 0;border-radius:12px;background:rgba(255,255,255,.07);border:1px solid var(--line);overflow-wrap:anywhere';
  const head=document.createElement('div');head.style.cssText='font-size:12px;color:var(--muted);display:flex;justify-content:space-between;gap:8px';
  const who=document.createElement('strong');who.dataset.userContent='true';who.textContent=authorName+(message.sender_id===session.user.id?' (شما)':'');
  const when=document.createElement('span');when.dataset.aziTimestamp=message.created_at;when.textContent=new Date(message.created_at).toLocaleString(window.AZI_LOCALE||'fa-AF');
  head.append(who,when);
  const body=document.createElement('p');body.style.cssText='white-space:pre-wrap;margin:5px 0';if(!message.deleted_for_everyone_at)body.dataset.userContent='true';body.textContent=message.deleted_for_everyone_at?'این پیام برای همه حذف شد.':message.body;
  wrap.append(head,body);
  if(!message.deleted_for_everyone_at){
   const controls=document.createElement('div');controls.style.cssText='display:flex;gap:6px;flex-wrap:wrap';
   const hide=document.createElement('button');hide.type='button';hide.className='outline';hide.textContent='حذف برای من';hide.onclick=()=>hideMessage(message.id);
   controls.append(hide);
   if(message.sender_id===session.user.id){
    const all=document.createElement('button');all.type='button';all.className='outline';all.textContent='حذف برای همه';all.onclick=()=>deleteForEveryone(message.id);controls.append(all);
   }
   wrap.append(controls);
  }
  $('dmMessages').append(wrap);
 }

 async function deleteMedia(media){
  if(media.sender_id!==session?.user?.id)return;
  if(!confirm('این رسانه برای هر دو طرف حذف شود؟'))return;
  const {error:storageError}=await db.storage.from(BUCKET).remove([media.object_path]);
  if(storageError){say('حذف فایل ناموفق بود: '+storageError.message);return}
  const {error:rowError}=await db.from('direct_message_media').delete().eq('id',media.id).eq('sender_id',session.user.id);
  if(rowError){say('فایل حذف شد، اما ثبت حذف در گفتگو ناموفق بود: '+rowError.message);return}
  say('رسانه برای هر دو طرف حذف شد.');
  await loadMessages();
 }

 async function addMediaRows(){
  const {data,error}=await db.from('direct_message_media')
   .select('id,conversation_id,sender_id,media_kind,object_path,content_type,original_name,play_count,delete_after,fallback_delete_at,created_at')
   .eq('conversation_id',currentId).order('created_at',{ascending:true}).limit(100);
  if(error){say('دریافت رسانه‌ها ممکن نشد: '+error.message);return}
  const ids=[...new Set((data||[]).map(x=>x.sender_id))];let names={};
  if(ids.length){const p=await db.from('profiles').select('id,username,display_name').in('id',ids);(p.data||[]).forEach(x=>names[x.id]=x.display_name||x.username||'عضو AZi')}
  for(const media of data||[]){
   const card=document.createElement('div');card.style.cssText='padding:10px;margin:9px 0;border:1px solid var(--line);border-radius:13px;background:rgba(255,255,255,.04)';
   const head=document.createElement('div');head.style.cssText='font-size:12px;color:var(--muted);margin-bottom:7px';
   const mediaAuthor=document.createElement('span');mediaAuthor.dataset.userContent='true';mediaAuthor.textContent=(names[media.sender_id]||'عضو AZi')+(media.sender_id===session.user.id?' (شما)':'');const mediaTime=document.createElement('time');mediaTime.dataset.aziTimestamp=media.created_at;mediaTime.textContent=new Date(media.created_at).toLocaleString(window.AZI_LOCALE||'fa-AF');head.append(mediaAuthor,document.createTextNode(' · '),mediaTime);
   card.append(head);
   const expiredAt=media.delete_after||media.fallback_delete_at;
   if(expiredAt&&new Date(expiredAt)<=new Date()){
    const expired=document.createElement('p');expired.textContent='این رسانه در انتظار پاک‌سازی است.';card.append(expired);
   }else if(media.media_kind==='audio'){
    const play=document.createElement('button');play.type='button';play.className='outline';
    play.textContent='▶ پخش صوت ('+media.play_count+'/3)';
    play.disabled=media.play_count>=3;
    const audio=document.createElement('audio');audio.preload='none';audio.style.display='block';audio.controls=false;
    let isPlaying=false;
    play.onclick=async()=>{
     if(isPlaying||media.play_count>=3)return;
     isPlaying=true;play.disabled=true;
     const {data:urlData,error:urlError}=await db.storage.from(BUCKET).createSignedUrl(media.object_path,300);
     if(urlError){say('بازکردن صوت ممکن نشد: '+urlError.message);isPlaying=false;play.disabled=media.play_count>=3;return}
     audio.src=urlData.signedUrl;
     audio.currentTime=0;
     audio.onended=async()=>{
      audio.onended=null;
      const {data:count,error:countError}=await db.rpc('register_direct_media_play',{target_media:media.id});
      if(countError){say('پخش کامل شد، اما ثبت شمارش ناموفق بود: '+countError.message);isPlaying=false;play.disabled=media.play_count>=3;return}
      const plays=Array.isArray(count)?count[0]?.plays:count?.plays;
      media.play_count=Number(plays)||media.play_count+1;
      const scheduled=Array.isArray(count)?count[0]?.scheduled_delete_at:count?.scheduled_delete_at;
      play.textContent='▶ پخش صوت ('+media.play_count+'/3)';
      if(media.play_count>=3){
       media.delete_after=scheduled||media.delete_after;
       say('سومین پخش کامل شد؛ صوت دو دقیقه بعد به‌صورت خودکار حذف می‌شود.');
      }else{
       say('پخش کامل شد. هنوز می‌توانید صوت را دوباره گوش کنید.');
      }
      isPlaying=false;play.disabled=media.play_count>=3;
     };
     audio.onerror=()=>{audio.onended=null;isPlaying=false;play.disabled=media.play_count>=3;say('پخش صوت با خطا روبه‌رو شد.')};
     try{await audio.play();say('در حال پخش صوت…')}
     catch(e){audio.onended=null;isPlaying=false;play.disabled=media.play_count>=3;say('پخش صوت ممکن نشد: '+e.message)}
    };
    card.append(play,audio);
   }else{
    const {data:urlData,error:urlError}=await db.storage.from(BUCKET).createSignedUrl(media.object_path,600);
    if(urlError){const err=document.createElement('p');err.textContent='رسانه قابل دسترسی نیست.';card.append(err)}
    else if(media.media_kind==='image'){
     const img=document.createElement('img');img.src=urlData.signedUrl;img.alt='تصویر ارسالی';img.loading='lazy';img.style.cssText='display:block;max-width:100%;max-height:360px;border-radius:10px';card.append(img);
    }else if(media.media_kind==='document'){
     const link=document.createElement('a');link.href=urlData.signedUrl;link.target='_blank';link.rel='noopener';link.download=media.original_name||'document';link.textContent='دریافت سند: '+(media.original_name||'فایل پیوست');link.style.cssText='display:inline-block;padding:10px 13px;border:1px solid var(--line);border-radius:9px;color:var(--ink);text-decoration:none;overflow-wrap:anywhere';card.append(link);
    }else{
     const video=document.createElement('video');video.src=urlData.signedUrl;video.controls=true;video.playsInline=true;video.style.cssText='display:block;width:100%;max-height:360px;border-radius:10px';card.append(video);
    }
   }
   if(media.sender_id===session.user.id){
    const remove=document.createElement('button');remove.type='button';remove.className='outline';remove.textContent='حذف رسانه برای همه';
    remove.onclick=()=>deleteMedia(media);remove.style.marginTop='8px';card.append(remove);
   }
   $('dmMessages').append(card);
  }
 }

 async function loadMessages(){
  if(!db||!session||!currentId)return;
  const box=$('dmMessages');box.replaceChildren();
  const {data,error}=await db.from('direct_messages').select('id,conversation_id,sender_id,body,created_at,deleted_for_everyone_at').eq('conversation_id',currentId).order('created_at',{ascending:true}).limit(150);
  if(error){say('دریافت پیام‌ها ناموفق بود: '+error.message);return}
  const ids=[...new Set((data||[]).map(x=>x.sender_id))];let names={};
  if(ids.length){const p=await db.from('profiles').select('id,username,display_name').in('id',ids);(p.data||[]).forEach(x=>names[x.id]=x.display_name||x.username||'عضو AZi')}
  if(!data?.length){const empty=document.createElement('p');empty.className='muted';empty.textContent='هنوز پیامی در این گفتگو نیست. اولین پیام را بفرستید.';box.append(empty)}
  (data||[]).forEach(m=>addMessageRow(m,names[m.sender_id]||'عضو AZi'));
  await addMediaRows();
  box.scrollTop=box.scrollHeight;
 }

 async function showContactDetails(conversation,personId,name,conversationIds=[conversation.id]){
  const panel=$('dmContactDetails');if(!panel)return;
  panel.hidden=false;panel.replaceChildren();
  const heading=document.createElement('strong');heading.textContent='جزئیات مخاطب: '+name;panel.append(heading);
  const loading=document.createElement('p');loading.textContent='در حال دریافت آمار پیام‌ها…';panel.append(loading);
  const {data:messages,error}=await db.from('direct_messages').select('sender_id,created_at').in('conversation_id',conversationIds).order('created_at',{ascending:true}).limit(1000);
  loading.remove();
  if(error){const err=document.createElement('p');err.textContent='آمار پیام‌ها دریافت نشد: '+error.message;panel.append(err);return}
  const rows=messages||[],sent=rows.filter(x=>x.sender_id===session.user.id).length,received=rows.length-sent;
  const dates=document.createElement('p');dates.textContent='مجموع پیام‌ها: '+rows.length+' · فرستاده‌شده: '+sent+' · دریافت‌شده: '+received;panel.append(dates);
  const first=document.createElement('p');first.textContent='نخستین پیام: '+(rows[0]?.created_at?new Date(rows[0].created_at).toLocaleString(window.AZI_LOCALE||'fa-AF'):'هنوز پیامی ثبت نشده');panel.append(first);
  const last=document.createElement('p');last.textContent='آخرین پیام: '+(rows.length?new Date(rows[rows.length-1].created_at).toLocaleString(window.AZI_LOCALE||'fa-AF'):'—');panel.append(last);
  let logs=[];try{logs=JSON.parse(localStorage.getItem('azi-call-history-'+session.user.id)||'[]')}catch{}
  const personLogs=logs.filter(x=>x.peerId===personId).slice(0,12);
  const callTitle=document.createElement('strong');callTitle.textContent='تاریخچه تماس در همین دستگاه';panel.append(callTitle);
  if(!personLogs.length){const empty=document.createElement('p');empty.textContent='هنوز سابقه تماسی روی این دستگاه ثبت نشده است.';panel.append(empty)}
  personLogs.forEach(log=>{const item=document.createElement('p');const labels={answered:'پاسخ داده شد',rejected:'تماس رد شد',missed:'پاسخ داده نشد',ended:'تماس پایان یافت',outgoing:'تماس گرفته شد'};item.textContent=(log.type==='video'?'تصویری':'صوتی')+' · '+(labels[log.status]||'تماس')+' · '+new Date(log.at).toLocaleString(window.AZI_LOCALE||'fa-AF');panel.append(item)});
  const open=document.createElement('button');open.type='button';open.textContent='بازکردن گفتگو';open.onclick=()=>selectConversation(conversation.id,name);panel.append(open);
 }
 async function refreshInbox(){
  if(!db||!session)return;
  const box=$('dmInbox');box.replaceChildren();
  const {data,error}=await db.from('direct_conversations').select('id,user_a,user_b,created_at').or('user_a.eq.'+session.user.id+',user_b.eq.'+session.user.id).order('created_at',{ascending:false}).limit(100);
  if(error){say('گرفتن فهرست گفتگوها ممکن نشد: '+error.message);return}
  window.dispatchEvent(new CustomEvent('azi-conversations-loaded',{detail:{ids:(data||[]).map(c=>c.id)}}));
  if(!data?.length){box.textContent='';return}
  const latestByPerson=new Map();
  (data||[]).forEach(c=>{const otherId=c.user_a===session.user.id?c.user_b:c.user_a;const item=latestByPerson.get(otherId)||{latest:c,ids:[]};item.ids.push(c.id);if(new Date(c.created_at)>new Date(item.latest.created_at))item.latest=c;latestByPerson.set(otherId,item)});
  const unique=[...latestByPerson.entries()];
  const otherIds=unique.map(([id])=>id);
  const p=await db.from('profiles').select('id,username,display_name,avatar_url').in('id',otherIds);
  const people={};(p.data||[]).forEach(x=>people[x.id]=x);
  const avatarUrls=window.aziLoadAvatarUrls?await window.aziLoadAvatarUrls(db,otherIds):{};
  unique.forEach(([otherId,group])=>{
   const c=group.latest;
   const other=people[otherId]||{};
   const name=other.display_name||other.username||'عضو AZi';
   const card=document.createElement('article');card.className='azi-call-contact';
   const select=document.createElement('button');select.type='button';select.className='azi-contact-profile';select.title='نمایش جزئیات مخاطب';
   const avatar=document.createElement('img');avatar.className='azi-contact-avatar';avatar.alt='';avatar.loading='lazy';
   if(avatarUrls[otherId])avatar.src=avatarUrls[otherId];
   else{avatar.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#233d52"/><circle cx="40" cy="29" r="14" fill="#d6b56e"/><path d="M14 75c2-17 12-26 26-26s24 9 26 26" fill="#d6b56e"/></svg>')}
   const label=document.createElement('span');label.className='azi-contact-name';label.textContent=name;
   const handle=document.createElement('small');handle.textContent=other.username?'@'+other.username:'';
   const identity=document.createElement('span');identity.className='azi-contact-identity';identity.append(label,handle);
   select.append(avatar,identity);select.onclick=()=>showContactDetails(c,otherId,name,group.ids);
   const actions=document.createElement('div');actions.className='azi-contact-actions';
   const makeAction=(type,title,path)=>{const b=document.createElement('button');b.type='button';b.className='call-icon-button outline';b.title=title;b.setAttribute('aria-label',title);b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';b.onclick=async e=>{e.stopPropagation();await selectConversation(c.id,name);window.dispatchEvent(new CustomEvent('azi-call-request',{detail:{type}}))};return b};
   actions.append(makeAction('audio','تماس صوتی','<path d="M5 3h4l2 5-2.5 1.5a15 15 0 0 0 6 6L16 13l5 2v4c0 1.1-.9 2-2 2C10 21 3 14 3 5c0-1.1.9-2 2-2Z"/>'),makeAction('video','تماس تصویری','<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>'));
   card.append(select,actions);box.append(card);
  });
 } async function selectConversation(id,name){
  currentId=id;currentName=name;$('dmTitle').textContent='گفتگو با '+name;
  window.dispatchEvent(new CustomEvent('azi-conversation-selected',{detail:{id}}));
  $('dmComposer').disabled=false;$('dmSend').disabled=false;
  ['dmRecord','dmAudioPick','dmMediaPick','dmDocumentPick','dmAudioFile','dmMediaFile','dmDocumentFile'].forEach(id=>{if($(id))$(id).disabled=false});
  if(channel){await db.removeChannel(channel);channel=null}
  channel=db.channel('azi-dm-'+id)
   .on('postgres_changes',{event:'*',schema:'public',table:'direct_messages',filter:'conversation_id=eq.'+id},()=>loadMessages())
   .on('postgres_changes',{event:'*',schema:'public',table:'direct_message_media',filter:'conversation_id=eq.'+id},()=>loadMessages())
   .subscribe();
  await loadMessages();
 }

 async function startConversation(){
  if(!db||!session){say('برای پیام‌دادن ابتدا وارد حساب شوید.');return}
  const username=$('dmUsername').value.trim().toLowerCase();
  if(!/^[a-z0-9_]{3,30}$/.test(username)){say('نام کاربری معتبر را وارد کنید.');return}
  $('dmStart').disabled=true;
  const found=await db.from('profiles').select('id,username,display_name').eq('username',username).maybeSingle();
  if(found.error||!found.data){say(found.error?'جستجوی کاربر ناموفق بود: '+found.error.message:'این نام کاربری پیدا نشد.');$('dmStart').disabled=false;return}
  if(found.data.id===session.user.id){say('نمی‌توانید با حساب خودتان گفتگو باز کنید.');$('dmStart').disabled=false;return}
  const opened=await db.rpc('open_direct_conversation',{target_user:found.data.id});
  $('dmStart').disabled=false;
  if(opened.error){say('ساخت گفتگو ناموفق بود: '+opened.error.message);return}
  $('dmUsername').value='';say('گفتگوی خصوصی آماده است.');await refreshInbox();
  await selectConversation(opened.data,found.data.display_name||found.data.username);
 }

 async function sendMessage(){
  if(!db||!session||!currentId)return;
  const field=$('dmComposer'),body=field.value.trim();if(!body)return;
  $('dmSend').disabled=true;
  const {error}=await db.from('direct_messages').insert({conversation_id:currentId,sender_id:session.user.id,body});
  $('dmSend').disabled=false;
  if(error){say('ارسال پیام ناموفق بود: '+error.message);return}
  field.value='';say('پیام ارسال شد.');await loadMessages();await refreshInbox();
 }

 async function uploadMedia(file,kind){
  if(!db||!session||!currentId){say('ابتدا یک گفتگوی خصوصی را باز کنید.');return}
  if(!file)return;
  if(file.size>25*1024*1024){say('حجم فایل نباید بیشتر از ۲۵ مگابایت باشد.');return}
  const mime=file.type||'';
  const contentType=mime.split(';')[0].trim().toLowerCase();
  const docs=['application/pdf','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','text/plain'];
  const valid=kind==='audio'?contentType.startsWith('audio/'):kind==='image'?contentType.startsWith('image/'):kind==='video'?contentType.startsWith('video/'):kind==='document'?docs.includes(contentType):false;
  if(!valid){say('نوع فایل با گزینه انتخاب‌شده مطابقت ندارد.');return}
  const allowed=['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm',...docs];
  if(!allowed.includes(contentType)){say('این قالب فایل پشتیبانی نمی‌شود.');return}
  const path=currentId+'/'+session.user.id+'/'+makeId()+'.'+extFor(contentType);
  say('در حال بارگذاری رسانه…');
  const {error:uploadError}=await db.storage.from(BUCKET).upload(path,file,{contentType,upsert:false});
  if(uploadError){say('بارگذاری ناموفق بود: '+uploadError.message);return}
  const expiry=kind==='audio'?{}:{delete_after:new Date(Date.now()+12*60*60*1000).toISOString()};
  const {error:rowError}=await db.from('direct_message_media').insert({
   conversation_id:currentId,sender_id:session.user.id,media_kind:kind,object_path:path,
   original_name:(file.name||('AZi-'+kind)).slice(0,180),content_type:contentType,byte_size:file.size,...expiry
  });
  if(rowError){await db.storage.from(BUCKET).remove([path]);say('ثبت اطلاعات رسانه ناموفق بود: '+rowError.message);return}
  say(kind==='audio'?'صوت فرستاده شد؛ پس از سومین پخش کامل، دو دقیقه بعد حذف می‌شود.':kind==='document'?'سند / PDF فرستاده شد؛ فایل پس از ۱۲ ساعت منقضی می‌شود.':'رسانه فرستاده شد؛ زمان انقضای آن ۱۲ ساعت است.');
  await loadMessages();
 }

 async function toggleRecording(){
  if(!db||!session||!currentId){say('ابتدا یک گفتگوی خصوصی را باز کنید.');return}
  const button=$('dmRecord');
  if(recorder&&recorder.state==='recording'){recorder.stop();button.setAttribute('aria-label','در حال آماده‌سازی صوت');button.title='در حال آماده‌سازی صوت';button.disabled=true;return}
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){say('ضبط صوت در این مرورگر پشتیبانی نمی‌شود.');return}
  try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   const choices=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'];
   const mime=choices.find(x=>MediaRecorder.isTypeSupported(x));
   recorder=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream);
   recordedChunks=[];
   recorder.ondataavailable=e=>{if(e.data&&e.data.size)recordedChunks.push(e.data)};
   recorder.onstop=async()=>{
    stream.getTracks().forEach(t=>t.stop());
    const blob=new Blob(recordedChunks,{type:recorder.mimeType||'audio/webm'});
    const file=new File([blob],'azi-voice.'+extFor(blob.type),{type:blob.type});
    button.disabled=false;button.setAttribute('aria-label','ضبط پیام صوتی');button.title='ضبط پیام صوتی';
    await uploadMedia(file,'audio');
   };
   recorder.start();button.setAttribute('aria-label','پایان ضبط و ارسال');button.title='پایان ضبط و ارسال';say('در حال ضبط صوت…');
  }catch(e){say('اجازه ضبط صوت داده نشد: '+e.message)}
 }

 async function hideMessage(id){
  const {error}=await db.rpc('hide_direct_message',{target_message:id});
  if(error){say('حذف پیام برای شما انجام نشد: '+error.message);return}
  await loadMessages();
 }
 async function deleteForEveryone(id){
  if(!confirm('این پیام برای هر دو طرف حذف شود؟'))return;
  const {error}=await db.rpc('delete_direct_message_for_everyone',{target_message:id});
  if(error){say('حذف برای همه ناموفق بود: '+error.message);return}
  say('پیام برای هر دو طرف حذف شد.');await loadMessages();
 }


 async function loadShareRecipients(){
  if(!db||!session)return;
  const select=$('shareRecipients');if(!select)return;
  const {data,error}=await db.from('profiles').select('id,username,display_name').neq('id',session.user.id).order('display_name').limit(500);
  if(error){$('shareStatus').textContent='فهرست مخاطبان بارگذاری نشد: '+error.message;return}
  select.replaceChildren();
  (data||[]).forEach(person=>{
   const option=document.createElement('option');option.value=person.id;
   option.textContent=(person.display_name||person.username||'عضو AZi')+' (@'+(person.username||'')+')';
   select.append(option);
  });
 }
 function syncShareScope(){
  const all=$('shareScope')?.value==='all';
  if($('shareRecipientWrap'))$('shareRecipientWrap').classList.toggle('hidden',all);
 }
 async function sendTextShare(){
  if(!db||!session){$('shareStatus').textContent='برای اشتراک‌گذاری ابتدا وارد حساب شوید.';return}
  const body=$('shareBody').value.trim(),title=$('shareTitle').value.trim();
  const scope=$('shareScope').value;
  const recipientIds=scope==='all'?[]:[...$('shareRecipients').selectedOptions].map(x=>x.value);
  if(!body){$('shareStatus').textContent='متن، جمله یا کلمه را بنویسید.';return}
  if(scope==='selected'&&!recipientIds.length){$('shareStatus').textContent='حداقل یک مخاطب را انتخاب کنید.';return}
  if(recipientIds.length>100){$('shareStatus').textContent='در هر بار حداکثر ۱۰۰ مخاطب انتخاب کنید.';return}
  $('sendTextShare').disabled=true;
  const {error}=await db.from('azi_text_shares').insert({
   sender_id:session.user.id,share_scope:scope,recipient_ids:recipientIds,title,body
  });
  $('sendTextShare').disabled=false;
  if(error){$('shareStatus').textContent='اشتراک‌گذاری انجام نشد: '+error.message;return}
  $('shareTitle').value='';$('shareBody').value='';$('shareRecipients').selectedIndex=-1;
  $('shareStatus').textContent=scope==='all'?'نوشته از حساب شما برای همهٔ کاربران AZi Wish به اشتراک گذاشته شد.':'نوشته از حساب شما برای '+recipientIds.length+' مخاطب به اشتراک گذاشته شد.';
  await loadTextShares();
 }
 async function loadTextShares(){
  if(!db||!session||!$('textShareFeed'))return;
  const feed=$('textShareFeed');feed.replaceChildren();
  const {data,error}=await db.from('azi_text_shares')
   .select('id,sender_id,share_scope,recipient_ids,title,body,created_at')
   .order('created_at',{ascending:false}).limit(50);
  if(error){feed.textContent='دریافت نوشته‌ها ناموفق بود: '+error.message;return}
  if(!data?.length){feed.textContent='هنوز نوشته‌ای برای نمایش وجود ندارد.';return}
  const ids=[...new Set(data.map(x=>x.sender_id))];
  const profiles=await db.from('profiles').select('id,username,display_name').in('id',ids);
  const names={};(profiles.data||[]).forEach(p=>names[p.id]=p.display_name||p.username||'عضو AZi');
  data.forEach(item=>{
   const article=document.createElement('article');
   const meta=document.createElement('div');meta.style.cssText='font-size:12px;color:var(--muted);margin-bottom:7px';
   const who=document.createElement('strong');who.textContent=(names[item.sender_id]||'عضو AZi')+(item.sender_id===session.user.id?' · حساب شما':'');
   const date=document.createElement('time');date.textContent=' · '+new Date(item.created_at).toLocaleString(window.AZI_LOCALE||'fa-AF');
   const audience=document.createElement('span');audience.textContent=' · '+(item.share_scope==='all'?'همهٔ کاربران AZi Wish':(item.recipient_ids?.length||0)+' مخاطب انتخابی');
   meta.append(who,date,audience);article.append(meta);
   if(item.title){const heading=document.createElement('h3');heading.textContent=item.title;heading.style.margin='4px 0';article.append(heading)}
   const paragraph=document.createElement('p');paragraph.textContent=item.body;article.append(paragraph);
   if(item.sender_id===session.user.id){
    const remove=document.createElement('button');remove.type='button';remove.className='outline';remove.textContent='حذف اشتراک‌گذاری';
    remove.onclick=async()=>{
     if(!confirm('این نوشته از فهرست اشتراک‌گذاری حذف شود؟'))return;
     const {error:delError}=await db.from('azi_text_shares').delete().eq('id',item.id).eq('sender_id',session.user.id);
     if(delError){$('shareStatus').textContent='حذف ناموفق بود: '+delError.message;return}
     await loadTextShares();
    };article.append(remove);
   }
   feed.append(article);
  });
 }

 async function boot(){
  const ctx=window.AZI_GET_MESSENGER_CONTEXT?.();if(!ctx?.db)return;
  db=ctx.db;session=ctx.session;
  if(!session){
   say('برای استفاده از پیام‌رسان، ابتدا وارد حساب شوید.');
   $('dmComposer').disabled=true;$('dmSend').disabled=true;
   ['dmRecord','dmAudioPick','dmMediaPick','dmDocumentPick','dmAudioFile','dmMediaFile','dmDocumentFile'].forEach(id=>{if($(id))$(id).disabled=true});
   $('dmInbox').textContent='پس از ورود، گفتگوهای شما نمایش داده می‌شود.';
   if(channel){await db.removeChannel(channel);channel=null}
   currentId=null;$('dmTitle').textContent='گفتگو را انتخاب کنید';$('dmMessages').replaceChildren();return;
  }
  await refreshInbox();
  await loadShareRecipients();
  await loadTextShares();
  syncShareScope();
  const requested=new URLSearchParams(location.search).get('conversation');
  if(requested){
   const {data:conversation,error}=await db.from('direct_conversations').select('id,user_a,user_b').eq('id',requested).maybeSingle();
   if(!error&&conversation&&(conversation.user_a===session.user.id||conversation.user_b===session.user.id)){
    const otherId=conversation.user_a===session.user.id?conversation.user_b:conversation.user_a;
    const person=await db.from('profiles').select('username,display_name').eq('id',otherId).maybeSingle();
    await selectConversation(requested,person.data?.display_name||person.data?.username||'گفتگوی خصوصی');
   }
  }
  say('پیام‌رسان خصوصی آماده است. نام کاربری مخاطب را وارد کنید.');
 }
 $('dmStart')?.addEventListener('click',startConversation);
 $('sendTextShare')?.addEventListener('click',sendTextShare);
 $('shareScope')?.addEventListener('change',syncShareScope);
 $('dmSend')?.addEventListener('click',sendMessage);
 $('dmRecord')?.addEventListener('click',toggleRecording);
 $('dmAudioFile')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(f)uploadMedia(f,'audio');e.target.value=''});
 $('dmMediaFile')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(f)uploadMedia(f,f.type.startsWith('image/')?'image':'video');e.target.value=''});
 $('dmDocumentPick')?.addEventListener('click',()=> $('dmDocumentFile')?.click());
 $('dmDocumentFile')?.addEventListener('change',e=>{const f=e.target.files?.[0];if(f)uploadMedia(f,'document');e.target.value=''});
 $('dmComposer')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage()}});
 window.addEventListener('azi-auth-ready',boot);
 document.addEventListener('DOMContentLoaded',boot);
 boot();
})();