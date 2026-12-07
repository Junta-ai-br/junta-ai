import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Footer from "./Footer";
vi.mock("@/contexts/useTheme", () => ({useTheme: () => ({theme:"dark"})}));
afterEach(cleanup);
it("exposes exactly the three institutional social destinations with accessible names and safe external links", () => {
  const {container}=render(<Footer />);
  expect(container.querySelectorAll(".footer__socials a")).toHaveLength(3);
  for (const [name,href] of [["GitHub","https://github.com/Junta-ai-br/junta-ai"],["LinkedIn do Junta.ai","https://www.linkedin.com/company/junta-ai/"],["E-mail","mailto:contato@junta-ai.com"]]) {
    const link=screen.getByRole("link",{name,exact:true});
    expect(link).toHaveAttribute("href",href);
    expect(link).toHaveAttribute("rel",expect.stringContaining("noreferrer"));
  }
});
