import { expect, test } from "@playwright/test";
import { ADMINISTRADOR, MODERADOR, usarApiFalsa } from "./api-falsa";

test("uma aba para cada situação das sugestões", async ({ page }) => {
  await usarApiFalsa(page, { logado: true, usuario: MODERADOR });
  await page.goto("/moderacao");

  const pendentes = page.getByRole("tab", { name: /Em análise/ });
  const gravacao = page.getByRole("tab", { name: /Em gravação/ });
  const aprovados = page.getByRole("tab", { name: /Publicadas/ });
  const rejeitados = page.getByRole("tab", { name: /Rejeitados/ });

  await expect(pendentes).toHaveAttribute("aria-selected", "true");
  await expect(pendentes).toContainText("1");
  await expect(gravacao).toContainText("0");
  await expect(aprovados).toContainText("2");
  await expect(rejeitados).toContainText("0");
  await expect(
    page.getByRole("button", { name: /Escola.*Lugar de estudo/ }),
  ).toContainText("Enviado por Ana Souza");
  await expect(page.getByRole("heading", { name: /^ESCOLA - / })).toBeVisible();

  await gravacao.click();
  await expect(
    page.getByText("Nenhuma sugestão aguardando a gravação do vídeo."),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: /^ESCOLA - / })).toHaveCount(0);

  await aprovados.click();
  await expect(aprovados).toHaveAttribute("aria-selected", "true");
  await expect(
    page.getByRole("button", { name: /Flecha.*Objeto lançado pelo arco/ }),
  ).toContainText("Publicada em");
  // Sentido da base inicial também aparece, para poder ser editado.
  await expect(
    page.getByRole("button", { name: /Banco.*Instituição financeira/ }),
  ).toContainText("Sem pedido de cadastro • Fonte: INES");
  // Abre a palavra já no sentido escolhido, só para leitura.
  await expect(page.getByRole("heading", { name: "FLECHA - Objeto lançado pelo arco" })).toBeVisible();
  await expect(page.getByLabel("Nome do sentido *")).toHaveValue("Objeto lançado pelo arco");
  // A lista de sentidos da palavra fica só na lista lateral, não no painel.
  await expect(page.getByRole("tablist", { name: "Sentidos da palavra" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Aprovar e publicar" })).toHaveCount(0);

  await rejeitados.click();
  await expect(page.getByText("Nenhuma sugestão rejeitada.")).toBeVisible();

  await pendentes.click();
  await expect(page.getByRole("heading", { name: /^ESCOLA - / })).toBeVisible();
});

test("edita um sentido já publicado", async ({ page }) => {
  const api = await usarApiFalsa(page, { logado: true, usuario: MODERADOR });
  await page.goto("/moderacao");
  await page.getByRole("tab", { name: /Publicadas/ }).click();
  await expect(page.getByRole("heading", { name: /^FLECHA - / })).toBeVisible();

  const definicao = page.getByLabel("Definição em português *");
  await expect(definicao).toBeDisabled();

  await page.getByRole("button", { name: "Editar sentido" }).click();
  await expect(definicao).toBeEnabled();
  await definicao.fill("Haste fina com ponta, lançada com um arco.");

  // Cancelar desfaz e volta a bloquear.
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(definicao).toHaveValue("Haste com ponta, lançada por um arco.");
  await expect(definicao).toBeDisabled();

  await page.getByRole("button", { name: "Editar sentido" }).click();
  await definicao.fill("Haste fina com ponta, lançada com um arco.");
  await page.getByRole("button", { name: "Salvar alterações" }).click();

  await expect(page.getByText(/já aparece atualizado no site/)).toBeVisible();
  await expect(definicao).toBeDisabled();
  expect(api.edicoes).toEqual([
    expect.objectContaining({
      version: 4,
      title: "Objeto lançado pelo arco",
      explanation: "Haste fina com ponta, lançada com um arco.",
      youtubeVideo: "AbCdEfGhIjK",
    }),
  ]);
});

test("busca entre os sentidos publicados", async ({ page }) => {
  await usarApiFalsa(page, { logado: true, usuario: MODERADOR });
  await page.goto("/moderacao");
  await page.getByRole("tab", { name: /Publicadas/ }).click();

  const busca = page.getByRole("searchbox", { name: "Buscar sentido publicado" });
  const flecha = page.getByRole("button", { name: /Flecha.*Objeto lançado pelo arco/ });
  const banco = page.getByRole("button", { name: /Banco.*Instituição financeira/ });
  await expect(flecha).toBeVisible();
  await expect(banco).toBeVisible();

  await busca.fill("banco");
  await expect(flecha).toHaveCount(0);
  await expect(banco).toBeVisible();

  await busca.fill("financeira");
  await expect(banco).toBeVisible();

  await busca.fill("xyz");
  await expect(page.getByText("Nenhum sentido encontrado para “xyz”.")).toBeVisible();

  await busca.fill("");
  await expect(flecha).toBeVisible();

  // A busca só existe na aba Publicadas.
  await page.getByRole("tab", { name: /Em análise/ }).click();
  await expect(busca).toHaveCount(0);
});

test("só a conta Master vê e abre a gestão de usuários", async ({ page }) => {
  await usarApiFalsa(page, { logado: true, usuario: ADMINISTRADOR });
  await page.goto("/moderacao");
  await expect(page.getByRole("tab", { name: /Em análise/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Gestão de usuários" })).toHaveCount(0);

  await page.getByRole("button", { name: "Conta de Carla Dias" }).click();
  await expect(page.getByRole("menuitem", { name: "Moderação" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Gestão de usuários" })).toHaveCount(0);

  await page.goto("/moderacao/usuarios");
  await expect(
    page.getByRole("heading", { name: "Sua conta não tem acesso a esta área." }),
  ).toBeVisible();
  await expect(page.getByText(/feita só pela conta Master/)).toBeVisible();
});

test("a conta Master vê a gestão de usuários", async ({ page }) => {
  await usarApiFalsa(page, { logado: true, usuario: MODERADOR });
  await page.goto("/moderacao");
  await page.getByRole("link", { name: "Gestão de usuários" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Gestão de usuários" })).toBeVisible();
});

test("a conta Master exclui um sentido da base", async ({ page }) => {
  const api = await usarApiFalsa(page, { logado: true, usuario: MODERADOR });
  await page.goto("/moderacao");
  await expect(page.getByRole("heading", { name: /^ESCOLA - / })).toBeVisible();

  let mensagem = "";
  page.once("dialog", (dialogo) => {
    mensagem = dialogo.message();
    void dialogo.accept();
  });
  await page.getByRole("button", { name: "Excluir sentido" }).click();

  await expect(page.getByText(/excluídos da base/)).toBeVisible();
  expect(mensagem).toContain("não pode ser desfeita");
  expect(api.exclusoes).toEqual(["escola/escola-1?version=3"]);
  await expect(page.getByRole("button", { name: /Escola.*Lugar de estudo/ })).toHaveCount(0);
});

test("administrador comum não vê o botão de excluir", async ({ page }) => {
  await usarApiFalsa(page, { logado: true, usuario: ADMINISTRADOR });
  await page.goto("/moderacao");
  await expect(page.getByRole("heading", { name: /^ESCOLA - / })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rejeitar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Excluir sentido" })).toHaveCount(0);
});
