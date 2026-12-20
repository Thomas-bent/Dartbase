import { defineConfig } from "vite";
import { attachPhone } from "./phone-server.js";
export default defineConfig({
  server: {
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.dartbase/**"],
    },
  },
  plugins: [
    {
      name: "dartbase-phone",
      configureServer: attachPhone,
      configurePreviewServer: attachPhone,
    },
  ],
});
