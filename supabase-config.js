// ==========================================================================
// Conexão pública com o Supabase
// ==========================================================================
// Este é o único ponto do app que cria o cliente. A URL e a chave publicável
// são públicas por natureza (o navegador precisa delas); quem protege os dados
// é a RLS do Postgres, não o segredo da chave. Nunca coloque aqui a
// `service_role`, que ignora a RLS.

let supabaseClient = null;

const productionConfig = {
  url: 'https://evhyshjxqnfbabraxafs.supabase.co',
  key: 'sb_publishable_voXbeFmyLAPxwzuvCfIwnA_9B1ktjT6',
};
const testConfig = {
  url: 'https://exicvhkmjnwfdplddayy.supabase.co',
  key: 'sb_publishable_LGBoHCK1Z6R1GNnQX_RK-Q_aOAFgL8j',
};
const hostname = window.location.hostname.toLowerCase();
const isTestHost = hostname === 'plenitudeapp-teste.ewertonaires97.workers.dev'
  || hostname === 'localhost'
  || hostname === '127.0.0.1'
  || hostname.endsWith('.app.github.dev');
const isProductionHost = hostname === 'plenitudeapp.ewertonaires97.workers.dev';

window.plenitudeEnvironment = {
  isTest: isTestHost,
  isRecognized: isTestHost || isProductionHost,
};

if (isTestHost || isProductionHost) {
  const config = isTestHost ? testConfig : productionConfig;
  supabaseClient = window.supabase.createClient(config.url, config.key);
  window.plenitudeSupabase = supabaseClient;
} else {
  window.plenitudeSupabase = null;
  const warning = document.querySelector('#environment-warning');
  if (warning) warning.hidden = false;
  console.error(`Endereço não reconhecido para o PlenitudeApp: ${hostname}`);
}
