// Imprime a tabela idade x vertente (#121 B). Sem dependência nova: usa o Vite (já instalado)
// para carregar o TypeScript do app, inclusive o import.meta.glob do conteúdo.
// Uso: npm run relatorio:cobertura
import { createServer } from 'vite';

const servidor = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
});
try {
  const { carregarConteudo } = await servidor.ssrLoadModule('/src/conteudo.ts');
  const { relatorioIdadeVertente, tabelaMarkdown } = await servidor.ssrLoadModule(
    '/src/domain/cobertura.ts',
  );
  console.log(tabelaMarkdown(relatorioIdadeVertente(carregarConteudo())));
} finally {
  await servidor.close();
}
