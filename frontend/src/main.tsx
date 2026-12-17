import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import { AuthProvider } from "./features/auth/context/AuthContext";
import NotificationsProvider from "./features/notifications/NotificationsProvider";
import InvitationsProvider from "./features/invitations/InvitationsProvider";

import "./styles/variables.css";
import "./index.css";

ReactDOM.createRoot(
  document.getElementById("root")!
).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NotificationsProvider><InvitationsProvider><App /></InvitationsProvider></NotificationsProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
