import { useLayoutEffect } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import ScrollToTop from "./ScrollToTop";

afterEach(() => vi.restoreAllMocks());

it("volta ao topo sem animação antes da pintura da nova rota", () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const onLayout = vi.fn();

  function Page() {
    const { pathname } = useLocation();
    useLayoutEffect(() => {
      onLayout(pathname);
    }, [pathname]);
    return <Link to="/relatorios">Relatórios</Link>;
  }

  render(
    <MemoryRouter initialEntries={["/planejador"]}>
      <ScrollToTop />
      <Page />
    </MemoryRouter>
  );

  scroll.mockClear();
  onLayout.mockClear();
  fireEvent.click(screen.getByText("Relatórios"));

  expect(onLayout).toHaveBeenCalledWith("/relatorios");
  expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
  expect(scroll).toHaveBeenCalledBefore(onLayout);
});

it("preserva a rolagem suave até a âncora sem voltar ao topo", async () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  render(
    <MemoryRouter initialEntries={["/planejador#resultado"]}>
      <ScrollToTop />
      <div id="resultado">Resultado</div>
    </MemoryRouter>
  );

  const target = screen.getByText("Resultado");
  target.scrollIntoView = vi.fn();
  await new Promise(requestAnimationFrame);

  expect(scroll).not.toHaveBeenCalled();
  expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
});
