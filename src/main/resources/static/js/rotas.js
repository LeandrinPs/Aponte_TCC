"use strict";
window.RotasAponte = (() => {
  let mapa,
    destino,
    linhas = [],
    sequencia = 0,
    emCurso = null,
    origemRecente = null,
    solicitado = false;
  const painel = document.getElementById("painel-rota"),
    modo = document.getElementById("rota-modo"),
    status = document.getElementById("rota-status"),
    resumo = document.getElementById("rota-resumo"),
    calcular = document.getElementById("calcular-rota");
  function registrarLocalizacao(pos, instante = Date.now()) {
    const p = ExploracaoMapa.coordenadas(pos);
    if (p) origemRecente = { pos: p, instante };
  }
  async function origem() {
    if (!navigator.geolocation) throw { code: "LOCALIZACAO_INDISPONIVEL" };
    if (
      origemRecente &&
      Date.now() - origemRecente.instante < 120000 &&
      navigator.permissions
    ) {
      try {
        if (
          (await navigator.permissions.query({ name: "geolocation" })).state ===
          "granted"
        )
          return origemRecente.pos;
      } catch {}
    }
    return new Promise((resolve, reject) =>
      navigator.geolocation.getCurrentPosition(
        (p) => {
          const pos = ExploracaoMapa.coordenadas({
            lat: p.coords.latitude,
            lng: p.coords.longitude,
          });
          if (!pos) {
            reject({ code: "LOCALIZACAO_INDISPONIVEL" });
            return;
          }
          registrarLocalizacao(pos);
          resolve(pos);
        },
        reject,
        { timeout: 10000, maximumAge: 120000, enableHighAccuracy: false },
      ),
    );
  }
  function removerLinhas() {
    for (const l of linhas) l.setMap(null);
    linhas = [];
  }
  function limpar(fechar = true) {
    ++sequencia;
    emCurso = null;
    solicitado = false;
    removerLinhas();
    resumo.replaceChildren();
    status.textContent = "";
    calcular.disabled = false;
    calcular.textContent = "Calcular rota";
    painel.hidden = fechar;
  }
  function selecionar(d) {
    const anterior = destino?.chave;
    const chave = d.googlePlaceId || "aponte:" + d.id;
    if (chave !== anterior) {
      limpar();
      modo.value = "DRIVING";
    }
    destino = {
      ...d,
      chave,
      pos: ExploracaoMapa.coordenadas({ lat: d.lat, lng: d.lng }),
    };
    document.getElementById("rota-destino").textContent = d.nome;
    const u = new URL("https://www.google.com/maps/dir/");
    u.search = new URLSearchParams({
      api: "1",
      destination: destino.pos
        ? `${destino.pos.lat},${destino.pos.lng}`
        : d.nome || d.googlePlaceId,
      ...(d.googlePlaceId ? { destination_place_id: d.googlePlaceId } : {}),
      travelmode: {
        DRIVING: "driving",
        WALKING: "walking",
        BICYCLING: "bicycling",
      }[modo.value],
    });
    document.getElementById("abrir-rota-google").href = u.href;
    document.getElementById("rota-restaurante").href = u.href;
  }
  function erro(e) {
    const codigo = String(e?.code || e?.status || e?.message || "");
    if (e?.code === 1)
      return "Localização não autorizada. Permita o acesso no navegador ou abra a rota no Google Maps.";
    if (e?.code === 2 || e?.code === 3 || codigo === "LOCALIZACAO_INDISPONIVEL")
      return "Não foi possível obter sua localização. Tente novamente ou use o Google Maps.";
    if (/QUOTA|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|429/i.test(codigo))
      return "O limite de consultas de rotas foi atingido. Tente mais tarde ou use o Google Maps.";
    if (codigo === "SEM_COORDENADAS")
      return "As coordenadas do destino ainda não estão disponíveis. Use o Google Maps ou selecione o estabelecimento novamente.";
    if (codigo === "SEM_TRAJETO")
      return "Nenhum trajeto disponível para este meio de transporte.";
    if (/DENIED|KEY|UNAUTHENTICATED|NOT_ENABLED|INDISPONIVEL/i.test(codigo))
      return "O serviço de rotas não está disponível neste momento. Você pode abrir o trajeto no Google Maps.";
    return "Não foi possível calcular a rota. Confira a conexão e tente novamente ou abra no Google Maps.";
  }
  async function executar() {
    if (!destino) return;
    const chave = destino.chave + ":" + modo.value;
    if (emCurso === chave) return;
    const d = destino,
      transporte = modo.value,
      seq = ++sequencia;
    emCurso = chave;
    solicitado = true;
    painel.hidden = false;
    removerLinhas();
    resumo.replaceChildren();
    status.textContent = "Obtendo localização e calculando trajeto…";
    calcular.disabled = true;
    const atual = () => seq === sequencia;
    try {
      if (!mapa || !window.google?.maps?.importLibrary)
        throw { code: "API_INDISPONIVEL" };
      if (!d.pos) throw { code: "SEM_COORDENADAS" };
      const inicio = await origem();
      if (!atual()) return;
      const { Route } = await google.maps.importLibrary("routes");
      if (!atual()) return;
      if (typeof Route?.computeRoutes !== "function")
        throw { code: "API_INDISPONIVEL" };
      const request = {
        origin: inicio,
        destination: d.pos,
        travelMode: transporte,
        fields: ["path", "distanceMeters", "durationMillis", "warnings"],
        ...(transporte === "DRIVING"
          ? { routingPreference: "TRAFFIC_UNAWARE" }
          : {}),
      };
      const resposta = await Route.computeRoutes(request);
      if (!atual()) return;
      const rota = resposta.routes?.[0];
      if (
        !rota?.path?.length ||
        !Number.isFinite(rota.distanceMeters) ||
        !Number.isFinite(rota.durationMillis) ||
        rota.distanceMeters < 0 ||
        rota.durationMillis < 0
      )
        throw { code: "SEM_TRAJETO" };
      const { LatLngBounds } = await google.maps.importLibrary("core");
      if (!atual()) return;
      const bounds = new LatLngBounds();
      for (const ponto of rota.path) {
        const p = ExploracaoMapa.coordenadas(ponto);
        if (!p) throw { code: "SEM_TRAJETO" };
        bounds.extend(p);
      }
      linhas = rota.createPolylines();
      for (const linha of linhas) linha.setMap(mapa);
      mapa.fitBounds(bounds);
      resumo.append(
        Aponte.el(
          "strong",
          "d-block",
          `${(rota.distanceMeters / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km · ${Math.ceil(rota.durationMillis / 60000)} min estimados`,
        ),
      );
      for (const aviso of rota.warnings || [])
        resumo.append(Aponte.el("p", "small mt-2", aviso));
      status.textContent =
        "Trajeto fornecido pelo Google Maps. Estimativa sem informações de trânsito em tempo real.";
    } catch (e) {
      if (atual()) {
        removerLinhas();
        resumo.replaceChildren();
        status.textContent = erro(e);
      }
    } finally {
      if (atual()) {
        emCurso = null;
        calcular.disabled = false;
      }
    }
  }
  document.getElementById("rota-restaurante").addEventListener("click", (e) => {
    e.preventDefault();
    executar();
  });
  calcular.onclick = executar;
  document.getElementById("limpar-rota").onclick = () => {
    limpar();
    document.getElementById("rota-restaurante").focus();
  };
  modo.onchange = () => {
    if (destino) selecionar(destino);
    if (solicitado) executar();
  };
  return {
    iniciar: (m) => (mapa = m),
    selecionar,
    limpar,
    registrarLocalizacao,
  };
})();
