// siteState: { productUrl, status, ... }
// deps: { extract(url) -> {prices, available, status?}, rediscover() -> url|null }
async function refreshSite(siteState, deps) {
  let data = siteState.productUrl ? await deps.extract(siteState.productUrl) : { available: false };

  if (!data.available) {
    const newUrl = await deps.rediscover();
    if (newUrl) {
      const retry = await deps.extract(newUrl);
      if (retry.available) {
        return {
          ...siteState,
          productUrl: newUrl,
          ...retry,
          status: ['no_disponible', 'revisar_manual'].includes(siteState.status) ? 'exacto' : (siteState.status || 'exacto'),
        };
      }
    }
    return {
      ...siteState,
      ...data,
      status: data.status === 'bloqueado' ? 'bloqueado' : 'revisar_manual',
    };
  }
  return { ...siteState, ...data };
}

module.exports = { refreshSite };
