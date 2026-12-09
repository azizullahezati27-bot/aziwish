'use strict';
(function(){
 const $=id=>document.getElementById(id),cfg=window.AZI_SUPABASE_CONFIG;
 const say=t=>{const el=$('personalDetailsStatus');if(el)el.textContent=t};
 let db=null,session=null;
 async function load(){
  const {data,error}=await db.from('profiles').select('first_name,last_name').eq('id',session.user.id).maybeSingle();
  if(error)throw error;
  const priv=await db.from('profile_private_details').select('father_name').eq('user_id',session.user.id).maybeSingle();
  if(priv.error)throw priv.error;
  const first=data?.first_name||'',last=data?.last_name||'',father=priv.data?.father_name||'';
  $('profileFirstName').value=first;$('profileFatherName').value=father;$('profileLastName').value=last;
  const complete=!!(first&&father&&last);
  $('personalDetailsView').hidden=!complete;
  $('savedFirstName').textContent=first;$('savedFatherName').textContent=father;$('savedLastName').textContent=last;
  say(complete?'مشخصات اصلی حساب شما ثبت شده است.':'برای تکمیل پروفایل، هر سه نام را وارد کنید.');
 }
 async function save(){
  const first_name=$('profileFirstName').value.trim(),father_name=$('profileFatherName').value.trim(),last_name=$('profileLastName').value.trim();
  if(!first_name||!father_name||!last_name)return say('هر سه فیلد نام، نام پدر و تخلص الزامی است.');
  const priv=await db.from('profile_private_details').upsert({user_id:session.user.id,father_name,updated_at:new Date().toISOString()},{onConflict:'user_id'});
  if(priv.error)return say('ذخیره نام پدر ناموفق بود: '+priv.error.message);
  const {error}=await db.from('profiles').update({first_name,last_name,display_name:[first_name,last_name].join(' ')}).eq('id',session.user.id);
  if(error)return say('ذخیره نام و تخلص ناموفق بود: '+error.message);
  $('savedFirstName').textContent=first_name;$('savedFatherName').textContent=father_name;$('savedLastName').textContent=last_name;
  $('personalDetailsView').hidden=false;say('نام، نام پدر و تخلص ذخیره شد.');
 }
 async function init(){
  if(!window.supabase||!cfg?.url||!cfg?.anonKey)return say('اتصال پایگاه داده پیدا نشد.');
  db=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data,error}=await db.auth.getSession();
  if(error)return say('بررسی حساب ناموفق بود: '+error.message);
  session=data.session;if(!session)return say('برای ثبت مشخصات اصلی ابتدا وارد حساب شوید.');
  try{await load()}catch(e){say('بارگذاری مشخصات ناموفق بود: '+e.message)}
 }
 $('savePersonalDetails').addEventListener('click',save);init();
})();