// Medicion de campo (RUM) minima: LCP, CLS, INP y TTFB.
// Una sola muestra por visita, enviada al ocultar la pagina. Sin dependencias.
(function () {
  if (!("sendBeacon" in navigator) && !("fetch" in window)) return;

  var m = {
    path: location.pathname,
    vw: window.innerWidth || 0,
    lcp: 0,
    cls: 0,
    inp: 0,
    ttfb: 0,
    nav: null,
    conn: null,
    memoria: null,
  };

  try {
    var nav = performance.getEntriesByType("navigation")[0];
    if (nav) {
      m.ttfb = Math.round(nav.responseStart || 0);
      m.nav = nav.type || null;
    }
  } catch (e) {}

  try {
    if (navigator.connection && navigator.connection.effectiveType) {
      m.conn = navigator.connection.effectiveType;
    }
    if (navigator.deviceMemory) m.memoria = navigator.deviceMemory;
  } catch (e) {}

  try {
    new PerformanceObserver(function (lista) {
      var entradas = lista.getEntries();
      var ultima = entradas[entradas.length - 1];
      if (ultima) m.lcp = Math.round(ultima.startTime);
    }).observe({ type: "largest-contentful-paint", buffered: true });
  } catch (e) {}

  try {
    new PerformanceObserver(function (lista) {
      lista.getEntries().forEach(function (e) {
        if (!e.hadRecentInput) m.cls += e.value;
      });
    }).observe({ type: "layout-shift", buffered: true });
  } catch (e) {}

  try {
    new PerformanceObserver(function (lista) {
      lista.getEntries().forEach(function (e) {
        if (e.duration > m.inp) m.inp = Math.round(e.duration);
      });
    }).observe({ type: "event", durationThreshold: 40, buffered: true });
  } catch (e) {}

  var enviado = false;

  function enviar() {
    if (enviado) return;
    enviado = true;
    m.cls = Math.round(m.cls * 1000) / 1000;
    var cuerpo = JSON.stringify(m);
    try {
      if ("sendBeacon" in navigator) {
        navigator.sendBeacon("/api/rum", new Blob([cuerpo], { type: "application/json" }));
        return;
      }
    } catch (e) {}
    try {
      fetch("/api/rum", {
        method: "POST",
        body: cuerpo,
        headers: { "Content-Type": "application/json" },
        keepalive: true,
      });
    } catch (e) {}
  }

  window.addEventListener("pagehide", enviar, { once: true });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") enviar();
  });
})();
