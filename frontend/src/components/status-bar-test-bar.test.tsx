import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  STATUS_BAR_TEST_GAP_DEFAULT,
  STATUS_BAR_TEST_STORAGE_KEY,
  StatusBarTestBar,
} from "@/components/status-bar-test-bar";

describe("StatusBarTestBar", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.style.removeProperty("--status-gap");
  });

  it("starts at the shipped 20px gap and writes --status-gap", () => {
    render(<StatusBarTestBar />);

    const slider = screen.getByRole("slider", { name: "Status bar gap" });
    expect(slider).toHaveValue(String(STATUS_BAR_TEST_GAP_DEFAULT));
    expect(screen.getByTestId("status-test-value")).toHaveTextContent("20px");
    expect(document.documentElement.style.getPropertyValue("--status-gap")).toBe("20px");

    fireEvent.change(slider, { target: { value: "23" } });

    expect(slider).toHaveValue("23");
    expect(screen.getByTestId("status-test-value")).toHaveTextContent("23px");
    expect(document.documentElement.style.getPropertyValue("--status-gap")).toBe("23px");
    expect(window.localStorage.getItem(STATUS_BAR_TEST_STORAGE_KEY)).toBe("23");
  });

  it("restores the saved gap", () => {
    window.localStorage.setItem(STATUS_BAR_TEST_STORAGE_KEY, "30");
    render(<StatusBarTestBar />);

    expect(screen.getByRole("slider", { name: "Status bar gap" })).toHaveValue("30");
    expect(screen.getByTestId("status-test-value")).toHaveTextContent("30px");
    expect(document.documentElement.style.getPropertyValue("--status-gap")).toBe("30px");
  });
});
