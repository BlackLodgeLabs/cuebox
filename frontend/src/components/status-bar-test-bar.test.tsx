import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  STATUS_BAR_TEST_STORAGE_KEY,
  StatusBarTestBar,
} from "@/components/status-bar-test-bar";

describe("StatusBarTestBar", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.style.removeProperty("--status-test-offset");
  });

  it("updates the CSS variable and localStorage while the slider moves", () => {
    render(<StatusBarTestBar />);

    const slider = screen.getByRole("slider", { name: "Status bar offset" });
    expect(slider).toHaveValue("0");
    expect(screen.getByTestId("status-test-value")).toHaveTextContent("0px");
    expect(document.documentElement.style.getPropertyValue("--status-test-offset")).toBe("0px");

    fireEvent.change(slider, { target: { value: "23" } });

    expect(slider).toHaveValue("23");
    expect(screen.getByTestId("status-test-value")).toHaveTextContent("23px");
    expect(document.documentElement.style.getPropertyValue("--status-test-offset")).toBe("23px");
    expect(window.localStorage.getItem(STATUS_BAR_TEST_STORAGE_KEY)).toBe("23");
  });

  it("restores the saved offset", () => {
    window.localStorage.setItem(STATUS_BAR_TEST_STORAGE_KEY, "30");
    render(<StatusBarTestBar />);

    expect(screen.getByRole("slider", { name: "Status bar offset" })).toHaveValue("30");
    expect(screen.getByTestId("status-test-value")).toHaveTextContent("30px");
    expect(document.documentElement.style.getPropertyValue("--status-test-offset")).toBe("30px");
  });
});
