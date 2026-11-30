"use strict";
(async () => {
  const form = document.getElementById("sugestao-form"),
    tipo = form.elements.tipo,
    local = document.getElementById("sugestao-local"),
    params = new URLSearchParams(location.search);
  let googlePlaceId = params.get("googlePlaceId");
  for (const [valor, nome] of Object.entries(SugestoesUI.tipos)) {
    const o = Aponte.el("option", "", nome);
    o.value = valor;
    tipo.append(o);
  }
  if (Object.hasOwn(SugestoesUI.tipos, params.get("tipo")))
    tipo.value = params.get("tipo");
  function modo() {
    const novo = tipo.value === "NOVO_ESTABELECIMENTO";
    document.getElementById("novo-local").hidden = !novo;
    document.getElementById("novo-local").disabled = !novo;
    document.getElementById("local-existente").hidden = novo;
    document.getElementById("local-existente").disabled = novo;
    local.required = !novo;
  }
  tipo.addEventListener("change", modo);
  modo();
  try {
    const s = await Aponte.sessao;
    if (!s.autenticado || s.administrador) {
      const n = document.getElementById("sugestao-acesso");
      n.append(
        Aponte.el(
          "p",
          "",
          "Entre com uma conta de usuário para enviar sugestões.",
        ),
      );
      const a = Aponte.el("a", "btn btn-danger", "Entrar na minha conta");
      a.href =
        "/entra.html?retorno=" +
        encodeURIComponent(location.pathname + location.search);
      a.addEventListener("click", () => {
        try {
          sessionStorage.setItem(
            "aponte.sugestao-retorno",
            location.pathname + location.search,
          );
        } catch {}
      });
      n.append(a);
      return;
    }
    const lista = await Aponte.api("/api/estabelecimentos");
    for (const e of lista) {
      const o = Aponte.el("option", "", e.dadosProprios.nome);
      o.value = e.id;
      local.append(o);
    }
    if (googlePlaceId) {
      const o = Aponte.el(
        "option",
        "",
        "Estabelecimento selecionado no Google Maps",
      );
      o.value = "google";
      local.append(o);
      local.value = "google";
    } else if (lista.some((e) => String(e.id) === params.get("id")))
      local.value = params.get("id");
    function mapa() {
      document.getElementById("sugestao-ver-mapa").href =
        local.value === "google"
          ? Aponte.linkMapa({ googlePlaceId })
          : local.value
            ? Aponte.linkMapa({ id: local.value })
            : "/map.html";
    }
    local.addEventListener("change", mapa);
    mapa();
    form.hidden = false;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const b = form.querySelector('[type="submit"]');
      Aponte.ocupado(b, true, "Enviando…");
      try {
        const dados = {
          tipo: tipo.value,
          descricao: form.elements.descricao.value,
        };
        if (tipo.value === "NOVO_ESTABELECIMENTO") {
          dados.nomeEstabelecimento = form.elements.nomeEstabelecimento.value;
          dados.endereco = form.elements.endereco.value;
        } else if (local.value === "google")
          dados.googlePlaceId = googlePlaceId;
        else if (local.value) dados.estabelecimentoId = Number(local.value);
        else
          throw new Error(
            "Selecione um estabelecimento ou abra este formulário pelo painel do mapa.",
          );
        await Aponte.api("/api/me/sugestoes", { method: "POST", body: dados });
        form.hidden = true;
        Aponte.aviso(
          "Sugestão enviada. Acompanhe a análise em Minhas sugestões no seu perfil.",
          false,
          "sugestao-status",
        );
      } catch (err) {
        Aponte.aviso(err.message, true, "sugestao-status");
      } finally {
        Aponte.ocupado(b, false);
      }
    });
  } catch (err) {
    Aponte.aviso(err.message, true, "sugestao-status");
  }
})();
