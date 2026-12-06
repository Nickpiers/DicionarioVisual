import Link from "next/link";
import { contarSentidos, type Palavra, type Sentido } from "@/lib/palavras";
import { Icone } from "./icone";
import {
  classeBotao,
  classeLinkTexto,
  Eyebrow,
  IconeSinal,
  SeloSentidos,
  SemImagemApoio,
} from "./ui";

/** Cartão de palavra nos resultados e no dicionário (.result-card). */
export function CartaoResultado({
  palavra,
  href,
}: {
  palavra: Palavra;
  href: string;
}) {
  return (
    <article className="flex min-h-[300px] gap-4 rounded-[14px] border border-line bg-white p-[22px] shadow-card tablet:min-h-0 phone:p-4">
      <IconeSinal tamanho={25} />
      <div className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-[10px] phone:flex-col">
          <h3 className="my-[6px] text-navy">{palavra.titulo}</h3>
          <SeloSentidos>{contarSentidos(palavra)}</SeloSentidos>
        </div>
        {palavra.categoria && <Eyebrow>{palavra.categoria}</Eyebrow>}
        <p className="text-muted">{palavra.descricao}</p>
        <Link href={href} className={`${classeLinkTexto} mt-auto self-start`}>
          Ver significados <Icone nome="arrow" tamanho={17} />
        </Link>
      </div>
    </article>
  );
}

/** Cartão de um significado no dicionário: imagem (se houver), palavra e sentido. */
export function CartaoSentido({
  palavra,
  sentido,
  href,
}: {
  palavra: Palavra;
  sentido: Sentido;
  href: string;
}) {
  return (
    <article className="flex flex-col overflow-hidden rounded-[14px] border border-line bg-white shadow-card">
      {sentido.imagem ? (
        // Imagem do próprio sentido; o texto abaixo já descreve, então é decorativa.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={sentido.imagem}
          alt=""
          loading="lazy"
          className="h-[170px] w-full bg-blue-soft object-cover"
        />
      ) : (
        <SemImagemApoio className="h-[170px] border-b border-line" />
      )}
      <div className="flex flex-1 gap-4 p-[22px] phone:p-4">
        <div className="flex flex-1 flex-col">
          <h3 className="my-[6px] text-navy">{palavra.titulo}</h3>
          <strong className="block text-[1.05rem] text-ink">{sentido.curto}</strong>
          {sentido.categoria && <Eyebrow className="mt-1">{sentido.categoria}</Eyebrow>}
          <p className="line-clamp-3 text-muted">{sentido.definicao}</p>
          <Link href={href} className={`${classeLinkTexto} mt-auto self-start`}>
            Ver significado <Icone nome="arrow" tamanho={17} />
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Estado vazio (.empty-state). */
export function NenhumaPalavra() {
  return (
    <div className="mx-auto my-8 max-w-[560px] rounded-[14px] border border-line bg-white px-6 py-12 text-center">
      <Icone nome="search" tamanho={32} className="text-blue" />
      <h2 className="mt-3 mb-[6px]">Nenhuma palavra encontrada</h2>
      <p className="text-muted">
        Tente buscar outro termo ou contribua com uma nova palavra.
      </p>
      <Link href="/contribuir" className={classeBotao("primary")}>
        <Icone nome="plus" />
        <span>Contribuir</span>
      </Link>
    </div>
  );
}
