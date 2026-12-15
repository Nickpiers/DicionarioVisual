import { describe, expect, it, vi } from "vitest";
import { requisitar } from "@/lib/api/cliente";
import { ErroApi } from "@/lib/api/erros";
import { buscarPalavras } from "@/lib/api/publico";

function simularFetch(resposta: Response | Error) {
  const fetch = vi.fn(async () => {
    if (resposta instanceof Error) throw resposta;
    return resposta;
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

describe("requisitar", () => {
  it("envia JSON, token e cookies", async () => {
    const fetch = simularFetch(Response.json({ ok: true }));
    const resultado = await requisitar("/api/x", {
      metodo: "POST",
      corpo: { a: 1 },
      token: "abc",
    });
    expect(resultado).toEqual({ ok: true });
    expect(fetch).toHaveBeenCalledWith("/api/x", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: "Bearer abc",
      },
      body: '{"a":1}',
      credentials: "include",
      cache: "no-store",
    });
  });

  it("devolve undefined em 204", async () => {
    simularFetch(new Response(null, { status: 204 }));
    await expect(requisitar("/api/x")).resolves.toBeUndefined();
  });

  it("transforma respostas de erro em ErroApi", async () => {
    simularFetch(Response.json({ detail: "Senha incorreta." }, { status: 401 }));
    await expect(requisitar("/api/x")).rejects.toMatchObject({
      status: 401,
      detail: "Senha incorreta.",
    });
  });

  it("transforma falha de rede em ErroApi com status 0", async () => {
    simularFetch(new TypeError("Failed to fetch"));
    const erro = await requisitar("/api/x").catch((e) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect(erro.status).toBe(0);
  });

  it("esquece as buscas guardadas depois de uma alteração", async () => {
    // Antes da aprovação, a busca não encontra a palavra.
    simularFetch(Response.json({ query: "lua", items: [] }));
    await expect(buscarPalavras("lua")).resolves.toEqual([]);

    // Aprovação (POST) bem-sucedida.
    simularFetch(new Response(null, { status: 204 }));
    await requisitar("/api/admin/words/lua/senses/s1/approve", { metodo: "POST" });

    // A mesma busca vai de novo à API, em vez de devolver o resultado vazio guardado.
    const fetch = vi.fn(async (caminho: string) =>
      caminho.startsWith("/api/words/search")
        ? Response.json({ query: "lua", items: [{ wordId: "lua", term: "Lua", match: "EXACT" }] })
        : Response.json({ wordId: "lua", term: "Lua", senses: [] }),
    );
    vi.stubGlobal("fetch", fetch);
    const resultado = await buscarPalavras("lua");
    expect(resultado.map((p) => p.slug)).toEqual(["lua"]);
    expect(fetch).toHaveBeenCalledWith(
      "/api/words/search?q=lua",
      expect.anything(),
    );
  });
});
