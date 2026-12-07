import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

import config from "../../../eslint.config.mjs";

const eslint = new ESLint({
  overrideConfig: config,
  overrideConfigFile: true,
});

async function lint(source: string, filePath = "packages/core/src/Example.test.tsx") {
  const [result] = await eslint.lintText(source, { filePath });
  return result.messages;
}

function ruleIds(messages: Awaited<ReturnType<typeof lint>>) {
  return messages.map(({ ruleId }) => ruleId).filter((ruleId) => ruleId !== null);
}

describe("ESLint configuration", () => {
  it("prefers type aliases over interfaces", async () => {
    const messages = await lint(`
      interface Example {
        value: string;
      }

      void ({} as Example);
    `);

    expect(ruleIds(messages)).toContain("@typescript-eslint/consistent-type-definitions");
  });

  it("requires alphabetical third-party imports before internal and relative imports", async () => {
    const messages = await lint(`
      import { vi } from "vitest";
      import { useState } from "react";
      import { WorkspaceShell } from "@cribbit/core";
      import { helper } from "./helper";

      void [vi, useState, WorkspaceShell, helper];
    `);

    expect(ruleIds(messages)).toContain("simple-import-sort/imports");
  });

  it("accepts sorted imports separated into the three configured groups", async () => {
    const messages = await lint(`
      import { useState } from "react";
      import { vi } from "vitest";

      import { WorkspaceShell } from "@cribbit/core";

      import { helper } from "./helper";

      void [vi, useState, WorkspaceShell, helper];
    `);

    expect(ruleIds(messages)).not.toContain("simple-import-sort/imports");
  });

  it("rejects source files longer than 400 lines", async () => {
    const lines = (count: number) =>
      Array.from({ length: count }, (_, index) => `export const value${index} = ${index};`).join(
        "\n",
      );

    expect(ruleIds(await lint(lines(401), "packages/core/src/Example.ts"))).toContain("max-lines");
    expect(ruleIds(await lint(lines(400), "packages/core/src/Example.ts"))).not.toContain(
      "max-lines",
    );
  });

  it("counts blank lines and comments towards the 400-line limit", async () => {
    const padded = [
      "export const value = 1;",
      ...Array.from({ length: 400 }, () => "// note"),
    ].join("\n");

    expect(ruleIds(await lint(padded, "packages/core/src/Example.ts"))).toContain("max-lines");
  });

  it("rejects unhandled asynchronous queries", async () => {
    const messages = await lint(`
      import { screen } from "@testing-library/react";

      async function findSaveButton() {
        screen.findByRole("button", { name: "Save" });
      }

      void findSaveButton;
    `);

    expect(ruleIds(messages)).toContain("testing-library/await-async-queries");
  });

  it("rejects awaiting synchronous queries", async () => {
    const messages = await lint(`
      import { screen } from "@testing-library/react";

      async function findSaveButton() {
        await screen.getByRole("button", { name: "Save" });
      }

      void findSaveButton;
    `);

    expect(ruleIds(messages)).toContain("testing-library/no-await-sync-queries");
  });

  it("warns when tests call Testing Library debugging utilities", async () => {
    const messages = await lint(`
      import { screen } from "@testing-library/react";

      screen.debug();
    `);

    expect(messages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: "testing-library/no-debugging-utils",
          severity: 1,
        }),
      ]),
    );
  });

  it("rejects direct container access and DOM node queries", async () => {
    const messages = await lint(`
      import { render } from "@testing-library/react";

      const { container } = render(<button>Save</button>);
      container.querySelector("button");
    `);

    expect(ruleIds(messages)).toEqual(
      expect.arrayContaining(["testing-library/no-container", "testing-library/no-node-access"]),
    );
  });

  it("prefers screen queries over render-result queries", async () => {
    const messages = await lint(`
      import { render } from "@testing-library/react";

      const { getByRole } = render(<button>Save</button>);
      getByRole("button", { name: "Save" });
    `);

    expect(ruleIds(messages)).toContain("testing-library/prefer-screen-queries");
  });

  it("rejects side effects inside waitFor callbacks", async () => {
    const messages = await lint(`
      import { fireEvent, screen, waitFor } from "@testing-library/react";

      async function clickSaveButton() {
        await waitFor(() => {
          fireEvent.click(screen.getByRole("button", { name: "Save" }));
        });
      }

      void clickSaveButton;
    `);

    expect(ruleIds(messages)).toContain("testing-library/no-wait-for-side-effects");
  });

  it("rejects direct imports from DOM Testing Library", async () => {
    const messages = await lint(`
      import { queryByText } from "@testing-library/dom";

      void queryByText;
    `);

    expect(ruleIds(messages)).toContain("testing-library/no-dom-import");
  });

  it("does not apply Testing Library rules outside test files", async () => {
    const messages = await lint(
      `
        import { screen } from "@testing-library/react";

        screen.debug();
      `,
      "packages/core/src/Example.tsx",
    );

    expect(ruleIds(messages)).not.toEqual(
      expect.arrayContaining([
        "testing-library/no-debugging-utils",
        "testing-library/no-dom-import",
      ]),
    );
  });
});
