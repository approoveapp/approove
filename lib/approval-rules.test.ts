import { describe, expect, it } from "vitest";
import { approvalBlocker, hasArtForApproval, hasCopyForApproval, isReadyForApproval } from "./approval-rules";

describe("hasCopyForApproval", () => {
  it("exige copy com conteúdo", () => {
    expect(hasCopyForApproval("Legenda do post")).toBe(true);
    expect(hasCopyForApproval("")).toBe(false);
    expect(hasCopyForApproval("   \n ")).toBe(false);
    expect(hasCopyForApproval(null)).toBe(false);
    expect(hasCopyForApproval(undefined)).toBe(false);
  });
});

describe("hasArtForApproval", () => {
  it("sem peças não tem arte", () => {
    expect(hasArtForApproval([])).toBe(false);
    expect(hasArtForApproval(null)).toBe(false);
    expect(hasArtForApproval(undefined)).toBe(false);
  });

  it("peça sem versões ou com versão vazia não conta", () => {
    expect(hasArtForApproval([{ versions: [] }])).toBe(false);
    expect(hasArtForApproval([{ versions: [{ url: "", slides: [] }] }])).toBe(false);
    expect(hasArtForApproval([{ versions: [{ url: "", slides: [{ url: " " }] }] }])).toBe(false);
  });

  it("aceita imagem única ou carrossel com mídia", () => {
    expect(hasArtForApproval([{ versions: [{ url: "https://cdn.example/a.jpg", slides: [] }] }])).toBe(true);
    expect(hasArtForApproval([{ versions: [{ url: "", slides: [{ url: "https://cdn.example/1.jpg" }] }] }])).toBe(true);
  });

  it("olha a versão atual da peça", () => {
    expect(
      hasArtForApproval([{ versions: [{ url: "https://cdn.example/v1.jpg" }, { url: "" }] }])
    ).toBe(false);
  });

  it("basta uma peça com arte", () => {
    expect(
      hasArtForApproval([{ versions: [] }, { versions: [{ url: "https://cdn.example/b.jpg" }] }])
    ).toBe(true);
  });
});

describe("approvalBlocker", () => {
  const art = [{ versions: [{ url: "https://cdn.example/a.jpg" }] }];

  it("copy vem antes de arte", () => {
    expect(approvalBlocker({ copyText: "", attachments: [] })).toBe("copy");
    expect(approvalBlocker({ copyText: "", attachments: art })).toBe("copy");
  });

  it("com copy e sem arte, falta arte", () => {
    expect(approvalBlocker({ copyText: "Legenda", attachments: [] })).toBe("art");
  });

  it("com copy e arte, está pronta", () => {
    expect(approvalBlocker({ copyText: "Legenda", attachments: art })).toBeNull();
    expect(isReadyForApproval({ copyText: "Legenda", attachments: art })).toBe(true);
    expect(isReadyForApproval({ copyText: "Legenda", attachments: [] })).toBe(false);
  });
});
