"use strict";
// Uma revisão comum invalida consultas anteriores ao mudar CEP, coordenadas ou campos manualmente.
window.EnderecoCadastro = (() => {
  let revisao = 0,
    controlador;
  function invalidar() {
    revisao++;
    controlador?.abort();
    controlador = null;
    return revisao;
  }
  for (const id of [
    "cep",
    "rua",
    "numero",
    "bairro",
    "cidade",
    "estado",
    "latitude",
    "longitude",
  ]) {
    document.getElementById(id)?.addEventListener("input", invalidar);
  }
  function atual(seq) {
    return seq === revisao;
  }
  function aviso(texto) {
    const n = document.getElementById("endereco-status");
    if (n) n.textContent = texto;
  }
  async function cep(valor) {
    const seq = invalidar(),
      codigo = String(valor).replace(/\D/g, "");
    if (codigo.length !== 8) return;
    controlador = new AbortController();
    aviso("Consultando CEP…");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${codigo}/json/`, {
        signal: controlador.signal,
      });
      if (!response.ok) throw new Error("CEP indisponível");
      const dados = await response.json();
      if (!atual(seq)) return;
      if (dados.erro) {
        aviso("CEP não encontrado. Preencha o endereço manualmente.");
        return;
      }
      const novos = {
        cep: (dados.cep || codigo).replace(/\D/g, ""),
        rua: dados.logradouro || "",
        bairro: dados.bairro || "",
        cidade: dados.localidade || "",
        estado: dados.uf || "",
      };
      const ocupados = Object.entries(novos).some(
        ([k, v]) =>
          k !== "cep" &&
          v &&
          document.getElementById(k)?.value &&
          document.getElementById(k).value !== v,
      );
      if (
        ocupados &&
        !window.confirm(
          "Substituir os campos de endereço preenchidos pelos dados deste CEP? O número será preservado.",
        )
      ) {
        aviso("Preenchimento cancelado. Seus dados foram preservados.");
        return;
      }
      for (const [k, v] of Object.entries(novos))
        if (v && document.getElementById(k))
          document.getElementById(k).value = v;
      aviso(
        "Endereço preenchido pelo ViaCEP. Confira os dados e informe o número.",
      );
    } catch (e) {
      if (atual(seq) && e.name !== "AbortError")
        aviso(
          "Não foi possível consultar o CEP. Você pode preencher o endereço manualmente.",
        );
    }
  }
  return { invalidar, atual, aviso, cep };
})();
function buscarCep(cep) {
  return EnderecoCadastro.cep(cep);
}
document.addEventListener("DOMContentLoaded", () => {
  const campo = document.getElementById("cep");
  campo?.addEventListener("input", () => {
    campo.value = campo.value.replace(/\D/g, "").slice(0, 8);
    if (campo.value.length === 8) buscarCep(campo.value);
  });
});
function configurarCoordenadas(id) {
  const campo = document.getElementById(id);
  if (!campo) return;
  campo.addEventListener("input", () => {
    let valor = campo.value.replace(/[^0-9.-]/g, "").replace(/-/g, "");
    if (campo.value.startsWith("-")) valor = "-" + valor;
    const partes = valor.split(".");
    if (partes.length > 2) valor = partes[0] + "." + partes.slice(1).join("");
    campo.value = valor;
  });
}
configurarCoordenadas("latitude");
configurarCoordenadas("longitude");
