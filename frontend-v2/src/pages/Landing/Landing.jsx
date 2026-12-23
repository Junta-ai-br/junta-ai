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
        <strong id="service-notice-title">Estamos trabalhando para voltar!</strong>
        <p>
          O Junta.ai está temporariamente indisponível. Nossa equipe já está
          trabalhando para restabelecer o acesso à plataforma o mais breve possível.
        </p>
        <p>Pedimos desculpas pelo transtorno e agradecemos a sua compreensão. 💜</p>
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