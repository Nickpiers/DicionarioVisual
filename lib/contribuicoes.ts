"use client";

/**
 * Contribuições da comunidade (rotas /api/contributions). Exigem login; para
 * sugerir, também e-mail verificado.
 */
import { ErroApi } from "./api/erros";
import type {
  ContribuicaoApi,
  ContribuicaoCriadaApi,
  MinhaContribuicaoApi,
  SituacaoSentido,
} from "./api/tipos";
import { enviarArquivo, TIPOS_IMAGEM, tipoDoArquivo } from "./envio-arquivo";
import { requisitarAutenticado } from "./sessao";

/** Classes gramaticais oferecidas no formulário (campo livre na API). */
export const classesGramaticais = [
  "substantivo",
  "verbo",
  "adjetivo",
  "advérbio",
  "pronome",
  "preposição",
  "conjunção",
  "interjeição",
  "numeral",
  "expressão",
];

export type NovoSentido = {
  nome: string;
  definicao: string;
  exemplo: string;
  /** Vídeo em Libras enviado pela pessoa; sem vídeo nem link, o pedido é de gravação pela equipe. */
  video: File | null;
  /** Link (ou id) de um vídeo em Libras já publicado no YouTube. */
  linkYoutube?: string | null;
  /** Imagem de apoio (opcional); a equipe decide se a publica com o sentido. */
  imagem: File | null;
};

/** Versão do texto do termo de autorização de imagem mostrado no formulário. */
export const VERSAO_TERMO_IMAGEM = "2026-11";

/** Tipos de vídeo aceitos pela API; arquivos sem tipo são reconhecidos pela extensão. */
const TIPOS_VIDEO: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};

/** Progresso do envio de um vídeo: índice do sentido e fração enviada (0 a 1). */
export type AoProgredir = (indice: number, fracao: number) => void;

/** Envia o vídeo ao armazenamento e devolve a chave dele. */
function enviarVideo(
  arquivo: File,
  aoProgredir: (fracao: number) => void,
): Promise<string> {
  const tipo = tipoDoArquivo(arquivo, TIPOS_VIDEO);
  return enviarArquivo(
    "/api/contributions/uploads",
    { kind: "VIDEO", contentType: tipo, sizeBytes: arquivo.size },
    arquivo,
    "Não foi possível enviar o vídeo. Verifique a conexão e tente de novo.",
    aoProgredir,
  );
}

/** Envia a imagem de apoio ao armazenamento e devolve a chave dela. */
function enviarImagemSugestao(arquivo: File): Promise<string> {
  const tipo = tipoDoArquivo(arquivo, TIPOS_IMAGEM);
  return enviarArquivo(
    "/api/contributions/uploads",
    { kind: "IMAGE", contentType: tipo, sizeBytes: arquivo.size },
    arquivo,
    "Não foi possível enviar a imagem. Verifique a conexão e tente de novo.",
  );
}

export type NovaContribuicao = {
  termo: string;
  classeGramatical: string;
  sentidos: NovoSentido[];
};

export type ResultadoEnvio = {
  enviados: ContribuicaoCriadaApi[];
  /** Erro do primeiro sentido que falhou; os seguintes não são enviados. */
  falha: { indice: number; erro: ErroApi } | null;
};

/**
 * A API recebe um sentido por vez, então cada sentido do formulário vira uma
 * sugestão. Sentido com vídeo: primeiro o arquivo vai para o armazenamento,
 * depois a sugestão segue com a chave dele e o aceite do termo. Com link do
 * YouTube, segue o link e o aceite. Sem nenhum dos dois, é um pedido de
 * gravação pela equipe. A imagem de apoio, se houver, vai ao
 * armazenamento do mesmo jeito e segue como imageKey.
 */
export async function enviarContribuicao(
  nova: NovaContribuicao,
  aoProgredir?: AoProgredir,
): Promise<ResultadoEnvio> {
  const enviados: ContribuicaoCriadaApi[] = [];
  for (const [indice, sentido] of nova.sentidos.entries()) {
    try {
      const videoKey = sentido.video
        ? await enviarVideo(sentido.video, (f) => aoProgredir?.(indice, f))
        : null;
      const imageKey = sentido.imagem
        ? await enviarImagemSugestao(sentido.imagem)
        : null;
      const corpo: ContribuicaoApi = {
        term: nova.termo.trim(),
        title: sentido.nome.trim(),
        explanation: sentido.definicao.trim(),
        example: sentido.exemplo.trim() || null,
        grammaticalClass: nova.classeGramatical.trim() || null,
        ...(imageKey ? { imageKey } : {}),
        ...(videoKey
          ? {
              mode: "VIDEO_UPLOAD" as const,
              videoKey,
              // O formulário só deixa enviar vídeo com o termo marcado.
              consentAccepted: true,
              consentVersion: VERSAO_TERMO_IMAGEM,
            }
          : sentido.linkYoutube?.trim()
            ? {
                mode: "YOUTUBE_LINK" as const,
                youtubeVideo: sentido.linkYoutube.trim(),
                consentAccepted: true,
                consentVersion: VERSAO_TERMO_IMAGEM,
              }
            : { mode: "RECORDING_REQUEST" as const }),
      };
      enviados.push(
        await requisitarAutenticado<ContribuicaoCriadaApi>(
          "/api/contributions",
          { metodo: "POST", corpo },
        ),
      );
    } catch (erro) {
      return {
        enviados,
        falha: {
          indice,
          erro: erro instanceof ErroApi ? erro : new ErroApi(0, String(erro)),
        },
      };
    }
  }
  return { enviados, falha: null };
}

export async function listarMinhasContribuicoes() {
  const resposta = await requisitarAutenticado<{
    items: MinhaContribuicaoApi[];
  }>("/api/contributions/mine");
  return resposta.items;
}

/* Apresentação -------------------------------------------------------- */

export const rotuloSituacao: Record<SituacaoSentido, string> = {
  PENDING: "Em análise",
  IN_RECORDING: "Em gravação",
  APPROVED: "Publicado",
  REJECTED: "Não aprovado",
};

export const corSituacao: Record<SituacaoSentido, string> = {
  PENDING: "bg-[#fff1c7] text-[#884008]",
  IN_RECORDING: "bg-blue-soft text-navy",
  APPROVED: "bg-[#e8f8ef] text-[#075d39]",
  REJECTED: "bg-[#fff0ee] text-red",
};

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

/** "2026-05-22T14:03:00Z" → "22 de maio de 2026" */
export function formatarData(iso: string | null | undefined) {
  if (!iso) return "";
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? "" : formatoData.format(data);
}

const formatoDataCurta = new Intl.DateTimeFormat("pt-BR", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "2026-05-22T14:03:00Z" → "22 de mai. de 2026" */
export function formatarDataCurta(iso: string | null | undefined) {
  if (!iso) return "";
  const data = new Date(iso);
  return Number.isNaN(data.getTime()) ? "" : formatoDataCurta.format(data);
}

/** "Ana Souza" → "AS" */
export function iniciais(nome: string) {
  return nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toLocaleUpperCase("pt-BR"))
    .join("");
}
