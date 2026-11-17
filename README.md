# Rota do Saber CNH

Aplicativo web de estudos para quem está se preparando para tirar ou renovar a CNH. O foco é aprender com questões por tema, feedback imediato e revisão de erros.

## Como abrir
Abra `index.html` em um navegador moderno. Protótipo estático, sem dependências externas.

## Conteúdo e cautela
As 30 questões foram escritas para este protótipo a partir do manual do Drive, somente páginas impressas 6–55 dentro do intervalo autorizado 3–55. A introdução é nas páginas 3–5; o conteúdo usado começa na 6. As questões do Anexo I usam somente definições presentes até a página 55. As referências aparecem no feedback. O material pode estar desatualizado e não deve ser tomado como confirmação da legislação vigente; consulte fontes oficiais.

## Recursos
- Cinco módulos fixos, seis questões por módulo.
- Acerto em verde; erro em vermelho; alternativa correta, explicação e fonte indicadas. Texto e ícones acompanham as cores.
- Modo prova com 30 questões distintas embaralhadas, sem feedback até o resultado; critério de treino: 21/30 (70%).
- Revisão de erros, reinício, layout responsivo e navegação por teclado.
- Sem dados pessoais, chamadas de rede ou salvamento de respostas nesta versão.

## Validação
JSON parseado; 30 IDs únicos; seis questões por módulo; quatro opções cada; gabaritos em índices válidos; referências no intervalo permitido. Ainda precisa de inspeção visual em dispositivos e revisão humana final.

Prévia destinada a testes; não publicar em produção sem aprovação.
