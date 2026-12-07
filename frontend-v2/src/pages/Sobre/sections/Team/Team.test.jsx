import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import chileFlag from "../../../../assets/flags/chile.svg";
import Team from "./Team";
import teamMembers from "./teamMembers";

afterEach(cleanup);
const names = ["Danieli Dutra", "Daniel Ferreira", "Thais Rodrigues", "Simone Frez", "Jordan Fischer", "Larissa Gama"];
describe("About team", () => {
  it("shows exactly six equally featured current humans in the required order with unchanged identities", () => {
    const { container } = render(<Team />);
    const cards = [...container.querySelectorAll(".team__members article")];
    expect(cards).toHaveLength(6);
    expect(cards.map(card => within(card).getByRole("heading").textContent)).toEqual(names);
    cards.forEach((card, index) => {
      const member = teamMembers.find(member => member.name === names[index]);
      expect(card).toHaveClass("team-card--featured");
      expect(within(card).getByRole("img")).toHaveAttribute("src", member.avatar);
      expect(within(card).getByText(member.role)).toBeInTheDocument();
      for (const [label, key] of [["GitHub", "github"], ["LinkedIn", "linkedin"]]) {
        expect(within(card).getByRole("link", {name: `${label} de ${member.name}`})).toHaveAttribute("href", member[key]);
      }
    });
  });
  it("recognizes five alphabetized MVP contributors with compact avatars, without cards or GitHub links", () => {
    const { container } = render(<Team />);
    const group = container.querySelector(".team__contributors");
    const items = [...group.querySelectorAll("li")];
    expect(items.map(item => item.querySelector(".team__contributor-name span").textContent.trim())).toEqual(["Artur Alejandro", "Caio Firmino", "Maria Eduarda", "Renan Estrela", "Robert Melo"]);
    expect(group.querySelector("article, .team-card__avatar, a[href*='github.com']")).toBeNull();
    expect(within(group).getAllByRole("link")).toHaveLength(4);
    expect(within(group).getByRole("link", {name: "LinkedIn de Artur Alejandro"})).toHaveAttribute("href", "https://www.linkedin.com/in/artur-alejandro-400850408");
    expect(within(group).queryByRole("link", {name: "LinkedIn de Renan Estrela"})).not.toBeInTheDocument();
    for (const item of items) {
      const member = teamMembers.find(member => item.textContent.includes(member.name));
      expect(within(item).getByText(member.role)).toBeInTheDocument();
      expect(within(item).getByRole("img", { name: `Avatar de ${member.name}` })).toHaveAttribute("src", member.avatar);
      expect(within(item).getByRole("img", { name: `Avatar de ${member.name}` })).toHaveAttribute("width", "48");
      if (member.linkedin !== "#") expect(within(item).getByRole("link")).toHaveAttribute("href", member.linkedin);
      else expect(within(item).queryByRole("link")).not.toBeInTheDocument();
    }
    expect(within(group).getByRole("img", {name: "Bandeira do Chile"})).toHaveAttribute("src", chileFlag);
    expect(container.querySelector('a[href="#"], a:not([href])')).toBeNull();
  });
  it("keeps Ju's data while excluding her from both displayed groups", () => {
    render(<Team />);
    expect(screen.queryByRole("heading", {name:"Ju", exact:true})).not.toBeInTheDocument();
    expect(teamMembers.find(member => member.name === "Ju")).toMatchObject({virtual:true, role:"Assistente virtual do Junta.ai"});
    expect(teamMembers).toHaveLength(12);
  });
});
