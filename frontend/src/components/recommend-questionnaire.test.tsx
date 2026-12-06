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

    expect(screen.getByText("Pick one to continue")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});
