import Heading from "@theme/Heading";
import type { ReactNode } from "react";

import styles from "./HomepageFeatures.module.css";

type Feature = {
  title: string;
  description: string;
};

const features: Feature[] = [
  {
    title: "See your agents at a glance",
    description:
      "Agents walk to their desks, pause visibly when blocked and bring results back to you, so you can tell how work is going without jumping between terminals.",
  },
  {
    title: "A calmer pace for the human",
    description:
      "The agents don't have to be slow, but the interface can be. PunkTown leaves room for review and for deciding what matters next.",
  },
  {
    title: "A place that is yours",
    description:
      "Earn or buy furniture, decorate your room and build a space around the way you work. Progress you can see is progress you enjoy.",
  },
];

/**
 * Summarises PunkTown's promise on the landing page, so visitors grasp the idea
 * before they commit to reading the docs.
 */
export const HomepageFeatures = (): ReactNode => {
  return (
    <section className={styles.features}>
      <div className="container">
        <div className="row">
          {features.map(({ title, description }) => (
            <div key={title} className="col col--4">
              <article className={styles.card}>
                <Heading as="h2" className={styles.title}>
                  {title}
                </Heading>
                <p>{description}</p>
              </article>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
