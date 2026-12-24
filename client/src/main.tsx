import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { BagProvider } from "./lib/bag";
import { StoreSettingsProvider } from "./lib/catalog";
import { CurrencyProvider } from "./lib/currency";
import { FirebaseAuthProvider } from "./lib/firebase/auth";
import { applyTheme } from "./lib/theme";

applyTheme();

createRoot(document.getElementById("root")!).render(
  <FirebaseAuthProvider>
    <StoreSettingsProvider>
      <CurrencyProvider>
        <BagProvider>
          <App />
        </BagProvider>
      </CurrencyProvider>
    </StoreSettingsProvider>
  </FirebaseAuthProvider>,
);
