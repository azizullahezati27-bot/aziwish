(() => {
'use strict';
const $ = id => document.getElementById(id);
const SUPABASE_URL = 'https://vwapnekvffclveogeqkm.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_lrsWM95rZcWpuq1hN7a_wQ_pcQIObTV';
const SHARED_AUTH_STORAGE_KEY = 'sb-vwapnekvffclveogeqkm-auth-token';
const client = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { storageKey: SHARED_AUTH_STORAGE_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
const state = { user:null, authMode:'login', pendingPhone:'', conversations:[], activeConversationId:null, activePeer:null, realtime:null, searchTimer:null, call:null, callRoom:null, callJoining:false, callMuted:false, callCamera:false };
const toast = message => { const el=$('toast'); if(!el)return; el.textContent=message; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2800); };
function authMessage(message,isError=false){$('authMessage').textContent=message;$('authMessage').style.color=isError?'#e58d99':'var(--accent2)';}
function setAuthMode(mode){state.authMode=mode;const signup=mode==='signup';$('loginTab').classList.toggle('active',!signup);$('signupTab').classList.toggle('active',signup);$('authNameWrap').hidden=!signup;$('authTitle').textContent=signup?'ثبت‌نام فقط در برنامهٔ اصلی AZi انجام می‌شود':'ورود به AZi Messenger';$('authSubmit').textContent=signup?'ثبت‌نام':'ورود';$('authPassword').autocomplete=signup?'new-password':'current-password';authMessage(signup?'با ایمیل یا شماره تلفن و رمز عبور ثبت‌نام کنید.':'با ایمیل یا شماره و رمز عبور حساب اصلی AZi وارد شوید.');}
function showApp(user){state.user=user;$('authScreen').hidden=true;document.querySelector('.app-shell').classList.remove('hidden');$('accountBtn').textContent=(user.user_metadata?.display_name||user.email||user.phone||'A').trim()[0].toUpperCase();loadTheme();startRealtime();}
function showAuth(){state.user=null;state.activeConversationId=null;state.activePeer=null;stopRealtime();document.querySelector('.app-shell').classList.add('hidden');$('authScreen').hidden=false;}
async function submitAuth(){
 if(!client){authMessage('کتابخانه اتصال بارگذاری نشد؛ اینترنت را بررسی و صفحه را تازه کنید.',true);return;}
 const identifier=$('authIdentifier').value.trim(),password=$('authPassword').value,name=$('authName').value.trim();
 if(!identifier||!password){authMessage('ایمیل/شماره و رمز عبور را کامل کنید.',true);return;}
 if(password.length<6){authMessage('رمز عبور باید حداقل ۶ نویسه داشته باشد.',true);return;}
 const isEmail=identifier.includes('@');if(!isEmail&&!/^\+[1-9]\d{7,14}$/.test(identifier)){authMessage('شماره را با کد کشور وارد کنید؛ نمونه: +937XXXXXXXX',true);return;}
 $('authSubmit').disabled=true;$('authSubmit').textContent='در حال بررسی…';
 try{
  let result;
  if(state.authMode==='signup'){
   if(!name){authMessage('نام نمایشی را وارد کنید.',true);return;}
   const username=name.toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,24);
   const payload={password,options:{data:{display_name:name,full_name:name,username}}};
   if(isEmail)payload.email=identifier;else payload.phone=identifier;
   result=await client.auth.signUp(payload);if(result.error)throw result.error;
   if(result.data.session){showApp(result.data.user);await loadConversations();toast('حساب ایجاد شد.');}
   else if(isEmail){$('authOtpWrap').hidden=true;$('verifyOtpBtn').hidden=true;authMessage('درخواست ثبت‌نام ثبت شد. صندوق ایمیل و پوشه هرزنامه را بررسی کنید؛ پس از تأیید وارد شوید.');}
   else{state.pendingPhone=identifier;$('authOtpWrap').hidden=false;$('verifyOtpBtn').hidden=false;authMessage('کد تأیید درخواست شد. ارسال پیامک به تنظیمات ارائه‌دهنده SMS وابسته است.');}
  }else{
   result=await client.auth.signInWithPassword(isEmail?{email:identifier,password}:{phone:identifier,password});
   if(result.error)throw result.error;showApp(result.data.user);await loadConversations();toast('ورود انجام شد.');
  }
 }catch(error){authMessage(error.message||'ورود یا ثبت‌نام انجام نشد.',true);}
 finally{$('authSubmit').disabled=false;$('authSubmit').textContent=state.authMode==='signup'?'ثبت‌نام':'ورود';}
}
async function verifyPhoneOtp(){
 const token=$('authOtp').value.trim();if(!state.pendingPhone||!token){authMessage('شماره و کد تأیید را وارد کنید.',true);return;}
 try{$('verifyOtpBtn').disabled=true;const {data,error}=await client.auth.verifyOtp({phone:state.pendingPhone,token,type:'sms'});if(error)throw error;showApp(data.user);await loadConversations();toast('شماره تلفن تأیید شد.');$('authOtpWrap').hidden=true;$('verifyOtpBtn').hidden=true;}
 catch(error){authMessage(error.message||'تأیید شماره انجام نشد.',true);}finally{$('verifyOtpBtn').disabled=false;}
}
function openModal(){$('modalBackdrop').classList.remove('hidden');$('newContactName').value='';$('contactResults').innerHTML='';$('newContactName').focus();}
function closeModal(){$('modalBackdrop').classList.add('hidden');}
function escapeText(value){return String(value??'');}
function renderContactList(){
 const host=$('contactList');host.innerHTML='';
 if(!state.conversations.length){host.innerHTML='<div class="empty-contacts"><span>✉</span><b>هنوز گفت‌وگویی ندارید</b><small>برای آغاز، پیام تازه را انتخاب کنید و نام کاربری مخاطب را جست‌وجو کنید.</small></div>';return;}
 const query=$('searchInput').value.trim().toLocaleLowerCase();
 const filtered=state.conversations.filter(c=>(c.peer.display_name+' '+c.peer.username).toLocaleLowerCase().includes(query));
 if(!filtered.length){host.innerHTML='<div class="empty-contacts"><b>مخاطبی پیدا نشد</b></div>';return;}
 filtered.forEach(c=>{
  const b=document.createElement('button');b.type='button';b.className='contact-result'+(c.id===state.activeConversationId?' active':'');b.style.cssText='width:100%;display:flex;align-items:center;gap:10px;text-align:right;padding:12px 9px;border:0;border-bottom:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer;border-radius:10px';
  const avatar=document.createElement('span');avatar.textContent=(c.peer.display_name||c.peer.username||'A').trim()[0].toUpperCase();avatar.style.cssText='width:38px;height:38px;flex:0 0 38px;border-radius:50%;display:grid;place-items:center;background:var(--panel2);color:var(--accent);font-weight:bold';
  const label=document.createElement('span');label.style.cssText='min-width:0;display:block';const strong=document.createElement('b');strong.textContent=c.peer.display_name||c.peer.username;strong.style.display='block';const small=document.createElement('small');small.textContent='@'+c.peer.username;small.style.color='var(--muted)';label.append(strong,small);b.append(avatar,label);b.addEventListener('click',()=>openConversation(c.id,c.peer));host.appendChild(b);
 });
}
async function loadConversations(){
 if(!state.user)return;
 const uid=state.user.id;
 const [a,b]=await Promise.all([
  client.from('direct_conversations').select('id,user_a,user_b,created_at').eq('user_a',uid).order('created_at',{ascending:false}),
  client.from('direct_conversations').select('id,user_a,user_b,created_at').eq('user_b',uid).order('created_at',{ascending:false})
 ]);
 if(a.error||b.error){toast('خواندن فهرست گفت‌وگوها ناموفق بود: '+(a.error||b.error).message);return;}
 const rows=[...(a.data||[]),...(b.data||[])];rows.sort((x,y)=>new Date(y.created_at)-new Date(x.created_at));
 if(!rows.length){state.conversations=[];renderContactList();return;}
 // فقط گفت‌وگوهایی نمایش داده شوند که در آن‌ها پیام، فایل ارسالی یا تماس ثبت شده باشد.
 const conversationIds=rows.map(r=>r.id);
 const [messages,media,calls]=await Promise.all([
  client.from('direct_messages').select('conversation_id').in('conversation_id',conversationIds).limit(1000),
  client.from('direct_message_media').select('conversation_id').in('conversation_id',conversationIds).limit(1000),
  client.from('gaop_calls').select('conversation_id').in('conversation_id',conversationIds).limit(1000)
 ]);
 const activityError=messages.error||media.error||calls.error;
 if(activityError){toast('بررسی سابقه پیام و تماس ناموفق بود: '+activityError.message);return;}
 const activeIds=new Set([
  ...(messages.data||[]).map(x=>x.conversation_id),
  ...(media.data||[]).map(x=>x.conversation_id),
  ...(calls.data||[]).map(x=>x.conversation_id)
 ]);
 const activeRows=rows.filter(r=>activeIds.has(r.id));
 if(!activeRows.length){state.conversations=[];renderContactList();return;}
 const peerIds=[...new Set(activeRows.map(r=>r.user_a===uid?r.user_b:r.user_a))];
 const {data:profiles,error}=await client.from('profiles').select('id,username,display_name,avatar_url').in('id',peerIds);
 if(error){toast('دریافت مشخصات مخاطبین ناموفق بود: '+error.message);return;}
 const byId=new Map((profiles||[]).map(p=>[p.id,p]));
 state.conversations=activeRows.map(r=>({id:r.id,peer:byId.get(r.user_a===uid?r.user_b:r.user_a)})).filter(c=>c.peer);
 renderContactList();
}
async function searchPeople(){
 const query=$('newContactName').value.trim(),host=$('contactResults');host.innerHTML='';
 if(query.length<2){host.textContent='برای جست‌وجو دست‌کم دو نویسه وارد کنید.';return;}
 host.textContent='در حال جست‌وجو…';
 const safe=query.replace(/[%,()]/g,' ').trim();if(!safe){host.textContent='عبارت جست‌وجو معتبر نیست.';return;}
 const [u,d]=await Promise.all([
  client.from('profiles').select('id,username,display_name,avatar_url').ilike('username','%'+safe+'%').limit(10),
  client.from('profiles').select('id,username,display_name,avatar_url').ilike('display_name','%'+safe+'%').limit(10)
 ]);
 if(u.error||d.error){host.textContent='جست‌وجو انجام نشد: '+(u.error||d.error).message;return;}
 const matches=new Map();[...(u.data||[]),...(d.data||[])].forEach(p=>{if(p.id!==state.user.id)matches.set(p.id,p);});
 host.innerHTML='';
 if(!matches.size){host.textContent='کاربری با این نام یا شناسه پیدا نشد.';return;}
 matches.forEach(profile=>{
  const button=document.createElement('button');button.type='button';button.className='secondary-btn';button.style.cssText='width:100%;display:flex;justify-content:space-between;align-items:center;margin-top:7px;text-align:right';
  const label=document.createElement('span');label.textContent=(profile.display_name||profile.username)+' · @'+profile.username;
  const action=document.createElement('small');action.textContent='شروع گفتگو';button.append(label,action);
  button.addEventListener('click',()=>startDirectConversation(profile));host.appendChild(button);
 });
}
async function startDirectConversation(profile){
 try{
  const {data,error}=await client.rpc('open_direct_conversation',{target_user:profile.id});
  if(error)throw error;
  closeModal();await loadConversations();await openConversation(data,profile);
 }catch(error){toast('ایجاد گفت‌وگو ناموفق بود: '+error.message);}
}
function stopRealtime(){if(state.realtime&&client){client.removeChannel(state.realtime);state.realtime=null;}}
function startRealtime(){if(!client||!state.user||state.realtime)return;state.realtime=client.channel('gaop-user-inbox').on('postgres_changes',{event:'INSERT',schema:'public',table:'direct_messages'},payload=>{loadConversations();if(payload.new.conversation_id===state.activeConversationId)renderMessage(payload.new);}).on('postgres_changes',{event:'INSERT',schema:'public',table:'direct_message_media'},payload=>{if(payload.new.conversation_id===state.activeConversationId)renderMedia(payload.new);loadConversations();}).on('postgres_changes',{event:'*',schema:'public',table:'gaop_calls'},payload=>handleCallRealtime(payload)).subscribe(status=>{if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')toast('اتصال زنده پیام‌ها قطع شد؛ اینترنت را بررسی کنید.');});}
function renderMessage(message){
 const area=$('messagesArea');if(area.querySelector('[data-message-id="'+message.id+'"]'))return;
 const node=document.createElement('div');node.className='message-bubble'+(message.sender_id===state.user.id?' mine':'');node.dataset.messageId=message.id;
 node.textContent=message.deleted_for_everyone_at?'این پیام حذف شده است':message.body;
 const meta=document.createElement('small');meta.textContent=new Date(message.created_at).toLocaleTimeString('fa-AF',{hour:'2-digit',minute:'2-digit'});node.appendChild(meta);area.appendChild(node);area.scrollTop=area.scrollHeight;
}
async function loadMessages(conversationId){
 const area=$('messagesArea');area.innerHTML='<div class="date-pill">گفت‌وگو</div>';
 const [messages,media]=await Promise.all([
  client.from('direct_messages').select('id,conversation_id,sender_id,body,created_at,deleted_for_everyone_at').eq('conversation_id',conversationId).order('created_at',{ascending:false}).limit(200),
  client.from('direct_message_media').select('id,conversation_id,sender_id,media_kind,object_path,original_name,content_type,byte_size,play_count,created_at,delete_after').eq('conversation_id',conversationId).order('created_at',{ascending:false}).limit(100)
 ]);
 if(messages.error){toast('دریافت پیام‌ها ناموفق بود: '+messages.error.message);return;}
 if(media.error){toast('دریافت پیوست‌ها ناموفق بود: '+media.error.message);}
 (messages.data||[]).reverse().forEach(renderMessage);
 (media.data||[]).reverse().forEach(row=>{void renderMedia(row);});
 area.scrollTop=area.scrollHeight;
}
async function openConversation(id,peer){
 state.activeConversationId=id;state.activePeer=peer;$('chatName').textContent=peer.display_name||peer.username;$('chatAvatar').textContent=(peer.display_name||peer.username||'A').trim()[0].toUpperCase();$('chatStatus').textContent='پیام‌رسانی آنلاین';$('welcomeState').classList.add('hidden');$('conversation').classList.remove('hidden');$('messageInput').focus();
 await loadMessages(id);renderContactList();
}
async function sendMessage(){
 const input=$('messageInput'),body=input.value.trim();if(!body)return;
 if(!state.activeConversationId){toast('ابتدا یک گفت‌وگوی واقعی انتخاب کنید.');return;}
 if(body.length>4000){toast('حداکثر طول پیام ۴۰۰۰ نویسه است.');return;}
 $('sendBtn').disabled=true;
 try{
  const {data,error}=await client.from('direct_messages').insert({conversation_id:state.activeConversationId,sender_id:state.user.id,body}).select('id,conversation_id,sender_id,body,created_at,deleted_for_everyone_at').single();
  if(error)throw error;renderMessage(data);input.value='';
 }catch(error){toast('ارسال پیام ناموفق بود: '+error.message);}
 finally{$('sendBtn').disabled=false;}
}
const PRIVATE_MEDIA_BUCKET='aziwish-private-media';
const MAX_MEDIA_BYTES=25*1024*1024;
const ALLOWED_MEDIA_TYPES=new Set(['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime','audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/aac','application/pdf','text/plain','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
function mediaKind(file){if(file.type.startsWith('image/'))return 'image';if(file.type.startsWith('video/'))return 'video';if(file.type.startsWith('audio/'))return 'audio';return 'document';}
async function uploadMedia(file,forcedKind){
 if(!file)return;
 if(!state.activeConversationId){toast('ابتدا گفت‌وگو را باز کنید.');return;}
 if(file.size<1||file.size>MAX_MEDIA_BYTES){toast('حجم فایل باید کمتر از ۲۵ مگابایت باشد.');return;}
 const kind=forcedKind||mediaKind(file);
 if(!ALLOWED_MEDIA_TYPES.has(file.type)){toast('این نوع فایل پشتیبانی نمی‌شود.');return;}
 const safeName=(file.name||('voice-'+Date.now()+'.webm')).normalize('NFKC').replace(/[^a-zA-Z0-9._-]/g,'_').slice(-90)||'attachment';
 const path=state.activeConversationId+'/'+crypto.randomUUID()+'-'+safeName;
 const preview=$('attachmentPreview');preview.classList.remove('hidden');preview.textContent='در حال بارگذاری امن فایل…';
 try{
  const {error:uploadError}=await client.storage.from(PRIVATE_MEDIA_BUCKET).upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError)throw uploadError;
  const expiresAt=kind==='audio'?null:new Date(Date.now()+12*60*60*1000).toISOString();
  const {data,error}=await client.from('direct_message_media').insert({conversation_id:state.activeConversationId,sender_id:state.user.id,media_kind:kind,object_path:path,original_name:safeName,content_type:file.type,byte_size:file.size,play_count:0,delete_after:expiresAt,fallback_delete_at:null}).select('id,conversation_id,sender_id,media_kind,object_path,original_name,content_type,byte_size,created_at,delete_after').single();
  if(error){await client.storage.from(PRIVATE_MEDIA_BUCKET).remove([path]);throw error;}
  await renderMedia(data);toast('فایل به گفت‌وگو فرستاده شد.');
 }catch(error){preview.textContent='';preview.classList.add('hidden');toast('ارسال فایل ناموفق بود: '+(error.message||'خطای ناشناخته'));}
 finally{if(preview.textContent==='در حال بارگذاری امن فایل…'){preview.textContent='';preview.classList.add('hidden');}}
}
async function renderMedia(row){
 const area=$('messagesArea');if(!area||area.querySelector('[data-media-id="'+row.id+'"]'))return;
 const {data,error}=await client.storage.from(PRIVATE_MEDIA_BUCKET).createSignedUrl(row.object_path,3600);
 if(error){toast('بازکردن فایل ممکن نشد: '+error.message);return;}
 const node=document.createElement('div');node.className='message-bubble media-bubble'+(row.sender_id===state.user.id?' mine':'');node.dataset.mediaId=row.id;
 const title=document.createElement('div');title.className='media-title';title.textContent=row.original_name||'پیوست';node.appendChild(title);
 const url=data.signedUrl;
 if(row.media_kind==='image'){const img=document.createElement('img');img.src=url;img.alt=row.original_name||'تصویر';img.loading='lazy';img.className='chat-media';node.appendChild(img);}
 else if(row.media_kind==='video'){const video=document.createElement('video');video.src=url;video.controls=true;video.playsInline=true;video.className='chat-media';node.appendChild(video);}
 else if(row.media_kind==='audio'){const audio=document.createElement('audio');audio.src=url;audio.controls=true;audio.preload='metadata';let counted=false;audio.addEventListener('play',async()=>{if(counted)return;counted=true;audio.pause();try{const {data,error}=await client.rpc('register_direct_media_play',{target_media:row.id});if(error)throw error;const result=Array.isArray(data)?data[0]:data;meta.textContent='پخش '+result.plays+' از ۳'+(result.plays>=3?' · این صوت پس از دو دقیقه منقضی می‌شود':'');audio.play().catch(()=>{});}catch(error){counted=false;audio.pause();toast(error.message||'ثبت پخش صوت ناموفق بود.');}}, {once:false});node.appendChild(audio);}
 else{const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='دریافت سند';link.className='media-download';node.appendChild(link);}
 const meta=document.createElement('small');meta.textContent=(row.byte_size/1024/1024).toFixed(2)+' MB'+(row.delete_after?' · حذف خودکار پس از ۱۲ ساعت':'');node.appendChild(meta);
 area.appendChild(node);area.scrollTop=area.scrollHeight;
}
let recorder=null,recordStream=null,recordChunks=[];
async function toggleRecording(){
 if(recorder&&recorder.state==='recording'){recorder.stop();$('recordBtn').classList.remove('recording');$('recordBtn').textContent='🎙';return;}
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('ضبط صدا در این مرورگر پشتیبانی نمی‌شود.');return;}
 try{recordStream=await navigator.mediaDevices.getUserMedia({audio:true});recordChunks=[];recorder=new MediaRecorder(recordStream);recorder.ondataavailable=e=>{if(e.data.size)recordChunks.push(e.data);};recorder.onstop=async()=>{const blob=new Blob(recordChunks,{type:recorder.mimeType||'audio/webm'});recordStream?.getTracks().forEach(t=>t.stop());if(blob.size){const audioFile=new File([blob],'voice-'+Date.now()+'.webm',{type:blob.type||'audio/webm'});await uploadMedia(audioFile,'audio');}};recorder.start();$('recordBtn').classList.add('recording');$('recordBtn').textContent='■';}catch(e){toast('دسترسی به میکروفون داده نشد.');}
}

function showCallOverlay(title,status,canAnswer=false){
 $('callTitle').textContent=title;$('callStatus').textContent=status;$('callAccept').hidden=!canAnswer;
 $('callCamera').hidden=state.call?.call_type!=='video';$('callOverlay').hidden=false;
}
function closeCallOverlay(){ $('callOverlay').hidden=true;$('callRemoteStage').innerHTML=''; }
async function getCallPeerName(call){
 const peerId=call.caller_id===state.user.id?call.callee_id:call.caller_id;
 const {data}=await client.from('profiles').select('display_name,username').eq('id',peerId).maybeSingle();
 return data?.display_name||data?.username||'مخاطب';
}
async function startGaopCall(type){
 if(!state.user||!state.activeConversationId||!state.activePeer){toast('ابتدا یک گفت‌وگو را باز کنید.');return;}
 if(state.call){toast('یک تماس در حال اجرا است.');return;}
 const calleeId=state.conversations.find(c=>c.id===state.activeConversationId)?.peer?.id;
 if(!calleeId){toast('شناسه مخاطب پیدا نشد؛ فهرست را تازه کنید.');return;}
 try{
  const {data,error}=await client.from('gaop_calls').insert({conversation_id:state.activeConversationId,caller_id:state.user.id,callee_id:calleeId,call_type:type,status:'ringing'}).select('*').single();
  if(error)throw error;state.call=data;showCallOverlay(type==='video'?'تماس تصویری':'تماس صوتی','در حال زنگ‌زدن به '+(state.activePeer.display_name||state.activePeer.username)+'…');
 }catch(error){toast('شروع تماس ناموفق بود: '+(error.message||'خطای نامشخص'));}
}
async function handleCallRealtime(payload){
 const row=payload.new||payload.old;if(!row||!state.user)return;
 if(row.caller_id!==state.user.id&&row.callee_id!==state.user.id)return;
 if(payload.eventType==='INSERT'&&row.callee_id===state.user.id&&row.status==='ringing'&&!state.call){
  state.call=row;const peer=await getCallPeerName(row);
  showCallOverlay(row.call_type==='video'?'تماس تصویری ورودی':'تماس صوتی ورودی','تماس از '+peer,true);return;
 }
 if(!state.call||row.id!==state.call.id)return;
 state.call={...state.call,...row};
 if(row.status==='accepted'){ $('callAccept').hidden=true;$('callStatus').textContent='در حال اتصال امن…';await joinGaopCall();}
 else if(['rejected','cancelled','ended','missed'].includes(row.status)){
  toast(row.status==='rejected'?'تماس رد شد.':row.status==='missed'?'تماس بی‌پاسخ ماند.':'تماس پایان یافت.');
  await cleanupGaopCall(true);
 }
}
async function acceptGaopCall(){
 if(!state.call)return;
 const {error}=await client.from('gaop_calls').update({status:'accepted',accepted_at:new Date().toISOString()}).eq('id',state.call.id);
 if(error){toast('پذیرفتن تماس ناموفق بود: '+error.message);return;}
 state.call.status='accepted';$('callAccept').hidden=true;$('callStatus').textContent='در حال اتصال…';await joinGaopCall();
}
async function joinGaopCall(){
 if(state.callJoining||!state.call||state.callRoom)return;
 state.callJoining=true;
 try{
  if(!window.LivekitClient?.Room)throw new Error('کتابخانه LiveKit بارگذاری نشده است؛ صفحه را تازه کنید.');
  const {data,error}=await client.functions.invoke('gaop-call-token',{body:{callId:state.call.id}});
  if(error)throw error;
  if(!data?.serverUrl||!data?.token)throw new Error(data?.error||'توکن تماس دریافت نشد.');
  const room=new LivekitClient.Room({adaptiveStream:true,dynacast:true});
  state.callRoom=room;
  room.on(LivekitClient.RoomEvent.TrackSubscribed,(track)=>{
   const el=track.attach();el.dataset.callTrack='remote';
   if(track.kind===LivekitClient.Track.Kind.Video){el.className='call-video';$('callRemoteStage').appendChild(el);}
   else{$('callRemoteStage').appendChild(el);}
  });
  room.on(LivekitClient.RoomEvent.TrackUnsubscribed,(track)=>track.detach().forEach(el=>el.remove()));
  await room.connect(data.serverUrl,data.token);
  if(state.call.call_type==='video'){
   await room.localParticipant.setCameraEnabled(true);
   state.callCamera=true;$('callCamera').textContent='دوربین خاموش';
   const pub=[...room.localParticipant.videoTrackPublications.values()].find(x=>x.track);
   if(pub?.track){const local=pub.track.attach();local.muted=true;local.className='call-video local';local.dataset.callTrack='local';$('callRemoteStage').appendChild(local);}
  }
  await room.localParticipant.setMicrophoneEnabled(true);
  state.callMuted=false;$('callMute').textContent='بی‌صدا';
  $('callStatus').textContent='تماس برقرار است';
 }catch(error){toast('اتصال تماس ناموفق بود: '+(error.message||'خطای نامشخص'));await endGaopCall();}
 finally{state.callJoining=false;}
}
async function toggleCallMute(){
 if(!state.callRoom)return;
 state.callMuted=!state.callMuted;await state.callRoom.localParticipant.setMicrophoneEnabled(!state.callMuted);
 $('callMute').textContent=state.callMuted?'فعال‌سازی صدا':'بی‌صدا';
}
async function toggleCallCamera(){
 if(!state.callRoom)return;
 state.callCamera=!state.callCamera;await state.callRoom.localParticipant.setCameraEnabled(state.callCamera);
 $('callCamera').textContent=state.callCamera?'دوربین خاموش':'روشن‌کردن دوربین';
}
async function cleanupGaopCall(clearRecord=true){
 if(state.callRoom){try{await state.callRoom.disconnect();}catch{}state.callRoom=null;}
 state.callJoining=false;state.callMuted=false;state.callCamera=false;closeCallOverlay();
 if(clearRecord)state.call=null;
}
async function endGaopCall(){
 const call=state.call;if(!call){await cleanupGaopCall();return;}
 const nextStatus=call.status==='ringing'?(call.caller_id===state.user.id?'cancelled':'rejected'):'ended';
 const {error}=await client.from('gaop_calls').update({status:nextStatus,ended_at:new Date().toISOString()}).eq('id',call.id);
 if(error)toast('پایان تماس روی سرور ثبت نشد: '+error.message);
 await cleanupGaopCall();
}

function shareLocation(){if(!navigator.geolocation){toast('موقعیت مکانی پشتیبانی نمی‌شود.');return;}navigator.geolocation.getCurrentPosition(pos=>{const url='https://maps.google.com/?q='+pos.coords.latitude.toFixed(5)+','+pos.coords.longitude.toFixed(5);$('messageInput').value=url;toast('پیوند موقعیت در کادر پیام قرار گرفت؛ برای ارسال دکمه ارسال را بزنید.');},()=>toast('دسترسی موقعیت رد شد یا دریافت موقعیت ممکن نشد.'),{enableHighAccuracy:true,timeout:12000});}
function loadTheme(){const saved=localStorage.getItem('gaop-theme');document.body.classList.toggle('dark',saved==='dark');}
$('loginTab').addEventListener('click',()=>setAuthMode('login'));$('signupTab').addEventListener('click',()=>setAuthMode('signup'));$('authSubmit').addEventListener('click',submitAuth);$('authPassword').addEventListener('keydown',e=>{if(e.key==='Enter')submitAuth();});$('verifyOtpBtn').addEventListener('click',verifyPhoneOtp);
$('accountBtn').addEventListener('click',async()=>{if(!client)return;await client.auth.signOut();showAuth();authMessage('از حساب خارج شدید.');});
$('newChatBtn').addEventListener('click',openModal);$('startChatBtn').addEventListener('click',async()=>{await loadConversations();document.querySelector('.sidebar').classList.add('contacts-expanded');$('contactList').scrollTop=0;$('searchInput').focus({preventScroll:true});});$('createChatBtn').addEventListener('click',searchPeople);$('newContactName').addEventListener('input',()=>{clearTimeout(state.searchTimer);state.searchTimer=setTimeout(searchPeople,450);});$('cancelModal').addEventListener('click',closeModal);$('modalClose').addEventListener('click',closeModal);$('modalBackdrop').addEventListener('click',e=>{if(e.target===$('modalBackdrop'))closeModal();});
$('sendBtn').addEventListener('click',sendMessage);$('messageInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendMessage();}});$('fileBtn').addEventListener('click',()=>{$('fileInput').accept='image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt';$('fileInput').click();});$('imageBtn').addEventListener('click',()=>{$('fileInput').accept='image/*,video/*';$('fileInput').click();});$('fileInput').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';await uploadMedia(file);});$('recordBtn').addEventListener('click',toggleRecording);$('locationBtn').addEventListener('click',shareLocation);$('audioCallBtn').addEventListener('click',()=>startGaopCall('audio'));$('videoCallBtn').addEventListener('click',()=>startGaopCall('video'));$('callAccept').addEventListener('click',acceptGaopCall);$('callMute').addEventListener('click',toggleCallMute);$('callCamera').addEventListener('click',toggleCallCamera);$('callEnd').addEventListener('click',endGaopCall);$('callClose').addEventListener('click',endGaopCall);$('detailsBtn').addEventListener('click',()=>toast('شناسه مخاطب: @'+(state.activePeer?.username||'')));$('themeBtn').addEventListener('click',()=>{document.body.classList.toggle('dark');localStorage.setItem('gaop-theme',document.body.classList.contains('dark')?'dark':'light');});$('searchInput').addEventListener('input',renderContactList);
async function init(){
 loadTheme();if(!client){authMessage('اتصال Supabase در دسترس نیست.',true);return;}
 const {data:{session},error}=await client.auth.getSession();if(error){authMessage(error.message,true);return;}
 if(session){showApp(session.user);await loadConversations();}else showAuth();
 client.auth.onAuthStateChange((event,session)=>{if(session&&event==='SIGNED_IN'){showApp(session.user);loadConversations();}if(!session&&event==='SIGNED_OUT')showAuth();});
 if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
init();
})();