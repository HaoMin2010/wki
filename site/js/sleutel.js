// Draait als eerste. Haalt de geheime sleutel uit het adres en bewaart hem alleen in het geheugen van deze pagina.
(() => {
  let sleutel = null;
  const pak = () => {
    if (location.hash.length < 2) return false;
    sleutel = location.hash.slice(1, 40);
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  };
  pak();
  // Dezelfde munt nog eens gescand in een open tabblad: de pagina laadt dan niet opnieuw.
  addEventListener('hashchange', () => { if (pak()) dispatchEvent(new Event('sleutel')); });
  window.pakSleutel = () => { const s = sleutel; sleutel = null; return s; };
})();
