import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { RoomServiceClient } from "npm:livekit-server-sdk@2.20.1";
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
  const body=await req.json(),roomId=body.roomId;
  if(typeof roomId!=="string")return json({error:"شناسه اتاق نامعتبر است."},400);
  const liveUrl=Deno.env.get("LIVEKIT_URL"),apiKey=Deno.env.get("LIVEKIT_API_KEY"),apiSecret=Deno.env.get("LIVEKIT_API_SECRET");
  if(!liveUrl||!apiKey||!apiSecret)return json({error:"کلیدهای امن LiveKit هنوز تنظیم نشده‌اند."},503);
  const service=new RoomServiceClient(liveUrl.replace(/^wss:/,"https:"),apiKey,apiSecret),lkRoom="azi-"+roomId;
  if(body.action==="sync"){
   const {data:m,error}=await supabase.from("azi_voice_room_members").select("muted_until,left_at,last_seen_at").eq("room_id",roomId).eq("user_id",user.id).maybeSingle();
   if(error||!m||m.left_at||new Date(m.last_seen_at).getTime()<Date.now()-60000)return json({error:"عضویت فعال پیدا نشد."},403);
   const canPublish=!m.muted_until||new Date(m.muted_until).getTime()<=Date.now();
   try{await service.updateParticipant(lkRoom,user.id,{permission:{canPublish,canSubscribe:true,canPublishData:true}})}catch(e){if(canPublish)return json({restored:false,detail:String(e)});}
   return json({restored:canPublish});
  }
  if(!["mute","remove"].includes(body.action)||typeof body.targetId!=="string")return json({error:"درخواست رأی نامعتبر است."},400);
  const {data:result,error}=await supabase.rpc("azi_voice_cast_vote",{p_room_id:roomId,p_target_user_id:body.targetId,p_action:body.action});
  if(error)return json({error:error.message},403);
  if(result?.passed){
   if(body.action==="remove")await service.removeParticipant(lkRoom,body.targetId);
   else await service.updateParticipant(lkRoom,body.targetId,{permission:{canPublish:false,canSubscribe:true,canPublishData:true}});
  }
  return json({result});
 }catch(e){return json({error:e instanceof Error?e.message:"خطای داخلی"},500)}
});