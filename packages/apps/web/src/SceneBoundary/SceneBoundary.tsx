import { Component, type ReactNode } from "react";

type SceneBoundaryProps = {
  readonly children: ReactNode;
  /** What stands in for the scene once it has failed. Nothing, unless given. */
  readonly fallback?: ReactNode;
};

type SceneBoundaryState = { readonly failed: boolean };

/**
 * Keeps a three.js scene that can't be drawn from taking the page down with
 * it. A browser without WebGL, or one that fails to make a context, makes the
 * scene's canvas throw, and with nothing to catch it React unmounts the whole
 * app: the sign-in card and the meadow's controls too, which work without the
 * scene. React catches errors only in a class component.
 */
export class SceneBoundary extends Component<SceneBoundaryProps, SceneBoundaryState> {
  override state: SceneBoundaryState = { failed: false };

  static getDerivedStateFromError(): SceneBoundaryState {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}
