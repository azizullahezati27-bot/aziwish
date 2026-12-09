'use strict';
(function(){
const $=id=>document.getElementById(id),cfg=window.AZI_SUPABASE_CONFIG;
let db=null,session=null,current=null,friends=[];
const say=t=>{const el=$('avatarStatus');if(el)el.textContent=t};
function node(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
async function loadFriends(){
 const {data,error}=await db.from('azi_friend_requests').select('sender_id,recipient_id').eq('status','accepted').or('sender_id.eq.'+session.user.id+',recipient_id.eq.'+session.user.id);
 if(error)throw error;
 const ids=[...new Set((data||[]).map(r=>r.sender_id===session.user.id?r.recipient_id:r.sender_id))];
 if(!ids.length){friends=[];return}
 const p=await db.from('profiles').select('id,display_name,username').in('id',ids).order('display_name');
 if(p.error)throw p.error;friends=p.data||[];
}
function renderFriends(selected=[]){
 const box=$('avatarFriendChoices');box.replaceChildren();
 if(!friends.length){box.textContent='هنوز دوستی پذیرفته‌شده‌ای ندارید.';return}
 friends.forEach(person=>{
  const label=node('label','azi-avatar-friend');const input=node('input');input.type='checkbox';input.value=person.id;input.checked=selected.includes(person.id);
  const name=node('span','',person.display_name||person.username||'عضو');label.append(input,name);box.append(label);
 });
}
function selectedIds(){return [...$('avatarFriendChoices').querySelectorAll('input:checked')].map(x=>x.value)}
function syncPicker(){const selected=$('avatarVisibility').value==='selected';$('avatarFriendPicker').hidden=!selected}
async function showCurrent(){
 const {data,error}=await db.from('azi_profile_avatars').select('user_id,object_path,visibility,allowed_viewer_ids').eq('user_id',session.user.id).maybeSingle();
 if(error)throw error;current=data;
 if(current){$('avatarVisibility').value=current.visibility;renderFriends(current.allowed_viewer_ids||[]);const {data:signed,error:signError}=await db.storage.from('aziwish-avatars').createSignedUrl(current.object_path,60);if(!signError&&signed?.signedUrl)window.aziSetAvatarElement($('avatarPreview'),signed.signedUrl,'👤');}
 else {renderFriends([]);window.aziSetAvatarElement($('avatarPreview'),null,'👤')}
 $('removeAvatar').hidden=!current;syncPicker();
}
async function save(){
 if(!session)return say('ابتدا وارد حساب کاربری شوید.');
 const visibility=$('avatarVisibility').value;const allowed=visibility==='selected'?selectedIds():[];
 if(visibility==='selected'&&!allowed.length)return say('برای حالت افراد انتخاب‌شده، دست‌کم یک دوست را انتخاب کنید.');
 if(allowed.length>100)return say('حداکثر ۱۰۰ نفر را می‌توانید انتخاب کنید.');
 const file=$('avatarFile').files?.[0];let objectPath=current?.object_path||null;
 if(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))return say('فقط عکس JPG، PNG یا WebP پذیرفته می‌شود.');
  if(file.size>2*1024*1024)return say('حجم عکس نباید بیشتر از ۲ مگابایت باشد.');
  const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[file.type];
  objectPath=session.user.id+'/'+crypto.randomUUID()+'.'+ext;
  say('در حال بارگذاری عکس…');
  const up=await db.storage.from('aziwish-avatars').upload(objectPath,file,{contentType:file.type,cacheControl:'3600',upsert:false});
  if(up.error)return say('بارگذاری عکس ناموفق بود: '+up.error.message);
 }
 if(!objectPath){return say('ابتدا عکس پروفایل خود را انتخاب کنید.')}
 const {error}=await db.from('azi_profile_avatars').upsert({user_id:session.user.id,object_path:objectPath,visibility,allowed_viewer_ids:allowed,updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(error){if(file)await db.storage.from('aziwish-avatars').remove([objectPath]);return say('ذخیره تنظیمات ناموفق بود: '+error.message)}
 const old=current?.object_path;current={object_path:objectPath,visibility,allowed_viewer_ids:allowed};
 if(file&&old&&old!==objectPath)await db.storage.from('aziwish-avatars').remove([old]);
 $('avatarFile').value='';await showCurrent();say('عکس پروفایل و تنظیمات نمایش ذخیره شد.');
}
async function removeAvatar(){
 if(!current||!confirm('عکس پروفایل حذف شود؟'))return;
 const {error}=await db.storage.from('aziwish-avatars').remove([current.object_path]);
 if(error)return say('حذف عکس انجام نشد: '+error.message);
 const del=await db.from('azi_profile_avatars').delete().eq('user_id',session.user.id);
 if(del.error)return say('عکس حذف شد، اما تنظیمات آن پاک نشد: '+del.error.message);
 current=null;await showCurrent();say('عکس پروفایل حذف شد.');
}
async function init(){
 if(!window.supabase||!cfg?.url||!cfg?.anonKey)return say('تنظیمات اتصال پیدا نشد.');
 db=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
 const {data,error}=await db.auth.getSession();if(error)return say('بررسی حساب ناموفق بود.');
 session=data.session;if(!session)return say('برای تنظیم عکس پروفایل ابتدا وارد حساب شوید.');
 try{await loadFriends();await showCurrent()}catch(e){say('بارگذاری تنظیمات پروفایل ناموفق بود: '+e.message)}
}
$('avatarVisibility').addEventListener('change',syncPicker);
$('saveAvatar').addEventListener('click',save);
$('removeAvatar').addEventListener('click',removeAvatar);
init();
})();