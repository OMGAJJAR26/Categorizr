import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import "./styles.css";
import { LoaderProvider } from "./context/LoaderContext";
import { CurrencyProvider } from "./context/CurrencyContext";
import { ThemeProvider } from "./context/ThemeContext";
import ErrorBoundary from "./components/ErrorBoundary";
import { stripCredentialQueryFromLocation } from "./utils/credentialQuery";
import { initAnalytics } from "./utils/analytics";
import AnalyticsTracker from "./components/AnalyticsTracker";

stripCredentialQueryFromLocation();
initAnalytics();


ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <AnalyticsTracker />
        <LoaderProvider>
          <ThemeProvider>
            <CurrencyProvider>
              <App />
            </CurrencyProvider>
          </ThemeProvider>
        </LoaderProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
