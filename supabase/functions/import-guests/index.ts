// Lê uma lista de convidados (foto, PDF ou texto extraído de Word/planilha)
// com o Gemini e devolve os convidados estruturados para a tela de conferência.
// A chave fica no segredo GEMINI_API_KEY do Supabase; só usuário logado chama.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const PROMPT = `Você lê listas de convidados de eventos (casamentos, aniversários, formaturas).
Extraia TODOS os convidados da lista enviada, na ordem em que aparecem.
Para cada convidado, devolva:
- name: nome completo como está na lista (corrija apenas espaços duplicados; não invente sobrenome).
- whatsapp: telefone/WhatsApp se estiver na lista, só dígitos com DDD; senão "".
- table: número ou nome da mesa se estiver indicado para esse convidado; senão "".
- notes: observação curta ligada ao convidado (ex.: "criança", "vegetariano", "acompanhante de Maria"); senão "".
Regras:
- Acompanhante com nome próprio é um convidado separado. "Fulano e esposa" sem nome da esposa vira um convidado "Fulano" com notes "com acompanhante".
- Ignore títulos, cabeçalhos, totais e textos que não são nomes de convidados.
- Não invente convidados nem complete dados que não estão na lista.
- Se um nome estiver ilegível, transcreva o mais próximo que conseguir.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não aceito.' }, 405);

  // Só usuário logado do app pode gastar a chave da IA.
  const authHeader = req.headers.get('Authorization') || '';
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: 'Entre no app para importar a lista.' }, 401);

  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) return json({ error: 'A leitura com IA ainda não foi configurada. Avise o responsável pelo app.' }, 500);
  const model = Deno.env.get('GEMINI_MODEL') || 'gemini-3.1-flash-lite';

  let payload: { kind?: string; mimeType?: string; dataBase64?: string; text?: string };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Arquivo inválido.' }, 400);
  }

  const parts: unknown[] = [{ text: PROMPT }];
  if (payload.kind === 'file') {
    if (!payload.dataBase64 || !payload.mimeType) return json({ error: 'Arquivo inválido.' }, 400);
    if (payload.dataBase64.length > 14_000_000) return json({ error: 'Arquivo muito grande. Tente um menor.' }, 413);
    parts.push({ inlineData: { mimeType: payload.mimeType, data: payload.dataBase64 } });
  } else if (payload.kind === 'text') {
    const text = String(payload.text || '').slice(0, 200_000);
    if (!text.trim()) return json({ error: 'A lista está vazia.' }, 400);
    parts.push({ text: `Lista de convidados:\n\n${text}` });
  } else {
    return json({ error: 'Arquivo inválido.' }, 400);
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              guests: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: {
                    name: { type: 'STRING' },
                    whatsapp: { type: 'STRING' },
                    table: { type: 'STRING' },
                    notes: { type: 'STRING' },
                  },
                  required: ['name'],
                },
              },
            },
            required: ['guests'],
          },
        },
      }),
    },
  );

  if (!res.ok) {
    console.error('Gemini error', res.status, await res.text());
    return json({ error: 'A IA não conseguiu ler agora. Tente de novo em instantes.' }, 502);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '';
  try {
    const parsed = JSON.parse(text);
    const guests = Array.isArray(parsed?.guests) ? parsed.guests : [];
    return json({ guests });
  } catch {
    console.error('Resposta da IA fora do formato', text.slice(0, 500));
    return json({ error: 'A IA devolveu uma lista ilegível. Tente de novo.' }, 502);
  }
});
