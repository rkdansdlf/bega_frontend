(function () {
  var decoded = window.location.pathname.replace(/%[0-7][0-9a-f]/gi, function (seq) {
    return decodeURIComponent(seq);
  });
  var segments = [];
  var parts = decoded.replace(/\\/g, '/').split('/');
  for (var i = 0; i < parts.length; i += 1) {
    var seg = parts[i].split(';', 1)[0];
    if (!seg || seg === '.') continue;
    if (seg === '..') segments.pop();
    else segments.push(seg);
  }
  var normalizedPath = ('/' + segments.join('/')).toLowerCase().replace(/(?:\/index)?\.html$/, '');
  var isAccountDeletionRecovery = /^\/(?:api\/auth\/)?account\/deletion\/recovery(?:\/info)?$/.test(normalizedPath);
  var isPasswordResetConfirmation = normalizedPath === '/password/reset/confirm';
  if (!isAccountDeletionRecovery && !isPasswordResetConfirmation) return;

  var isTokenKey = function (key) {
    return key.toLowerCase() === 'token';
  };
  var hasToken = function (params) {
    var found = false;
    params.forEach(function (_value, key) {
      if (isTokenKey(key)) found = true;
    });
    return found;
  };
  var firstNonEmptyToken = function (params) {
    var token = '';
    params.forEach(function (value, key) {
      if (!token && isTokenKey(key) && value.trim() !== '') token = value;
    });
    return token;
  };
  var deleteTokens = function (params) {
    var keys = [];
    params.forEach(function (_value, key) {
      if (isTokenKey(key)) keys.push(key);
    });
    for (var index = 0; index < keys.length; index += 1) {
      params.delete(keys[index]);
    }
  };

  var query = new URLSearchParams(window.location.search);
  var fragment = new URLSearchParams(window.location.hash.slice(1));
  if (!hasToken(query) && !hasToken(fragment)) return;

  window.__begaRecoveryToken = firstNonEmptyToken(fragment) || firstNonEmptyToken(query);
  var generation = {};
  window.__begaRecoveryTokenGeneration = generation;
  window.setTimeout(function () {
    if (window.__begaRecoveryTokenGeneration !== generation) return;
    delete window.__begaRecoveryToken;
    delete window.__begaRecoveryTokenGeneration;
  }, 60000);
  deleteTokens(query);
  deleteTokens(fragment);

  var remainingQuery = query.toString();
  var remainingFragment = fragment.toString();
  var safeUrl = normalizedPath
    + (remainingQuery ? '?' + remainingQuery : '')
    + (remainingFragment ? '#' + remainingFragment : '');
  window.history.replaceState(window.history.state, '', safeUrl);
})();
