"use strict";
window.GeocodificacaoCadastro = (() => {
  const painel = document.getElementById("endereco-google"),
    campos = document.getElementById("endereco-google-campos"),
    usarCep = document.getElementById("usar-cep-google");
  let cepSugerido = "";
  function limpar() {
    painel.hidden = true;
    campos.replaceChildren();
    cepSugerido = "";
    usarCep.hidden = true;
  }
  async function consultar(localizacao) {
    const seq = EnderecoCadastro.invalidar();
    limpar();
    EnderecoCadastro.aviso("Consultando endereço para o ponto selecionado…");
    try {
      const { Geocoder } = await google.maps.importLibrary("geocoding");
      if (!EnderecoCadastro.atual(seq)) return;
      if (!Geocoder) throw new Error("Serviço indisponível");
      const { results } = await new Geocoder().geocode({
        location: localizacao,
        language: "pt-BR",
        region: "br",
      });
      if (!EnderecoCadastro.atual(seq)) return;
      // Componentes do resultado mais preciso, sem combinar endereços diferentes.
      const endereco = EnderecoUtils.componentes(results?.[0]);
      if (!Object.values(endereco).some(Boolean)) {
        EnderecoCadastro.aviso(
          "Endereço não encontrado. As coordenadas foram mantidas; preencha o endereço manualmente.",
        );
        return;
      }
      for (const [k, label] of [
        ["cep", "CEP"],
        ["rua", "Rua"],
        ["numero", "Número"],
        ["bairro", "Bairro"],
        ["cidade", "Cidade"],
        ["estado", "UF"],
      ]) {
        const grupo = Aponte.el("div"),
          l = Aponte.el("label", "form-label", label),
          input = Aponte.el("input", "form-control");
        input.id = "google-endereco-" + k;
        l.htmlFor = input.id;
        input.readOnly = true;
        input.value = endereco[k] || "Não informado";
        // Sem name: sugestões temporárias nunca fazem parte de FormData ou do DTO persistido.
        grupo.append(l, input);
        campos.append(grupo);
      }
      cepSugerido = endereco.cep;
      usarCep.hidden = !cepSugerido;
      painel.hidden = false;
      EnderecoCadastro.aviso(
        "Sugestão de endereço disponível para consulta. Os campos do cadastro foram preservados.",
      );
    } catch {
      if (EnderecoCadastro.atual(seq))
        EnderecoCadastro.aviso(
          "Não foi possível consultar o endereço do mapa. As coordenadas foram mantidas; use o CEP ou preencha manualmente.",
        );
    }
  }
  usarCep.onclick = async () => {
    const valor = cepSugerido;
    limpar();
    if (valor) await EnderecoCadastro.cep(valor);
  };
  document.getElementById("descartar-endereco-google").onclick = () => {
    EnderecoCadastro.invalidar();
    limpar();
    EnderecoCadastro.aviso(
      "Sugestão descartada. Continue com os dados próprios do cadastro.",
    );
  };
  // Edição manual/consulta por CEP cancela uma geocodificação anterior, sem apagar o cadastro.
  for (const id of [
    "cep",
    "rua",
    "numero",
    "bairro",
    "cidade",
    "estado",
    "latitude",
    "longitude",
  ])
    document.getElementById(id).addEventListener("input", limpar);
  return { consultar };
})();
