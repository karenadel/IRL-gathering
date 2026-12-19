import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import { AuthProvider } from "./features/auth/context/AuthContext";
import NotificationsProvider from "./features/notifications/NotificationsProvider";
import InvitationsProvider from "./features/invitations/InvitationsProvider";
import { ThemeProvider } from "./shared/theme/ThemeProvider";

import "./styles/variables.css";
import "./styles/dark.css";
import "./styles/dark-generated.css";
import "./styles/dark-overrides.css";
import "./index.css";

ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <NotificationsProvider><InvitationsProvider><App /></InvitationsProvider></NotificationsProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  </React.StrictMode>
);
