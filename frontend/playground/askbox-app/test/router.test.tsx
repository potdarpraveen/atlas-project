import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { renderApp } from "./renderApp";

afterEach(cleanup);

describe("Day 9 routes with MSW", () => {
  it("lists documents returned by the API", async () => {
    renderApp("/documents");

    expect(await screen.findByRole("heading", { name: "Documents" })).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /VPN Setup/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Password Reset/ })).toBeInTheDocument();
  });

  it("redirects guarded chat to sign-in without a token", async () => {
    renderApp("/chat");

    expect(await screen.findByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("sends the bearer token after signing in", async () => {
    renderApp("/chat");
    fireEvent.click(await screen.findByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("heading", { name: "Protected chat" })).toBeInTheDocument();
    expect(await screen.findByText("Bearer-protected chat is ready.")).toBeInTheDocument();
  });
});