import Hero from './sections/Hero';
import Problem from './sections/Problem';
import Solution from './sections/Solution';
import Features from './sections/Features';
import Showcase from './sections/Showcase';
import FAQ from './sections/FAQ';
import CTA from './sections/CTA';

import './Landing.css';

export default function Landing() {
  return (
    <>
      <aside className="service-notice" aria-labelledby="service-notice-title">
        <strong id="service-notice-title">Estamos cuidando da sua experiência. 💜</strong>
        <p>
          Nosso assistente está passando por melhorias e pode apresentar algumas instabilidades temporárias.
          Pedimos desculpas pelo inconveniente e agradecemos sua paciência enquanto trabalhamos para estar cada vez mais junto de você.
        </p>
      </aside>
      <Hero />
      <Problem />
      <Solution />
      <Features />
      <Showcase />
      <FAQ />
      <CTA />
    </>
  );
}