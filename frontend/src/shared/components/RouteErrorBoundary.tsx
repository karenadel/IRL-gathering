import { Component, type ReactNode } from "react";
import { ErrorState } from "./PageState";

// A failed chunk request (offline/new deployment) should show a recovery action.
export default class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? (
      <ErrorState fullPage title="This page couldn't load" message="Reload the page to try again."
        retryLabel="Reload page" onRetry={() => window.location.reload()} />
    ) : this.props.children;
  }
}
