import { Box, Text } from "ink";
import { useEffect, useState } from "react";

import type { RunningCrib } from "@punktown/crib";

import type { Checkout } from "../../home/checkout";
import { critterLines } from "./critterLines";

type CheckoutCritterProps = {
  crib: RunningCrib;
  checkout: Checkout;
  runnerId: string;
};

/** How often the needs are replayed, so the bars drain as the meadow's do. */
const redrawMs = 1000;

/** The time now, kept fresh so what is drawn from it moves on by itself. */
const useNow = (): number => {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), redrawMs);

    return () => clearInterval(timer);
  }, []);

  return now;
};

/**
 * The critter that lives in this checkout: who it is, whether this terminal is
 * running it, and its needs, which drain and refill as the meadow's do.
 */
export const CheckoutCritter = ({ crib, checkout, runnerId }: CheckoutCritterProps) => {
  const lines = critterLines(crib, checkout, runnerId, useNow());

  if (lines === null) {
    return <Text dimColor>{checkout.name} is moving in…</Text>;
  }

  return (
    <Box flexDirection="column">
      <Text>
        <Text bold color="green">
          {lines.name}
        </Text>{" "}
        the {lines.species} lives in this checkout.
      </Text>
      <Text dimColor>{checkout.path}</Text>
      <Text>
        {lines.place} · {lines.status}
      </Text>
      <Box flexDirection="column" marginTop={1}>
        {lines.needs.map(({ label, bar, level }) => (
          <Text key={label}>
            {label.padEnd(8)} <Text color="green">{bar}</Text> {level}
          </Text>
        ))}
      </Box>
    </Box>
  );
};
