const account = document.getElementById('account');
const MODULE_NAMES = [
  'Normas de Circulação e Conduta',
  'Infrações, Penalidades e Renovação da CNH',
  'Direção Defensiva e Meio Ambiente',
  'Noções de Primeiros Socorros',
  'Conceitos e Definições Legais (Anexo I do CTB)',
];

let supabase = null;
let currentUser = null;
let progressRows = [];
let configError = '';
let accountError = '';
let accountMessage = '';
let accountMessageKind = 'info';
let busy = false;
let sessionVersion = 0;
let recoveryRequested = new URLSearchParams(window.location.search).get('password-recovery') === '1';
const recoveryStorageKey = 'rota-password-recovery';
let recoveryMode = recoveryRequested && sessionStorage.getItem(recoveryStorageKey) === '1';
let recoveryPending = recoveryRequested;
let authEventVersion = 0;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function friendlyError(error, action = '') {
  const message = String(error?.message ?? '').toLowerCase();
  if (message.includes('invalid login credentials')) return 'E-mail ou senha inválidos.';
  if (message.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.';
  if (message.includes('user already registered')) return 'Este e-mail já tem cadastro. Tente entrar.';
  if (message.includes('password should be at least') || message.includes('password is too short')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (action === 'recovery') return 'Não foi possível enviar as instruções agora. Confira o e-mail e tente novamente.';
  if (action === 'update-password') return 'Não foi possível atualizar a senha agora. Solicite um novo link e tente novamente.';
  if (action === 'signup') return 'Não foi possível criar a conta agora. Confira os dados e tente novamente.';
  if (action === 'signin') return 'Não foi possível entrar. Confira o e-mail e a senha.';
  return 'Não foi possível sincronizar agora. Sua sessão de estudo continua disponível neste aparelho.';
}

function setMessage(message, kind = 'info') {
  accountMessage = message;
  accountMessageKind = kind;
  const node = document.getElementById('auth-feedback');
  if (node) {
    node.textContent = message;
    node.style.color = kind === 'error' ? '#842018' : kind === 'success' ? '#0b5429' : '#587087';
  }
}

function formatDate(value) {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return 'data indisponível';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(date);
}

function renderProgress() {
  if (accountError) return `<p class="small" style="color:#842018">${escapeHtml(accountError)}</p>`;
  if (!progressRows.length) return '<p class="small muted">Conclua um módulo enquanto estiver conectado para salvar seu primeiro resultado.</p>';
  return `<ul style="margin:8px 0 0;padding-left:20px">${progressRows.map(row => {
    const module = Number(row.modulo);
    const title = MODULE_NAMES[module - 1] || `Módulo ${module}`;
    const percent = Number(row.percentual ?? 0);
    return `<li><strong>${escapeHtml(title)}</strong>: ${Number(row.acertos) || 0} acertos, ${Number(row.erros) || 0} erros (${percent.toLocaleString('pt-BR')}%) · ${formatDate(row.data)}</li>`;
  }).join('')}</ul>`;
}

function render() {
  if (!account) return;
  if (configError) {
    account.innerHTML = `<section class="card" style="margin-bottom:14px;padding:16px 20px"><h2 style="margin:0 0 6px">Progresso na nuvem</h2><p class="small" style="margin:0">${escapeHtml(configError)} Você ainda pode estudar sem conta; nesse modo, o progresso não é sincronizado.</p></section>`;
    return;
  }

  if (recoveryRequested) {
    if (recoveryPending) {
      account.innerHTML = '<section class="card" style="margin-bottom:14px;padding:16px 20px"><h2 style="margin:0 0 6px">Verificando link de recuperação</h2><p class="small muted" role="status">Aguarde enquanto validamos sua sessão…</p></section>';
      return;
    }
    if (!recoveryMode || !currentUser) {
      account.innerHTML = `<section class="card" style="margin-bottom:14px;padding:16px 20px"><h2 style="margin:0 0 6px">Link de recuperação indisponível</h2><p class="small" role="status">Este link expirou ou não é válido. Solicite um novo link para redefinir sua senha.</p><div class="actions"><button class="btn primary" type="button" data-action="cancel-recovery">Voltar para entrar</button></div></section>`;
      account.querySelector('[data-action="cancel-recovery"]').addEventListener('click', cancelRecovery);
      return;
    }
    account.innerHTML = `<section class="card" style="margin-bottom:14px;padding:16px 20px">
      <h2 style="margin:0 0 6px">Criar nova senha</h2>
      <p class="small muted" style="margin:0 0 10px">Defina uma nova senha para ${escapeHtml(currentUser.email || 'sua conta')}.</p>
      <form id="password-recovery-form" novalidate>
        <label for="new-password" class="small">Nova senha</label>
        <input id="new-password" name="password" type="password" autocomplete="new-password" minlength="6" required style="display:block;width:100%;margin:4px 0 10px;padding:10px;border:1px solid #d7e2eb;border-radius:8px;font:inherit">
        <label for="confirm-password" class="small">Confirme a nova senha</label>
        <input id="confirm-password" name="confirm-password" type="password" autocomplete="new-password" minlength="6" required style="display:block;width:100%;margin:4px 0 10px;padding:10px;border:1px solid #d7e2eb;border-radius:8px;font:inherit">
        <div class="actions"><button class="btn primary" type="submit" ${busy ? 'disabled' : ''}>Atualizar senha</button></div>
      </form>
      <p class="small" id="auth-feedback" role="status" style="margin:8px 0 0;color:${accountMessageKind === 'error' ? '#842018' : accountMessageKind === 'success' ? '#0b5429' : '#587087'}">${escapeHtml(accountMessage)}</p>
    </section>`;
    document.getElementById('password-recovery-form').addEventListener('submit', event => {
      event.preventDefault();
      void submitPasswordRecovery();
    });
    return;
  }

  if (currentUser) {
    const email = escapeHtml(currentUser.email || 'conta conectada');
    account.innerHTML = `<section class="card" style="margin-bottom:14px;padding:16px 20px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div><strong>Conectado:</strong> ${email}</div>
        <button class="btn" style="width:auto;padding:8px 12px" type="button" data-action="signout" ${busy ? 'disabled' : ''}>Sair</button>
      </div>
      <p class="small muted" style="margin:8px 0">Ao concluir um módulo, o último resultado é sincronizado. O modo prova e sessões incompletas não são sincronizados.</p>
      <details><summary>Ver progresso salvo (${progressRows.length} módulos)</summary>${renderProgress()}</details>
      <p class="small" id="auth-feedback" role="status" style="margin:8px 0 0;color:${accountMessageKind === 'error' ? '#842018' : accountMessageKind === 'success' ? '#0b5429' : '#587087'}">${escapeHtml(accountMessage)}</p>
    </section>`;
  } else {
    account.innerHTML = `<section class="card" style="margin-bottom:14px;padding:16px 20px">
      <h2 style="margin:0 0 6px">Salve seu progresso na nuvem</h2>
      <p class="small muted" style="margin:0 0 10px">Entre ou crie uma conta para sincronizar o último resultado de cada módulo. Você também pode estudar sem cadastro.</p>
      <form id="auth-form" novalidate>
        <label for="auth-email" class="small">E-mail</label>
        <input id="auth-email" name="email" type="email" autocomplete="email" required style="display:block;width:100%;margin:4px 0 10px;padding:10px;border:1px solid #d7e2eb;border-radius:8px;font:inherit">
        <label for="auth-password" class="small">Senha</label>
        <input id="auth-password" name="password" type="password" autocomplete="current-password" minlength="6" required style="display:block;width:100%;margin:4px 0 10px;padding:10px;border:1px solid #d7e2eb;border-radius:8px;font:inherit">
        <div class="actions" style="margin-top:8px">
          <button class="btn primary" type="submit" data-action="signin" ${busy ? 'disabled' : ''}>Entrar</button>
          <button class="btn" type="button" data-action="signup" ${busy ? 'disabled' : ''}>Criar conta</button>
          <button class="btn" type="button" data-action="recovery" ${busy ? 'disabled' : ''}>Esqueci a senha</button>
        </div>
      </form>
      <p class="small" id="auth-feedback" role="status" style="margin:8px 0 0;color:${accountMessageKind === 'error' ? '#842018' : accountMessageKind === 'success' ? '#0b5429' : '#587087'}">${escapeHtml(accountMessage)}</p>
      <p class="small muted" style="margin:6px 0 0">Se for solicitada confirmação, confira seu e-mail e depois volte para entrar. <a href="/privacidade.html">Política de privacidade</a>.</p>
    </section>`;
  }

  const form = document.getElementById('auth-form');
  if (form) form.addEventListener('submit', event => {
    event.preventDefault();
    void submitAuth('signin');
  });
  account.querySelectorAll('[data-action="signup"]').forEach(button => button.addEventListener('click', () => void submitAuth('signup')));
  account.querySelectorAll('[data-action="recovery"]').forEach(button => button.addEventListener('click', () => void requestPasswordRecovery()));
  account.querySelectorAll('[data-action="signout"]').forEach(button => button.addEventListener('click', () => void signOut()));
}

function clearRecoveryRoute() {
  sessionStorage.removeItem(recoveryStorageKey);
  recoveryRequested = false;
  recoveryMode = false;
  recoveryPending = false;
  const url = new URL(window.location.href);
  url.searchParams.delete('password-recovery');
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
}

function cancelRecovery() {
  clearRecoveryRoute();
  accountMessage = '';
  accountMessageKind = 'info';
  render();
}

async function requestPasswordRecovery() {
  if (!supabase || busy) return;
  const emailInput = document.getElementById('auth-email');
  const email = emailInput?.value.trim();
  if (!email || !emailInput.validity.valid) {
    setMessage('Informe um endereço de e-mail válido.', 'error');
    return;
  }

  busy = true;
  account.querySelectorAll('button').forEach(button => { button.disabled = true; });
  setMessage('Enviando instruções…');
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/?password-recovery=1`,
    });
    if (error) throw error;
    accountMessage = 'Se esse endereço puder receber a recuperação, enviaremos instruções. Confira sua caixa de entrada e o spam.';
    accountMessageKind = 'success';
  } catch (error) {
    setMessage(friendlyError(error, 'recovery'), 'error');
  } finally {
    busy = false;
    render();
  }
}

async function submitPasswordRecovery() {
  if (!supabase || busy || !recoveryMode || !currentUser?.id) return;
  const password = document.getElementById('new-password')?.value ?? '';
  const confirmation = document.getElementById('confirm-password')?.value ?? '';
  if (password.length < 6) {
    setMessage('A senha precisa ter pelo menos 6 caracteres.', 'error');
    return;
  }
  if (password !== confirmation) {
    setMessage('As senhas não coincidem. Confira os dois campos.', 'error');
    return;
  }

  busy = true;
  account.querySelectorAll('button').forEach(button => { button.disabled = true; });
  setMessage('Atualizando sua senha…');
  try {
    const { data, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (!recoveryMode || !data.session?.user?.id || data.session.user.id !== currentUser.id) {
      throw new Error('RECOVERY_SESSION_UNAVAILABLE');
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    clearRecoveryRoute();
    accountMessage = 'Senha atualizada. Seu progresso salvo continua disponível nesta conta.';
    accountMessageKind = 'success';
  } catch (error) {
    setMessage(friendlyError(error, 'update-password'), 'error');
  } finally {
    busy = false;
    render();
  }
}

async function ensurePlayer(user) {
  if (!user?.id || !user.email) throw new Error('E-mail da conta indisponível.');
  const { data, error } = await supabase
    .from('jogadores')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();
  if (error) throw error;
  if (data) return;

  const compactId = user.id.replace(/-/g, '').slice(0, 12);
  const { error: insertError } = await supabase.from('jogadores').insert({
    id: user.id,
    nome: 'Estudante do Rota do Saber',
    email: user.email,
    apelido: `rota-${compactId}`,
  });
  if (insertError && insertError.code !== '23505') throw insertError;
}

async function loadProgress(user = currentUser) {
  if (!user?.id) {
    progressRows = [];
    return;
  }
  const { data, error } = await supabase
    .from('progresso_transito')
    .select('modulo,acertos,erros,percentual,data')
    .eq('jogador_id', user.id)
    .order('modulo', { ascending: true });
  if (error) throw error;
  progressRows = data || [];
}

async function handleSession(session) {
  const version = ++sessionVersion;
  currentUser = session?.user || null;
  accountError = '';
  if (!currentUser) {
    progressRows = [];
    render();
    return;
  }

  render();
  try {
    await ensurePlayer(currentUser);
    if (version !== sessionVersion) return;
    await loadProgress(currentUser);
    if (version !== sessionVersion) return;
  } catch (error) {
    if (version !== sessionVersion) return;
    accountError = friendlyError(error);
  }
  render();
}

function setCloudSaveStatus(message, error = false) {
  let node = document.getElementById('cloud-save-status');
  if (!node) {
    const card = document.querySelector('#app .card');
    if (!card) return;
    node = document.createElement('p');
    node.id = 'cloud-save-status';
    node.className = 'small muted';
    const actions = card.querySelector('.actions');
    if (actions) actions.insertAdjacentElement('beforebegin', node);
    else card.appendChild(node);
  }
  node.textContent = message;
  node.style.color = error ? '#842018' : '#587087';
}

async function saveModuleResult(result) {
  await initialization;
  const user = currentUser;
  if (!supabase) return { saved: false, reason: 'unavailable' };
  if (!user?.id) return { saved: false, reason: 'signed-out' };
  try {
    await ensurePlayer(user);
    const { error } = await supabase.from('progresso_transito').upsert({
      jogador_id: user.id,
      modulo: Number(result.module),
      acertos: Number(result.correct),
      erros: Math.max(0, Number(result.total) - Number(result.correct)),
      data: new Date().toISOString(),
    }, { onConflict: 'jogador_id,modulo' });
    if (error) throw error;
    await loadProgress(user);
    render();
    return { saved: true };
  } catch (error) {
    return { saved: false, reason: 'error', message: friendlyError(error) };
  }
}

async function submitAuth(action) {
  if (!supabase || busy) return;
  const email = document.getElementById('auth-email')?.value.trim();
  const password = document.getElementById('auth-password')?.value;
  if (!email || !password) {
    setMessage('Informe seu e-mail e sua senha.', 'error');
    return;
  }
  if (password.length < 6) {
    setMessage('A senha precisa ter pelo menos 6 caracteres.', 'error');
    return;
  }

  busy = true;
  account.querySelectorAll('button').forEach(button => { button.disabled = true; });
  setMessage(action === 'signup' ? 'Criando sua conta…' : 'Entrando…');
  try {
    if (action === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      if (data.session) {
        accountMessage = 'Conta criada e conectada.';
        accountMessageKind = 'success';
        await handleSession(data.session);
      } else {
        accountMessage = 'Conta criada. Confira seu e-mail para confirmar o cadastro e depois volte aqui para entrar.';
        accountMessageKind = 'success';
        render();
      }
    } else {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      accountMessage = 'Você entrou. Seu progresso salvo foi carregado.';
      accountMessageKind = 'success';
      await handleSession(data.session);
    }
  } catch (error) {
    setMessage(friendlyError(error, action), 'error');
  } finally {
    busy = false;
    render();
    const feedback = document.getElementById('auth-feedback');
    if (feedback && accountMessage) {
      feedback.textContent = accountMessage;
      feedback.style.color = accountMessageKind === 'error' ? '#842018' : accountMessageKind === 'success' ? '#0b5429' : '#587087';
    }
  }
}

async function signOut() {
  if (!supabase || busy) return;
  busy = true;
  try {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    accountMessage = 'Você saiu. O estudo sem conta continua disponível.';
    accountMessageKind = 'success';
    await handleSession(null);
  } catch (error) {
    setMessage(friendlyError(error), 'error');
  } finally {
    busy = false;
    render();
  }
}

const initialization = (async () => {
  if (account) account.innerHTML = '<section class="card" style="margin-bottom:14px;padding:16px 20px"><p class="small muted" style="margin:0">Carregando acesso à nuvem…</p></section>';
  try {
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.119.2');
    const configEndpoint = window.__ROTA_NATIVE_APP__ === true ? '/supabase-config.json' : '/api/supabase-config';
    const response = await fetch(configEndpoint, { cache: 'no-store' });
    if (!response.ok) throw new Error('CONFIG_UNAVAILABLE');
    const config = await response.json();
    if (!config?.url || !config?.publishableKey) throw new Error('CONFIG_UNAVAILABLE');
    // Esta branch de teste só pode acessar o projeto novo; falhar fechado evita
    // enviar solicitações de autenticação ao projeto antigo por engano.
    if (config.url !== 'https://dpnjwqivamycwkzivycw.supabase.co') throw new Error('WRONG_SUPABASE_PROJECT');
    supabase = createClient(config.url, config.publishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    supabase.auth.onAuthStateChange((event, session) => {
      const eventVersion = ++authEventVersion;
      if (event === 'PASSWORD_RECOVERY') {
        recoveryRequested = true;
        recoveryMode = true;
        recoveryPending = false;
        sessionStorage.setItem(recoveryStorageKey, '1');
      } else if (event === 'INITIAL_SESSION' && recoveryRequested) {
        recoveryMode = Boolean(session?.user && sessionStorage.getItem(recoveryStorageKey) === '1');
        recoveryPending = false;
      } else if (event === 'SIGNED_OUT') {
        sessionStorage.removeItem(recoveryStorageKey);
        recoveryMode = false;
        recoveryPending = false;
      }
      setTimeout(() => {
        if (eventVersion === authEventVersion) void handleSession(session);
      }, 0);
    });
    const sessionVersionBeforeGet = authEventVersion;
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (sessionVersionBeforeGet === authEventVersion) {
      if (recoveryRequested) {
        recoveryMode = Boolean(data.session?.user && sessionStorage.getItem(recoveryStorageKey) === '1');
        recoveryPending = false;
      }
      await handleSession(data.session);
    }
  } catch (error) {
    configError = 'O acesso à nuvem não está disponível neste momento.';
    render();
  }
})();

window.RotaProgress = { saveModuleResult };
window.addEventListener('rota:module-completed', async event => {
  setCloudSaveStatus('Salvando o último resultado do módulo…');
  const result = await saveModuleResult(event.detail || {});
  if (result.saved) {
    setCloudSaveStatus('Último resultado deste módulo sincronizado na nuvem.');
  } else if (result.reason === 'signed-out') {
    setCloudSaveStatus('Entre ou crie uma conta para sincronizar este resultado.');
  } else if (result.reason === 'unavailable') {
    setCloudSaveStatus('A nuvem não está disponível; o resultado desta sessão não foi sincronizado.', true);
  } else {
    setCloudSaveStatus(result.message || 'Não foi possível sincronizar o resultado. Tente novamente mais tarde.', true);
  }
});
