(()=>{'use strict';
const light=[['ذغالی','#51414c','#a34d70'],['آبی نفتی','#234b62','#287b91'],['زرشکی','#71364a','#a34d70'],['بنفش','#59466f','#8763a5'],['قهوه‌ای','#654b37','#a16d43'],['سفید','#ffffff','#dceeff']];
const dark=[['سفید','#ffffff','#dceeff'],['آبی روشن','#c5e5f7','#8ec9e8'],['صورتی ملایم','#f6dce8','#f0aeca'],['طلایی روشن','#f0dfb4','#d9bd7a'],['نعنایی','#d4eadf','#9bcdb5'],['یاسی','#e3d9fa','#bda5e8']];
let palette=light;
function setColor(i,save=true){const p=palette[i]||palette[0];document.documentElement.style.setProperty('--azi-user-text',p[1]);document.documentElement.style.setProperty('--azi-accent-text',p[2]);document.querySelectorAll('.azi-color-tools button').forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)));if(save)try{localStorage.setItem('azi-text-color',String(i))}catch{}}
function addColorPicker(){const c=getComputedStyle(document.body).color.match(/[\d.]+/g)||[];const bright=c.length>=3&&(+c[0]+ +c[1]+ +c[2])/3>145;palette=bright?dark:light;const dock=document.createElement('div');dock.className='azi-color-dock';const bar=document.createElement('div');bar.className='azi-color-tools';bar.setAttribute('aria-label','انتخاب رنگ نوشته');const label=document.createElement('span');label.textContent='رنگ نوشته';bar.append(label);palette.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.title=p[0];b.setAttribute('aria-label','رنگ نوشته: '+p[0]);b.style.background=p[1];b.addEventListener('click',()=>{setColor(i);scheduleClose()});bar.append(b)});const opener=document.createElement('button');opener.type='button';opener.className='azi-color-open';opener.textContent='رنگ';opener.setAttribute('aria-label','بازکردن انتخاب رنگ نوشته');let timer;const scheduleClose=()=>{clearTimeout(timer);timer=setTimeout(()=>{bar.classList.add('azi-color-hidden');opener.hidden=false},4000)};opener.addEventListener('click',()=>{bar.classList.remove('azi-color-hidden');opener.hidden=true;scheduleClose()});dock.append(bar,opener);document.body.append(dock);scheduleClose();let saved=0;try{saved=Number(localStorage.getItem('azi-text-color')||0)}catch{}setColor(Number.isInteger(saved)&&saved>=0&&saved<palette.length?saved:0,false)}
function longText(root=document){root.querySelectorAll('p:not(.azi-long-copy)').forEach(el=>{if(el.closest('.azi-color-tools')||el.children.length>3||el.textContent.trim().length<190||el.closest('button,a'))return;const line=parseFloat(getComputedStyle(el).lineHeight)||27;if(el.scrollHeight<=line*4+8)return;el.classList.add('azi-long-copy');const more=document.createElement('button');more.type='button';more.className='azi-read-more';more.textContent='ادامهٔ خوانش';more.setAttribute('aria-expanded','false');more.addEventListener('click',()=>{const open=el.classList.toggle('azi-expanded');more.textContent=open?'بستن متن':'ادامهٔ خوانش';more.setAttribute('aria-expanded',String(open))});el.insertAdjacentElement('afterend',more)})}
function topics(root=document){const selector='.panel>h1,.panel>h2,.panel>h3,.panel>h4,.tile>strong,.tile>h3,.hero>h1,section>h1,section>h2,section>h3,section>h4,[data-azi-topic],.topic-title,.section-title,details>summary';root.querySelectorAll(selector).forEach(h=>{if(h.dataset.aziReady)return;const parent=h.parentElement;if(!parent)return;const siblings=[...parent.children].filter(n=>n!==h&&!n.classList.contains('azi-collapse-toggle'));if(!siblings.length)return;h.dataset.aziReady='1';h.classList.add('azi-topic-heading');h.tabIndex=0;h.setAttribute('role','button');h.setAttribute('aria-expanded','true');const hint=document.createElement('span');hint.className='azi-collapse-toggle';hint.textContent='دو بار لمس';h.append(hint);let last=0;const toggle=()=>{const close=h.getAttribute('aria-expanded')==='true';siblings.forEach(n=>n.hidden=close);h.setAttribute('aria-expanded',String(!close));hint.textContent=close?'ادامهٔ موضوع':'دو بار لمس'};h.addEventListener('click',e=>{if(e.target.closest('a,button'))return;const now=Date.now();if(now-last<500){e.preventDefault();e.stopPropagation();toggle();last=0}else last=now});h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle()}})})}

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
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>'
 };
 root.querySelectorAll('button,a.action').forEach(el=>{
  if(el.dataset.aziIconReady&&el.querySelector('.azi-action-icon'))return;
  const raw=(el.innerText||el.textContent||'').replace(/\s+/g,' ').trim();
  if(!raw)return;
  const found=rules.find(([re])=>re.test(raw));
  if(!found)return;
  const [re,name,label]=found;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.classList.add('azi-action-icon');
  svg.innerHTML=paths[name==='image-plus'?'image':name==='trash-2'?'trash':name]||'';
  const caption=document.createElement('span');caption.className='azi-action-label';caption.textContent=raw;
  el.replaceChildren(svg,caption);
  el.classList.add('azi-icon-action');el.dataset.aziIconReady='1';
  el.setAttribute('aria-label',label);el.setAttribute('title',label);
  if(el.tagName==='A'&&!el.getAttribute('role'))el.setAttribute('role','button');
 });
}

function addIconStyles(){if(document.getElementById('azi-action-icon-styles'))return;const style=document.createElement('style');style.id='azi-action-icon-styles';style.textContent='.azi-icon-action{display:inline-flex!important;align-items:center;justify-content:center;gap:0!important;width:38px;min-width:38px;height:36px;min-height:36px;padding:7px!important;border-radius:11px!important;position:relative}.azi-action-icon{width:18px;height:18px;flex:0 0 18px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.azi-action-label{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}.azi-icon-action:focus-visible{outline:2px solid var(--azi-gold,#d6b56e)!important;outline-offset:3px}.azi-icon-action:disabled{opacity:.48;cursor:not-allowed}';document.head.append(style)}
function init(){addIconStyles();addColorPicker();longText();topics();iconActions();const observer=new MutationObserver(rs=>{if(rs.some(r=>r.addedNodes.length)){longText();topics();iconActions()}});observer.observe(document.body,{childList:true,subtree:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();