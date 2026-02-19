import React, { Component, ErrorInfo, ReactNode } from "react";
import { View, Text, ScrollView, StyleSheet, Platform } from "react-native";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (Platform.OS === "web") {
      console.error("ErrorBoundary caught:", error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError && this.state.error) {
      return (
        <ScrollView
          style={styles.container}
          contentContainerStyle={styles.content}
        >
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>{this.state.error.message}</Text>
          {Platform.OS === "web" && this.state.error.stack && (
            <Text style={styles.stack} selectable>
              {this.state.error.stack}
            </Text>
          )}
        </ScrollView>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  content: {
    padding: 24,
    paddingTop: 48,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fca5a5",
    marginBottom: 8,
  },
  message: {
    fontSize: 14,
    color: "#f8fafc",
    marginBottom: 16,
  },
  stack: {
    fontSize: 11,
    color: "#94a3b8",
    fontFamily: Platform.OS === "web" ? "monospace" : undefined,
  },
});
