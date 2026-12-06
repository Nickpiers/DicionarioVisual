"use client";

/**
 * Moderação das sugestões (rotas /api/admin/moderation/* e /api/admin/words).
 * Perfis ADMIN e MASTER. Toda decisão envia a `version` da palavra que está
 * na tela; se ela mudou nesse meio tempo, a API responde 409.
 */
import type {
  AdminWordApi,
  AprovacaoApi,
  EdicaoSentidoApi,
  ResumoModeracaoApi,
  SentidosModeracaoApi,
  SituacaoSentido,
} from "./api/tipos";
import { enviarArquivo, TIPOS_IMAGEM, tipoDoArquivo } from "./envio-arquivo";
import { requisitarAutenticado } from "./sessao";

/** Quantos sentidos sugeridos estão em aberto, aprovados e rejeitados. */
export function carregarResumo() {
  return requisitarAutenticado<ResumoModeracaoApi>("/api/admin/moderation/summary");
}

/**
 * Sentidos sugeridos em uma situação (uma aba da moderação). Em aberto: do
 * envio mais antigo para o mais novo; decididos: da decisão mais recente.
 */
export function carregarSentidos(
  status: SituacaoSentido,
  cursor?: string | null,
  busca?: string,
) {
  const parametros = new URLSearchParams({ status, limit: "20" });
  if (busca?.trim()) parametros.set("q", busca.trim());
  if (cursor) parametros.set("cursor", cursor);
  return requisitarAutenticado<SentidosModeracaoApi>(
    `/api/admin/moderation/senses?${parametros}`,
  );
}

export function carregarPalavraAdmin(wordId: string) {
  return requisitarAutenticado<AdminWordApi>(
    `/api/admin/words/${encodeURIComponent(wordId)}`,
  );
}

function acao(wordId: string, senseId: string, nome: string, corpo: object) {
  return requisitarAutenticado<AdminWordApi>(
    `/api/admin/words/${encodeURIComponent(wordId)}/senses/${encodeURIComponent(senseId)}/${nome}`,
    { metodo: "POST", corpo },
  );
}

/** Aceita a sugestão e avisa que a equipe vai gravar o vídeo. */
export function marcarParaGravacao(
  wordId: string,
  senseId: string,
  version: number,
  reviewNote?: string,
) {
  return acao(wordId, senseId, "start-recording", {
    version,
    ...(reviewNote ? { reviewNote } : {}),
  });
}

/** Publica o sentido. O vídeo do YouTube é obrigatório. */
export function aprovar(
  wordId: string,
  senseId: string,
  dados: AprovacaoApi,
) {
  return acao(wordId, senseId, "approve", dados);
}

/** Rejeita o sentido. O motivo é obrigatório (o colaborador lê). */
export function rejeitar(
  wordId: string,
  senseId: string,
  version: number,
  reviewNote: string,
) {
  return acao(wordId, senseId, "reject", { version, reviewNote });
}

/**
 * Exclui o sentido da base, em qualquer status, com vídeo e imagem. Só o
 * MASTER. Se for o último sentido, a palavra também é removida.
 */
export function excluirSentido(wordId: string, senseId: string, version: number) {
  return requisitarAutenticado(
    `/api/admin/words/${encodeURIComponent(wordId)}/senses/${encodeURIComponent(senseId)}?${new URLSearchParams({ version: String(version) })}`,
    { metodo: "DELETE" },
  );
}

/**
 * Salva o conteúdo do sentido sem mudar o status (a sugestão continua em
 * análise ou em gravação). Substitui o conteúdo: envie o sentido completo.
 */
export function editarSentido(
  wordId: string,
  senseId: string,
  dados: EdicaoSentidoApi,
) {
  return requisitarAutenticado<AdminWordApi>(
    `/api/admin/words/${encodeURIComponent(wordId)}/senses/${encodeURIComponent(senseId)}`,
    { metodo: "PUT", corpo: dados },
  );
}

/**
 * Envia a imagem do sentido ao armazenamento. A chave devolvida vai como
 * `imageKey` na aprovação; a API copia a imagem para o site ao publicar.
 */
export function enviarImagem(arquivo: File, aoProgredir?: (fracao: number) => void) {
  const tipo = tipoDoArquivo(arquivo, TIPOS_IMAGEM);
  return enviarArquivo(
    "/api/admin/uploads/image",
    { contentType: tipo, sizeBytes: arquivo.size },
    arquivo,
    "Não foi possível enviar a imagem. Verifique a conexão e tente de novo.",
    aoProgredir,
  );
}
