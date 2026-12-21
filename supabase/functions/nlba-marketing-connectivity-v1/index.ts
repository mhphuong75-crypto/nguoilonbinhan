// Internal connectivity check. Never returns credentials or campaign data.
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: {"Content-Type": "application/json", "Cache-Control":"no-store"}});
Deno.serve(async (req: Request) => {
 if (req.method !== "POST") return json({error:"method_not_allowed"},405);
 const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 const authorization = req.headers.get("Authorization") || "";
 const match = authorization.match(/^Bearer[ \t]+([^\s]+)[ \t]*$/i);
 const bearer = match?.[1] || "";
 // Separate the existing server credential from the gateway Authorization header.
 // The accepted credential and JWT gateway verification are unchanged.
 const serviceHeader = req.headers.get("x-nlba-service-key") || "";
 const credential = serviceHeader || bearer;
 // Authorization still requires the exact same server credential.
 // Diagnostic values are booleans only; never return tokens or decoded claims.
 if (!service || !credential || credential !== service) return json({
  error:"service_authorization_required",
  diagnostic_version:4,
  server_credential_present:!!service,
  dedicated_service_header_present:serviceHeader.length>0,
  authorization_header_present:authorization.length>0,
  bearer_format_valid:!!match,
  supplied_key_is_legacy_jwt:bearer.startsWith("eyJ") && bearer.split(".").length===3,
  supplied_key_is_new_secret:bearer.startsWith("sb_secret_"),
  supplied_key_is_openai:bearer.startsWith("sk-"),
  credential_matches_server:!!service && !!credential && credential===service,
  openai_request_sent:false
 },403);
 let body; try {body=await req.json();} catch {return json({error:"invalid_json"},400);}
 const key=Deno.env.get("OPENAI_API_KEY");
 const shot=Deno.env.get("SHOTSTACK_API_KEY");
 if (body.action === "status") return json({openai_secret_present:!!key,shotstack_secret_present:!!shot,workflow_enabled:false});
 if (body.action !== "probe_openai") return json({error:"unsupported_action"},400);
 if(!key) return json({error:"openai_secret_missing"},503);
 try {
 const r=await fetch("https://api.openai.com/v1/responses",{
 method:"POST",headers:{"Authorization":"Bearer "+key,"Content-Type":"application/json"},
 body:JSON.stringify({model:"gpt-4.1-mini",store:false,max_output_tokens:32,input:"Connectivity test only. Reply exactly: NLBA_CONNECTION_OK"}),
 signal:AbortSignal.timeout(30000)});
 const d=await r.json();
 if(!r.ok) return json({openai_connected:false,http_status:r.status,provider_error_code:typeof d.error?.code==="string"?d.error.code:null,provider_error_type:typeof d.error?.type==="string"?d.error.type:null},502);
 const output=(d.output??[]).flatMap((x:any)=>x.content??[]).filter((x:any)=>x.type==="output_text").map((x:any)=>x.text).join("").trim();
 return json({openai_connected:output==="NLBA_CONNECTION_OK",model:d.model,usage:d.usage??null,workflow_enabled:false});
 } catch {return json({openai_connected:false,error:"provider_unavailable_or_timeout"},502);}
});