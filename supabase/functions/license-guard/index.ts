import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { streamResponse, GatewayError } from 'npm:@lovable.dev/ai-gateway@0.2.1';
import type {} from '../_shared/ai-gateway/models.d.ts';

const MODEL = 'openai/gpt-6.1-sol';

const Body = z.object({
  sourceId: z.string().min(1).max(100),
  name: z.string().min(1).max(300),
  provider: z.string().max(300),
  url: z.string().url().max(500),
  license: z.string().max(500),
  format: z.string().max(300),
  description: z.string().max(1000),
  usage: z.string().max(1000),
  note: z.string().max(1000).optional(),
});

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'summary', 'requirements', 'risks', 'gdpr_relevant'],
  properties: {
    verdict: { type: 'string', enum: ['free', 'conditions', 'blocked'] },
    summary: { type: 'string' },
    requirements: { type: 'array', items: { type: 'string' } },
    risks: { type: 'array', items: { type: 'string' } },
    gdpr_relevant: { type: 'boolean' },
  },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const auth = req.headers.get('Authorization');
  if (!auth) return json({ error: 'Nicht angemeldet' }, 401);
  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(auth.replace('Bearer ', ''));
  if (userError || !userData.user) return json({ error: 'Nicht angemeldet' }, 401);

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const s = parsed.data;

  const instructions = `Du bist ein strenger Prüfer für Urheberrecht, Datenbankherstellerrecht (§§ 87a ff. UrhG), Markenrecht, Lizenzbedingungen und DSGVO.
Bewerte, ob die genannte Datenquelle in einer Web-Applikation (auch kommerziell) als Begriffs- oder Bilddatenbank genutzt werden darf.
verdict: "free" nur bei eindeutig gemeinfreien/CC0-Daten ohne Auflagen; "conditions" bei Nutzung mit Auflagen (Namensnennung, ShareAlike, Versionsangabe, Erlaubnis für Teile); "blocked" bei geschützten Werken, Marken oder fehlender Lizenz.
Im Zweifel strenger bewerten. requirements: konkrete Schritte zur rechtssicheren Nutzung. risks: Rechte Dritter, Datenbankrecht, Marken, personenbezogene Daten. Antworte auf Deutsch. Dies ist keine Rechtsberatung.`;

  const input = `Quelle: ${s.name}\nAnbieter: ${s.provider}\nURL: ${s.url}\nAngegebene Lizenz: ${s.license}\nFormat: ${s.format}\nInhalt: ${s.description}\nGeplante Nutzung: ${s.usage}\nHinweis: ${s.note ?? '-'}`;

  let text = '';
  try {
    const stream = await streamResponse({
      model: MODEL,
      instructions,
      input,
      reasoning: { effort: 'medium' },
      text: { format: { type: 'json_schema', name: 'license_review', schema, strict: true } },
    });
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') text += event.delta;
    }
  } catch (e) {
    if (e instanceof GatewayError) {
      const status = e.httpStatus === 402 ? 402 : e.httpStatus === 429 ? 429 : 502;
      return json({ error: status === 402 ? 'KI-Guthaben aufgebraucht' : status === 429 ? 'Zu viele Anfragen, bitte später erneut' : 'KI-Prüfung fehlgeschlagen' }, status);
    }
    throw e;
  }

  let result: { verdict: string; summary: string; requirements: string[]; risks: string[]; gdpr_relevant: boolean };
  try {
    result = JSON.parse(text);
  } catch {
    return json({ error: 'Ungültige KI-Antwort' }, 502);
  }

  const { data, error } = await supabase
    .from('source_license_reviews')
    .insert({
      user_id: userData.user.id,
      source_id: s.sourceId,
      source_name: s.name,
      source_url: s.url,
      ai_verdict: result.verdict,
      ai_summary: result.summary,
      requirements: result.requirements,
      risks: result.risks,
      gdpr_relevant: result.gdpr_relevant,
      model: MODEL,
    })
    .select()
    .single();
  if (error) return json({ error: error.message }, 500);
  return json(data);
});
