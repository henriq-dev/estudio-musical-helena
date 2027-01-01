/* Instalar como aplicativo (PWA) + funcionar sem internet */
(() => {
  "use strict";
  const btn = document.getElementById("install");
  const hint = document.getElementById("install-hint");
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

  // O service worker só funciona em https:// (ou localhost).
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", async () => {
      const hadOld = !!navigator.serviceWorker.controller;
      // âncora: versão nova assumiu -> recarrega só na tela inicial, nunca no meio da brincadeira
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (hadOld && !document.getElementById("intro").hidden) location.reload();
      }, { once: true });
      try {
        const reg = await navigator.serviceWorker.register("sw.js");
        document.addEventListener("visibilitychange", () => {
          if (!document.hidden) reg.update().catch(() => {});
        });
      } catch (e) { /* sem service worker: o jogo continua online */ }
    });
  }
  // o manifesto só é carregado em endereço web; em file:// geraria erro
  if (location.protocol !== "file:") {
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = "manifest.webmanifest";
    document.head.append(link);
  }
  if (standalone) return;

  let deferred = null;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    btn.hidden = true;
    hint.hidden = true;
  });
  if (ios) btn.hidden = false;

  btn.addEventListener("click", async () => {
    if (deferred) {
      deferred.prompt();
      try { await deferred.userChoice; } catch (e) { /* ignora */ }
      deferred = null;
      btn.hidden = true;
      return;
    }
    hint.textContent = ios
      ? "No iPhone/iPad: toque em Compartilhar (⬆️) e depois em “Adicionar à Tela de Início”."
      : "Use o menu do navegador e escolha “Instalar app” ou “Adicionar à tela inicial”.";
    hint.hidden = false;
  });
})();
