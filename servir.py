# servir.py
# Servidor de desenvolvimento sem cache.
# Por que: o `python -m http.server` padrão não manda cabeçalho Cache-Control,
# e o navegador guarda os módulos ES (import) por cache heurístico. Resultado:
# você edita o código, aperta F5, e o navegador continua rodando o JS antigo
# ("voltou para esse estado" / erros que não existem mais no arquivo).
# Com no-cache, todo F5 revalida e baixa o arquivo fresco.
#
# Uso: python servir.py  (ou: npm run servir)

import http.server
import socketserver

PORTA = 8000


class SemCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        super().end_headers()


if __name__ == "__main__":
    # ThreadingHTTPServer: uma thread por conexão. O TCPServer simples fica
    # travado esperando requisição de um cliente que conecta e não manda nada
    # (o OpenCode faz isso) e o site inteiro passa a responder "connection
    # refused"/timeout até reiniciar.
    socketserver.TCPServer.allow_reuse_address = True
    with http.server.ThreadingHTTPServer(("", PORTA), SemCacheHandler) as httpd:
        print(f"Servindo em http://localhost:{PORTA} (sem cache)")
        httpd.serve_forever()
