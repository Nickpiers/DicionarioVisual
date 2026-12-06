import { expect, test } from "@playwright/test";
import { MODERADOR, usarApiFalsa } from "./api-falsa";

test("uma aba para cada situação das sugestões", async ({ page }) => {
  await usarApiFalsa(page, { logado: true, usuario: MODERADOR });
  await page.goto("/moderacao");

  const pendentes = page.getByRole("tab", { name: /Pendentes/ });
  const gravacao = page.getByRole("tab", { name: /Em gravação/ });
  const aprovados = page.getByRole("tab", { name: /Aprovados/ });
  const rejeitados = page.getByRole("tab", { name: /Rejeitados/ });

  await expect(pendentes).toHaveAttribute("aria-selected", "true");
  await expect(pendentes).toContainText("1");
  await expect(gravacao).toContainText("0");
  await expect(aprovados).toContainText("1");
  await expect(rejeitados).toContainText("0");
  await expect(
    page.getByRole("button", { name: /Escola.*Lugar de estudo/ }),
  ).toContainText("Enviado por Ana Souza");
  await expect(page.getByRole("heading", { name: "ESCOLA" })).toBeVisible();

  await gravacao.click();
  await expect(
    page.getByText("Nenhuma sugestão aguardando a gravação do vídeo."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "ESCOLA" })).toHaveCount(0);

  await aprovados.click();
  await expect(aprovados).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("button", { name: /Flecha.*Objeto lançado pelo arco/ }),
  ).toContainText("Aprovado em");
  // Abre a palavra já no sentido escolhido, só para leitura.
  await expect(page.getByRole("heading", { name: "FLECHA" })).toBeVisible();
  await expect(
    page.getByRole("tab", { name: /Objeto lançado pelo arco/ }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Aprovar e publicar" })).toHaveCount(0);

  await rejeitados.click();
  await expect(page.getByText("Nenhuma sugestão rejeitada.")).toBeVisible();

  await pendentes.click();
  await expect(page.getByRole("heading", { name: "ESCOLA" })).toBeVisible();
});
