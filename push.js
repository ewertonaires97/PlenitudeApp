// Notificação push de orçamentos vencendo, só para a conta dona do app.
// A Nylce ativa uma vez em Configurações; todo dia às 8h a Edge Function
// quote-expiry-push manda o aviso se houver sinal em aberto vencendo.
(function () {
  const VAPID_PUBLIC_KEY = 'BBS8EKK8_T43BLIV83cZtYARQu1zt65JCyqmRPpL5I4b6htTySrSk9IU4cT6aAfPi8iCHAXC-H6Jsffi58oTKyk';

  function urlBase64ToUint8Array(base64) {
    const padding = '='.repeat((4 - (base64.length % 4)) % 4);
    const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  }

  function row() { return document.querySelector('#push-settings-row'); }
  function label(text) {
    const el = document.querySelector('#push-settings-state');
    if (el) el.textContent = text;
  }

  async function currentSubscription() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
    const reg = await navigator.serviceWorker.ready;
    return reg.pushManager.getSubscription();
  }

  async function refresh() {
    const profile = window.plenitudePermissions?.profile?.();
    const el = row();
    if (!el) return;
    el.hidden = profile?.role !== 'owner';
    if (el.hidden) return;
    if (!('Notification' in window) || !('PushManager' in window)) {
      label('Este aparelho não aceita notificações do app');
      return;
    }
    if (Notification.permission === 'denied') {
      label('Notificações bloqueadas no aparelho — libere nas configurações do navegador');
      return;
    }
    const sub = await currentSubscription().catch(() => null);
    label(sub
      ? 'Ativadas neste aparelho — toque para desativar'
      : 'Toque para ativar o aviso diário de orçamentos vencendo');
    const test = document.querySelector('#push-test-row');
    if (test) test.hidden = !sub;
  }

  async function toggle() {
    const profile = window.plenitudePermissions?.profile?.();
    if (profile?.role !== 'owner') return;
    try {
      const existing = await currentSubscription();
      if (existing) {
        await supabaseClient.from('push_subscriptions').delete().eq('endpoint', existing.endpoint);
        await existing.unsubscribe();
        label('Desativadas neste aparelho');
        await refresh();
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { await refresh(); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      });
      const json = sub.toJSON();
      const { error } = await supabaseClient.from('push_subscriptions').upsert({
        user_id: profile.id,
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      }, { onConflict: 'endpoint' });
      if (error) throw error;
      label('Ativadas neste aparelho — toque para desativar');
      await refresh();
    } catch (err) {
      console.error('push', err);
      label(`Não consegui ativar: ${err?.message || err?.name || 'erro desconhecido'}`);
    }
  }

  async function sendTest() {
    label('Enviando teste...');
    try {
      const { data, error } = await supabaseClient.functions.invoke('quote-expiry-push', {
        body: { test: true },
      });
      if (error) throw error;
      label(data?.sent ? 'Teste enviado — deve chegar em instantes' : 'Nenhum aparelho inscrito para receber o teste');
    } catch (err) {
      console.error('push test', err);
      label('O teste não saiu. Tente de novo em instantes.');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    row()?.addEventListener('click', toggle);
    document.querySelector('#push-test-row')?.addEventListener('click', sendTest);
    // O perfil carrega depois do login; confere algumas vezes até aparecer.
    let tries = 0;
    const timer = setInterval(() => {
      refresh();
      if (window.plenitudePermissions?.profile?.() || ++tries > 20) clearInterval(timer);
    }, 1000);
    // Toque na notificação abre o app com ?lembretes=1.
    if (new URLSearchParams(location.search).has('lembretes')) {
      let attempts = 0;
      const open = setInterval(() => {
        if (window.plenitudeApp?.openQuoteReminders && window.plenitudePermissions?.profile?.()) {
          window.plenitudeApp.openQuoteReminders();
          clearInterval(open);
        } else if (++attempts > 20) clearInterval(open);
      }, 1000);
    }
  });
})();
