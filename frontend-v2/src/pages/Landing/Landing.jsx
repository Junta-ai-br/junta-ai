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
        <strong id="service-notice-title">💜 Estamos cuidando de tudo!</strong>
        <p>
          O Junta.ai está passando por algumas instabilidades técnicas, mas nossa
          equipe já está trabalhando para que você possa voltar a usar a plataforma
          normalmente.
        </p>
        <p>Pedimos desculpas pelo transtorno e agradecemos sua paciência e compreensão. 💜</p>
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