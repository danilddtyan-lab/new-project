'use strict';

(() => {
  const routes = new Map(rideLibrary.map(ride => [ride.id, ride]));
  const list = document.querySelector('#account-list');
  const status = document.querySelector('#favorite-status');
  const emailForm = document.querySelector('#account-email-form');
  const codeForm = document.querySelector('#account-code-form');
  const emailInput = document.querySelector('#account-email');
  const codeInput = document.querySelector('#account-code');
  const importButton = document.querySelector('#account-import');
  const signOutButton = document.querySelector('#account-signout');
  const authPanel = document.querySelector('#account-auth');
  const mode = document.querySelector('#account-mode');
  const storageKey = 'veloburo.favorite-routes.v1';
  const config = window.VELOBURO_ACCOUNT || {};
  const configured = /^https:\/\/[a-z\d-]+\.supabase\.co$/.test(config.url) &&
    /^sb_publishable_[a-z\d_-]+$/i.test(config.publishableKey);

  let client, session, sentEmail;
  let request = 0, pending = false, remoteReady = false, authReady = !configured;
  let saved = new Set();

  function guestList() {
    try {
      const values = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return new Set(Array.isArray(values) ? values.filter(id => routes.has(id)) : []);
    } catch { return new Set(); }
  }
  function announce(message) { if (status) status.textContent = message; }
  function control(label, className) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = className; button.textContent = label;
    return button;
  }
  function render() {
    const ready = authReady && (!session || remoteReady);
    for (const button of document.querySelectorAll('#routes-grid [data-favorite]')) {
      const isSaved = ready && saved.has(button.dataset.favorite);
      button.textContent = isSaved ? 'Сохранено' : 'Сохранить';
      button.setAttribute('aria-pressed', String(isSaved));
      button.setAttribute('aria-label', (isSaved ? 'Убрать из сохранённых: ' : 'Сохранить: ') + routes.get(button.dataset.favorite).title);
      button.disabled = pending || !ready;
    }
    if (!list) return;
    authPanel.hidden = !client || !authReady || Boolean(session);
    signOutButton.hidden = !session;
    signOutButton.disabled = pending;
    importButton.hidden = !session || !remoteReady || ![...guestList()].some(id => !saved.has(id));
    importButton.disabled = pending;
    for (const form of [emailForm, codeForm]) for (const field of form.elements) field.disabled = pending;
    mode.textContent = !authReady ? 'Проверяем вход…' : session ?
      'Этот список доступен на других устройствах после входа.' :
      'Без входа маршруты сохраняются только в этом браузере.';
    list.replaceChildren();
    if (!ready || !saved.size) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = !authReady ? 'Проверяем вход…' :
        session && !remoteReady ? 'Список пока недоступен. Если загрузка не удалась, обнови страницу.' :
        'Пока ничего не сохранено. Выбери маршрут в каталоге.';
      list.append(empty); return;
    }
    for (const id of saved) {
      const ride = routes.get(id);
      if (!ride) continue;
      const item = document.createElement('article');
      item.className = 'card';
      const title = document.createElement('h3');
      const link = document.createElement('a');
      link.href = './routes.html#ride-' + id;
      link.textContent = ride.title;
      title.append(link);
      const info = document.createElement('p');
      info.textContent = ride.km.toLocaleString('ru') + ' км · ' + rideCategories[ride.category];
      const remove = control('Убрать из списка', 'outline favorite-toggle');
      remove.dataset.favorite = id;
      remove.disabled = pending;
      remove.setAttribute('aria-label', 'Убрать из списка: ' + ride.title);
      item.append(title, info, remove); list.append(item);
    }
  }

  async function refresh(next) {
    const version = ++request;
    session = next; authReady = true; remoteReady = false;
    saved = next ? new Set() : guestList();
    render();
    if (!next) return;
    try {
      const {data, error} = await client.from('route_favorites').select('route_id')
        .eq('user_id', next.user.id).order('created_at', {ascending: false});
      if (version !== request) return;
      if (error) throw error;
      saved = new Set(data.map(row => row.route_id).filter(id => routes.has(id)));
      remoteReady = true; render();
    } catch {
      if (version === request) announce('Не удалось загрузить сохранённое. Обнови страницу.');
    }
  }

  async function operation(work, problem) {
    if (pending) return;
    const previousFocus = document.activeElement;
    const favoriteId = previousFocus?.dataset.favorite;
    pending = true; render();
    try { await work(); }
    catch { announce(problem); }
    finally {
      pending = false; render();
      if (document.activeElement === document.body && previousFocus !== document.body) {
        const target = routes.has(favoriteId) ?
          document.querySelector('button[data-favorite="' + favoriteId + '"]') || document.querySelector('#account-list-title') :
          previousFocus;
        if (target && !target.closest('[hidden]') && !target.disabled) target.focus();
      }
    }
  }

  async function toggle(id) {
    if (!routes.has(id) || !authReady || (session && !remoteReady)) return;
    const owner = session?.user.id;
    await operation(async () => {
      const current = owner ? new Set(saved) : guestList();
      const removing = current.has(id);
      if (owner) {
        const table = client.from('route_favorites');
        const result = await (removing ? table.delete().eq('user_id', owner).eq('route_id', id) :
          table.upsert({route_id: id}, {onConflict: 'user_id,route_id', ignoreDuplicates: true}));
        if (result.error) throw result.error;
      }
      if (session?.user.id !== owner) return;
      if (removing) current.delete(id); else current.add(id);
      if (!owner) localStorage.setItem(storageKey, JSON.stringify([...current]));
      saved = current;
      announce(removing ? 'Маршрут убран из сохранённых.' : owner ? 'Маршрут сохранён в аккаунте.' : 'Маршрут сохранён в этом браузере.');
    }, 'Не удалось изменить список. Попробуй ещё раз.');
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('button[data-favorite]');
    if (button && !button.disabled) void toggle(button.dataset.favorite);
  });
  window.addEventListener('storage', event => {
    if ((event.key === storageKey || event.key === null) && !session) { saved = guestList(); render(); }
  });

  if (list) {
    emailForm.addEventListener('submit', event => {
      event.preventDefault();
      if (!client || !authReady || session) return;
      const email = emailInput.value.trim();
      void operation(async () => {
        const {error} = await client.auth.signInWithOtp({email, options: {shouldCreateUser: true}});
        if (error) throw error;
        sentEmail = email; codeForm.hidden = false; codeInput.value = '';
        announce('Код отправлен. Проверь почту и папку со спамом.');
        setTimeout(() => codeInput.focus());
      }, 'Не удалось отправить код. Проверь адрес и попробуй через минуту.');
    });
    codeForm.addEventListener('submit', event => {
      event.preventDefault();
      if (!client || !sentEmail || session) return;
      if (emailInput.value.trim() !== sentEmail) { announce('Сначала запроси код для нового адреса.'); return; }
      void operation(async () => {
        const {data, error} = await client.auth.verifyOtp({email: sentEmail, token: codeInput.value.trim(), type: 'email'});
        if (error || !data.session) throw error || new Error('No session');
        emailForm.reset(); codeForm.reset(); codeForm.hidden = true; sentEmail = undefined;
        announce('Вход выполнен.');
      }, 'Код не подошёл или истёк. Запроси новый.');
    });
    signOutButton.addEventListener('click', () => void operation(async () => {
      const {error} = await client.auth.signOut({scope:'local'});
      if (error) throw error;
      announce('Ты вышел из аккаунта на этом устройстве.');
    }, 'Не удалось выйти. Попробуй ещё раз.'));
    importButton.addEventListener('click', () => void operation(async () => {
      const next = session;
      if (!next || !remoteReady) return;
      const additions = [...guestList()].filter(id => !saved.has(id));
      if (!additions.length) return;
      const {error} = await client.from('route_favorites').upsert(additions.map(route_id => ({route_id})),
        {onConflict: 'user_id,route_id', ignoreDuplicates:true});
      if (error) throw error;
      if (session?.user.id !== next.user.id) return;
      await refresh(next);
      if (remoteReady) announce('Маршруты из браузера добавлены в аккаунт.');
    }, 'Не удалось добавить маршруты из браузера.'));
  }

  saved = guestList();
  render();
  if (!configured) return;
  const sdk = document.createElement('script');
  sdk.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/dist/umd/supabase.js';
  sdk.integrity = 'sha384-g8TQpKstPpyDTjwOLNQvGR++9KAGGvtxWv+P5XmDd3QZQx1jie8r1hx0gVpD+cdb';
  sdk.crossOrigin = 'anonymous';
  let sdkTimeout;
  function sdkFailed() {
    if (authReady) return;
    clearTimeout(sdkTimeout);
    client = undefined; authReady = true;
    saved = guestList(); render(); announce('Вход недоступен. Сохранение в этом браузере работает.');
  }
  sdk.addEventListener('error', sdkFailed);
  sdk.addEventListener('load', () => {
    if (authReady) return;
    clearTimeout(sdkTimeout);
    try {
      client = window.supabase.createClient(config.url, config.publishableKey, {auth: {detectSessionInUrl:false}});
      client.auth.onAuthStateChange((event, next) => setTimeout(() => {
        if (event === 'TOKEN_REFRESHED' && remoteReady && session?.user.id === next?.user.id) {
          session = next; return;
        }
        void refresh(next);
      }));
    } catch { sdkFailed(); }
  });
  sdkTimeout = setTimeout(sdkFailed, 7000);
  document.head.append(sdk);
})();
