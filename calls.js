(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 let db=null,session=null,conversationId=null,callConversationId=null,peer=null,localStream=null;
 const channels=new Map();
 let remoteUserId=null,mediaType=null,callState='idle',incomingOffer=null,queuedIce=[],callLogId=null,callTimer=null;
 const setStatus=s=>{if($('callStatus'))$('callStatus').textContent=s};
 const writeCallLog=status=>{
  if(!session?.user?.id||!remoteUserId)return;
  let logs=[];try{logs=JSON.parse(localStorage.getItem('azi-call-history-'+session.user.id)||'[]')}catch{}
  const record={id:callLogId||String(Date.now()),peerId:remoteUserId,type:mediaType||'audio',status,at:new Date().toISOString()};
  const index=logs.findIndex(x=>x.id===record.id);
  if(index>=0)logs[index]={...logs[index],...record};else logs.unshift(record);
  try{localStorage.setItem('azi-call-history-'+session.user.id,JSON.stringify(logs.slice(0,250)))}catch{}
 };
 const clearCallTimer=()=>{if(callTimer){clearTimeout(callTimer);callTimer=null}};
 const setState=s=>{
  callState=s;
  const incoming=s==='incoming',active=['calling','connecting','connected'].includes(s);
  $('acceptCall').classList.toggle('hidden',!incoming);
  $('declineCall').classList.toggle('hidden',!incoming);
  $('hangupCall').classList.toggle('hidden',!active);
  document.body.classList.toggle('azi-call-active',incoming||active);
  $('startAudioCall').disabled=s!=='idle'||!conversationId||!session;
  $('startVideoCall').disabled=s!=='idle'||!conversationId||!session;
 };
 const current=()=>window.AZI_GET_ACTIVE_CONVERSATION?.()||{};
 async function subscribeToConversation(id){
  if(channels.has(id)){
   const existing=channels.get(id);
   if(existing.state==='joined')return true;
   return await new Promise(resolve=>{
    let done=false;
    const poll=setInterval(()=>{if(existing.state==='joined'&&!done){done=true;clearInterval(poll);clearTimeout(timer);resolve(true)}},120);
    const timer=setTimeout(()=>{if(!done){done=true;clearInterval(poll);resolve(false)}},9000);
   });
  }
  try{await db.realtime.setAuth()}catch(e){setStatus('تأیید تماس ناموفق بود: '+e.message);return false}
  const ch=db.channel('azi-call:'+id,{config:{private:true}})
   .on('broadcast',{event:'call_offer'},({payload})=>receiveOffer(payload))
   .on('broadcast',{event:'call_answer'},({payload})=>receiveAnswer(payload))
   .on('broadcast',{event:'ice_candidate'},({payload})=>receiveCandidate(payload))
   .on('broadcast',{event:'call_decline'},({payload})=>{if(payload?.to===session.user.id){writeCallLog('rejected');setStatus('مخاطب تماس را رد کرد.');cleanup(false)}})
   .on('broadcast',{event:'call_end'},({payload})=>{if(payload?.from!==session.user.id){setStatus('تماس توسط مخاطب پایان یافت.');cleanup(false)}})
   .on('broadcast',{event:'call_busy'},({payload})=>{if(payload?.to===session.user.id){setStatus('مخاطب در تماس دیگری است.');cleanup(false)}})
   .subscribe(status=>{if(status==='SUBSCRIBED')setStatus('تماس امن آماده است.');else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT')setStatus('کانال تماس وصل نشد؛ مجوز Realtime را بررسی کنید.')});
  channels.set(id,ch);
  return await new Promise(resolve=>{
   let finished=false;
   const poll=setInterval(()=>{if(ch.state==='joined'&&!finished){finished=true;clearInterval(poll);clearTimeout(timer);resolve(true)}},120);
   const timer=setTimeout(()=>{if(!finished){finished=true;clearInterval(poll);resolve(false)}},9000);
  });
 }
 async function signal(event,payload){
  const activeChannel=channels.get(callConversationId);
  if(!activeChannel)throw new Error('کانال تماس فعال نیست');
  const result=await activeChannel.send({type:'broadcast',event,payload:{...payload,from:session.user.id,conversation_id:callConversationId}});
  if(result!=='ok')throw new Error('ارسال اطلاعات تماس ناموفق بود: '+result);
 }
 function makePeer(){
  peer=new RTCPeerConnection({iceServers:[
   {urls:'stun:stun.l.google.com:19302'},
   {urls:'stun:stun1.l.google.com:19302'}
  ]});
  peer.onicecandidate=e=>{
   if(e.candidate&&remoteUserId)signal('ice_candidate',{to:remoteUserId,candidate:e.candidate.toJSON()}).catch(err=>setStatus(err.message));
  };
  peer.ontrack=e=>{
   const stream=e.streams?.[0]||new MediaStream([e.track]);
   if(mediaType==='video'){$('remoteCallVideo').srcObject=stream;$('remoteCallVideo').classList.remove('hidden')}
   $('remoteCallAudio').srcObject=stream;
  };
  peer.onconnectionstatechange=()=>{
   if(!peer)return;
   if(peer.connectionState==='connected'){setState('connected');setStatus(mediaType==='video'?'تماس تصویری وصل شد.':'تماس صوتی وصل شد.')}
   if(peer.connectionState==='failed'){setStatus('اتصال مستقیم شکست خورد؛ شبکه به TURN نیاز دارد.');cleanup(false)}
   if(peer.connectionState==='disconnected')setStatus('ارتباط ناپایدار است؛ در انتظار وصل مجدد…');
  };
  if(localStream)localStream.getTracks().forEach(t=>peer.addTrack(t,localStream));
 }
 async function requestMedia(type){
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('تماس به HTTPS و پشتیبانی میکروفون/کمره نیاز دارد.');
  return navigator.mediaDevices.getUserMedia({audio:true,video:type==='video'?{facingMode:'user'}:false});
 }
 async function startCall(type){
  const ctx=current();db=ctx.db;session=ctx.session;
  if(!db||!session||!conversationId){setStatus('ابتدا وارد حساب شوید و یک گفتگوی خصوصی باز کنید.');return}
  if(callState!=='idle')return;
  const {data:conv,error}=await db.from('direct_conversations').select('user_a,user_b').eq('id',conversationId).maybeSingle();
  if(error||!conv){setStatus('مخاطب تماس پیدا نشد.');return}
  const targetUserId=conv.user_a===session.user.id?conv.user_b:conv.user_a;
  try{
   callConversationId=conversationId;
   if(!await subscribeToConversation(callConversationId))throw new Error('اتصال کانال تماس برقرار نشد.');
   remoteUserId=targetUserId;
   mediaType=type;callLogId=String(Date.now())+'-'+Math.random().toString(36).slice(2);writeCallLog('outgoing');localStream=await requestMedia(type);
   if(type==='video'){$('localCallVideo').srcObject=localStream;$('localCallVideo').classList.remove('hidden')}
   makePeer();
   const offer=await peer.createOffer();await peer.setLocalDescription(offer);
   setState('calling');setStatus(type==='video'?'تماس تصویری در حال زنگ‌زدن است…':'تماس صوتی در حال زنگ‌زدن است…');
   await signal('call_offer',{to:remoteUserId,type,sdp:peer.localDescription.toJSON()});
   callTimer=setTimeout(async()=>{if(callState==='calling'){writeCallLog('missed');setStatus('پاسخی دریافت نشد؛ تماس بی‌پاسخ ثبت شد.');await cleanup(false)}},35000);
  }catch(e){setStatus('شروع تماس ناموفق بود: '+e.message);await cleanup(false)}
 }
 async function receiveOffer(p){
  if(!p||p.from===session?.user?.id||p.to!==session?.user?.id)return;
  if(!p.conversation_id||!channels.has(p.conversation_id))return;
  if(callState!=='idle'){try{await signal('call_busy',{to:p.from})}catch{};return}
  callConversationId=p.conversation_id;
  incomingOffer=p;remoteUserId=p.from;mediaType=p.type==='video'?'video':'audio';callLogId=String(Date.now())+'-'+Math.random().toString(36).slice(2);writeCallLog('incoming');clearCallTimer();callTimer=setTimeout(async()=>{if(callState==='incoming'){writeCallLog('missed');setStatus('تماس ورودی بی‌پاسخ ماند.');await cleanup(false)}},35000);
  const {data}=await db.from('profiles').select('display_name,username').eq('id',p.from).maybeSingle();
  const name=data?.display_name||data?.username||'مخاطب';
  setState('incoming');setStatus((mediaType==='video'?'تماس تصویری ورودی از ':'تماس صوتی ورودی از ')+name);
  if(queuedIce.length){const q=queuedIce.splice(0);pendingCandidates.push(...q.filter(x=>x.from===p.from).map(x=>x.candidate))}
 }
 const pendingCandidates=[];
 async function acceptCall(){
  if(!incomingOffer||callState!=='incoming')return;
  try{
   localStream=await requestMedia(mediaType);
   if(mediaType==='video'){$('localCallVideo').srcObject=localStream;$('localCallVideo').classList.remove('hidden')}
   makePeer();
   await peer.setRemoteDescription(new RTCSessionDescription(incomingOffer.sdp));
   for(const c of pendingCandidates.splice(0)){try{await peer.addIceCandidate(new RTCIceCandidate(c))}catch{}}
   const answer=await peer.createAnswer();await peer.setLocalDescription(answer);
   await signal('call_answer',{to:remoteUserId,sdp:peer.localDescription.toJSON()});
   incomingOffer=null;writeCallLog('answered');clearCallTimer();setState('connecting');setStatus('تماس پذیرفته شد؛ در حال اتصال…');
  }catch(e){setStatus('پذیرش تماس ناموفق بود: '+e.message);await cleanup(false)}
 }
 async function receiveAnswer(p){
  if(!peer||p?.to!==session?.user?.id||p.from!==remoteUserId||!p.sdp)return;
  try{
   await peer.setRemoteDescription(new RTCSessionDescription(p.sdp));
   writeCallLog('answered');clearCallTimer();
   for(const c of pendingCandidates.splice(0)){try{await peer.addIceCandidate(new RTCIceCandidate(c))}catch{}}
   setState('connecting');setStatus('پاسخ دریافت شد؛ در حال اتصال…');
  }catch(e){setStatus('پاسخ تماس نامعتبر است: '+e.message);await cleanup(false)}
 }
 async function receiveCandidate(p){
  if(p?.to!==session?.user?.id||!p.candidate)return;
  if(p.from!==remoteUserId){if(callState==='idle')queuedIce.push(p);return}
  if(peer?.remoteDescription){try{await peer.addIceCandidate(new RTCIceCandidate(p.candidate))}catch(e){setStatus('دریافت مسیر شبکه ناموفق بود: '+e.message)}}
  else pendingCandidates.push(p.candidate);
 }
 async function declineCall(){
  if(incomingOffer){writeCallLog('rejected');try{await signal('call_decline',{to:remoteUserId})}catch{}}
  await cleanup(false);setStatus('تماس رد شد.');
 }
 async function cleanup(notify=false){
  clearCallTimer();
  if(notify&&remoteUserId&&channels.has(callConversationId))try{await signal('call_end',{to:remoteUserId})}catch{}
  if(peer){peer.ontrack=null;peer.onicecandidate=null;peer.close();peer=null}
  if(localStream){localStream.getTracks().forEach(t=>t.stop());localStream=null}
  $('localCallVideo').srcObject=null;$('localCallVideo').classList.add('hidden');
  $('remoteCallVideo').srcObject=null;$('remoteCallVideo').classList.add('hidden');
  $('remoteCallAudio').srcObject=null;
  incomingOffer=null;remoteUserId=null;mediaType=null;callConversationId=null;pendingCandidates.length=0;
  setState('idle');
 }
 async function hangup(){if(callState==='connected')writeCallLog('ended');await cleanup(true);setStatus('تماس پایان یافت.')}
 window.addEventListener('azi-conversation-selected',async e=>{
  const next=e.detail?.id;
  conversationId=next||null;
  if(conversationId&&session){await subscribeToConversation(conversationId)}
  setState(callState);
 });
 window.addEventListener('azi-auth-ready',()=>{
  const ctx=current();db=ctx.db;session=ctx.session;
  if(!session){cleanup(false);if(db){for(const ch of channels.values())db.removeChannel(ch);channels.clear()}conversationId=null;setState('idle')}else{setState('idle');if(conversationId)subscribeToConversation(conversationId)}
 });
 window.addEventListener('azi-call-request',e=>startCall(e.detail?.type==='video'?'video':'audio'));
 $('startAudioCall')?.addEventListener('click',()=>startCall('audio'));
 $('startVideoCall')?.addEventListener('click',()=>startCall('video'));
 $('acceptCall')?.addEventListener('click',acceptCall);
 $('declineCall')?.addEventListener('click',declineCall);
 $('hangupCall')?.addEventListener('click',hangup);
 window.addEventListener('azi-conversations-loaded',e=>{const ctx=current();db=ctx.db;session=ctx.session;if(!db||!session)return;(e.detail?.ids||[]).forEach(id=>subscribeToConversation(id));});
 const ctx=current();db=ctx.db;session=ctx.session;conversationId=ctx.currentId||null;
 if(conversationId&&session)subscribeToConversation(conversationId);
 setState('idle');
})();