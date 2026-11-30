"use strict";
(() => {
  if (
    document.body.classList.contains("admin-layout") ||
    document.getElementById("acessibilidade")
  )
    return;
  const chave = "aponte.acessibilidade",
    opcoes = {
      texto: "Aumentar texto",
      contraste: "Alto contraste",
      links: "Destacar links",
    };
  let preferencias = {};
  try {
    const salvas = JSON.parse(localStorage.getItem(chave) || "{}");
    for (const k of Object.keys(opcoes)) preferencias[k] = salvas?.[k] === true;
  } catch {}
  const raiz = Aponte.el("div", "acessibilidade");
  raiz.id = "acessibilidade";
  const abrir = Aponte.el("button", "acessibilidade-abrir"),
    icone = Aponte.el("i", "bi bi-universal-access-circle");
  abrir.type = "button";
  abrir.setAttribute("aria-label", "Opções de acessibilidade");
  abrir.setAttribute("aria-expanded", "false");
  abrir.setAttribute("aria-controls", "acessibilidade-opcoes");
  abrir.append(icone);
  const painel = Aponte.el("section", "acessibilidade-opcoes");
  painel.id = "acessibilidade-opcoes";
  painel.hidden = true;
  painel.setAttribute("aria-label", "Preferências de acessibilidade");
  painel.append(Aponte.el("h2", "h6", "Acessibilidade"));
  const botoes = {};
  function aplicar() {
    for (const k of Object.keys(opcoes)) {
      document.documentElement.classList.toggle("a11y-" + k, !!preferencias[k]);
      botoes[k]?.setAttribute("aria-pressed", String(!!preferencias[k]));
    }
  }
  function guardar() {
    try {
      localStorage.setItem(chave, JSON.stringify(preferencias));
    } catch {}
  }
  function fechar(foco = false) {
    painel.hidden = true;
    abrir.setAttribute("aria-expanded", "false");
    if (foco) abrir.focus();
  }
  for (const [k, texto] of Object.entries(opcoes)) {
    const b = Aponte.el("button", "", texto);
    b.type = "button";
    const indicador = Aponte.el("span", "acessibilidade-indicador", " ✓");
    indicador.setAttribute("aria-hidden", "true");
    b.append(indicador);
    botoes[k] = b;
    b.onclick = () => {
      preferencias[k] = !preferencias[k];
      aplicar();
      guardar();
    };
    painel.append(b);
  }
  const restaurar = Aponte.el(
    "button",
    "acessibilidade-restaurar",
    "Restaurar padrão",
  );
  restaurar.type = "button";
  restaurar.onclick = () => {
    preferencias = {};
    aplicar();
    try {
      localStorage.removeItem(chave);
    } catch {}
  };
  painel.append(restaurar);
  raiz.append(abrir, painel);
  document.body.append(raiz);
  aplicar();
  if (document.body.classList.contains("pagina-mapa")) {
    let agendado = false;
    const posicionar = () => {
      agendado = false;
      const nav = document
        .querySelector(".navbar-aponte")
        .getBoundingClientRect();
      const mapa = document.getElementById("map").getBoundingClientRect();
      let topo = Math.max(0, nav.bottom) + 14;
      // Quando o mapa sobe na tela móvel, deixa livre a faixa de atribuição.
      if (
        mapa.top < topo + 46 &&
        mapa.bottom > topo &&
        mapa.bottom - 48 < topo + 46
      )
        topo = mapa.bottom + 12;
      raiz.style.top = topo + "px";
      painel.style.maxHeight = Math.max(100, innerHeight - topo - 74) + "px";
    };
    const agendar = () => {
      if (!agendado) {
        agendado = true;
        requestAnimationFrame(posicionar);
      }
    };
    document.addEventListener("scroll", agendar, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", agendar);
    new ResizeObserver(agendar).observe(
      document.querySelector(".navbar-aponte"),
    );
    posicionar();
  }
  abrir.onclick = () => {
    const mostrar = painel.hidden;
    painel.hidden = !mostrar;
    abrir.setAttribute("aria-expanded", String(mostrar));
    if (mostrar) botoes.texto.focus();
  };
  raiz.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      fechar(true);
    }
  });
  document.addEventListener("click", (e) => {
    if (!raiz.contains(e.target)) fechar();
  });
})();
