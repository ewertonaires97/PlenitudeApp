// Aviso push de orçamentos vencendo para a conta dona do app (Nylce).
// Roda por agendamento (pg_cron) às 8h e às 16h de Brasília chamando com o
// cabeçalho x-cron-secret; também aceita { test: true } de usuário dono
// logado para conferir se a notificação chega no aparelho.
// Só envia se houver orçamento enviado/vencido, com sinal em aberto,
// vencendo hoje/amanhã ou já vencido, e ainda não cobrado.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

webpush.setVapidDetails(
  'mailto:assistente-ia-ewerton@muse.ai',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

async function sendTo(subs: { endpoint: string; p256dh: string; auth: string }[], payload: object) {
  let sent = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        JSON.stringify(payload),
      );
      sent++;
    } catch (err) {
      const code = (err as { statusCode?: number })?.statusCode;
      console.error('push error', code, sub.endpoint.slice(0, 60));
      if (code === 404 || code === 410) {
        await admin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
      }
    }
  }
  return sent;
}

function todayBrasilia(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método não aceito.' }, 405);

  const body = await req.json().catch(() => ({}));
  const isCron = req.headers.get('x-cron-secret') === Deno.env.get('CRON_SECRET');

  if (body?.test) {
    const authHeader = req.headers.get('Authorization') || '';
    const userClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Entre no app.' }, 401);
    const { data: profile } = await admin.from('profiles').select('role').eq('id', user.id).single();
    if (profile?.role !== 'owner') return json({ error: 'Só a conta dona.' }, 403);
    const { data: subs } = await admin.from('push_subscriptions').select('*').eq('user_id', user.id);
    const sent = await sendTo(subs || [], {
      title: 'Plenitude — teste',
      body: 'As notificações de orçamentos vencendo estão ativadas neste aparelho.',
      url: './?lembretes=1',
    });
    return json({ sent });
  }

  if (!isCron) return json({ error: 'Não autorizado.' }, 401);

  const today = todayBrasilia();
  const tomorrow = new Date(`${today}T12:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);

  const { data: quotes, error } = await admin
    .from('quotes')
    .select('id, valid_until, deposit_amount, deposited_amount')
    .in('status', ['sent', 'expired'])
    .is('expiry_reminder_sent_at', null)
    .gt('deposit_amount', 0)
    .not('valid_until', 'is', null)
    .lte('valid_until', tomorrowStr);
  if (error) {
    console.error('quotes error', error.message);
    return json({ error: 'Erro ao consultar orçamentos.' }, 500);
  }

  const pending = (quotes || []).filter(
    (q) => Number(q.deposited_amount || 0) + 0.01 < Number(q.deposit_amount),
  );
  if (!pending.length) return json({ sent: 0, pending: 0 });

  const overdue = pending.filter((q) => q.valid_until < today).length;
  const upcoming = pending.length - overdue;
  const parts: string[] = [];
  if (upcoming) parts.push(`${upcoming} vencendo hoje/amanhã`);
  if (overdue) parts.push(`${overdue} já vencido${overdue > 1 ? 's' : ''}`);

  const { data: owners } = await admin.from('profiles').select('id').eq('role', 'owner').eq('active', true);
  const ownerIds = (owners || []).map((o) => o.id);
  if (!ownerIds.length) return json({ sent: 0, pending: pending.length });
  const { data: subs } = await admin.from('push_subscriptions').select('*').in('user_id', ownerIds);

  const sent = await sendTo(subs || [], {
    title: 'Plenitude — orçamentos vencendo',
    body: `${parts.join(' e ')}. Toque para cobrar.`,
    url: './?lembretes=1',
  });
  return json({ sent, pending: pending.length });
});
