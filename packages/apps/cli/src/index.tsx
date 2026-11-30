#!/usr/bin/env node
import { render, Text } from "ink";
import { createElement } from "react";

const task = process.argv.slice(2).join(" ");

render(
  createElement(
    Text,
    { color: "cyan" },
    task
      ? `Cribbit CLI scaffold -- ${task}`
      : "Cribbit CLI scaffold"
  )
);
