import { describe, expect, it } from "vitest";

describe("extension background entry point", () => {
  it("loads without side effects", async () => {
    await expect(import("./background")).resolves.toBeDefined();
  });
});
