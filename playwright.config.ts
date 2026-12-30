import { defineConfig, devices } from "@playwright/test"

const PORT = 3100
const BASE_URL = `http://localhost:${PORT}`

// Valores vazios ou falsos vencem o .env: o servidor dos testes nunca alcança o
// banco, o e-mail, os arquivos nem os pagamentos reais.
const ISOLATED_ENV = {
  DATABASE_URL: "postgresql://e2e:e2e@localhost.invalid/e2e",
  AUTH_SECRET: "e2e-secret-with-enough-length-32-chars",
  NEXT_PUBLIC_SITE_URL: BASE_URL,
  BLOB_READ_WRITE_TOKEN: "",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  GOOGLE_CLIENT_ID: "",
  GOOGLE_CLIENT_SECRET: "",
  GEMINI_API_KEY: "",
  PAGARME_SECRET_KEY: "",
  WHATSAPP_ENABLED: "false",
  WHATSAPP_ACCESS_TOKEN: "",
  CRON_SECRET: "",
}

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 2,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: BASE_URL,
    locale: "pt-BR",
    timezoneId: "America/Fortaleza",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `pnpm exec next dev --turbo -p ${PORT}`,
    url: BASE_URL,
    // Um servidor já aberto na porta poderia estar com o .env real.
    reuseExistingServer: false,
    timeout: 180_000,
    // A home registra no log que não achou o banco, o que aqui é esperado.
    stderr: "ignore",
    env: ISOLATED_ENV,
  },
})
