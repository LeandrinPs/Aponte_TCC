"use strict";
window.AdminLugares = {
  async carregar(aoSelecionar) {
    const select = document.getElementById("estabelecimento-selecionado");
    try {
      const lista = await Aponte.api("/api/admin/estabelecimentos");
      const params = new URLSearchParams(location.search),
        googleId = params.get("googlePlaceId");
      if (googleId && !lista.some((e) => e.googlePlaceId === googleId))
        lista.push({ googlePlaceId: googleId });
      const valor = (e) =>
        e.id != null ? String(e.id) : "google:" + e.googlePlaceId;
      for (const e of lista) {
        const o = Aponte.el(
          "option",
          "",
          e.dadosProprios?.nome || "Google: " + e.googlePlaceId,
        );
        o.value = valor(e);
        select.append(o);
      }
      async function selecionar() {
        const e = lista.find((e) => valor(e) === select.value);
        document.getElementById("conteudo-selecionado").hidden = !e;
        document.getElementById("origem-conteudo").textContent = e
          ? e.googlePlaceId
            ? "Referência Google · " + e.googlePlaceId
            : "Cadastro próprio do Aponte"
          : "";
        try {
          await aoSelecionar(e);
        } catch (err) {
          Aponte.aviso(err.message, true);
        }
      }
      select.addEventListener("change", selecionar);
      const inicial = googleId
        ? lista.find((e) => e.googlePlaceId === googleId)
        : lista.find((e) => String(e.id) === params.get("id"));
      if (inicial) {
        select.value = valor(inicial);
        await selecionar();
      }
      if (!lista.length)
        Aponte.aviso("Nenhum estabelecimento registrado no Aponte.");
    } catch (err) {
      Aponte.aviso(err.message, true);
    }
  },
};
