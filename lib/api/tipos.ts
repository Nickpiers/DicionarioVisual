/**
 * Tipos do contrato da API (docs/openapi.yaml, v0.3.0). Os nomes seguem o
 * contrato para facilitar a conferência; a tradução para o domínio do front
 * fica em lib/palavras.ts e nos módulos de cada área.
 */

/* Palavras ------------------------------------------------------------ */

export type FonteSentido = "INES" | "EQUIPE" | "COLABORADOR";

export type SenseApi = {
  senseId: string;
  title: string;
  explanation: string;
  example: string | null;
  grammaticalClass: string | null;
  youtubeVideoId: string | null;
  imageUrl: string | null;
  source: FonteSentido;
};

export type WordListItemApi = {
  wordId: string;
  term: string;
  senseCount: number;
  senses: SenseApi[];
};

export type WordListApi = {
  items: WordListItemApi[];
  nextCursor: string | null;
};

export type WordDetailApi = {
  wordId: string;
  term: string;
  senses: SenseApi[];
};

export type TipoCombinacao = "EXACT" | "PREFIX" | "CONTAINS" | "SIMILAR";

export type SearchResultApi = {
  query: string;
  items: { wordId: string; term: string; match: TipoCombinacao }[];
};

/* Autenticação -------------------------------------------------------- */

export type Perfil = "MASTER" | "ADMIN" | "USER";
export type SituacaoConta = "ACTIVE" | "BLOCKED";

export type Usuario = {
  userId: string;
  name: string;
  email: string;
  role: Perfil;
  emailVerified: boolean;
};

export type SessaoApi = {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: Usuario;
};

export type CadastroApi = {
  name: string;
  email: string;
  password: string;
};

/* Contribuições ------------------------------------------------------- */

export type TipoContribuicao = "NEW_WORD" | "NEW_SENSE";
export type ModoContribuicao = "RECORDING_REQUEST" | "VIDEO_UPLOAD" | "YOUTUBE_LINK";
export type SituacaoSentido =
  | "PENDING"
  | "IN_RECORDING"
  | "APPROVED"
  | "REJECTED";

export type ContribuicaoApi = {
  term: string;
  title: string;
  explanation: string;
  example?: string | null;
  grammaticalClass?: string | null;
  mode: ModoContribuicao;
  /** Com mode VIDEO_UPLOAD: a chave devolvida por POST /api/contributions/uploads. */
  videoKey?: string | null;
  /** Com mode YOUTUBE_LINK: endereço do vídeo no YouTube (ou o id de 11 caracteres). */
  youtubeVideo?: string | null;
  /** Com mode VIDEO_UPLOAD ou YOUTUBE_LINK: aceite do termo de autorização de uso de imagem. */
  consentAccepted?: boolean;
  consentVersion?: string | null;
  /** Imagem de apoio (opcional): chave devolvida por POST /api/contributions/uploads com kind IMAGE. */
  imageKey?: string | null;
};

/** Resposta de POST /api/contributions/uploads. */
export type EnvioPreparadoApi = {
  key: string;
  uploadUrl: string;
  expiresAt: string;
  headers: Record<string, string>;
};

export type ContribuicaoCriadaApi = {
  wordId: string;
  senseId: string;
  type: TipoContribuicao;
  status: "PENDING";
};

export type MinhaContribuicaoApi = {
  wordId: string;
  term: string;
  senseId: string;
  title: string;
  type: TipoContribuicao;
  mode: ModoContribuicao;
  status: SituacaoSentido;
  submittedAt: string;
  reviewedAt?: string;
  reviewNote?: string;
};

/* Moderação ----------------------------------------------------------- */

export type ItemFilaApi = {
  wordId: string;
  term: string;
  pendingCount: number;
  lastSubmittedAt: string;
};

export type FilaModeracaoApi = {
  items: ItemFilaApi[];
  nextCursor: string | null;
};

/** GET /api/admin/moderation/summary: sentidos sugeridos por situação. */
export type ResumoModeracaoApi = {
  pending: number;
  inRecording: number;
  approved: number;
  rejected: number;
};

/** Um sentido sugerido em uma situação (GET /api/admin/moderation/senses). */
export type ItemSentidoModeracaoApi = {
  wordId: string;
  term: string;
  senseId: string;
  title: string;
  status: SituacaoSentido;
  /** Origem do sentido; sem `submitterName`, é da base inicial ou da equipe. */
  source: FonteSentido;
  submitterName: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
};
export type SentidosModeracaoApi = {
  items: ItemSentidoModeracaoApi[];
  nextCursor: string | null;
};

export type AdminSenseApi = {
  senseId: string;
  title: string;
  explanation: string;
  example: string | null;
  grammaticalClass: string | null;
  category: string | null;
  youtubeVideoId: string | null;
  /** Valor gravado: reenviar para manter a imagem. */
  imageKey: string | null;
  /** Endereço para exibir a imagem. */
  imageUrl: string | null;
  source: FonteSentido;
  order: number | null;
  status: SituacaoSentido;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  contribution: {
    submittedBy: string;
    submitterName: string;
    submittedAt: string;
    type: TipoContribuicao;
    mode: ModoContribuicao;
    contactEmail: string;
    /** Endereço temporário (5 minutos) do vídeo enviado pelo colaborador. */
    videoUrl?: string | null;
    consentAcceptedAt?: string | null;
    consentVersion?: string | null;
    /**
     * Imagem de apoio enviada pelo colaborador, guardada em privado. Para
     * publicá-la, envie este valor como imageKey na aprovação ou na edição.
     */
    imageKey?: string | null;
    /** Endereço temporário (5 minutos) dessa imagem. */
    imageUrl?: string | null;
  } | null;
};

export type AdminWordApi = {
  wordId: string;
  term: string;
  publishedCount: number;
  pendingCount: number;
  version: number;
  senses: AdminSenseApi[];
};

export type AprovacaoApi = {
  version: number;
  youtubeVideo: string;
  title?: string;
  explanation?: string;
  example?: string;
  grammaticalClass?: string;
  /** Chave devolvida pelo envio da imagem; ausente mantém a imagem atual. */
  imageKey?: string;
  reviewNote?: string;
};

/**
 * Corpo de PUT /api/admin/words/{wordId}/senses/{senseId}: substitui o
 * conteúdo do sentido sem mudar o status. Campo opcional ausente é apagado.
 */
export type EdicaoSentidoApi = {
  version: number;
  title: string;
  explanation: string;
  example?: string;
  grammaticalClass?: string;
  category?: string;
  youtubeVideo?: string;
  /** Ausente retira a imagem; reenviar o valor atual a mantém. */
  imageKey?: string;
  order?: number;
  source?: FonteSentido;
};

/* Administração ------------------------------------------------------- */

export type AdminUserApi = {
  userId: string;
  name: string;
  email: string;
  role: Perfil;
  status: SituacaoConta;
  emailVerified: boolean;
  createdAt: string;
};
