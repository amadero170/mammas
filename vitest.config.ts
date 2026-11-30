import { defineConfig } from "vitest/config";
import path from "node:path";

// Tests unitarios: funciones puras, sin red ni base de datos.
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(__dirname, ".") },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
  },
});
