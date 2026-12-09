(()=>{'use strict';
const palettes=[
 ['نقره‌ای','#d7dde5','#8f9baa'],
 ['آبی تیز','#168cff','#53b5ff'],
 ['سرخ','#e5484d','#ff7378'],
 ['سبز','#269b68','#62c995'],
 ['گلابی','#d98bab','#f0b5ce'],
 ['طلایی','#c79a3b','#efd083']
];
let palette=palettes;
function setColor(i,save=true){const p=palette[i]||palette[5];document.documentElement.style.setProperty('--azi-accent-text',p[2]);document.documentElement.style.setProperty('--azi-theme-accent',p[1]);document.querySelectorAll('[data-color-index]').forEach((b)=>b.setAttribute('aria-pressed',String(Number(b.dataset.colorIndex)===i)));if(save)try{localStorage.setItem('azi-text-color',String(i))}catch{}}
function addColorPicker(){
 if(document.querySelector('.azi-color-dock'))return;
 const dock=document.createElement('div');dock.className='azi-color-dock';dock.setAttribute('aria-label','انتخاب رنگ اصلی برنامه');
 const bar=document.createElement('div');bar.className='azi-color-tools';bar.setAttribute('role','group');bar.setAttribute('aria-label','شش رنگ اصلی AZi Wish');
 const label=document.createElement('span');label.className='azi-color-title';label.textContent='رنگ';bar.append(label);
 palette.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.className='azi-color-swatch';b.dataset.colorIndex=String(i);b.title=p[0];b.setAttribute('aria-label','انتخاب رنگ '+p[0]);b.setAttribute('aria-pressed','false');b.style.setProperty('--swatch-color',p[1]);b.addEventListener('click',()=>setColor(i));bar.append(b)});
 dock.append(bar);document.body.append(dock);
 let saved=5;try{saved=Number(localStorage.getItem('azi-text-color')??5)}catch{}setColor(Number.isInteger(saved)&&saved>=0&&saved<palette.length?saved:5,false);
}
function applyTheme(theme,save=true){const light=theme==='light';document.documentElement.dataset.aziTheme=light?'light':'dark';document.documentElement.style.setProperty('--azi-user-text',light?'#303b49':'#edf1f5');document.documentElement.style.setProperty('--azi-page-bg',light?'#F1F2F4':'#101722');const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.setAttribute('content',light?'#F1F2F4':'#101722');const button=document.querySelector('.azi-theme-toggle');if(button){button.innerHTML=light?'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/></svg>';button.setAttribute('aria-label',light?'فعال‌کردن حالت شب':'فعال‌کردن حالت روز');button.title=light?'حالت شب':'حالت روز'}if(save)try{localStorage.setItem('azi-theme',light?'light':'dark')}catch{}}
function addThemeToggle(root=document.body){if(document.querySelector('.azi-theme-toggle'))return;const b=document.createElement('button');b.type='button';b.className='azi-theme-toggle';b.setAttribute('aria-label','تغییر حالت شب و روز');b.title='تغییر حالت شب و روز';b.addEventListener('click',()=>applyTheme(document.documentElement.dataset.aziTheme==='light'?'dark':'light'));root.append(b);let saved='dark';try{saved=localStorage.getItem('azi-theme')||'dark'}catch{}applyTheme(saved,false)}
function isAziHome(){return location.pathname.endsWith('/')||/\/index\.html$/i.test(location.pathname);}
function longText(root=document){root.querySelectorAll('p:not(.azi-long-copy)').forEach(el=>{if(el.closest('.azi-color-tools')||el.children.length>3||el.textContent.trim().length<190||el.closest('button,a'))return;const line=parseFloat(getComputedStyle(el).lineHeight)||27;if(el.scrollHeight<=line*4+8)return;el.classList.add('azi-long-copy');const more=document.createElement('button');more.type='button';more.className='azi-read-more';more.textContent='ادامهٔ خوانش';more.setAttribute('aria-expanded','false');more.addEventListener('click',()=>{const open=el.classList.toggle('azi-expanded');more.textContent=open?'بستن متن':'ادامهٔ خوانش';more.setAttribute('aria-expanded',String(open))});el.insertAdjacentElement('afterend',more)})}
function topics(root=document){const selector='.panel>h1,.panel>h2,.panel>h3,.panel>h4,.tile>strong,.tile>h3,.hero>h1,section>h1,section>h2,section>h3,section>h4,[data-azi-topic],.topic-title,.section-title,details>summary';root.querySelectorAll(selector).forEach(h=>{if(h.dataset.aziReady)return;const parent=h.parentElement;if(!parent)return;const siblings=[...parent.children].filter(n=>n!==h&&!n.classList.contains('azi-collapse-toggle'));if(!siblings.length)return;h.dataset.aziReady='1';h.classList.add('azi-topic-heading');h.tabIndex=0;h.setAttribute('role','button');h.setAttribute('aria-expanded','true');const hint=document.createElement('span');hint.className='azi-collapse-toggle';hint.textContent='دو بار لمس';h.append(hint);let last=0;const toggle=()=>{const close=h.getAttribute('aria-expanded')==='true';siblings.forEach(n=>n.hidden=close);h.setAttribute('aria-expanded',String(!close));hint.textContent=close?'ادامهٔ موضوع':'دو بار لمس'};h.addEventListener('click',e=>{if(e.target.closest('a,button'))return;const now=Date.now();if(now-last<500){e.preventDefault();e.stopPropagation();toggle();last=0}else last=now});h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}})})}

function ensureIconButtonNames(root=document){
 const names={dmRecord:'ضبط پیام صوتی',dmAudioPick:'انتخاب فایل صوتی',dmMediaPick:'انتخاب عکس یا ویدئو',dmDocumentPick:'انتخاب سند یا PDF',startAudioCall:'تماس صوتی',startVideoCall:'تماس تصویری',acceptCall:'پذیرفتن تماس',declineCall:'رد تماس',hangupCall:'پایان تماس',closeMyPhotoViewer:'بستن نمایش عکس',refreshMyPhotos:'تازه‌سازی گالری عکس‌ها',dmStart:'شروع گفتگوی خصوصی',shareLocationBtn:'اشتراک‌گذاری موقعیت فعلی',sendTextShare:'اشتراک‌گذاری نوشته',refreshListings:'تازه‌سازی آگهی‌ها',aziWelcomeClose:'بستن راهنما',cancelEdit:'لغو ویرایش',topLogout:'خروج از حساب',logoutOnline:'خروج از حساب',saveProfileBtn:'ذخیره پروفایل',editProfileBtn:'ویرایش پروفایل',markAllNotificationsRead:'خواندن همه اعلان‌ها',saveListing:'ثبت آگهی',cancelCall:'لغو تماس',sendMessage:'ارسال پیام',sendBtn:'ارسال پیام',openCamera:'بازکردن دوربین',closeModal:'بستن پنجره'};
 root.querySelectorAll('button,a,[role="button"]').forEach(el=>{
  const visible=(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim();
  let label=el.getAttribute('aria-label')||el.getAttribute('title')||el.dataset.actionLabel||el.dataset.tooltip||names[el.id]||'';
  if(!label&&!visible&&el.id)label=el.id.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]+/g,' ').trim();
  if(!visible&&label){
   el.setAttribute('aria-label',label);
   if(!el.getAttribute('title'))el.setAttribute('title',label);
   if(!el.querySelector('.azi-control-label')){
    const text=document.createElement('span');
    text.className='azi-control-label';
    text.textContent=label;
    el.append(text);
   }
  }
  if(visible&&!el.getAttribute('aria-label')&&el.querySelector('svg,img'))el.setAttribute('aria-label',visible);
  if(el.getAttribute('aria-label')&&!el.getAttribute('title'))el.setAttribute('title',el.getAttribute('aria-label'));
  if(!visible&&!label){el.classList.add('azi-unlabeled-control');el.setAttribute('aria-label','گزینه بدون نام؛ نیازمند بررسی')}
 });
}
function iconActions(root=document){
 const rules=[
  [/^(?:♥\s*)?پسند(?:یدن|یده‌اید)?(?:\s*\d+)?$/i,'heart','پسند'],
  [/^(?:نوشتن دیدگاه|دیدگاه(?:‌ها)?|نظر|comment(?:s)?)(?:\s*\d+)?$/i,'message-circle','نوشتن دیدگاه'],
  [/^(?:اشتراک‌گذاری(?: پیوند| پست)?|اشتراک گذاری(?: پیوند)?|share(?: link)?|share video)$/i,'share-2','اشتراک‌گذاری'],
  [/^(?:دانلود(?: ویدئو| عکس| فایل)?|download(?: video)?|save)$/i,'download','دانلود'],
  [/^(?:ترجمه|نمایش ترجمه|پنهان‌کردن ترجمه|تلاش دوباره|translate)$/i,'languages','ترجمه'],
  [/^(?:پاسخ(?: به دیدگاه| صاحب پست)?|reply)$/i,'reply','پاسخ'],
  [/^(?:ارسال|فرستادن|send)$/i,'send','ارسال'],
  [/^(?:ضبط پیام صوتی|ضبط صوت|record audio)$/i,'mic','ضبط پیام صوتی'],
  [/^(?:افزودن عکس|انتخاب عکس|add photo)$/i,'image-plus','افزودن عکس'],
  [/^(?:افزودن ویدئو|انتخاب ویدئو|add video)$/i,'video','افزودن ویدئو'],
  [/^(?:حذف(?: ویدئو| پست من| دایمی)?|delete|remove)$/i,'trash-2','حذف'],
  [/^(?:تازه‌سازی فید|تازه‌سازی|refresh)$/i,'refresh-cw','تازه‌سازی'],
  [/^(?:بستن|close)$/i,'x','بستن'],
  [/^(?:ثبت پست|انتشار|publish)$/i,'send','ثبت پست'],
  [/^(?:ویرایش)$/i,'edit','ویرایش']
 ];
 const paths={
  heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
  'message-circle':'<path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z"/>',
  'share-2':'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.1"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  languages:'<path d="m5 8 6 6m-7 0 6-6 2-3M2 5h12M7 2h.5M13 21l5-12 5 12m-8-4h6"/>',
  reply:'<path d="m9 17-5-5 5-5"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/>',
  send:'<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  mic:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-4 0h8"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  video:'<rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
  trash:'<path d="M3 6h18m-2 0-.9 14H5.9L5 6m4 0V4h6v2m-5 4v6m4-6v6"/>',
  refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/>',
  x:'<path d="m18 6-12 12M6 6l12 12"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
  circle:'<circle cx="12" cy="12" r="8"/>'
 };
 root.querySelectorAll('button,a.action').forEach(el=>{
  if(el.classList.contains('azi-settings-color')||el.classList.contains('azi-settings-theme'))return;
  if(el.dataset.aziIconReady&&el.querySelector('.azi-action-icon'))return;
  const raw=(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim();
  if(!raw)return;
  if(el.querySelector('img,video,svg'))return;
  const found=rules.find(([re])=>re.test(raw))||[null,'circle','گزینه'];
  const [re,name,label]=found;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.classList.add('azi-action-icon');
  svg.innerHTML=paths[name==='image-plus'?'image':name==='trash-2'?'trash':name]||'';
  el.insertBefore(svg,el.firstChild);
  el.classList.add('azi-icon-action');el.dataset.aziIconReady='1';
  el.setAttribute('aria-label',label==='گزینه'?raw:label);el.setAttribute('title',label==='گزینه'?raw:label);
  if(el.tagName==='A'&&!el.getAttribute('role'))el.setAttribute('role','button');
 });
}

function addIconStyles(){if(document.getElementById('azi-action-icon-styles'))return;const style=document.createElement('style');style.id='azi-action-icon-styles';style.textContent='.azi-icon-action{display:inline-flex!important;align-items:center;justify-content:center;gap:7px!important;width:auto!important;min-width:0!important;height:auto!important;min-height:36px;padding:7px 11px!important;border-radius:11px!important;position:relative}.azi-nav-icon{width:20px;height:20px;display:inline-grid;place-items:center;flex:0 0 20px;color:#d6b56e;line-height:1}.azi-nav-icon svg{width:18px;height:18px;display:block}.azi-action-icon{width:18px;height:18px;flex:0 0 18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.azi-action-text{display:inline!important;position:static!important;width:auto!important;height:auto!important;padding:0!important;margin:0!important;overflow:visible!important;clip:auto!important;white-space:normal!important;border:0!important;font:inherit!important}.azi-control-label{display:inline-block!important;position:static!important;width:auto!important;height:auto!important;max-width:12em!important;overflow:visible!important;clip:auto!important;white-space:normal!important;font:inherit!important;font-size:.82em!important;line-height:1.25!important;font-weight:600!important}.azi-icon-action:focus-visible{outline:2px solid var(--azi-gold,#d6b56e)!important;outline-offset:3px}.azi-icon-action:disabled{opacity:.48;cursor:not-allowed}';document.head.append(style)}
function navigationIcons(root=document){
 const rules=[
  [/خانه|بازگشت/,'⌂'],[/مخاطبین|تماس/,'♙'],[/دوستان|آشنایی/,'♧'],[/پیام‌رسان|پیام خصوصی|گفتگو/,'◌'],
  [/صفحه مجازی|جامعه|فید|پست/,'▤'],[/فرهنگ|شعر|مولانا|حافظ/,'▧'],[/دانشجو|دانش/,'⌑'],
  [/پروفایل|حساب کاربری|عکس‌های من/,'◎'],[/ویدئو|پخش زنده/,'▷'],[/عکس|گالری/,'▧'],[/عالم خیال|خیال/,'✧'],
  [/خانواده|مهر/,'♡'],[/طنز|لبخند/,'☻'],[/سینما|Netflix|Bollywood/,'▣'],[/تنظیمات/,'⚙']
 ];
 root.querySelectorAll('.section-nav a,.profile-tabs a,nav a,.tile a').forEach(el=>{
  if(el.closest('.azi-drawer')||el.querySelector('.azi-nav-icon'))return;
  const label=(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim();
  const match=rules.find(([re])=>re.test(label))||[null,'✦'];
  const icon=document.createElement('span');icon.className='azi-nav-icon';icon.setAttribute('aria-hidden','true');
  const paths={
   '⌂':'<path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9M9 20v-7h6v7"/>',
   '♙':'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/>',
   '♧':'<path d="M12 21V9"/><path d="M12 12C4 12 4 3 9 3c2 0 3 2 3 4 0-2 1-4 3-4 5 0 5 9-3 9Z"/>',
   '◌':'<path d="M20 11.5a8 8 0 0 1-8 8 8 8 0 0 1-4-.9L3 20l1.4-4.4A8 8 0 1 1 20 11.5Z"/>',
   '▤':'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
   '▧':'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
   '⌑':'<path d="M4 19h16M6 19V8l6-4 6 4v11M9 19v-6h6v6"/>',
   '◎':'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
   '▷':'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4z"/>',
   '✧':'<path d="m12 2 1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8Z"/>',
   '♡':'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>',
   '☻':'<circle cx="12" cy="12" r="9"/><path d="M8 14s1.3 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
   '▣':'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4m10 0h4M3 15h4m10 0h4"/>',
   '⚙':'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.9L6.7 12l1.4-2.4 1.7.6a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.9Z"/>'
  };
  icon.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[match[1]]||'<circle cx="12" cy="12" r="8"/>')+'</svg>';
  el.insertBefore(icon,el.firstChild);
 });
}

function aziGlobalNavigation(){
 if(/\/auth\.html$/i.test(location.pathname))return;
 if(document.getElementById('aziGlobalNav'))return;
 const links=[
  ['خانه','./index.html','home'],['مخاطبین','./contacts.html','contacts'],['دوستان من و درخواست‌ها','./friends.html','friends'],['مخاطبین مسدودشده','./friends.html#blockedList','blocked'],['اطلاعات و حریم خصوصی دوستان','./friends.html#privacyFields','privacy'],['اعلان‌ها','./notifications.html','notifications'],['اشتراک‌گذاری AZi','./index.html#share','share'],
  ['پیام و تماس','./communication.html','calls'],['صفحه مجازی','./community.html','feed'],['پخش زنده','./live.html','live'],
  ['گفتنی‌ها','./voice-rooms.html','voice'],['موقعیت','./location.html','location'],['فرهنگ و ادبیات','./culture.html','culture'],
  ['دانشجویان','./students.html','students'],['بازار برند','./market.html','market'],['پروفایل','./profile.html#myPhotos','profile'],
  ['تنظیمات','./settings.html','settings'],['درباره و راهنمای آیکون‌ها','./about.html','help'],['حساب کاربری','./auth.html','account']
 ];
 const icons={blocked:'<path d="M4 4l16 16"/><circle cx="12" cy="12" r="9"/><path d="M8.5 8.5a5 5 0 0 0 7 7"/>',privacy:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.7 6.6-4.4m-6.6 7 6.6 4.1"/>',notifications:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',calls:'<path d="M5 3h4l2 5-2.5 1.5a15 15 0 0 0 6 6L16 13l5 2v4c0 1.1-.9 2-2 2C10 21 3 14 3 5c0-1.1.9-2 2-2Z"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.4 1.6c-1.1 1.1-2 1.3-2 3m0 3h.01"/>',home:'<path d="m3 10 9-7 9 7M5 9v11h14V9M9 20v-7h6v7"/>',contacts:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-1a6 6 0 0 1 12 0v1m3-14a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5v1"/>',friends:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20a6 6 0 0 1 12 0m1-3a5 5 0 0 1 7 3"/>',messages:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.5 8.5 0 0 1-4-.9L3 21l1.9-5.5A8.5 8.5 0 1 1 21 11.5Z"/>',feed:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',live:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',voice:'<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/>',location:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',culture:'<path d="M4 5h16M4 10h16M4 15h10M4 20h16"/>',students:'<path d="m2 9 10-5 10 5-10 5zM6 11v5c4 3 8 3 12 0v-5m4-2v7"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',account:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>' ,market:'<path d="M3 9h18l-2-5H5L3 9Z"/><path d="M5 9v11h14V9M9 20v-6h6v6"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.9L6.7 12l1.4-2.4 1.7.6a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.9Z"/>'
 };
 const root=document.createElement('div');root.id='aziGlobalNav';root.innerHTML='<button type="button" class="azi-monogram" aria-label="بازکردن فهرست AZi Wish" aria-expanded="false">A</button><button class="azi-nav-backdrop" aria-label="بستن فهرست" tabindex="-1"></button><aside class="azi-drawer" aria-label="فهرست AZi Wish" aria-hidden="true"><div class="azi-drawer-head"><span class="azi-drawer-logo">A</span><div><strong>AZi Wish</strong><small class="azi-brand-slogan">یک جهان، هزاران امکان</small></div><button type="button" class="azi-drawer-close" aria-label="بستن">×</button></div><label class="azi-menu-search-wrap"><span>جستجو در منو</span><input class="azi-menu-search" type="search" placeholder="نام بخش را جستجو کنید…" aria-label="جستجو در منوی AZi Wish"></label><nav class="azi-drawer-links"></nav><section class="azi-menu-social" aria-label="اشتراک‌گذاری رسانه‌های اجتماعی"><strong>اشتراک‌گذاری AZi Wish</strong><div class="azi-menu-social-links"></div></section></aside>';
 const quick=document.createElement('nav');quick.className='azi-quickbar';quick.setAttribute('aria-label','دسترسی سریع');
 const quickItems=[['خانه','./index.html','home'],['مخاطبین','./contacts.html','contacts'],['دوستان','./friends.html','friends'],['اعلان‌ها','./notifications.html','notifications'],['پیام و تماس','./communication.html','calls'],['صفحه شخصی من','./profile.html','profile'],['اشتراک‌گذاری','./index.html#share','share'],['درباره','./about.html','help']];
 quickItems.forEach(([label,url,key])=>{const a=document.createElement('a');a.href=url;a.className='azi-quick-link';a.setAttribute('aria-label',label);a.title=label;a.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+(icons[key]||icons.help)+'</svg><span class="azi-quick-label">'+label+'</span>'; if(location.pathname.endsWith(url.replace('./','/')))a.setAttribute('aria-current','page');quick.append(a)});
 const pageHeader=document.querySelector('header.top,body>header,main>header');if(pageHeader)pageHeader.insertAdjacentElement('afterend',quick);else document.body.insertBefore(quick,document.body.firstChild);
 document.body.append(root);
 const themeToggle=document.querySelector('.azi-theme-toggle');
 const drawerHead=root.querySelector('.azi-drawer-head');
 if(themeToggle&&drawerHead){themeToggle.classList.add('azi-menu-theme-toggle');drawerHead.insertBefore(themeToggle,drawerHead.querySelector('.azi-drawer-close'));}
 const syncMenuDirection=()=>{const dir=document.documentElement.dir||(/^en|^uz|^tr|^ru|^fr|^es|^pt|^de|^it|^ja|^ko|^id|^sw|^zh/i.test(document.documentElement.lang)?'ltr':'rtl');root.dataset.dir=dir==='ltr'?'ltr':'rtl';};
 syncMenuDirection();
 const menuDirectionObserver=new MutationObserver(syncMenuDirection);
 menuDirectionObserver.observe(document.documentElement,{attributes:true,attributeFilter:['dir','lang']});
 window.addEventListener('azi-language-changed',syncMenuDirection);
 const drawer=root.querySelector('.azi-drawer');const sloganList=['یک جهان، هزاران امکان','دوستی، فرهنگ و دانایی؛ فراتر از مرزها','با هم می‌سازیم، با هم می‌درخشیم','جایی برای اندیشه، مهر و همدلی','پیوند دل‌ها، گسترش رویاها','AZi Wish؛ صدای همبستگی شما','هر نگاه، یک داستان؛ هر دوستی، یک جهان','با احترام، با خلاقیت، با هم'];let sloganIndex=-1;const slogan=drawer.querySelector('.azi-brand-slogan');const search=root.querySelector('.azi-menu-search');
 const toggle=root.querySelector('.azi-monogram'),backdrop=root.querySelector('.azi-nav-backdrop');
 const close=()=>{root.classList.remove('azi-menu-open');toggle.setAttribute('aria-expanded','false');drawer.setAttribute('aria-hidden','true')};
 const open=()=>{root.classList.add('azi-menu-open');toggle.setAttribute('aria-expanded','true');drawer.setAttribute('aria-hidden','false');sloganIndex=(sloganIndex+1)%sloganList.length;slogan.textContent=sloganList[sloganIndex];search.value='';filterMenu('');};
 toggle.addEventListener('click',()=>root.classList.contains('azi-menu-open')?close():open());
 backdrop.addEventListener('click',close);root.querySelector('.azi-drawer-close').addEventListener('click',close);
 document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
 const drawerLinks=root.querySelector('.azi-drawer-links');const menuItems=[];function filterMenu(term){const q=(term||'').trim().toLocaleLowerCase('fa');menuItems.forEach(({a,label})=>{a.hidden=!!q&&!label.toLocaleLowerCase('fa').includes(q)});}search.addEventListener('input',()=>filterMenu(search.value));
 links.forEach(([label,url,key],i)=>{
  const a=document.createElement('a');a.href=url;a.className='azi-drawer-link';a.setAttribute('aria-label',label);a.title=label;a.innerHTML='<span class="azi-drawer-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+(icons[key]||icons.help)+'</svg></span><span>'+label+'</span>'; 
  if(location.pathname.endsWith(url.replace('./','/')))a.setAttribute('aria-current','page');
  drawerLinks.append(a);menuItems.push({a,label});
 });
 const social=root.querySelector('.azi-menu-social-links');[['WhatsApp','https://wa.me/?text=','wa'],['Telegram','https://t.me/share/url?url=','tg'],['Facebook','https://www.facebook.com/sharer/sharer.php?u=','fb'],['X','https://twitter.com/intent/tweet?url=','x'],['Instagram','','ig']].forEach(([name,base,key])=>{const a=document.createElement('a');a.href=base?base+encodeURIComponent(location.origin+location.pathname):'#';a.textContent=name;a.className='azi-social-link';a.setAttribute('aria-label','اشتراک‌گذاری در '+name);if(base){a.target='_blank';a.rel='noopener noreferrer'}else a.addEventListener('click',async e=>{e.preventDefault();const text='به AZi Wish بپیوندید: '+location.origin+location.pathname;try{if(navigator.share)await navigator.share({title:'AZi Wish',text,url:location.origin+location.pathname});else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);a.textContent='لینک کپی شد';}}catch(_){}});social.append(a);});
 const oldNav=document.querySelectorAll('.section-nav');oldNav.forEach(n=>{n.setAttribute('aria-hidden','true');n.classList.add('azi-legacy-nav')});
}
function aziReduceRepeatedCopy(){
 if(location.pathname.endsWith('/about.html'))return;
 if(document.body.classList.contains('azi-copy-cleaned'))return;
 document.body.classList.add('azi-copy-cleaned');
 const feed=document.querySelector('#feed,#communityFeed,.feed-compose,[data-feed-page]');
 const isFeed=!!feed||/community\.html$/i.test(location.pathname);
 document.querySelectorAll('.hero>.kicker,.hero>p:not([id]):not([role]),.market-note,.friend-note,.user-videos-help,.page-intro:not([data-keep]),.section-intro:not([data-keep]),.feature-description:not([data-keep]),.helper-copy:not([data-keep]),p.muted:not([id]):not([role]),p.note:not([id]):not([role])').forEach(el=>{
  if(el.matches('[role=status],[aria-live]')||el.id||el.closest('.poetry-card,#poetry,#poetryCollection'))return;
  if(isFeed&&el.closest('#communityFeed,.feed-compose'))return;
  el.hidden=true;
 });
 const redundant=/^(?:در حال اتصال(?: به حساب)?(?:\.\.\.)?|حساب آنلاین متصل است\.?|حساب آنلاین متصل می‌باشد\.?|پیام خصوصی آماده است\.?|پیام‌رسان آماده است\.?|برای استفاده از پیام‌رسان وارد حساب شوید\.?|برای استفاده از پیام رسان وارد حساب شوید\.?|برای استفاده از امکانات اجتماعی وارد شوید\.?|در حال اتصال به حساب…?)$/i;
 document.querySelectorAll('p,small,div').forEach(el=>{
  if(el.children.length||el.closest('#communityFeed,.feed-compose,.post,.poetry-card,#poetry,#poetryCollection,.azi-drawer'))return;
  const t=(el.textContent||'').replace(/\s+/g,' ').trim();
  if(t&&t.length<100&&redundant.test(t))el.hidden=true;
 });
}

function init(){if(!/\/auth\.html$/i.test(location.pathname))document.body.classList.add('azi-no-white-ui');addIconStyles();ensureIconButtonNames();let saved='dark',accent=5;try{saved=localStorage.getItem('azi-theme')||'dark';accent=Number(localStorage.getItem('azi-text-color')??5)}catch{}applyTheme(saved,false);setColor(Number.isInteger(accent)&&accent>=0&&accent<palette.length?accent:5,false);addThemeToggle();if(!/\/settings\.html$/i.test(location.pathname))addColorPicker();if(/\/settings\.html$/i.test(location.pathname))buildSettings();navigationIcons();ensureIconButtonNames();iconActions();aziGlobalNavigation();aziReduceRepeatedCopy();const observer=new MutationObserver(rs=>{if(rs.some(r=>r.addedNodes.length)){navigationIcons();ensureIconButtonNames();iconActions()}});observer.observe(document.body,{childList:true,subtree:true})}
function buildSettings(){const themeHost=document.getElementById('azi-settings-theme-controls'),colorHost=document.getElementById('azi-settings-color-controls');if(!themeHost||!colorHost)return;const themes=[['dark','حالت شب','<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>'],['light','حالت روز','<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/>']];const themeWrap=document.createElement('div');themeWrap.className='azi-settings-theme-grid';themes.forEach(([value,label,path])=>{const b=document.createElement('button');b.type='button';b.className='azi-settings-theme';b.dataset.theme=value;b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg><span>'+label+'</span>';b.addEventListener('click',()=>{applyTheme(value);themeWrap.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))});themeWrap.append(b)});themeHost.append(themeWrap);let current=5;try{current=Number(localStorage.getItem('azi-text-color')??5)}catch{}const colorGrid=document.createElement('div');colorGrid.className='azi-settings-color-grid azi-settings-color-compact';colorGrid.setAttribute('role','group');colorGrid.setAttribute('aria-label','شش رنگ اصلی AZi Wish');palette.forEach(([name,color,contrast],i)=>{const b=document.createElement('button');b.type='button';b.className='azi-settings-color';b.dataset.colorIndex=String(i);b.title=name;b.setAttribute('aria-label','انتخاب رنگ '+name);b.setAttribute('aria-pressed',String(i===current));b.innerHTML='<span class="azi-settings-swatch" style="--swatch:'+color+'"></span><span class="azi-settings-color-name">'+name+'</span><span class="azi-settings-check" aria-hidden="true">✓</span>';b.addEventListener('click',()=>setColor(i));colorGrid.append(b)});colorHost.append(colorGrid);const active=()=>themeWrap.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.theme===(document.documentElement.dataset.aziTheme||'dark'))));active();const reset=document.createElement('button');reset.type='button';reset.className='azi-settings-reset';reset.textContent='بازگردانی تنظیمات پیش‌فرض';reset.addEventListener('click',()=>{applyTheme('dark');setColor(5);active();colorGrid.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===5)))});colorHost.append(reset)}

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
const pref=document.createElement('script');pref.src='./app-preferences.js?v=20261208-2';document.head.append(pref);
const badgeScript=document.createElement('script');badgeScript.src='./notification-badges.js?v=20261208-1';document.head.append(badgeScript);
})();
