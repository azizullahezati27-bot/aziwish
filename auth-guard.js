(function () {
  'use strict';

  var current = location.pathname + location.search + location.hash;
  var target = './auth.html?next=' + encodeURIComponent(current);

  function deny() {
    location.replace(target);
  }

  function allow() {
    document.documentElement.style.visibility = 'visible';
    document.documentElement.removeAttribute('data-auth-check');
    window.dispatchEvent(new Event('azi:auth-ready'));
  }

  document.documentElement.style.visibility = 'hidden';
  document.documentElement.setAttribute('data-auth-check', 'pending');

  var cfg = window.AZI_SUPABASE_CONFIG;
  if (!window.supabase || !cfg || !cfg.url || !cfg.anonKey) {
    deny();
    return;
  }

  try {
    // Reuse one Supabase client across the auth guard and the app. Creating
    // two clients on the same page can contend for the same persisted session lock.
    var client = window.AZI_SUPABASE_CLIENT || window.supabase.createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });

    window.AZI_SUPABASE_CLIENT = client;

    // Verify the session with Supabase Auth; do not trust a locally cached
    // session alone for access to protected pages. Bound the wait so the page
    // cannot remain hidden with a permanent spinner on a stalled connection.
    var verification = client.auth.getUser();
    var timeout = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error('Auth verification timed out')); }, 12000);
    });
    Promise.race([verification, timeout]).then(function (result) {
      var user = result && result.data && result.data.user;
      var confirmedAt = user && (user.email_confirmed_at || user.confirmed_at);

      if (result.error || !user || !user.id || !user.email || !confirmedAt) {
        deny();
        return;
      }

      allow();
    }).catch(deny);
  } catch (error) {
    deny();
  }
})();
