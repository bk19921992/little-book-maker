import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

const pdfSaveProof = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "fix/t006-pdf-save";

// The synthetic review must run without any outside services, even fonts.
// Normal app builds keep their font rules, including the production build.
const offlineProofFonts = {
  name: "offline-pdf-save-proof-fonts",
  enforce: "pre" as const,
  transform(source: string, id: string) {
    return id.endsWith("/src/index.css") ? source.replace(/^@import url\('https:\/\/fonts\.googleapis\.com[^\n]*\n/m, "") : undefined;
  },
};

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  define: {
    __PDF_SAVE_PREVIEW__: JSON.stringify(pdfSaveProof),
    __PDF_SAVE_PREVIEW_SHA__: JSON.stringify(process.env.VERCEL_ENV === "preview" ? process.env.VERCEL_GIT_COMMIT_SHA || "" : ""),
  },
  server: {
    host: "::",
    port: 8080,
  },
  plugins: [pdfSaveProof && offlineProofFonts, react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
