import { render } from "@testing-library/react";
import { setToken } from "../src/api";
import RouterApp from "../src/router";

export function renderApp(initialEntry: string) {
  setToken(null);
  return render(<RouterApp initialEntries={[initialEntry]} />);
}