import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

import config from "../../../eslint.config.mjs";

const eslint = new ESLint({
  overrideConfig: config,
  overrideConfigFile: true,
});

const lint = async (source: string, filePath = "packages/core/src/Example.test.tsx") => {
  const [result] = await eslint.lintText(source, { filePath });
  return result.messages;
};

const ruleIds = (messages: Awaited<ReturnType<typeof lint>>) => {
  return messages.map(({ ruleId }) => ruleId).filter((ruleId) => ruleId !== null);
};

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
      import { statusLabelOf } from "@punktown/core/domain";
      import { helper } from "./helper";

      void [vi, useState, statusLabelOf, helper];
    `);

    expect(ruleIds(messages)).toContain("simple-import-sort/imports");
  });

  it("accepts sorted imports separated into the three configured groups", async () => {
    const messages = await lint(`
      import { useState } from "react";
      import { vi } from "vitest";

      import { statusLabelOf } from "@punktown/core/domain";

      import { helper } from "./helper";

      void [vi, useState, statusLabelOf, helper];
    `);

    expect(ruleIds(messages)).not.toContain("simple-import-sort/imports");
  });

  it("rejects functions written with the function keyword, exported, default or not", async () => {
    const messages = await lint(
      `
        export function exported() {}
        export default function named() {}
        function inner() {}
        const assigned = function () {};
        [1].map(function (value) {
          return value;
        });

        void [inner, assigned];
      `,
      "packages/core/src/Example.ts",
    );

    expect(ruleIds(messages).filter((ruleId) => ruleId === "no-restricted-syntax")).toHaveLength(5);
  });

  it("accepts arrow functions, method shorthand and generators", async () => {
    const messages = await lint(
      `
        export const myFunc = (value: number) => value * 2;
        export const tidy = async () => {};
        const shelf = {
          count() {
            return 1;
          },
          get size() {
            return 2;
          },
        };
        class Pantry {
          stock() {
            return 3;
          }
        }
        function* ids() {
          yield 1;
        }

        void [shelf, Pantry, ids];
      `,
      "packages/core/src/Example.ts",
    );

    expect(ruleIds(messages)).not.toContain("no-restricted-syntax");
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

      const findSaveButton = async () => {
        screen.findByRole("button", { name: "Save" });
      };

      void findSaveButton;
    `);

    expect(ruleIds(messages)).toContain("testing-library/await-async-queries");
  });

  it("rejects awaiting synchronous queries", async () => {
    const messages = await lint(`
      import { screen } from "@testing-library/react";

      const findSaveButton = async () => {
        await screen.getByRole("button", { name: "Save" });
      };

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

      const clickSaveButton = async () => {
        await waitFor(() => {
          fireEvent.click(screen.getByRole("button", { name: "Save" }));
        });
      };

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
