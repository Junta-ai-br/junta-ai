import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Sobre from "./Sobre";
vi.mock("./SobreMotion/SobreMotion", () => ({ OrbitGroup: ({children}) => <div>{children}</div>, OrbitAvatar: ({children}) => <div>{children}</div> }));
afterEach(cleanup);
describe("Institutional About page", () => {
  it("keeps the prescribed section order, pillars, navigation and final CTA", () => {
    const {container} = render(<MemoryRouter><Sobre /></MemoryRouter>);
    expect(screen.getByRole("heading", {level:1})).toHaveTextContent("Tecnologia que aproxima.Inteligência que simplifica.");
    expect([...container.querySelectorAll("section")].map(s=>s.className)).toEqual(["sobre-hero", "collab", "about-history", "team", "sobre-banner"]);
    for (const name of ["Ideia", "Design", "Desenvolvimento", "Segurança", "Inteligência", "Colaboração", "Junta.ai MVP", "Junta.ai"]) expect(screen.getByRole("heading", {name, exact:true})).toBeInTheDocument();
    expect(screen.getByText("A Origem")).toBeInTheDocument();
    expect(container.querySelector(".about-history__timeline")).not.toHaveTextContent("2026");
    expect(screen.getByText("Um novo capítulo")).toBeInTheDocument();
    expect(screen.getByRole("link", {name:"Voltar para a página inicial"})).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", {name:"Conheça o Junta.ai"})).toHaveAttribute("href", "/planos");
    expect(screen.getByRole("heading", {name:"Construído com propósito, pensado para transformar."})).toBeInTheDocument();
  });
});
