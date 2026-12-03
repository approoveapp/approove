import { describe, expect, it } from "vitest";
import { summarizeClientRelease } from "./client-release";

describe("summarizeClientRelease", () => {
  it("separa o que já está liberado, o que pode ser liberado e o que não tem copy", () => {
    const summary = summarizeClientRelease([
      { id: "a", productionStage: "ready_for_client", copyText: "Pronto" },
      { id: "b", productionStage: "internal_review", copyText: "Copy revisada" },
      { id: "c", productionStage: "waiting_design", copyText: "Copy sem arte" },
      { id: "d", productionStage: "draft_copy", copyText: "   " },
      { id: "e", productionStage: null, copyText: null },
    ]);

    expect(summary.releasableIds).toEqual(["b", "c"]);
    expect(summary.withoutCopy).toBe(2);
    expect(summary.hidden).toBe(4);
  });

  it("não tem nada a liberar quando tudo já está com o cliente", () => {
    expect(summarizeClientRelease([{ id: "a", productionStage: "ready_for_client", copyText: "x" }])).toEqual({
      releasableIds: [],
      withoutCopy: 0,
      hidden: 0,
    });
  });
});
