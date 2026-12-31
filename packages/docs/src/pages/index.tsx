import Link from "@docusaurus/Link";
import useBaseUrl from "@docusaurus/useBaseUrl";
import useDocusaurusContext from "@docusaurus/useDocusaurusContext";
import Heading from "@theme/Heading";
import Layout from "@theme/Layout";
import type { ReactNode } from "react";

import { HomepageFeatures } from "../components/HomepageFeatures/HomepageFeatures";
import styles from "./index.module.css";

const Home = (): ReactNode => {
  const { siteConfig } = useDocusaurusContext();
  const logoUrl = useBaseUrl("/img/logo.svg");

  return (
    <Layout
      title="Your agents, at home"
      description="PunkTown turns AI agent activity into a calm, living 3D space you can read at a glance."
    >
      <header className={styles.hero}>
        <div className="container">
          <img className={styles.logo} src={logoUrl} alt="" width={112} height={112} />
          <Heading as="h1" className={styles.title}>
            {siteConfig.title}
          </Heading>
          <p className={styles.tagline}>{siteConfig.tagline}</p>
          <p className={styles.lede}>
            Watch your AI agents move around a room you have made your own, instead of a wall of
            terminals, logs and status panels.
          </p>
          <div className={styles.actions}>
            <Link className="button button--primary button--lg" to="/docs/intro">
              Read the docs
            </Link>
            <Link
              className="button button--secondary button--lg"
              href="https://github.com/dolanmiu/punktown"
            >
              View on GitHub
            </Link>
          </div>
        </div>
      </header>
      <main>
        <HomepageFeatures />
      </main>
    </Layout>
  );
};

export default Home;
