// Argumentos opcionais permitem o runner JUnit/H2 sem alterar variáveis de ambiente.
const base = process.argv[2],
  modo = process.argv[3];
if (modo === "H2-IT" && !/^http:\/\/127\.0\.0\.1:\d+$/.test(base || ""))
  throw new Error("O runner H2 exige servidor local de teste.");
module.exports =
  modo === "H2-IT"
    ? {
        BASE_URL: base,
        APONTE_E2E_BANCO_ISOLADO: "SIM",
        APONTE_E2E_ADMIN_LOGIN: "admin:regressoes-teste",
        APONTE_E2E_ADMIN_SENHA: "SenhaRegressoes123!",
        CHROMIUM_EXECUTABLE_PATH: "/usr/bin/chromium",
      }
    : process.env;
