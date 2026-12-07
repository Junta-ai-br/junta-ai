import { motion, useReducedMotion } from "motion/react";
import "../../../Landing/sections/Hero/Hero.css";
import "../Banner/Banner.css";
import "./History.css";

const milestones = [
  { label: "A Origem", title: "Junta.ai MVP", paragraphs: [
    "O Junta.ai nasceu durante o programa de Desenvolvimento Full Stack da +praTi e Codifica, reunindo pessoas de diferentes trajetórias em torno de um propósito comum: simplificar a organização financeira por meio da tecnologia.",
    "O que começou como um desafio de formação ganhou identidade, propósito e uma primeira versão funcional.",
  ] },
  { label: "Um novo capítulo", title: "Junta.ai", paragraphs: [
    "Com a conclusão do MVP, o Junta.ai segue uma jornada de evolução contínua, dedicada ao aprimoramento do produto, à experiência dos usuários e à construção de soluções cada vez mais próximas das necessidades reais das pessoas.",
    "A formação foi nosso ponto de partida. Nosso propósito é o que nos mantém juntos.",
  ] },
];

export default function History() {
  const reducedMotion = useReducedMotion();
  return <section className="about-history" aria-labelledby="about-history-title">
    <div className="about-history__container">
      <header className="about-history__intro">
        <span className="about-history__eyebrow">Nossa história</span>
        <h2 id="about-history-title">Da ideia à realidade.</h2>
        <p>Uma ideia compartilhada. Um propósito que continua.</p>
      </header>
      <ol className="about-history__timeline">
        {milestones.map(({ label, title, paragraphs }) => <li key={title}>
          <motion.div
            className="sobre-banner__animated-border about-history__animated-border"
            animate={{ rotate: reducedMotion ? 0 : 360 }}
            transition={reducedMotion ? { duration: 0 } : { duration: 12, repeat: Infinity, ease: "linear" }}
            aria-hidden="true"
          />
          <div className="about-history__milestone-content">
            <span className="hero__badge"><span className="hero__badge-dot" aria-hidden="true" />{label}</span>
            <h3>{title}</h3>
            {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </li>)}
      </ol>
    </div>
  </section>;
}
