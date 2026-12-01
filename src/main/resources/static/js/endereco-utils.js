(function (raiz) {
  "use strict";
  function componentes(resultado) {
    const lista = resultado?.address_components || [];
    const campo = (tipo, curto = false) => {
      const c = lista.find((c) => c.types?.includes(tipo));
      return c ? (curto ? c.short_name : c.long_name) || "" : "";
    };
    const cep = campo("postal_code").replace(/\D/g, "");
    const uf = campo("administrative_area_level_1", true).toUpperCase();
    return {
      cep: cep.length === 8 ? cep : "",
      rua: campo("route"),
      numero: campo("street_number"),
      bairro:
        campo("sublocality_level_1") ||
        campo("sublocality") ||
        campo("neighborhood"),
      cidade: campo("administrative_area_level_2") || campo("locality"),
      estado: /^[A-Z]{2}$/.test(uf) ? uf : "",
    };
  }
  const api = { componentes };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.EnderecoUtils = api;
})(typeof window !== "undefined" ? window : globalThis);
