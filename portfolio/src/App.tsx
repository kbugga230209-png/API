import { About } from "./components/About";
import { Activity } from "./components/Activity";
import { Arsenal } from "./components/Arsenal";
import { Exploring } from "./components/Exploring";
import { Footer } from "./components/Footer";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Journey } from "./components/Journey";
import { Milestones } from "./components/Milestones";
import { Projects } from "./components/Projects";
import { useReveal } from "./hooks/useReveal";

export function App() {
  useReveal();
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <About />
        <Arsenal />
        <Projects />
        <Milestones />
        <Journey />
        <Activity />
        <Exploring />
      </main>
      <Footer />
    </>
  );
}
