// Contrato simulado explicitamente; nunca é carregado pela aplicação de produção.
module.exports = async (context) => {
  await require("./sdk-exploracao.cjs")(context, {
    centro: { lat: -20.2839, lng: -50.2464 },
    duplicado: "Outro nome",
  });
  await context.addInitScript(() => {
    window.__pedidosRotas = [];
    window.__linhasRotas = [];
    window.__rotasPendentes = [];
    window.__pedidosGeocoder = [];
    window.__geocoderPendentes = [];
    window.__enderecoTeste = [
      {
        types: ["route"],
        long_name: "Rua Google temporária",
        short_name: "Rua Google temporária",
      },
      { types: ["street_number"], long_name: "999", short_name: "999" },
      {
        types: ["sublocality_level_1"],
        long_name: "Bairro Google",
        short_name: "Bairro Google",
      },
      {
        types: ["administrative_area_level_2"],
        long_name: "Ouroeste",
        short_name: "Ouroeste",
      },
      {
        types: ["administrative_area_level_1"],
        long_name: "São Paulo",
        short_name: "SP",
      },
      {
        types: ["postal_code"],
        long_name: "15685-000",
        short_name: "15685-000",
      },
    ];
    function resultadoRota(request) {
      return {
        routes: [
          {
            distanceMeters: 2400,
            durationMillis: request.travelMode === "WALKING" ? 1800000 : 420000,
            path: [request.origin, request.destination],
            warnings:
              request.travelMode === "DRIVING"
                ? []
                : ["Aviso de trajeto simulado"],
            createPolylines() {
              const p = {
                map: null,
                setMap(m) {
                  this.map = m;
                },
              };
              window.__linhasRotas.push(p);
              return [p];
            },
          },
        ],
      };
    }
    const original = google.maps.importLibrary;
    google.maps.importLibrary = async (nome) => {
      if (nome === "routes") {
        if (window.__apiRotasIndisponivel) return {};
        return {
          Route: {
            async computeRoutes(r) {
              window.__pedidosRotas.push(r);
              if (window.__erroRota) throw { code: window.__erroRota };
              if (window.__semRota) return { routes: [] };
              if (window.__adiarRotas)
                return new Promise((resolve) =>
                  window.__rotasPendentes.push(() => resolve(resultadoRota(r))),
                );
              return resultadoRota(r);
            },
          },
        };
      }
      if (nome === "core")
        return {
          LatLngBounds: class {
            constructor() {
              this.pontos = [];
            }
            extend(p) {
              this.pontos.push(p);
              return this;
            }
          },
        };
      if (nome === "geocoding")
        return {
          Geocoder: class {
            async geocode(r) {
              window.__pedidosGeocoder.push(r);
              if (window.__erroGeocoder) throw new Error("REQUEST_DENIED");
              if (window.__adiarGeocoder)
                return new Promise((resolve) =>
                  window.__geocoderPendentes.push((componentes) =>
                    resolve({ results: [{ address_components: componentes }] }),
                  ),
                );
              return {
                results: [{ address_components: window.__enderecoTeste }],
              };
            }
          },
        };
      return original(nome);
    };
  });
};
