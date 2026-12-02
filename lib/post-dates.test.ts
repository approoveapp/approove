import { describe, expect, it } from "vitest";
import { isPlausiblePostDate, localDateTimeToIso, pickInitialPostDate } from "./post-dates";

describe("isPlausiblePostDate", () => {
  it("recusa datas inválidas e anos fora dos limites", () => {
    expect(isPlausiblePostDate("")).toBe(false);
    expect(isPlausiblePostDate("0001-01-01T00:00:00.000Z")).toBe(false);
    expect(isPlausiblePostDate("0002-12-05T09:00")).toBe(false);
    expect(isPlausiblePostDate("2101-01-01T12:00:00.000Z")).toBe(false);
  });

  it("aceita datas normais", () => {
    expect(isPlausiblePostDate("2026-12-05T12:00:00.000Z")).toBe(true);
    expect(isPlausiblePostDate(new Date("2000-06-01T12:00:00.000Z"))).toBe(true);
  });
});

describe("pickInitialPostDate", () => {
  const now = new Date(2026, 11, 2, 17, 0);

  it("abre na primeira publicação de hoje em diante, ignorando as passadas", () => {
    const picked = pickInitialPostDate(
      ["2026-10-01T12:00:00.000Z", new Date(2026, 11, 9, 10).toISOString(), new Date(2026, 11, 20, 10).toISOString()],
      now
    );
    expect(picked?.getDate()).toBe(9);
    expect(picked?.getMonth()).toBe(11);
  });

  it("considera publicações de hoje mesmo em horário já passado", () => {
    const picked = pickInitialPostDate([new Date(2026, 11, 2, 8).toISOString(), new Date(2026, 11, 15, 8).toISOString()], now);
    expect(picked?.getDate()).toBe(2);
  });

  it("ignora datas sem sentido como o ano 0001", () => {
    const picked = pickInitialPostDate(["0001-01-01T00:00:00.000Z", new Date(2027, 0, 5, 10).toISOString()], now);
    expect(picked?.getFullYear()).toBe(2027);
  });

  it("usa a mais recente quando todas já passaram", () => {
    const picked = pickInitialPostDate([new Date(2026, 8, 1, 10).toISOString(), new Date(2026, 10, 20, 10).toISOString()], now);
    expect(picked?.getMonth()).toBe(10);
  });

  it("retorna null sem datas válidas", () => {
    expect(pickInitialPostDate([], now)).toBeNull();
    expect(pickInitialPostDate(["0001-01-01T00:00:00.000Z", "invalid"], now)).toBeNull();
  });
});

describe("localDateTimeToIso", () => {
  it("converte a hora local do navegador para ISO", () => {
    expect(localDateTimeToIso("2026-12-05T10:00")).toBe(new Date(2026, 11, 5, 10, 0).toISOString());
  });

  it("recusa valores incompletos ou com ano parcial", () => {
    expect(localDateTimeToIso("")).toBeNull();
    expect(localDateTimeToIso("2026-12-05")).toBeNull();
    expect(localDateTimeToIso("0002-12-05T10:00")).toBeNull();
  });
});
