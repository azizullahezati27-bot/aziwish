import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { AccessToken } from "npm:livekit-server-sdk@2.20.1";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
  const auth=req.headers.get("Authorization")||"";
  if(!auth.startsWith("Bearer "))return json({error:"ورود به حساب لازم است."},401);
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:auth}},auth:{persistSession:false}});
  const {data:{user},error:userError}=await supabase.auth.getUser();
  if(userError||!user)return json({error:"نشست کاربری معتبر نیست."},401);
  const {roomId}=await req.json();
  if(typeof roomId!=="string")return json({error:"شناسه اتاق نامعتبر است."},400);
  const {data:room,error:roomError}=await supabase.from("azi_voice_rooms").select("id,is_active").eq("id",roomId).eq("is_active",true).maybeSingle();
  if(roomError||!room)return json({error:"اتاق پیدا نشد یا بسته شده است."},404);
  const {data:membership,error:joinError}=await supabase.rpc("azi_voice_join",{p_room_id:roomId});
  if(joinError)return json({error:joinError.message},403);
  const liveUrl=Deno.env.get("LIVEKIT_URL"),apiKey=Deno.env.get("LIVEKIT_API_KEY"),apiSecret=Deno.env.get("LIVEKIT_API_SECRET");
  if(!liveUrl||!apiKey||!apiSecret)return json({error:"اتاق ایجاد شده، اما صدا هنوز فعال نیست. کلیدهای امن LiveKit باید در تنظیمات Edge Function ثبت شوند."},503);
  const until=membership?.muted_until?new Date(membership.muted_until):null;
  const listenOnly=!!until&&until.getTime()>Date.now();
  const at=new AccessToken(apiKey,apiSecret,{identity:user.id,name:user.user_metadata?.display_name||user.email?.split("@")[0]||"عضو",ttl:"10m"});
  at.addGrant({roomJoin:true,room:"azi-"+roomId,canPublish:!listenOnly,canSubscribe:true,canPublishData:true});
  return json({serverUrl:liveUrl,token:await at.toJwt(),listenOnly,mutedUntil:membership?.muted_until||null});
 }catch(e){return json({error:e instanceof Error?e.message:"خطای داخلی"},500)}
});