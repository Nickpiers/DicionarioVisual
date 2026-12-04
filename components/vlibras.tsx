import Script from "next/script";

/**
 * VLibras Widget (gov.br): botão flutuante que traduz para Libras, com um
 * avatar 3D, o texto que a pessoa seleciona na página. Apoio para os textos da
 * interface; não substitui os vídeos em Libras de cada sentido.
 *
 * O script vem dos servidores do gov.br e se inicializa sozinho
 * (https://vlibras.gov.br/doc/widget/). `lazyOnload` adia o download para
 * depois que a página terminou de carregar, para não atrasar a primeira tela.
 * Se o serviço do gov.br estiver fora do ar, só o botão deixa de aparecer.
 */
export function VLibras() {
  return (
    <Script
      id="vlibras"
      src="https://vlibras.gov.br/app/vlibras-plugin.js"
      strategy="lazyOnload"
    />
  );
}
