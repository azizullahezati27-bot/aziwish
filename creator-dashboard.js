'use strict';
(function(){
 const $=id=>document.getElementById(id),cfg=window.AZI_SUPABASE_CONFIG;
 const host=$('creatorMonetization'); if(!host)return;
 const status=$('creatorStatus');
 let db=null,session=null,application=null;
 const money=(value,currency='USD')=>new Intl.NumberFormat('fa-AF',{style:'currency',currency,maximumFractionDigits:2}).format(Number(value||0));
 const message=(value)=>{status.textContent=value};
 const labelStatus=value=>({pending:'در انتظار بررسی',approved:'تأیید شده',rejected:'رد شده',suspended:'موقتاً متوقف'}[value]||value||'ثبت نشده');
 const methodLabel=value=>({bank_transfer:'حواله بانکی',paypal:'PayPal',wise:'Wise',mobile_money:'پول موبایلی',other:'سایر'}[value]||value);
 function make(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
 async function load(){
  const [app,earnings,payouts]=await Promise.all([
   db.from('azi_creator_monetization').select('user_id,country_code,preferred_payout_method,status,applied_at,reviewed_at,review_note').eq('user_id',session.user.id).maybeSingle(),
   db.from('azi_creator_earnings').select('amount,currency_code,status,source,created_at').eq('creator_id',session.user.id).order('created_at',{ascending:false}).limit(100),
   db.from('azi_creator_payout_requests').select('id,amount,currency_code,payout_method,status,requested_at').eq('creator_id',session.user.id).order('requested_at',{ascending:false}).limit(20)
  ]);
  if(app.error)throw app.error;if(earnings.error)throw earnings.error;if(payouts.error)throw payouts.error;
  application=app.data;
  render(earnings.data||[],payouts.data||[]);
 }
 function render(earnings,payouts){
  const summary=$('creatorEarningsSummary');summary.replaceChildren();
  for(const currency of ['USD','AFN']){
   const available=earnings.filter(x=>x.currency_code===currency&&x.status==='available').reduce((s,x)=>s+Number(x.amount),0);
   const pending=earnings.filter(x=>x.currency_code===currency&&x.status==='pending').reduce((s,x)=>s+Number(x.amount),0);
   const reserved=payouts.filter(x=>x.currency_code===currency&&['pending','approved','paid'].includes(x.status)).reduce((s,x)=>s+Number(x.amount),0);
   const card=make('article','creator-metric');
   card.append(make('span','creator-metric-label','موجودی قابل برداشت · '+currency),make('strong','creator-metric-value',money(available-reserved,currency)),make('small','creator-metric-note','درآمد در انتظار تأیید: '+money(pending,currency)));
   summary.append(card);
  }
  const state=$('creatorApplicationState');state.replaceChildren();
  if(application){
   state.append(make('strong','',labelStatus(application.status)),make('p','creator-note','کشور: '+application.country_code+' · روش پرداخت ترجیحی: '+methodLabel(application.preferred_payout_method)));
   if(application.review_note)state.append(make('p','creator-note','یادداشت بررسی: '+application.review_note));
   $('creatorApplyForm').hidden=true;
   $('creatorPayoutForm').hidden=application.status!=='approved';
  }else{
   state.append(make('p','creator-note','برای درخواست عضویت در برنامه درآمدزایی، اطلاعات اولیه را ثبت کنید.'));
   $('creatorApplyForm').hidden=false;$('creatorPayoutForm').hidden=true;
  }
  const ledger=$('creatorLedger');ledger.replaceChildren();
  if(!earnings.length)ledger.append(make('p','empty-note','هنوز درآمدی در دفتر حساب شما ثبت نشده است. بازدید به‌تنهایی درآمد ایجاد نمی‌کند.'));
  else for(const item of earnings.slice(0,15)){
   const row=make('div','creator-list-row');
   row.append(make('span','',({ad_share:'سهم تبلیغات',sponsorship:'حمایت مالی',bonus:'پاداش',adjustment:'اصلاح حساب'}[item.source]||item.source)+' · '+({available:'قابل برداشت',pending:'در انتظار تأیید',reversed:'برگشت‌شده'}[item.status]||item.status)),make('strong','',money(item.amount,item.currency_code)));
   ledger.append(row);
  }
  const history=$('creatorPayoutHistory');history.replaceChildren();
  if(!payouts.length)history.append(make('p','empty-note','درخواستی برای برداشت ثبت نشده است.'));
  else for(const item of payouts.slice(0,10)){
   const row=make('div','creator-list-row');
   row.append(make('span','',methodLabel(item.payout_method)+' · '+({pending:'در انتظار',approved:'تأیید شده',paid:'پرداخت شده',rejected:'رد شده',cancelled:'لغو شده'}[item.status]||item.status)),make('strong','',money(item.amount,item.currency_code)));
   history.append(row);
  }
 }
 async function init(){
  if(!window.supabase||!cfg?.url||!cfg?.anonKey){message('پیکربندی پایگاه داده پیدا نشد.');return}
  db=window.supabase.createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  const {data,error}=await db.auth.getSession();if(error||!data.session){message('برای دیدن درآمدزایی وارد حساب شوید.');return}
  session=data.session;
  $('creatorApplyForm').addEventListener('submit',async event=>{
   event.preventDefault();const button=$('creatorApplyButton');button.disabled=true;
   try{
    const country=$('creatorCountry').value.trim().toUpperCase();
    const method=$('creatorPreferredMethod').value;
    if(!/^[A-Z]{2}$/.test(country))throw new Error('کد کشور باید دو حرف انگلیسی باشد؛ افغانستان AF.');
    const {error}=await db.from('azi_creator_monetization').insert({user_id:session.user.id,country_code:country,preferred_payout_method:method});
    if(error)throw error;message('درخواست شما ثبت شد و در انتظار بررسی است.');await load();
   }catch(e){message('ثبت درخواست ناموفق بود: '+e.message)}
   finally{button.disabled=false}
  });
  $('creatorPayoutForm').addEventListener('submit',async event=>{
   event.preventDefault();const button=$('creatorPayoutButton');button.disabled=true;
   try{
    const amount=Number($('creatorPayoutAmount').value);
    const currency=$('creatorPayoutCurrency').value;
    const method=$('creatorPayoutMethod').value;
    const {data,error}=await db.rpc('azi_request_creator_payout',{requested_amount:amount,requested_currency:currency,requested_method:method});
    if(error)throw error;
    const result=Array.isArray(data)?data[0]:data;
    message('درخواست برداشت ثبت شد. شناسه: '+(result?.request_id||'ثبت شد'));$('creatorPayoutAmount').value='';await load();
   }catch(e){message('درخواست برداشت انجام نشد: '+e.message)}
   finally{button.disabled=false}
  });
  $('creatorRefresh').addEventListener('click',async()=>{try{message('در حال تازه‌سازی…');await load();message('اطلاعات تازه شد.')}catch(e){message('بارگذاری ناموفق بود: '+e.message)}});
  try{await load();message('وضعیت حساب درآمدزایی بارگذاری شد.')}catch(e){message('بارگذاری درآمدزایی ناموفق بود: '+e.message)}
 }
 init();
})();