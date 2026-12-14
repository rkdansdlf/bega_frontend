(function () {
  var path = window.location.pathname;
  try { path = decodeURIComponent(path); } catch (_) { /* Keep the encoded path for the exact route check. */ }
  var normalizedPath = path.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  var isAccountDeletionRecovery = /^\/(?:api\/auth\/)?account\/deletion\/recovery(?:\/info)?\/?$/i.test(normalizedPath);
  var isPasswordResetConfirmation = /^\/password\/reset\/confirm\/?$/i.test(normalizedPath);
  if (!isAccountDeletionRecovery && !isPasswordResetConfirmation) return;

  var query = new URLSearchParams(window.location.search);
  var fragment = new URLSearchParams(window.location.hash.slice(1));
  if (!query.has('token') && !fragment.has('token')) return;

  var firstNonEmptyToken = function (params) {
    var tokens = params.getAll('token');
    for (var index = 0; index < tokens.length; index += 1) {
      if (tokens[index].trim() !== '') return tokens[index];
    }
    return '';
  };
  window.__begaRecoveryToken = firstNonEmptyToken(fragment) || firstNonEmptyToken(query);
  var generation = {};
  window.__begaRecoveryTokenGeneration = generation;
  window.setTimeout(function () {
    if (window.__begaRecoveryTokenGeneration !== generation) return;
    delete window.__begaRecoveryToken;
    delete window.__begaRecoveryTokenGeneration;
  }, 60000);
  query.delete('token');
  fragment.delete('token');

  var remainingQuery = query.toString();
  var remainingFragment = fragment.toString();
  var safeUrl = normalizedPath
    + (remainingQuery ? '?' + remainingQuery : '')
    + (remainingFragment ? '#' + remainingFragment : '');
  window.history.replaceState(window.history.state, '', safeUrl);
})();
