const { test } = require("node:test"),
  assert = require("node:assert/strict");
const {
  componentes,
} = require("../../src/main/resources/static/js/endereco-utils.js");
const c = (tipo, nome, curto = nome) => ({
  types: [tipo],
  long_name: nome,
  short_name: curto,
});
test("geocodificação reconhece endereço brasileiro e normaliza CEP/UF", () => {
  assert.deepEqual(
    componentes({
      address_components: [
        c("route", "Rua Um"),
        c("street_number", "123"),
        c("sublocality_level_1", "Centro"),
        c("administrative_area_level_2", "Ouroeste"),
        c("administrative_area_level_1", "São Paulo", "SP"),
        c("postal_code", "15685-000"),
      ],
    }),
    {
      rua: "Rua Um",
      numero: "123",
      bairro: "Centro",
      cidade: "Ouroeste",
      estado: "SP",
      cep: "15685000",
    },
  );
});
test("componentes ausentes não inventam números/CEP e bairro/cidade aceitam alternativas", () => {
  assert.deepEqual(
    componentes({
      address_components: [
        c("neighborhood", "Vila"),
        c("locality", "Cidade"),
        c("postal_code", "123"),
        c("administrative_area_level_1", "Estado", "XYZ"),
      ],
    }),
    {
      rua: "",
      numero: "",
      bairro: "Vila",
      cidade: "Cidade",
      estado: "",
      cep: "",
    },
  );
  assert.deepEqual(Object.values(componentes(null)), ["", "", "", "", "", ""]);
});
