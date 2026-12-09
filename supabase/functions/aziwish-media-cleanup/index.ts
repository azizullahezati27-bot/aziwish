import { createClient } from "https://esm.sh/@supabase/supabase-js@2.89.0";

const headers = { "Content-Type": "application/json" };

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "method_not_allowed" }), { status: 405, headers });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: "server_configuration_missing" }), { status: 500, headers });
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: expected, error: secretError } = await admin.rpc("get_aziwish_media_cleanup_token");
  if (secretError || !expected) {
    return new Response(JSON.stringify({ error: "cleanup_secret_unavailable" }), { status: 500, headers });
  }
  const supplied = req.headers.get("x-aziwish-cleanup-token");
  if (!supplied || supplied !== expected) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers });
  }

  const now = new Date().toISOString();
  const { data: expired, error: selectError } = await admin
    .from("direct_message_media")
    .select("id,object_path")
    .or(`delete_after.lte.${now},fallback_delete_at.lte.${now}`)
    .order("created_at", { ascending: true })
    .limit(100);

  if (selectError) {
    return new Response(JSON.stringify({ error: "select_failed", detail: selectError.message }), { status: 500, headers });
  }
  if (!expired?.length) return new Response(JSON.stringify({ deleted: 0 }), { status: 200, headers });

  const paths = expired.map((row) => row.object_path);
  const { error: storageError } = await admin.storage.from("aziwish-private-media").remove(paths);
  if (storageError) {
    return new Response(JSON.stringify({ error: "storage_delete_failed", detail: storageError.message }), { status: 500, headers });
  }

  const ids = expired.map((row) => row.id);
  const { error: metadataError } = await admin.from("direct_message_media").delete().in("id", ids);
  if (metadataError) {
    return new Response(JSON.stringify({ error: "metadata_delete_failed", detail: metadataError.message, objects_removed: paths.length }), { status: 500, headers });
  }

  return new Response(JSON.stringify({ deleted: ids.length }), { status: 200, headers });
});