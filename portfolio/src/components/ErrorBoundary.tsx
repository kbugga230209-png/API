import { Component, type ErrorInfo, type ReactNode } from "react";
import "./ErrorBoundary.css";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Keeps a rendering failure from blanking the page: shows a readable message and a way back. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Portfolio render error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-screen">
          <p className="eyebrow">Something went wrong</p>
          <h1 className="error-screen__title">This page hit an error while rendering.</h1>
          <p className="error-screen__body">
            Reloading usually fixes it. Everything here is also on{" "}
            <a className="text-link" href="https://github.com/kbugga230209-png">
              GitHub
            </a>
            .
          </p>
          <p>
            <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
              Reload the page
            </button>
          </p>
        </main>
      );
    }
    return this.props.children;
  }
}
