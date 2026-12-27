import { describe, it, expect } from "vitest";
import fa from "@/i18n/locales/fa.json";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "@/i18n/i18n";
import { SimpleTooltip } from "./tooltip";

describe("SimpleTooltip", () => {
  it("opens on keyboard focus and dismisses on Escape without losing focus", async () => {
    const user = userEvent.setup();
    render(<SimpleTooltip content="Help text" />);
    const trigger = screen.getByLabelText("More information");

    await user.tab();
    expect(trigger).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toBeInTheDocument();
    expect(trigger).toHaveAccessibleDescription(/Help text/);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("labels the help icon in Persian", async () => {
    i18n.addResourceBundle("fa", "translation", fa);
    await i18n.changeLanguage("fa");
    try {
      render(<SimpleTooltip content="Help text" />);
      expect(screen.getByLabelText("اطلاعات بیشتر")).toBeInTheDocument();
    } finally {
      await i18n.changeLanguage("en");
    }
  });

  it("should render", () => {
    render(<SimpleTooltip content="Help text" />);
    expect(screen.getByLabelText("More information")).toBeInTheDocument();
  });

  it("should render children instead of the default icon when provided", () => {
    render(
      <SimpleTooltip content="Help text">
        <button>Info</button>
      </SimpleTooltip>,
    );
    expect(screen.getByRole("button", { name: /info/i })).toBeInTheDocument();
    expect(screen.queryByLabelText("More information")).not.toBeInTheDocument();
  });

  it("should show tooltip content on mouse enter", async () => {
    const user = userEvent.setup();
    render(<SimpleTooltip content="Help text" />);

    await user.hover(screen.getByLabelText("More information"));

    expect(screen.getByText("Help text")).toBeInTheDocument();
  });

  it("should hide tooltip content on mouse leave", async () => {
    const user = userEvent.setup();
    render(<SimpleTooltip content="Help text" />);

    await user.hover(screen.getByLabelText("More information"));
    expect(screen.getByText("Help text")).toBeInTheDocument();

    await user.unhover(screen.getByLabelText("More information"));
    expect(screen.queryByText("Help text")).not.toBeInTheDocument();
  });

  it("should not show tooltip content before hovering", () => {
    render(<SimpleTooltip content="Help text" />);
    expect(screen.queryByText("Help text")).not.toBeInTheDocument();
  });

  it("should keep rendering children when there is no content to show", async () => {
    const user = userEvent.setup();
    render(
      <SimpleTooltip content={undefined}>
        <button>Pick a rubric</button>
      </SimpleTooltip>,
    );

    const trigger = screen.getByRole("button", { name: /pick a rubric/i });
    await user.hover(trigger);

    expect(trigger).toBeInTheDocument();
    expect(document.querySelector('[data-slot="tooltip-content"]')).toBeNull();
  });

  it("should place the tooltip on the requested side", async () => {
    const user = userEvent.setup();
    render(<SimpleTooltip content="Help text" side="right" />);

    await user.hover(screen.getByLabelText("More information"));

    expect(await screen.findByText("Help text")).toHaveAttribute("data-side", "right");
  });
});
