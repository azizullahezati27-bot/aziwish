(function(){
'use strict';
window.aziLoadAvatarUrls=async function(db,ids){
 const unique=[...new Set((ids||[]).filter(Boolean))];const map={};if(!unique.length)return map;
 const {data,error}=await db.from('azi_profile_avatars').select('user_id,object_path').in('user_id',unique);
 if(error)throw error;
 for(const row of data||[]){const {data:signed,error:signError}=await db.storage.from('aziwish-avatars').createSignedUrl(row.object_path,60);if(!signError&&signed?.signedUrl)map[row.user_id]=signed.signedUrl}
 return map;
};
window.aziSetAvatarElement=function(element,url,fallback){
 if(!element)return;element.replaceChildren();
 if(url){const img=document.createElement('img');img.src=url;img.alt='عکس پروفایل';img.loading='lazy';img.style.cssText='width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block';element.append(img)}
 else element.textContent=fallback||'👤';
};
})();