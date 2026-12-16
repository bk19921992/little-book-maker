import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  define: {
    __PDF_SAVE_PREVIEW__: JSON.stringify(process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "fix/t006-pdf-save"),
    __PDF_SAVE_PREVIEW_SHA__: JSON.stringify(process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_GIT_COMMIT_SHA || "" : ""),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
