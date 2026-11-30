#!/usr/bin/env node
import { Text, render } from "ink";
import { createElement } from "react";

const task = process.argv.slice(2).join(" ");

render(
  createElement(
    Text,
    { color: "cyan" },
    task ? `Cribbit CLI scaffold -- ${task}` : "Cribbit CLI scaffold",
  ),
);
