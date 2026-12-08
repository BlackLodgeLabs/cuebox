import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  QUESTION_STEPS,
  RecommendQuestionnaire,
} from "@/components/recommend-questionnaire";
import { DEFAULT_QUESTIONNAIRE } from "@/lib/questionnaire-vocabulary";
import type { Questionnaire } from "@/types/api";

const runtimeIndex = QUESTION_STEPS.findIndex((step) => step.id === "runtime");

function renderRuntime(questionnaire: Questionnaire) {
  render(
    <RecommendQuestionnaire
      stepIndex={runtimeIndex}
      questionnaire={questionnaire}
      notes=""
      stepError={null}
      submitError={null}
      submitting={false}
      onToggle={() => undefined}
      onSelect={() => undefined}
      onNotes={() => undefined}
      onClose={() => undefined}
      onBack={() => undefined}
      onSkip={() => undefined}
      onNext={() => undefined}
      onRetry={() => undefined}
    />,
  );
}

describe("RecommendQuestionnaire defaults", () => {
  afterEach(() => {
    cleanup();
  });

  it("hides the hint and enables Next when a default is already selected", () => {
    renderRuntime({ ...DEFAULT_QUESTIONNAIRE });

    expect(screen.getByRole("button", { name: /≤ 120 minutes/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByText("Pick one to continue")).not.toBeInTheDocument();
    const next = screen.getByRole("button", { name: "Next" });
    expect(next).toBeEnabled();
    expect(next.className).toContain("border-cb-teal");
    expect(next.className).toContain("text-cb-teal");
    expect(screen.getByRole("button", { name: "Skip" }).className).toContain("text-cb-teal");
    expect(screen.getByRole("button", { name: /≤ 120 minutes/ }).className).toContain("border-cb-teal");
  });

  it("asks for a choice and disables Next when nothing is selected", () => {
    renderRuntime({
      ...DEFAULT_QUESTIONNAIRE,
      runtime: "" as Questionnaire["runtime"],
    });

    const hint = screen.getByText("Pick one to continue");
    expect(hint).toBeInTheDocument();
    expect(hint.className).toContain("text-cb-danger");
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("hides the genre list scrollbar without removing the scroll region", () => {
    render(
      <RecommendQuestionnaire
        stepIndex={0}
        questionnaire={{ ...DEFAULT_QUESTIONNAIRE, genres: [] }}
        notes=""
        stepError="Select at least one genre or No Preference."
        submitError={null}
        submitting={false}
        onToggle={() => undefined}
        onSelect={() => undefined}
        onNotes={() => undefined}
        onClose={() => undefined}
        onBack={() => undefined}
        onSkip={() => undefined}
        onNext={() => undefined}
        onRetry={() => undefined}
      />,
    );

    const scroller = screen.getByTestId("questionnaire-scroll");
    expect(scroller.className).toContain("overflow-y-auto");
    expect(scroller.className).toContain("cb-scroll-y");
    expect(screen.getByRole("button", { name: "No Preference" })).toBeInTheDocument();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Select at least one genre");
    expect(alert.className).toContain("text-cb-danger");
  });
});
