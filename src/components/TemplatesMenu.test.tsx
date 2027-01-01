import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TemplatesMenu } from "./TemplatesMenu";
import { saveTemplates, type Template } from "@/lib/storage";
import { WATCHLIST_EMPTY_TOAST } from "@/lib/copy";
import { toast } from "sonner";

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

function template(name: string): Template {
  return {
    id: name,
    name,
    createdAt: 1,
    stocks: [{
      id: "saved-stock",
      ticker: "BBCA",
      shares: 100,
      price: 9000,
      manualShares: true,
      manualPrice: true,
      error: null,
    }],
  };
}

function openMenu() {
  fireEvent.keyDown(screen.getByRole("button", { name: "Watchlist templates" }), {
    key: "Enter",
  });
}

describe("TemplatesMenu saved lists", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("loads a saved list with an empty basket", async () => {
    saveTemplates([template("Saved banking")]);
    const onLoadTemplate = vi.fn();
    render(<TemplatesMenu currentStocks={[]} onLoadTemplate={onLoadTemplate} />);
    openMenu();
    fireEvent.click(await screen.findByRole("button", { name: "Saved banking 1 stocks" }));
    expect(onLoadTemplate).toHaveBeenCalledWith([
      expect.objectContaining({ ticker: "BBCA", price: 9000 }),
    ]);
  });

  it("reads lists added to storage after mounting on each opening", async () => {
    render(<TemplatesMenu currentStocks={[]} onLoadTemplate={vi.fn()} />);
    openMenu();
    fireEvent.keyDown(await screen.findByRole("menu"), { key: "Escape" });
    saveTemplates([template("New backup")]);
    openMenu();
    expect(await screen.findByRole("button", { name: "New backup 1 stocks" })).toBeTruthy();
  });

  it("refreshes an open menu after the import trigger changes", async () => {
    saveTemplates([template("Old list")]);
    const onLoadTemplate = vi.fn();
    const { rerender } = render(
      <TemplatesMenu currentStocks={[]} onLoadTemplate={onLoadTemplate} templatesRefreshTrigger={0} />,
    );
    openMenu();
    await screen.findByRole("button", { name: "Old list 1 stocks" });
    saveTemplates([template("Imported list")]);
    rerender(
      <TemplatesMenu currentStocks={[]} onLoadTemplate={onLoadTemplate} templatesRefreshTrigger={1} />,
    );
    expect(await screen.findByRole("button", { name: "Imported list 1 stocks" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Old list 1 stocks" })).toBeNull();
  });

  it("still rejects saving an empty basket", async () => {
    render(<TemplatesMenu currentStocks={[]} onLoadTemplate={vi.fn()} />);
    openMenu();
    fireEvent.click(await screen.findByRole("menuitem", { name: /Save this watchlist/ }));
    expect(toast.error).toHaveBeenCalledWith(WATCHLIST_EMPTY_TOAST);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});