import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSun,
  type LucideIcon,
  Moon,
  Snowflake,
  Sun,
} from "lucide-react";

import type { Sky } from "@punktown/crib/views";

const skyIcons: Readonly<Record<Sky, LucideIcon>> = {
  clear: Sun,
  "partly cloudy": CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: Snowflake,
  storm: CloudLightning,
};

const nightIcons: Partial<Record<Sky, LucideIcon>> = {
  clear: Moon,
  "partly cloudy": CloudMoon,
};

/** The sky's icon at a time of day, since the sun doesn't come out at night. */
export const skyIconAt = (sky: Sky, at?: Date): LucideIcon => {
  const isNight = at !== undefined && (at.getHours() < 7 || at.getHours() >= 19);

  return (isNight && nightIcons[sky]) || skyIcons[sky];
};

/** What the sky is called at the head of a sentence. */
export const skyName = (sky: Sky): string => {
  return sky.charAt(0).toUpperCase() + sky.slice(1);
};
