"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ErroApi, mensagemDeErro } from "@/lib/api/erros";
import type {
  AdminSenseApi,
  AdminWordApi,
  AprovacaoApi,
  EdicaoSentidoApi,
  ItemSentidoModeracaoApi,
  ResumoModeracaoApi,
} from "@/lib/api/tipos";
import {
  classesGramaticais,
  formatarData,
  formatarDataCurta,
  iniciais,
} from "@/lib/contribuicoes";
import { capitalizar } from "@/lib/palavras";
import { ehMaster, useSessao } from "@/lib/sessao";
import {
  aprovar,
  carregarPalavraAdmin,
  carregarResumo,
  carregarSentidos,
  editarSentido,
  enviarImagem,
  marcarParaGravacao,
  rejeitar,
  excluirSentido,
} from "@/lib/moderacao";
import { idDoYoutube } from "@/lib/video";
import {
  Alerta,
  classeCampo,
  classeControle,
  classeRotuloCampo,
  ZonaUpload,
} from "./campos";
import { Icone } from "./icone";
import { Botao, classeBotao, classeRotuloMidia, classeSecao, Eyebrow } from "./ui";
import { VideoSinal } from "./video-sinal";

const emAberto = (s: AdminSenseApi) =>
  s.status === "PENDING" || s.status === "IN_RECORDING";

const rotuloFonte = { INES: "INES", EQUIPE: "Equipe", COLABORADOR: "Comunidade" };

/* Abas por situação --------------------------------------------------- */

type Aba = "PENDING" | "IN_RECORDING" | "APPROVED" | "REJECTED";

const ABAS: {
  id: Aba;
  rotulo: string;
  contagem: keyof ResumoModeracaoApi;
  ordem: string;
  vazio: string;
}[] = [
  {
    id: "PENDING",
    rotulo: "Em análise",
    contagem: "pending",
    ordem: "Mais antigas primeiro",
    vazio: "Nenhuma sugestão aguardando análise. Bom trabalho!",
  },
  {
    id: "IN_RECORDING",
    rotulo: "Em gravação",
    contagem: "inRecording",
    ordem: "Mais antigas primeiro",
    vazio: "Nenhuma sugestão aguardando a gravação do vídeo.",
  },
  {
    id: "APPROVED",
    rotulo: "Publicadas",
    contagem: "approved",
    ordem: "Mais recentes primeiro",
    vazio: "Nenhuma sugestão publicada ainda.",
  },
  {
    id: "REJECTED",
    rotulo: "Rejeitados",
    contagem: "rejected",
    ordem: "Mais recentes primeiro",
    vazio: "Nenhuma sugestão rejeitada.",
  },
];

/**
 * Data mostrada em cada linha: a do envio (em aberto) ou a da decisão. Sentido
 * da base inicial não tem nenhuma das duas.
 */
function dataDaLinha(item: ItemSentidoModeracaoApi) {
  if (!(item.reviewedAt ?? item.submittedAt)) return null;
  switch (item.status) {
    case "APPROVED":
      return `Publicada em ${formatarDataCurta(item.reviewedAt)}`;
    case "REJECTED":
      return `Rejeitada em ${formatarDataCurta(item.reviewedAt)}`;
    default:
      return `Enviado em ${formatarDataCurta(item.submittedAt)}`;
  }
}

type EstadoLista = {
  itens: ItemSentidoModeracaoApi[];
  proximo: string | null;
  carregando: boolean;
  erro: string | null;
};

const listaVazia = (): EstadoLista => ({
  itens: [],
  proximo: null,
  carregando: true,
  erro: null,
});

/** Palavra aberta no painel de revisão e o sentido escolhido na lista. */
type Selecao = { wordId: string; senseId: string };

export function PainelModeracao() {
  const sessao = useSessao();
  const master = ehMaster(sessao.status === "autenticado" ? sessao.usuario : undefined);
  const [aba, setAba] = useState<Aba>("PENDING");
  const abaAtual = useRef<Aba>("PENDING");
  const [resumo, setResumo] = useState<ResumoModeracaoApi | null>(null);
  const [lista, setLista] = useState<EstadoLista>(listaVazia);
  const [selecao, setSelecao] = useState<Selecao | null>(null);
  /** Aviso mostrado no lugar do painel depois de excluir um sentido. */
  const [excluido, setExcluido] = useState<string | null>(null);

  const atualizarResumo = useCallback(async () => {
    try {
      setResumo(await carregarResumo());
    } catch {
      // As contagens são só informativas; a lista mostra o erro, se houver.
    }
  }, []);

  /** Texto da busca já aplicado à lista (só na aba Publicadas). */
  const [busca, setBusca] = useState("");
  const buscaAtual = useRef("");

  const carregar = useCallback(async (deAba: Aba, cursor: string | null) => {
    const termo = buscaAtual.current;
    setLista((l) => ({ ...l, carregando: true, erro: null }));
    try {
      const pagina = await carregarSentidos(deAba, cursor, termo);
      // A pessoa pode ter trocado de aba ou de busca enquanto a página chegava.
      if (abaAtual.current !== deAba || buscaAtual.current !== termo) return;
      setLista((l) => ({
        itens: cursor ? [...l.itens, ...pagina.items] : pagina.items,
        proximo: pagina.nextCursor,
        carregando: false,
        erro: null,
      }));
      if (!cursor) {
        const primeiro = pagina.items[0];
        setSelecao(
          (atual) =>
            atual ??
            (primeiro ? { wordId: primeiro.wordId, senseId: primeiro.senseId } : null),
        );
      }
    } catch (erro) {
      if (abaAtual.current !== deAba || buscaAtual.current !== termo) return;
      setLista((l) => ({ ...l, carregando: false, erro: mensagemDeErro(erro) }));
    }
  }, []);

  // Busca enquanto digita, esperando uma pausa curta para não chamar a API a cada letra.
  useEffect(() => {
    if (busca.trim() === buscaAtual.current) return;
    const espera = setTimeout(() => {
      buscaAtual.current = busca.trim();
      setLista(listaVazia());
      void carregar(abaAtual.current, null);
    }, 300);
    return () => clearTimeout(espera);
  }, [busca, carregar]);

  useEffect(() => {
    void carregar("PENDING", null);
    void atualizarResumo();
  }, [carregar, atualizarResumo]);

  const trocarAba = (nova: Aba) => {
    if (nova === aba) return;
    abaAtual.current = nova;
    setAba(nova);
    setSelecao(null);
    setExcluido(null);
    setBusca("");
    buscaAtual.current = "";
    // Recarrega sempre: decisões tomadas em outra aba mudam as listas.
    setLista(listaVazia());
    void carregar(nova, null);
    void atualizarResumo();
  };

  /**
   * Depois de uma decisão, tira da lista os sentidos da palavra que mudaram de
   * situação (o painel de revisão continua aberto) e atualiza as contagens.
   */
  const aoAtualizar = useCallback(
    (palavra: AdminWordApi) => {
      const situacao = new Map(palavra.senses.map((s) => [s.senseId, s.status]));
      setLista((l) => ({
        ...l,
        itens: l.itens.filter(
          (i) => i.wordId !== palavra.wordId || situacao.get(i.senseId) === i.status,
        ),
      }));
      void atualizarResumo();
    },
    [atualizarResumo],
  );

  /** Sentido excluído (só o MASTER): sai da lista e o painel fecha com um aviso. */
  const aoExcluir = useCallback(
    (wordId: string, senseId: string, texto: string) => {
      setLista((l) => ({
        ...l,
        itens: l.itens.filter((i) => i.wordId !== wordId || i.senseId !== senseId),
      }));
      setSelecao(null);
      setExcluido(texto);
      void atualizarResumo();
    },
    [atualizarResumo],
  );

  const definicao = ABAS.find((a) => a.id === aba)!;

  return (
    <main className="bg-canvas">
      <section className={classeSecao}>
        <div className="mb-7 flex items-center justify-between gap-6 phone:flex-col phone:items-start">
          <div>
            <Eyebrow>Painel de moderação</Eyebrow>
            <h1 className="my-[5px] text-navy">Contribuições para revisar</h1>
            <p className="m-0 text-muted">
              Analise cada envio com atenção antes de publicar no dicionário.
            </p>
            {master && (
              <Link
                href="/moderacao/usuarios"
                className={`${classeBotao("secondary", true)} mt-4`}
              >
                <Icone nome="user" />
                <span>Gestão de usuários</span>
              </Link>
            )}
          </div>
          <div
            className="flex h-[82px] w-[92px] flex-none flex-col items-center justify-center rounded-[14px] bg-orange-strong text-white phone:h-[58px] phone:w-full phone:flex-row phone:gap-2"
            aria-live="polite"
          >
            <strong className="text-[1.8rem] leading-none">
              {resumo ? resumo.pending + resumo.inRecording : "…"}
            </strong>
            <span className="text-[.8rem]">em aberto</span>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Situação das contribuições"
          className="mb-6 flex gap-1 border-b border-line phone:grid phone:grid-cols-2 phone:gap-0"
        >
          {ABAS.map((a) => (
            <button
              key={a.id}
              id={`aba-${a.id}`}
              type="button"
              role="tab"
              aria-selected={aba === a.id}
              aria-controls="lista-moderacao"
              onClick={() => trocarAba(a.id)}
              className={`-mb-px flex min-h-12 flex-none items-center gap-2 border-0 border-b-[3px] bg-transparent px-4 font-extrabold phone:justify-center phone:px-2 ${
                aba === a.id
                  ? "border-blue text-navy"
                  : "border-transparent text-muted hover:text-navy"
              }`}
            >
              {a.rotulo}
              <span className="min-w-6 rounded-[99px] bg-blue-soft px-2 py-[2px] text-center text-[.75rem] text-navy">
                {resumo ? resumo[a.contagem] : "…"}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-[minmax(0,1.25fr)_minmax(380px,.75fr)] items-start gap-5 tablet:mx-auto tablet:max-w-[680px] tablet:grid-cols-1 tablet:gap-10">
          <section
            id="lista-moderacao"
            role="tabpanel"
            className="col-[2] overflow-hidden rounded-[14px] border border-line bg-white shadow-card tablet:col-[1] tablet:row-[2]"
            aria-labelledby={`aba-${aba}`}
          >
            <div className="flex min-h-[68px] items-center justify-between border-b border-line px-5 py-[15px] phone:flex-col phone:items-start">
              <h2 className="m-0 text-[1.2rem]">{definicao.rotulo}</h2>
              <span className="text-[.8rem] text-muted">{definicao.ordem}</span>
            </div>
            {aba === "APPROVED" && (
              <div className="border-b border-line px-5 py-3">
                <label className="relative block">
                  <span className="sr-only">Buscar sentido publicado</span>
                  <Icone
                    nome="search"
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                  />
                  <input
                    type="search"
                    value={busca}
                    maxLength={80}
                    placeholder="Buscar palavra ou sentido"
                    onChange={(e) => setBusca(e.target.value)}
                    className={`${classeControle} pl-10`}
                  />
                </label>
              </div>
            )}
            {lista.erro && (
              <div className="border-b border-line px-5 pb-5">
                <Alerta>
                  <span className="block">{lista.erro}</span>
                  <Botao
                    variante="secondary"
                    className="mt-3"
                    onClick={() => carregar(aba, null)}
                  >
                    Tentar de novo
                  </Botao>
                </Alerta>
              </div>
            )}
            {!lista.carregando && !lista.erro && lista.itens.length === 0 && (
              <p className="m-0 border-b border-line px-5 py-6 text-muted">
                {buscaAtual.current
                  ? `Nenhum sentido encontrado para “${buscaAtual.current}”.`
                  : definicao.vazio}
              </p>
            )}
            {lista.itens.map((item) => {
              const ativo =
                selecao?.wordId === item.wordId && selecao.senseId === item.senseId;
              return (
                <button
                  key={`${item.wordId}/${item.senseId}`}
                  type="button"
                  aria-current={ativo ? "true" : undefined}
                  onClick={() =>
                    {
                      setExcluido(null);
                      setSelecao({ wordId: item.wordId, senseId: item.senseId });
                    }
                  }
                  className={`grid min-h-[84px] w-full grid-cols-[44px_1fr_auto] items-center gap-[10px] border-0 border-b border-line px-[18px] py-3 text-left hover:bg-blue-soft ${ativo ? "bg-blue-soft" : "bg-white"}`}
                >
                  <span
                    className="grid size-10 place-items-center rounded-full bg-blue text-[.85rem] font-extrabold text-white"
                    aria-hidden="true"
                  >
                    {iniciais(item.submitterName || item.term) || "?"}
                  </span>
                  <span className="min-w-0">
                    <strong className="block break-words">{item.term}</strong>
                    <span className="block text-[.85rem] break-words text-ink">
                      {item.title}
                    </span>
                    <small className="block text-[.8rem] break-words text-muted">
                      {item.submitterName
                        ? `Enviado por ${item.submitterName}`
                        : `Sem pedido de cadastro • Fonte: ${rotuloFonte[item.source]}`}
                    </small>
                    {dataDaLinha(item) && (
                      <small className="mt-[2px] flex items-center gap-[5px] text-[.8rem] text-muted">
                        <Icone nome="calendar" />
                        <span>{dataDaLinha(item)}</span>
                      </small>
                    )}
                  </span>
                  <span className="flex items-center text-[.82rem] font-extrabold text-blue">
                    Revisar <Icone nome="arrow" />
                  </span>
                </button>
              );
            })}
            {lista.carregando && (
              <p role="status" className="m-0 border-b border-line px-5 py-6 text-muted">
                Carregando…
              </p>
            )}
            {lista.proximo && !lista.carregando && (
              <div className="border-b border-line p-4">
                <Botao
                  variante="secondary"
                  className="w-full"
                  onClick={() => carregar(aba, lista.proximo)}
                >
                  Carregar mais
                </Botao>
              </div>
            )}
          </section>

          {selecao ? (
            <PainelRevisao
              key={`${selecao.wordId}:${selecao.senseId}`}
              wordId={selecao.wordId}
              senseInicial={selecao.senseId}
              aoAtualizar={aoAtualizar}
              podeExcluir={master}
              aoExcluir={aoExcluir}
            />
          ) : (
            excluido && (
              <aside className="col-[1] row-[1] rounded-[14px] border border-line bg-white p-[22px] shadow-card phone:p-4">
                <Alerta tipo="sucesso" className="mt-0">
                  {excluido}
                </Alerta>
              </aside>
            )
          )}
        </div>
      </section>
    </main>
  );
}

/* Revisão de uma palavra --------------------------------------------- */

type EstadoPalavra =
  | { tipo: "carregando" }
  | { tipo: "erro"; mensagem: string }
  | { tipo: "pronto"; palavra: AdminWordApi };

async function carregarEstadoPalavra(wordId: string): Promise<EstadoPalavra> {
  try {
    return { tipo: "pronto", palavra: await carregarPalavraAdmin(wordId) };
  } catch (erro) {
    return { tipo: "erro", mensagem: mensagemDeErro(erro) };
  }
}

function PainelRevisao({
  wordId,
  senseInicial,
  aoAtualizar,
  podeExcluir,
  aoExcluir,
}: {
  wordId: string;
  /** Sentido a abrir primeiro (o escolhido na lista). */
  senseInicial?: string;
  aoAtualizar: (palavra: AdminWordApi) => void;
  /** Só o MASTER exclui sentidos. */
  podeExcluir: boolean;
  aoExcluir: (wordId: string, senseId: string, texto: string) => void;
}) {
  const [estado, setEstado] = useState<EstadoPalavra>({ tipo: "carregando" });
  const [sentidoId, setSentidoId] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tipo: "sucesso" | "aviso"; texto: string } | null>(null);

  /** Aplica o resultado de uma carga, mantendo o sentido escolhido se existir. */
  const aplicar = useCallback((novo: EstadoPalavra) => {
    setEstado(novo);
    if (novo.tipo !== "pronto") return;
    const { senses } = novo.palavra;
    setSentidoId(
      (atual) =>
        (atual && senses.some((s) => s.senseId === atual) ? atual : null) ??
        senses.find((s) => s.senseId === senseInicial)?.senseId ??
        senses.find(emAberto)?.senseId ??
        senses[0]?.senseId ??
        null,
    );
  }, [senseInicial]);

  const recarregar = useCallback(async () => {
    const novo = await carregarEstadoPalavra(wordId);
    aplicar(novo);
    return novo.tipo === "pronto" ? novo.palavra : null;
  }, [wordId, aplicar]);

  useEffect(() => {
    let ativo = true;
    carregarEstadoPalavra(wordId).then((novo) => ativo && aplicar(novo));
    return () => {
      ativo = false;
    };
  }, [wordId, aplicar]);

  const aoDecidir = (palavra: AdminWordApi, texto: string) => {
    setEstado({ tipo: "pronto", palavra });
    aoAtualizar(palavra);
    setAviso({ tipo: "sucesso", texto });
  };

  /** Alterações salvas sem decisão: continua no mesmo sentido. */
  const aoSalvar = (palavra: AdminWordApi, texto: string) => {
    setEstado({ tipo: "pronto", palavra });
    aoAtualizar(palavra);
    setAviso({ tipo: "sucesso", texto });
  };

  const aoConflito = async () => {
    const palavra = await recarregar();
    if (palavra) aoAtualizar(palavra);
    setAviso({
      tipo: "aviso",
      texto:
        "Esta palavra mudou enquanto você revisava (outra pessoa pode ter decidido). Recarregamos os dados: confira e tente de novo.",
    });
  };

  const classePainel =
    "col-[1] row-[1] rounded-[14px] border border-line bg-white p-[22px] shadow-card phone:p-4";

  if (estado.tipo === "carregando") {
    return (
      <aside className={classePainel}>
        <p role="status" className="m-0 text-muted">
          Carregando a palavra…
        </p>
      </aside>
    );
  }

  if (estado.tipo === "erro") {
    return (
      <aside className={classePainel}>
        <Alerta className="mt-0">
          <span className="block">{estado.mensagem}</span>
          <Botao
            variante="secondary"
            className="mt-3"
            onClick={() => {
              setEstado({ tipo: "carregando" });
              void recarregar();
            }}
          >
            Tentar de novo
          </Botao>
        </Alerta>
      </aside>
    );
  }

  const { palavra } = estado;
  const sentido = palavra.senses.find((s) => s.senseId === sentidoId);

  return (
    <aside className={classePainel} aria-labelledby="revisao-titulo">
      <div className="mb-[18px] flex items-start justify-between gap-[10px]">
        <div className="min-w-0">
          <Eyebrow>Revisar submissão</Eyebrow>
          <h2 id="revisao-titulo" className="my-[3px] break-words text-navy">
            {palavra.term.toLocaleUpperCase("pt-BR")}
            {sentido && ` - ${sentido.title}`}
          </h2>
          <p className="m-0 text-[.85rem] text-muted">
            {palavra.publishedCount}{" "}
            {palavra.publishedCount === 1 ? "sentido publicado" : "sentidos publicados"}{" "}
            • {palavra.pendingCount} em aberto
          </p>
        </div>
        {palavra.publishedCount > 0 && (
          <Link
            href={`/palavras/${palavra.wordId}`}
            target="_blank"
            className="flex min-h-11 flex-none items-center gap-1 text-[.85rem] font-extrabold text-blue"
          >
            Ver no site <Icone nome="arrow" tamanho={16} />
          </Link>
        )}
      </div>

      {aviso && (
        <Alerta tipo={aviso.tipo} className="mt-0 mb-4">
          {aviso.texto}
        </Alerta>
      )}

      {sentido && (
        <RevisaoSentido
          key={`${sentido.senseId}:${palavra.version}`}
          palavra={palavra}
          sentido={sentido}
          aoDecidir={aoDecidir}
          aoSalvar={aoSalvar}
          aoConflito={aoConflito}
          aoExcluir={podeExcluir ? aoExcluir : undefined}
        />
      )}
    </aside>
  );
}

/* Revisão de um sentido ---------------------------------------------- */

type Rascunho = {
  titulo: string;
  classe: string;
  definicao: string;
  exemplo: string;
  video: string;
  observacao: string;
};

/**
 * Origem da imagem de apoio na tela: a já gravada no sentido, a enviada pelo
 * colaborador com a sugestão (ainda privada), um arquivo novo escolhido aqui
 * ou nenhuma.
 */
type OrigemImagem = "atual" | "sugestao" | "nova" | "nenhuma";

function RevisaoSentido({
  palavra,
  sentido,
  aoDecidir,
  aoSalvar,
  aoConflito,
  aoExcluir,
}: {
  palavra: AdminWordApi;
  sentido: AdminSenseApi;
  aoDecidir: (palavra: AdminWordApi, texto: string) => void;
  aoSalvar: (palavra: AdminWordApi, texto: string) => void;
  aoConflito: () => void;
  /** Presente só para o MASTER. */
  aoExcluir?: (wordId: string, senseId: string, texto: string) => void;
}) {
  const original: Rascunho = {
    titulo: sentido.title,
    classe: sentido.grammaticalClass ?? "",
    definicao: sentido.explanation,
    exemplo: sentido.example ?? "",
    video: sentido.youtubeVideoId ?? "",
    observacao: "",
  };
  const [rascunho, setRascunho] = useState(original);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const contribuicao = sentido.contribution;
  /** Imagem enviada pelo colaborador e ainda não usada (privada até a decisão). */
  const imagemSugestao = contribuicao?.imageKey ?? null;
  const origemInicial: OrigemImagem = sentido.imageKey
    ? "atual"
    : imagemSugestao
      ? "sugestao"
      : "nenhuma";
  const [origemImagem, setOrigemImagem] = useState<OrigemImagem>(origemInicial);
  /** Imagem nova escolhida; só é enviada ao salvar ou aprovar. */
  const [imagem, setImagem] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [progressoImagem, setProgressoImagem] = useState<number | null>(null);
  const aberto = emAberto(sentido);
  const publicado = sentido.status === "APPROVED";
  /** Sentido publicado só fica editável depois de clicar em "Editar sentido". */
  const [editando, setEditando] = useState(false);
  const editavel = aberto || (publicado && editando);
  const idVideo = idDoYoutube(rascunho.video);

  // Prévia local da imagem escolhida; o endereço é liberado ao trocar ou sair.
  const escolherImagem = (arquivo: File | null) => {
    setImagem(arquivo);
    setPrevia(arquivo ? URL.createObjectURL(arquivo) : null);
    setOrigemImagem(arquivo ? "nova" : origemInicial);
  };
  useEffect(() => () => {
    if (previa) URL.revokeObjectURL(previa);
  }, [previa]);
  const imagemExibida = {
    atual: sentido.imageUrl,
    sugestao: contribuicao?.imageUrl ?? null,
    nova: previa,
    nenhuma: null,
  }[origemImagem];

  /** Envia a imagem nova, se houver, e devolve a chave a gravar conforme a origem. */
  const chaveDaImagem = async (): Promise<string | undefined> => {
    if (origemImagem === "nova" && imagem) {
      setProgressoImagem(0);
      const chave = await enviarImagem(imagem, setProgressoImagem);
      setProgressoImagem(null);
      return chave;
    }
    if (origemImagem === "sugestao" && imagemSugestao) return imagemSugestao;
    if (origemImagem === "atual" && sentido.imageKey) return sentido.imageKey;
    return undefined;
  };

  /** Conteúdo completo do sentido, como o PUT espera (campo ausente é apagado). */
  const conteudoCompleto = (
    version: number,
    imageKey: string | undefined,
  ): EdicaoSentidoApi => ({
    version,
    title: rascunho.titulo.trim(),
    explanation: rascunho.definicao.trim(),
    example: rascunho.exemplo.trim() || undefined,
    grammaticalClass: rascunho.classe.trim() || undefined,
    category: sentido.category ?? undefined,
    youtubeVideo: idVideo ?? undefined,
    imageKey,
    order: sentido.order ?? undefined,
    source: sentido.source,
  });

  /** Confere os textos obrigatórios; devolve a mensagem de erro, se houver. */
  const textosInvalidos = () => {
    const titulo = rascunho.titulo.trim();
    const definicao = rascunho.definicao.trim();
    if (titulo.length < 3 || titulo.length > 80) {
      return "O nome do sentido precisa ter de 3 a 80 caracteres.";
    }
    if (definicao.length < 10 || definicao.length > 500) {
      return "A definição precisa ter de 10 a 500 caracteres.";
    }
    return null;
  };

  const mudar = (campo: keyof Rascunho, valor: string) =>
    setRascunho((r) => ({ ...r, [campo]: valor }));

  /** Executa a decisão; 409 recarrega a palavra. */
  const decidir = async (
    nome: string,
    acao: () => Promise<AdminWordApi>,
    sucesso: string,
  ) => {
    setOcupado(nome);
    setErro(null);
    try {
      aoDecidir(await acao(), sucesso);
    } catch (e) {
      if (e instanceof ErroApi && e.status === 409) {
        aoConflito();
      } else {
        setErro(mensagemDeErro(e));
        setOcupado(null);
      }
    }
  };

  const aprovarSentido = () => {
    if (!idVideo) {
      setErro("Informe o link ou o id do vídeo em Libras no YouTube. Nenhum sentido é publicado sem vídeo.");
      return;
    }
    const invalido = textosInvalidos();
    if (invalido) {
      setErro(invalido);
      return;
    }
    const titulo = rascunho.titulo.trim();
    const definicao = rascunho.definicao.trim();
    // Só envia os textos alterados: os enviados substituem os do colaborador.
    const dados: AprovacaoApi = { version: palavra.version, youtubeVideo: idVideo };
    if (titulo !== original.titulo) dados.title = titulo;
    if (definicao !== original.definicao) dados.explanation = definicao;
    if (rascunho.exemplo.trim() !== original.exemplo) dados.example = rascunho.exemplo.trim();
    if (rascunho.classe.trim() !== original.classe) dados.grammaticalClass = rascunho.classe.trim();
    if (rascunho.observacao.trim()) dados.reviewNote = rascunho.observacao.trim();
    // Na aprovação, campo vazio mantém o valor gravado. Para apagar a imagem, a
    // classe ou o exemplo, o conteúdo é salvo antes e a aprovação segue na versão nova.
    const apagaCampo =
      (origemImagem === "nenhuma" && !!sentido.imageKey) ||
      (!!original.classe && !rascunho.classe.trim()) ||
      (!!original.exemplo && !rascunho.exemplo.trim());
    void decidir(
      "aprovar",
      async () => {
        if (apagaCampo) {
          const salva = await editarSentido(
            palavra.wordId,
            sentido.senseId,
            conteudoCompleto(palavra.version, await chaveDaImagem()),
          );
          return aprovar(palavra.wordId, sentido.senseId, {
            version: salva.version,
            youtubeVideo: idVideo,
            ...(dados.reviewNote ? { reviewNote: dados.reviewNote } : {}),
          });
        }
        if (origemImagem !== "atual") {
          // A imagem nova vai primeiro ao armazenamento; a API a publica com o sentido.
          dados.imageKey = await chaveDaImagem();
        }
        return aprovar(palavra.wordId, sentido.senseId, dados);
      },
      `Sentido “${titulo}” aprovado e publicado.`,
    );
  };

  /** Desfaz o que foi mudado e volta o sentido publicado para leitura. */
  const cancelarEdicao = () => {
    setRascunho(original);
    escolherImagem(null);
    setErro(null);
    setEditando(false);
  };

  /** Salva o conteúdo sem decidir: o status do sentido não muda. */
  const salvarAlteracoes = () => {
    const invalido = textosInvalidos();
    if (invalido) {
      setErro(invalido);
      return;
    }
    if (publicado && !idVideo) {
      setErro("Informe o link ou o id do vídeo em Libras no YouTube. Um sentido publicado não pode ficar sem vídeo.");
      return;
    }
    if (rascunho.video.trim() && !idVideo) {
      setErro("Link do vídeo não reconhecido. Use um link do YouTube ou o id de 11 caracteres, ou deixe em branco.");
      return;
    }
    setOcupado("salvar");
    setErro(null);
    void (async () => {
      try {
        const imageKey = await chaveDaImagem();
        const salva = await editarSentido(
          palavra.wordId,
          sentido.senseId,
          conteudoCompleto(palavra.version, imageKey),
        );
        aoSalvar(
          salva,
          publicado
            ? `Alterações salvas. O sentido “${rascunho.titulo.trim()}” já aparece atualizado no site.`
            : `Alterações salvas. O sentido continua ${sentido.status === "IN_RECORDING" ? "em gravação" : "em análise"}.`,
        );
      } catch (e) {
        setProgressoImagem(null);
        if (e instanceof ErroApi && e.status === 409) {
          aoConflito();
        } else {
          setErro(mensagemDeErro(e));
          setOcupado(null);
        }
      }
    })();
  };

  const rejeitarSentido = () => {
    const motivo = rascunho.observacao.trim();
    if (motivo.length < 5) {
      setErro("Escreva o motivo da rejeição (pelo menos 5 caracteres). O colaborador vai ler esta mensagem.");
      return;
    }
    void decidir(
      "rejeitar",
      () => rejeitar(palavra.wordId, sentido.senseId, palavra.version, motivo),
      `Sentido “${sentido.title}” rejeitado.`,
    );
  };

  const excluir = async () => {
    if (!aoExcluir) return;
    const ultimo = palavra.senses.length === 1;
    const confirmado = window.confirm(
      `Excluir o sentido “${sentido.title}” da palavra “${palavra.term}”?\n\n` +
        "O sentido sai da base, com o vídeo e a imagem, e some do site e da moderação. " +
        (ultimo ? "Como é o único sentido, a palavra também será excluída. " : "") +
        "Esta ação não pode ser desfeita.",
    );
    if (!confirmado) return;
    setOcupado("excluir");
    setErro(null);
    try {
      await excluirSentido(palavra.wordId, sentido.senseId, palavra.version);
      aoExcluir(
        palavra.wordId,
        sentido.senseId,
        ultimo
          ? `Sentido “${sentido.title}” e a palavra “${palavra.term}” excluídos da base.`
          : `Sentido “${sentido.title}” excluído da base.`,
      );
    } catch (e) {
      if (e instanceof ErroApi && e.status === 409) {
        aoConflito();
      } else {
        setErro(mensagemDeErro(e));
        setOcupado(null);
      }
    }
  };

  const marcarGravacao = () =>
    decidir(
      "gravacao",
      () =>
        marcarParaGravacao(
          palavra.wordId,
          sentido.senseId,
          palavra.version,
          rascunho.observacao.trim() || undefined,
        ),
      `Sentido “${sentido.title}” marcado para gravação.`,
    );

  return (
    <div>
      {contribuicao ? (
        <aside className="mb-[22px] grid grid-cols-[auto_1fr_auto] items-center gap-3 rounded-[10px] border border-[#acd0f4] bg-blue-soft p-[14px] phone:grid-cols-[auto_1fr]">
          <span className="grid size-[42px] place-items-center rounded-[10px] bg-blue text-white">
            <Icone nome="mail" />
          </span>
          <div className="min-w-0">
            <span className="block text-[.76rem] text-muted">
              Enviado por {contribuicao.submitterName} em{" "}
              {formatarData(contribuicao.submittedAt)}
            </span>
            <strong className="block truncate text-[.88rem] text-navy">
              {contribuicao.contactEmail}
            </strong>
            <span className="block text-[.76rem] text-muted">
              {contribuicao.type === "NEW_WORD" ? "Nova palavra" : "Novo sentido"} •{" "}
              {contribuicao.mode === "RECORDING_REQUEST"
                ? "Pediu gravação à equipe"
                : contribuicao.mode === "YOUTUBE_LINK"
                  ? "Indicou vídeo do YouTube"
                  : "Enviou vídeo"}
              {contribuicao.imageKey && " • Enviou imagem"}
            </span>
            {contribuicao.mode === "VIDEO_UPLOAD" && (
              <div className="mt-3">
                {contribuicao.videoUrl ? (
                  <>
                    {/* Endereço temporário (5 minutos), gerado ao abrir a palavra. */}
                    <video
                      key={contribuicao.videoUrl}
                      src={contribuicao.videoUrl}
                      controls
                      preload="metadata"
                      className="aspect-video w-full rounded-[10px] bg-ink"
                    >
                      Seu navegador não reproduz este vídeo.
                    </video>
                    <small className="mt-1 block text-[.72rem] text-muted">
                      Vídeo enviado pela pessoa, só para análise. Se não
                      carregar, abra a palavra de novo (o link vale 5 minutos).
                      {contribuicao.consentAcceptedAt &&
                        ` Termo de imagem aceito em ${formatarData(contribuicao.consentAcceptedAt)}.`}
                    </small>
                  </>
                ) : (
                  <small className="block text-[.76rem] text-muted">
                    O vídeo enviado já foi apagado depois da decisão.
                    {contribuicao.consentAcceptedAt &&
                      ` Termo de imagem aceito em ${formatarData(contribuicao.consentAcceptedAt)}.`}
                  </small>
                )}
              </div>
            )}
          </div>
          <a
            href={`mailto:${contribuicao.contactEmail}`}
            className={`${classeBotao("secondary")} phone:col-span-full phone:w-full`}
          >
            <span>Enviar e-mail</span>
          </a>
        </aside>
      ) : (
        <p className="mt-0 mb-[22px] rounded-[10px] bg-blue-soft p-[14px] text-[.88rem] text-muted">
          Sentido cadastrado pela equipe • Fonte: {rotuloFonte[sentido.source]}
        </p>
      )}

      {!aberto && (
        <div
          role="status"
          className={`mb-4 flex min-h-[58px] items-start gap-[10px] rounded-[10px] p-3 ${
            sentido.status === "APPROVED"
              ? "bg-[#e8f8ef] text-[#075d39]"
              : "bg-[#fff0ee] text-red"
          }`}
        >
          <Icone nome={sentido.status === "APPROVED" ? "check" : "x"} className="mt-[2px] flex-none" />
          <div>
            <strong className="block">
              {sentido.status === "APPROVED"
                ? "Conteúdo aprovado e publicado"
                : "Conteúdo rejeitado"}
              {sentido.reviewedAt && ` em ${formatarData(sentido.reviewedAt)}`}
            </strong>
            {sentido.reviewNote && (
              <span className="block text-[.88rem]">Observação: {sentido.reviewNote}</span>
            )}
          </div>
        </div>
      )}

      <div className="mb-1 flex items-end justify-between gap-4 phone:flex-col phone:items-start">
        <div>
          <Eyebrow>{editavel ? "Conteúdo editável" : "Conteúdo"}</Eyebrow>
          <h3 className="mt-[3px] mb-0 text-navy">
            {editavel ? "Faça os ajustes necessários" : "Dados do sentido"}
          </h3>
        </div>
        {aberto && (
          <span className="text-[.76rem] text-muted">
            Salve sem decidir ou use as alterações ao aprovar.
          </span>
        )}
        {publicado && !editando && (
          <Botao variante="secondary" icone="edit" onClick={() => setEditando(true)}>
            Editar sentido
          </Botao>
        )}
        {publicado && editando && (
          <span className="text-[.76rem] text-muted">
            As alterações aparecem no site assim que você salvar.
          </span>
        )}
      </div>

      <fieldset disabled={!editavel || ocupado !== null} className="m-0 min-w-0 border-0 p-0">
        <div className="grid grid-cols-2 gap-[14px] phone:grid-cols-1">
          <label className={classeCampo}>
            <span className={classeRotuloCampo}>Nome do sentido *</span>
            <input
              className={classeControle}
              value={rascunho.titulo}
              minLength={3}
              maxLength={80}
              onChange={(e) => mudar("titulo", e.target.value)}
            />
          </label>
          <label className={classeCampo}>
            <span className={classeRotuloCampo}>Classe gramatical</span>
            <select
              className={classeControle}
              value={rascunho.classe}
              onChange={(e) => mudar("classe", e.target.value)}
            >
              <option value="">Não informada</option>
              {/* Valor antigo fora da lista (a API aceita texto livre): continua escolhível. */}
              {rascunho.classe && !classesGramaticais.includes(rascunho.classe) && (
                <option value={rascunho.classe}>{capitalizar(rascunho.classe)}</option>
              )}
              {classesGramaticais.map((c) => (
                <option key={c} value={c}>
                  {capitalizar(c)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className={classeCampo}>
          <span className={classeRotuloCampo}>Definição em português *</span>
          <textarea
            rows={4}
            className={`${classeControle} resize-y`}
            value={rascunho.definicao}
            maxLength={500}
            onChange={(e) => mudar("definicao", e.target.value)}
          />
        </label>
        <label className={classeCampo}>
          <span className={classeRotuloCampo}>Frase de exemplo</span>
          <textarea
            rows={3}
            className={`${classeControle} resize-y`}
            value={rascunho.exemplo}
            maxLength={300}
            onChange={(e) => mudar("exemplo", e.target.value)}
          />
        </label>

        <div className="mt-5 grid grid-cols-2 gap-[14px] phone:grid-cols-1">
          <div>
            <span className={classeRotuloMidia}>
              <Icone nome="video" /> Vídeo em Libras
            </span>
            {idVideo ? (
              <VideoSinal video={idVideo} titulo={rascunho.titulo} />
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center rounded-[12px] border-2 border-dashed border-[#98aec5] bg-white p-4 text-center text-muted">
                <Icone nome="video" tamanho={26} className="text-blue" />
                <strong className="mt-2 text-navy">Sem vídeo</strong>
                <small className="mt-1 block">
                  Cole o link do YouTube abaixo para ver a prévia.
                </small>
              </div>
            )}
            <label className={classeCampo}>
              <span className={classeRotuloCampo}>
                Link do YouTube {editavel && "*"}
              </span>
              <input
                className={classeControle}
                value={rascunho.video}
                placeholder="https://youtu.be/…"
                onChange={(e) => mudar("video", e.target.value)}
                aria-describedby="dica-video"
              />
            </label>
            <small id="dica-video" className="mt-[5px] block text-muted">
              {rascunho.video && !idVideo
                ? "Link não reconhecido. Use um link do YouTube ou o id de 11 caracteres."
                : publicado
                  ? "Obrigatório: um sentido publicado não fica sem vídeo."
                  : "Obrigatório para aprovar: nenhum sentido é publicado sem vídeo."}
            </small>
          </div>
          <div>
            <span className={classeRotuloMidia}>
              <Icone nome="image" /> Imagem de apoio
            </span>
            {imagemExibida ? (
              <Image
                key={imagemExibida}
                src={imagemExibida}
                alt={`Imagem de apoio: ${rascunho.titulo}`}
                width={1200}
                height={800}
                unoptimized
                className="aspect-video w-full rounded-[12px] border border-[#d8e2ee] bg-white object-cover"
              />
            ) : (
              <div className="flex aspect-video flex-col items-center justify-center rounded-[12px] border-2 border-dashed border-[#98aec5] bg-white p-4 text-center text-muted">
                <Icone nome="image" tamanho={26} className="text-blue" />
                <strong className="mt-2 text-navy">Sem imagem</strong>
                {origemImagem === "atual" && sentido.imageKey && (
                  <small className="mt-1 block break-all">{sentido.imageKey}</small>
                )}
              </div>
            )}
            {editavel && (
              <div className="mt-3 grid">
                <ZonaUpload tipo="image" aoSelecionar={escolherImagem} />
              </div>
            )}
            <small className="mt-[5px] block text-muted" aria-live="polite">
              {!editavel
                ? sentido.imageUrl
                  ? "Imagem publicada com o sentido."
                  : "Sentido sem imagem de apoio."
                : {
                    nova: publicado
                      ? "Nova imagem: substitui a publicada ao salvar."
                      : "Nova imagem: vai junto ao salvar ou aprovar.",
                    sugestao:
                      "Imagem enviada pela pessoa: só é publicada se você salvar ou aprovar com ela.",
                    atual: "Imagem do sentido. Escolha outra para trocar.",
                    nenhuma: "Opcional. Sem imagem de apoio.",
                  }[origemImagem]}
            </small>
            {editavel && (
              <div className="mt-2 flex flex-wrap gap-2">
                {imagemSugestao && origemImagem !== "sugestao" && (
                  <Botao
                    variante="secondary"
                    icone="image"
                    onClick={() => setOrigemImagem("sugestao")}
                  >
                    Usar a imagem enviada pela pessoa
                  </Botao>
                )}
                {origemImagem !== "nenhuma" && (
                  <Botao
                    variante="secondary"
                    icone="x"
                    onClick={() => setOrigemImagem("nenhuma")}
                  >
                    Remover imagem
                  </Botao>
                )}
              </div>
            )}
          </div>
        </div>

        {aberto && (
          <label className={classeCampo}>
            <span className={classeRotuloCampo}>
              Observação para o colaborador
              {sentido.status === "PENDING" && (
                <>
                  {" "}
                  <span className="font-normal text-muted">(obrigatória para rejeitar)</span>
                </>
              )}
            </span>
            <textarea
              rows={3}
              className={`${classeControle} resize-y`}
              value={rascunho.observacao}
              maxLength={300}
              placeholder="Ex.: Ajustamos a definição para ficar mais simples."
              onChange={(e) => mudar("observacao", e.target.value)}
            />
          </label>
        )}
      </fieldset>

      {erro && <Alerta>{erro}</Alerta>}

      {aberto && (
        <div className="mt-[18px] grid gap-[9px]">
          <Botao
            variante="secondary"
            icone="check"
            disabled={ocupado !== null}
            onClick={salvarAlteracoes}
          >
            {ocupado !== "salvar"
              ? "Salvar alterações"
              : progressoImagem !== null
                ? `Enviando imagem… ${Math.round(progressoImagem * 100)}%`
                : "Salvando…"}
          </Botao>
          {sentido.status === "PENDING" && (
            <Botao
              variante="secondary"
              icone="video"
              disabled={ocupado !== null}
              onClick={marcarGravacao}
            >
              {ocupado === "gravacao" ? "Salvando…" : "Aceitar e marcar para gravação"}
            </Botao>
          )}
          <Botao
            variante="success"
            icone="check"
            disabled={ocupado !== null}
            onClick={aprovarSentido}
          >
            {ocupado !== "aprovar"
              ? "Aprovar e publicar"
              : progressoImagem !== null
                ? `Enviando imagem… ${Math.round(progressoImagem * 100)}%`
                : "Publicando…"}
          </Botao>
          {/* Em gravação a sugestão já foi aceita: segue para a aprovação, sem rejeição. */}
          {sentido.status === "PENDING" && (
            <Botao
              variante="danger"
              icone="x"
              disabled={ocupado !== null}
              onClick={rejeitarSentido}
            >
              {ocupado === "rejeitar" ? "Rejeitando…" : "Rejeitar"}
            </Botao>
          )}
        </div>
      )}

      {publicado && editando && (
        <div className="mt-[18px] grid gap-[9px]">
          <Botao
            variante="primary"
            icone="check"
            disabled={ocupado !== null}
            onClick={salvarAlteracoes}
          >
            {ocupado !== "salvar"
              ? "Salvar alterações"
              : progressoImagem !== null
                ? `Enviando imagem… ${Math.round(progressoImagem * 100)}%`
                : "Salvando…"}
          </Botao>
          <Botao
            variante="secondary"
            icone="x"
            disabled={ocupado !== null}
            onClick={cancelarEdicao}
          >
            Cancelar
          </Botao>
        </div>
      )}

      {aoExcluir && (
        <div className="mt-6 border-t border-line pt-4">
          <Botao
            variante="danger"
            icone="x"
            className="w-full"
            disabled={ocupado !== null}
            onClick={() => void excluir()}
          >
            {ocupado === "excluir" ? "Excluindo…" : "Excluir sentido"}
          </Botao>
          <p className="mt-2 mb-0 text-[.76rem] text-muted">
            Só a conta Master pode excluir. O sentido sai da base, com o vídeo e a imagem.
          </p>
        </div>
      )}
    </div>
  );
}
