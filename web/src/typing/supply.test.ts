import { describe, expect, it, vi } from "vitest";
import { Supply } from "./supply";

const turn = () => new Promise((r) => setTimeout(r));

function make(next: () => Promise<string[][]>, current = () => true) {
  const told = { came: vi.fn(), failed: vi.fn(), idle: vi.fn() };
  return { supply: new Supply({ next, current, ...told }), ...told };
}

describe("Supply", () => {
  it("asks once the request before is over, and says when nothing is on its way", async () => {
    const answers: ((words: string[][]) => void)[] = [];
    const next = vi.fn(() => new Promise<string[][]>((r) => answers.push(r)));
    const { supply, came, idle } = make(next);
    supply.ask();
    supply.ask();
    await turn();
    expect(next).toHaveBeenCalledTimes(1);
    answers[0]?.([["one"]]);
    await turn();
    expect(next).toHaveBeenCalledTimes(2);
    expect(idle).not.toHaveBeenCalled();
    answers[1]?.([["two"]]);
    await turn();
    expect(came.mock.calls).toEqual([[[["one"]]], [[["two"]]]]);
    expect(idle).toHaveBeenCalledTimes(1);
    expect(supply.owed).toBe(false);
  });

  it("owes the words that did not come until a later request gets some", async () => {
    const next = vi
      .fn<() => Promise<string[][]>>()
      .mockRejectedValueOnce(new Error("away"))
      .mockResolvedValue([["one"]]);
    const { supply, failed, idle } = make(next);
    supply.ask();
    await turn();
    expect(failed).toHaveBeenCalledTimes(1);
    expect(idle).toHaveBeenCalledTimes(1);
    expect([supply.waiting, supply.owed]).toEqual([false, true]);
    supply.ask();
    await turn();
    expect(supply.owed).toBe(false);
  });

  it("asks for nothing once another round is typed", async () => {
    const next = vi.fn(async () => [["one"]]);
    const { supply, came, idle } = make(next, () => false);
    supply.ask();
    await turn();
    expect(next).not.toHaveBeenCalled();
    expect(came).not.toHaveBeenCalled();
    expect(idle).not.toHaveBeenCalled();
  });
});
