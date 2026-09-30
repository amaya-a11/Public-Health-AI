import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an unhandled render error:", error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      return (
        <div
          style={{
            padding: "1.5rem",
            background: "rgba(239, 68, 68, 0.08)",
            border: "1px solid rgba(239, 68, 68, 0.3)",
            borderRadius: "var(--radius-md, 8px)",
            color: "var(--text-main, #e2e8f0)",
            margin: "1rem 0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--text-danger)", fontWeight: 700, marginBottom: "0.5rem" }}>
            <AlertTriangle size={20} />
            <span>Component Rendering Interrupted</span>
          </div>
          <p style={{ fontSize: "0.88rem", color: "#cbd5e1", marginBottom: "0.75rem", lineHeight: 1.5 }}>
            An unexpected display error occurred while rendering the response state. The system is protected and your session is intact.
          </p>
          {this.state.error && (
            <pre style={{ fontSize: "0.75rem", color: "var(--text-danger)", background: "rgba(0,0,0,0.3)", padding: "0.5rem 0.75rem", borderRadius: "4px", overflowX: "auto", marginBottom: "0.75rem" }}>
              {this.state.error.toString()}
            </pre>
          )}
          <button
            onClick={this.handleReset}
            className="btn btn-secondary btn-sm"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}
          >
            <RefreshCw size={14} /> Try Reloading View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
