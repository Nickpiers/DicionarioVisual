import { expect, test } from "@playwright/test";
import { USUARIO, usarApiFalsa } from "./api-falsa";

test("envia uma nova palavra com pedido de gravação", async ({ page }) => {
  const api = await usarApiFalsa(page, { logado: true });
  await page.goto("/contribuir");

  await page.getByLabel("Termo ou palavra *").fill("Escola");
  await page.getByLabel("Classe gramatical (opcional)").selectOption("substantivo");
  await page.getByLabel("Nome do sentido *").fill("Lugar de estudo");
  await page.getByLabel("Definição em português *").fill("Lugar onde as pessoas aprendem.");
  await page.getByLabel(/Confirmo que as informações são verdadeiras/).check();
  await page.getByRole("button", { name: "Enviar para aprovação" }).click();

  await expect(page).toHaveURL(/\/contribuir\/enviado/);
  await expect(
    page.getByRole("heading", { name: "Sua contribuição foi enviada com sucesso!" }),
  ).toBeVisible();

  expect(api.contribuicoes).toEqual([
    {
      term: "Escola",
      title: "Lugar de estudo",
      explanation: "Lugar onde as pessoas aprendem.",
      example: null,
      grammaticalClass: "substantivo",
      mode: "RECORDING_REQUEST",
    },
  ]);
});

test("envia sem classe gramatical, que é opcional", async ({ page }) => {
  const api = await usarApiFalsa(page, { logado: true });
  await page.goto("/contribuir");

  await page.getByLabel("Termo ou palavra *").fill("Escola");
  await page.getByLabel("Nome do sentido *").fill("Lugar de estudo");
  await page.getByLabel("Definição em português *").fill("Lugar onde as pessoas aprendem.");
  await page.getByLabel(/Confirmo que as informações são verdadeiras/).check();
  await page.getByRole("button", { name: "Enviar para aprovação" }).click();

  await expect(page).toHaveURL(/\/contribuir\/enviado/);
  expect(api.contribuicoes[0]).toMatchObject({ grammaticalClass: null });
});

test("envia com link de vídeo do YouTube", async ({ page }) => {
  const api = await usarApiFalsa(page, { logado: true });
  await page.goto("/contribuir");

  await page.getByLabel("Termo ou palavra *").fill("Escola");
  await page.getByLabel("Nome do sentido *").fill("Lugar de estudo");
  await page.getByLabel("Definição em português *").fill("Lugar onde as pessoas aprendem.");
  await page.getByRole("radio", { name: /Link do YouTube/ }).check();
  await page.getByLabel("Link do vídeo no YouTube *").fill("youtube.com/watch?v=dQw4w9WgXcQ");
  await expect(page.getByTitle("Sinal em Libras: prévia do link")).toBeAttached();
  await page.getByLabel(/Autorizo o uso da minha imagem/).check();
  await page.getByLabel(/Confirmo que as informações são verdadeiras/).check();
  await page.getByRole("button", { name: "Enviar para aprovação" }).click();

  await expect(page).toHaveURL(/\/contribuir\/enviado/);
  expect(api.contribuicoes[0]).toMatchObject({
    mode: "YOUTUBE_LINK",
    youtubeVideo: "youtube.com/watch?v=dQw4w9WgXcQ",
    consentAccepted: true,
  });
});

test("e-mail não verificado não consegue enviar", async ({ page }) => {
  await usarApiFalsa(page, {
    logado: true,
    usuario: { ...USUARIO, emailVerified: false },
  });
  await page.goto("/contribuir");

  await expect(page.getByRole("button", { name: "Enviar para aprovação" })).toBeDisabled();
  await expect(page.getByText("Confirme seu e-mail para liberar o envio.")).toBeVisible();
});

test("cada etapa do Como funciona tem o lugar do vídeo em Libras", async ({ page }) => {
  await usarApiFalsa(page, { logado: true });
  await page.goto("/contribuir");

  // Enquanto os vídeos não forem gravados, cada etapa mostra um quadro no lugar.
  await expect(page.getByText("Vídeo em Libras desta etapa em breve.")).toHaveCount(3);
  await expect(page.getByText("Vídeo em Libras desta etapa em breve.").first()).toBeVisible();
});

test("no celular o Como funciona fica recolhido e abre pelo botão", async ({ page }) => {
  await usarApiFalsa(page, { logado: true });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/contribuir");

  const botao = page.getByRole("button", { name: "Como funciona" });
  const primeiroVideo = page.getByText("Vídeo em Libras desta etapa em breve.").first();
  await expect(botao).toHaveAttribute("aria-expanded", "false");
  await expect(primeiroVideo).toBeHidden();

  await botao.click();
  await expect(botao).toHaveAttribute("aria-expanded", "true");
  await expect(primeiroVideo).toBeVisible();

  await botao.click();
  await expect(primeiroVideo).toBeHidden();
});
