import { defineConfig, devices } from "@playwright/test";

// Vite admite un solo servidor por proyecto: si ya tienes `pnpm dev` abierto, se reutiliza.
const PUERTO = 5173;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  use: { baseURL: `http://localhost:${PUERTO}`, channel: process.env.CI ? undefined : "msedge" },
  projects: [
    { name: "computador", use: { viewport: { width: 1280, height: 800 } } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "pnpm dev",
    port: PUERTO,
    reuseExistingServer: !process.env.CI,
  },
});
