"use client";

import { useRef, useState } from "react";
import { buscarPalavras } from "@/lib/api/publico";
import {
  filtrarSentidos,
  letrasDe,
  type Palavra,
  type SentidoDaPalavra,
} from "@/lib/palavras";
import { CampoBusca } from "./campo-busca";
import { CartaoSentido, NenhumaPalavra } from "./cartao-resultado";
import {
  classeCabecalhoResultados,
  classeFaixaBusca,
  classeSecao,
  classeTituloFaixa,
  Eyebrow,
} from "./ui";

const classeLetra =
  "min-h-12 min-w-12 rounded-[9px] border border-line bg-white px-3 font-extrabold text-navy hover:border-blue hover:bg-blue-soft";

/** Busca feita pelo botão: aproximada, pela API (aceita erros de grafia). */
type Busca =
  | { estado: "buscando"; termo: string }
  | { estado: "pronta"; termo: string; resultado: SentidoDaPalavra[] }
  | { estado: "erro"; termo: string };

export function Dicionario({ palavras }: { palavras: Palavra[] }) {
  const [texto, setTexto] = useState("");
  const [letra, setLetra] = useState("");
  const [busca, setBusca] = useState<Busca | null>(null);
  const ultimaBusca = useRef(0);
  const letras = letrasDe(palavras);

  const visiveis =
    busca === null
      ? filtrarSentidos(palavras, letra)
      : busca.estado === "pronta"
        ? busca.resultado
        : [];

  function buscar(valor: string) {
    const termo = valor.trim();
    const id = ++ultimaBusca.current;
    setLetra("");
    if (!termo) {
      setBusca(null);
      return;
    }
    setBusca({ estado: "buscando", termo });
    buscarPalavras(termo).then(
      (encontradas) => {
        if (id !== ultimaBusca.current) return;
        const resultado = encontradas.flatMap((palavra) =>
          palavra.sentidos.map((sentido) => ({ palavra, sentido })),
        );
        setBusca({ estado: "pronta", termo, resultado });
      },
      () => id === ultimaBusca.current && setBusca({ estado: "erro", termo }),
    );
  }

  function escolherLetra(valor: string) {
    ultimaBusca.current++;
    setBusca(null);
    setTexto("");
    setLetra(valor);
  }

  let titulo = `${visiveis.length}${
    visiveis.length === 1 ? " significado cadastrado" : " significados cadastrados"
  }`;
  if (busca?.estado === "buscando") titulo = `Buscando “${busca.termo}”…`;
  else if (busca?.estado === "erro") titulo = "Não foi possível buscar agora";
  else if (busca?.estado === "pronta") {
    titulo = `${visiveis.length}${
      visiveis.length === 1 ? " significado encontrado" : " significados encontrados"
    } para “${busca.termo}”`;
  }

  return (
    <main>
      <section className={classeFaixaBusca}>
        <div>
          <Eyebrow claro>Dicionário completo</Eyebrow>
          <h1 className={classeTituloFaixa}>Todas as palavras</h1>
          <p className="m-0 text-[#dbeaff]">
            Explore os significados cadastrados, em ordem alfabética.
          </p>
        </div>
        <CampoBusca
          id="search-light"
          claro
          valor={texto}
          aoMudar={setTexto}
          aoEnviar={buscar}
        />
      </section>

      <section className={classeSecao}>
        <div className={classeCabecalhoResultados}>
          <div>
            <Eyebrow>Lista de A a Z</Eyebrow>
            <h2 className="mt-1 mb-0" aria-live="polite">
              {titulo}
            </h2>
            <p className="mt-[6px] mb-0 text-muted">
              Cada cartão mostra um significado da palavra.
            </p>
          </div>
          <div
            className="flex max-w-[440px] flex-wrap justify-end gap-[7px] phone:justify-start"
            aria-label="Filtrar por letra"
          >
            {letras.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={busca === null && letra === l}
                className={classeLetra}
                onClick={() => escolherLetra(l)}
              >
                {l}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={busca === null && letra === ""}
              className={classeLetra}
              onClick={() => escolherLetra("")}
            >
              Todas
            </button>
          </div>
        </div>

        {busca?.estado === "buscando" ? null : busca?.estado === "erro" ? (
          <p role="alert" className="m-0 text-muted">
            Tente de novo em instantes.
          </p>
        ) : visiveis.length > 0 ? (
          <div className="grid grid-cols-3 gap-[18px] tablet:grid-cols-2 phone:grid-cols-1">
            {visiveis.map(({ palavra, sentido }) => (
              <CartaoSentido
                key={`${palavra.slug}/${sentido.id}`}
                palavra={palavra}
                sentido={sentido}
                href={`/palavras/${palavra.slug}?sentido=${encodeURIComponent(sentido.id)}`}
              />
            ))}
          </div>
        ) : (
          <NenhumaPalavra />
        )}
      </section>
    </main>
  );
}
