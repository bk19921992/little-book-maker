import { createRoot } from "react-dom/client";
import App from "./App.tsx";
// Self-hosted so the first page load contacts no font host.
import "@fontsource/nunito/400.css";
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
import "@fontsource/nunito/800.css";
import "@fontsource/fredoka/300.css";
import "@fontsource/fredoka/400.css";
import "@fontsource/fredoka/500.css";
import "@fontsource/fredoka/600.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
