-- Fênix Blast + Rota do Saber + site central
-- REVISÃO SOMENTE: este arquivo NÃO foi executado.
-- Este arquivo não contém URL, API key ou credenciais e não abre conexão com o Supabase.
-- Se for executado manualmente, os DDL/INSERTs abaixo criarão e preencherão objetos no banco.
--
-- Segurança desejada neste rascunho:
--   * RLS permanece LIGADO em todas as tabelas expostas.
--   * A leitura de questões é pública (anon e authenticated), sem escrita pelo cliente.
--   * Gravar/ler progresso exige usuário autenticado e cada usuário vê somente as próprias linhas.
--   * Nunca colocar a chave service_role em navegador, APK ou outro cliente; ela permanece server-side.
--
-- A fonte questions.json contém 30 questões (6 em cada módulo numérico 1 a 5), não 25.
-- O arquivo não contém nomes explícitos dos módulos. Os IDs M1-01 etc. são preservados.
-- O campo answer da fonte é zero-based: 0=A, 1=B, 2=C, 3=D.
-- O script foi preparado para um schema public novo; CREATE TABLE falhará se os nomes já existirem.

begin;

-- Perfil vinculado a uma conta do Supabase Auth.
create table public.jogadores (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (length(trim(nome)) between 1 and 120),
  email text not null check (length(trim(email)) between 3 and 320),
  apelido text not null check (length(trim(apelido)) between 1 and 40),
  data_cadastro timestamptz not null default now()
);

create unique index jogadores_email_lower_uidx
  on public.jogadores (lower(email));

create unique index jogadores_apelido_lower_uidx
  on public.jogadores (lower(apelido));


-- IDs textuais M1-01 etc. preservam exatamente a chave da fonte.
-- "fonte" guarda o campo source do JSON; "numero" é derivado do ID.
create table public.questoes (
  id text primary key,
  modulo smallint not null check (modulo between 1 and 5),
  numero smallint not null check (numero between 1 and 6),
  pergunta text not null check (length(trim(pergunta)) > 0),
  opcao_a text not null check (length(trim(opcao_a)) > 0),
  opcao_b text not null check (length(trim(opcao_b)) > 0),
  opcao_c text not null check (length(trim(opcao_c)) > 0),
  opcao_d text not null check (length(trim(opcao_d)) > 0),
  resposta_correta char(1) not null
    check (resposta_correta in ('A', 'B', 'C', 'D')),
  explicacao text not null default '',
  fonte text not null,
  data_cadastro timestamptz not null default now(),
  unique (modulo, numero)
);


create table public.progresso_transito (
  jogador_id uuid not null references public.jogadores(id) on delete cascade,
  modulo smallint not null check (modulo between 1 and 5),
  acertos integer not null default 0 check (acertos >= 0),
  erros integer not null default 0 check (erros >= 0),
  percentual numeric(5,2) generated always as (
    case
      when acertos + erros = 0 then 0::numeric
      else round((acertos::numeric * 100) / (acertos + erros), 2)
    end
  ) stored,
  data timestamptz not null default now(),
  primary key (jogador_id, modulo)
);


create table public.jogos (
  id bigint generated always as identity primary key,
  nome_do_jogo text not null unique,
  descricao text not null default '',
  link text not null check (link ~ '^https?://')
);


create table public.pontuacao_jogos (
  id bigint generated always as identity primary key,
  jogador_id uuid not null references public.jogadores(id) on delete cascade,
  jogo_id bigint not null references public.jogos(id) on delete restrict,
  pontos integer not null default 0 check (pontos >= 0),
  fase integer not null default 1 check (fase >= 1),
  tempo integer not null default 0 check (tempo >= 0),
  data timestamptz not null default now()
);


create table public.visitas_site (
  id bigint generated always as identity primary key,
  pagina text not null check (length(trim(pagina)) between 1 and 500),
  data timestamptz not null default now()
);


create table public.comentarios_site (
  id bigint generated always as identity primary key,
  jogador_id uuid references public.jogadores(id) on delete set null,
  apelido text not null check (length(trim(apelido)) between 1 and 40),
  comentario text not null check (length(trim(comentario)) between 1 and 2000),
  status text not null default 'pendente'
    check (status in ('pendente', 'publicado', 'oculto')),
  data timestamptz not null default now()
);


create table public.conteudos_site (
  id bigint generated always as identity primary key,
  chave text not null unique check (length(trim(chave)) between 1 and 120),
  titulo text not null check (length(trim(titulo)) between 1 and 200),
  conteudo text not null default '',
  publicado boolean not null default false,
  data_atualizacao timestamptz not null default now()
);


-- Catálogo dos seis jogos.
insert into public.jogos (nome_do_jogo, descricao, link) values
  ('Fênix Blast',
   'Jogo de labirinto com Fênix, bomba laranja e 25 níveis.',
   'https://fenix-blast.vercel.app'),
  ('Cachorro Rebelde Aventura',
   'Aventura de labirinto com 15 fases.',
   'https://cachorro-rebelde-aventura.vercel.app'),
  ('Rota do Saber CNH',
   'Aplicativo de estudo para a prova teórica de trânsito.',
   'https://rota-do-saber-cnh.vercel.app'),
  ('BOOMEX',
   'Jogo BOOMEX.',
   'https://boomex-web.vercel.app'),
  ('Meu Jogo Bolhas',
   'Jogo de bolhas.',
   'https://meu-jogo-bolhas.vercel.app'),
  ('NEON STACK',
   'Jogo NEON STACK.',
   'https://ivan419419.github.io/NEON-STACK-atualizado/')
on conflict (nome_do_jogo) do update set
  descricao = excluded.descricao,
  link = excluded.link;


-- 30 questões reais de questions.json; respostas convertidas do índice zero-based.
insert into public.questoes
  (id, modulo, numero, pergunta,
   opcao_a, opcao_b, opcao_c, opcao_d,
   resposta_correta, explicacao, fonte)
values
  ('M1-01', 1, 1, 'Antes de iniciar um percurso, qual dever do condutor é destacado no manual?',
   'Verificar apenas a aparência externa do veículo',
   'Certificar-se de que há autonomia suficiente para o percurso',
   'Confiar que os equipamentos funcionarão sem verificação',
   'Dirigir sem avaliar as condições do veículo',
   'B',
   'O manual orienta conferir a autonomia suficiente para percorrer o trajeto desejado.',
   'Manual, p. 6'),
  ('M1-02', 1, 2, 'Segundo o manual, em regra, por qual lado deve ser feita a ultrapassagem?',
   'Pelo acostamento',
   'Pela direita',
   'Pela esquerda, nos trechos permitidos',
   'Por qualquer lado, se houver espaço',
   'C',
   'A orientação é ultrapassar pela esquerda e somente nos trechos permitidos, salvo a exceção descrita no manual.',
   'Manual, p. 6'),
  ('M1-03', 1, 3, 'Se outro veículo já sinalizou que pretende ultrapassar, o que o condutor deve fazer?',
   'Acelerar para impedir a manobra',
   'Dar preferência e aguardar sua vez',
   'Deslocar-se para o acostamento',
   'Buzinar continuamente',
   'B',
   'Quem está sendo ultrapassado deve dar preferência e aguardar sua vez.',
   'Manual, p. 6'),
  ('M1-04', 1, 4, 'Em uma via sem sinalização específica, qual veículo tem preferência nos demais casos descritos no manual?',
   'O que vem pela direita do condutor',
   'O veículo maior',
   'O que vem pela esquerda',
   'O que estiver mais rápido',
   'A',
   'O manual indica a preferência de quem vem pela direita, nos demais casos sem sinalização específica.',
   'Manual, p. 8'),
  ('M1-05', 1, 5, 'Em condições normais, qual regra simples o manual sugere para manter distância segura do veículo à frente?',
   'Regra de um segundo',
   'Regra dos dois segundos',
   'Regra de cinco metros',
   'Regra de uma faixa',
   'B',
   'Em condições normais de pista e clima, o manual apresenta a regra dos dois segundos.',
   'Manual, p. 10'),
  ('M1-06', 1, 6, 'Quando o veículo deve usar o pisca-alerta, conforme o manual?',
   'Durante toda a chuva fraca',
   'Em imobilização ou emergência, com o veículo parado',
   'Sempre que for ultrapassar',
   'Ao estacionar em qualquer vaga',
   'B',
   'O manual orienta usar o pisca-alerta em imobilizações ou emergência, sempre com o veículo parado.',
   'Manual, p. 8'),

  ('M2-01', 2, 1, 'Como o manual define infração de trânsito?',
   'Qualquer falha mecânica do veículo',
   'Desobediência a preceito da legislação de trânsito',
   'Somente uma colisão com danos materiais',
   'Apenas uma conduta que cause ferimentos',
   'B',
   'Infração é a desobediência a preceito da legislação de trânsito, conforme o manual.',
   'Manual, p. 15'),
  ('M2-02', 2, 2, 'Quais são as quatro classificações de gravidade das infrações citadas no manual?',
   'Simples, moderada, séria e crítica',
   'Leve, média, grave e gravíssima',
   'Pequena, comum, alta e máxima',
   'Primária, secundária, terciária e final',
   'B',
   'O manual classifica as infrações como leves, médias, graves e gravíssimas.',
   'Manual, p. 15'),
  ('M2-03', 2, 3, 'Qual destas opções aparece no manual como penalidade?',
   'Advertência por escrito',
   'Apreensão da carteira do passageiro',
   'Suspensão do veículo por um mês',
   'Obrigação de vender o veículo',
   'A',
   'Advertência por escrito está entre as penalidades listadas no manual.',
   'Manual, p. 16'),
  ('M2-04', 2, 4, 'Qual destas opções o manual apresenta como medida administrativa?',
   'Multa',
   'Suspensão do direito de dirigir',
   'Retenção do veículo',
   'Curso de reciclagem',
   'C',
   'Retenção do veículo aparece na lista de medidas administrativas, não na lista de penalidades.',
   'Manual, p. 16'),
  ('M2-05', 2, 5, 'De acordo com a tabela do manual, quantos pontos correspondem a uma infração grave?',
   '3 pontos',
   '4 pontos',
   '5 pontos',
   '7 pontos',
   'C',
   'A tabela apresentada no manual associa infração grave a 5 pontos.',
   'Manual, p. 17'),
  ('M2-06', 2, 6, 'A quem é encaminhada a notificação da autuação, segundo o procedimento descrito no manual?',
   'Ao endereço do proprietário do veículo',
   'Ao endereço de qualquer passageiro',
   'Somente ao agente que lavrou o auto',
   'Ao fabricante do veículo',
   'A',
   'O manual informa que a notificação da autuação é encaminhada ao endereço do proprietário.',
   'Manual, p. 17'),

  ('M3-01', 3, 1, 'O que caracteriza a direção defensiva, segundo o manual?',
   'Conduzir sempre abaixo de 20 km/h',
   'Reconhecer antecipadamente perigos e prever o que pode acontecer',
   'Confiar que os demais usuários evitarão acidentes',
   'Usar a buzina em todos os cruzamentos',
   'B',
   'Direção defensiva envolve reconhecer situações de perigo com antecedência e prever o que pode acontecer.',
   'Manual, p. 18'),
  ('M3-02', 3, 2, 'Por que a manutenção preventiva é importante?',
   'Para reduzir a necessidade de observar o trânsito',
   'Para minimizar o risco de acidentes e manter o veículo seguro',
   'Para permitir ignorar o manual do fabricante',
   'Para substituir a verificação dos equipamentos',
   'B',
   'O manual diz que a manutenção preventiva ajuda a manter o veículo seguro e minimizar riscos de acidentes.',
   'Manual, p. 19'),
  ('M3-03', 3, 3, 'Qual é uma função importante dos sulcos dos pneus descrita no manual?',
   'Escoar a água e ajudar a manter aderência em piso molhado',
   'Aumentar a velocidade máxima do veículo',
   'Substituir o sistema de freios',
   'Reduzir a necessidade de calibragem',
   'A',
   'Os sulcos permitem o escoamento da água e ajudam na aderência ao piso molhado.',
   'Manual, p. 20'),
  ('M3-04', 3, 4, 'O que pode ocorrer quando a suspensão e os amortecedores estão gastos?',
   'Aumentar a estabilidade em curvas',
   'Perda de controle do veículo, especialmente em curvas e frenagens',
   'Eliminar a necessidade de manutenção',
   'Diminuir automaticamente a distância de frenagem',
   'B',
   'O manual alerta que peças gastas podem comprometer a estabilidade e levar à perda de controle.',
   'Manual, p. 22'),
  ('M3-05', 3, 5, 'Como o manual recomenda posicionar as mãos no volante?',
   'Com uma mão no volante e outra no celular',
   'Com as duas mãos, como os ponteiros às 9h15',
   'Com as mãos na parte inferior do volante',
   'Com os braços esticados e travados',
   'B',
   'A posição indicada é segurar o volante com as duas mãos, na posição equivalente a 9h15.',
   'Manual, p. 23'),
  ('M3-06', 3, 6, 'Segundo o manual, qual fator pode diminuir a concentração e retardar os reflexos?',
   'Ajustar os retrovisores antes de sair',
   'Usar telefone celular ao conduzir',
   'Manter distância segura',
   'Fazer manutenção preventiva',
   'B',
   'O manual cita o uso do telefone celular ao conduzir entre os fatores que reduzem a concentração.',
   'Manual, p. 25'),

  ('M4-01', 4, 1, 'O que são primeiros socorros segundo o manual?',
   'Atendimento hospitalar completo feito por qualquer pessoa',
   'Providências iniciais e temporárias até a chegada de socorro profissional',
   'A remoção obrigatória de toda vítima',
   'Somente o transporte da vítima em veículo particular',
   'B',
   'São as primeiras providências no local, como atendimento inicial e temporário até chegar o socorro profissional.',
   'Manual, p. 40'),
  ('M4-02', 4, 2, 'Qual é a primeira atitude na sequência de ações de socorro apresentada no manual?',
   'Movimentar a vítima',
   'Manter a calma',
   'Dar água à vítima',
   'Retirar o capacete',
   'B',
   'A sequência começa por manter a calma, seguida por garantir a segurança e pedir socorro.',
   'Manual, p. 41'),
  ('M4-03', 4, 3, 'Qual telefone o manual lista para o SAMU?',
   '190',
   '191',
   '192',
   '193',
   'C',
   'Na tabela do manual, o telefone do SAMU é 192.',
   'Manual, p. 43'),
  ('M4-04', 4, 4, 'A que distância mínima da parte traseira do veículo o manual orienta colocar o triângulo?',
   '10 metros',
   '20 metros',
   '30 metros',
   '50 metros',
   'C',
   'O manual orienta colocar o triângulo ou equipamento similar a pelo menos 30 metros da traseira.',
   'Manual, p. 45'),
  ('M4-05', 4, 5, 'Se não houver risco imediato, o que o manual recomenda fazer com uma vítima de acidente?',
   'Movimentá-la para um local mais confortável',
   'Não movimentá-la e aguardar o socorro',
   'Retirar o capacete para avaliar melhor',
   'Dar água enquanto espera',
   'B',
   'Sem risco imediato, a recomendação é não movimentar a vítima e aguardar a equipe de socorro.',
   'Manual, p. 50'),
  ('M4-06', 4, 6, 'Por que o manual destaca a importância de um curso prático de primeiros socorros?',
   'Porque algumas habilidades de socorro só podem ser adquiridas em treinamentos práticos supervisionados',
   'Porque o curso substitui completamente o sistema profissional de socorro',
   'Porque qualquer pessoa treinada pode substituir equipes de emergência',
   'Porque o curso permite movimentar toda vítima sem avaliação',
   'A',
   'O manual explica que habilidades como compressões torácicas e técnicas de atendimento exigem treinamento prático supervisionado.',
   'Manual, p. 51'),

  ('M5-01', 5, 1, 'Como o Anexo I define acostamento?',
   'Parte diferenciada da via para emergência e, na falta de local apropriado, circulação de pedestres e bicicletas',
   'Faixa exclusiva para ultrapassagens',
   'Área destinada apenas ao estacionamento permanente',
   'Pista separada fisicamente para bicicletas',
   'A',
   'O Anexo I descreve o acostamento como parte diferenciada da via, com usos específicos em emergência e, quando necessário, por pedestres e bicicletas.',
   'Manual, p. 52'),
  ('M5-02', 5, 2, 'Qual é a definição de bicicleta no Anexo I?',
   'Veículo de propulsão humana, com duas rodas',
   'Veículo automotor de duas rodas conduzido em posição montada',
   'Veículo elétrico que se move sobre trilhos',
   'Veículo de tração animal para carga',
   'A',
   'O Anexo I define bicicleta como veículo de propulsão humana dotado de duas rodas.',
   'Manual, p. 52'),
  ('M5-03', 5, 3, 'O que diferencia ciclovia de ciclofaixa nas definições do Anexo I?',
   'Ciclovia é pista separada fisicamente; ciclofaixa é parte da pista delimitada por sinalização',
   'Ciclovia é para pedestres; ciclofaixa é para automóveis',
   'Ambas são definidas como acostamentos',
   'Ciclofaixa é sempre uma via rural não pavimentada',
   'A',
   'O Anexo I descreve ciclovia como pista própria separada fisicamente e ciclofaixa como parte da pista delimitada por sinalização.',
   'Manual, p. 53'),
  ('M5-04', 5, 4, 'Como o Anexo I define cruzamento?',
   'Interseção de duas vias em nível',
   'Passagem subterrânea exclusiva para pedestres',
   'Trecho de via rural sem pavimentação',
   'Mudança de direção em ângulo',
   'A',
   'A definição do Anexo I para cruzamento é a interseção de duas vias em nível.',
   'Manual, p. 53'),
  ('M5-05', 5, 5, 'Qual é a diferença entre parada e estacionamento conforme o Anexo I?',
   'Parada é para embarque/desembarque pelo tempo necessário; estacionamento dura mais que esse tempo',
   'Parada e estacionamento significam a mesma coisa',
   'Estacionamento é apenas para carga e descarga',
   'Parada significa imobilização por pane',
   'A',
   'O Anexo I define parada pelo embarque/desembarque no tempo estritamente necessário; estacionamento excede esse tempo.',
   'Manual, pp. 53 e 55'),
  ('M5-06', 5, 6, 'O que é uma passagem de nível segundo o Anexo I?',
   'Cruzamento em nível entre uma via e uma linha férrea ou trilho de bonde com pista própria',
   'Cruzamento de duas vias em níveis diferentes',
   'Trecho da via destinado à parada de emergência',
   'Passagem exclusiva de pedestres',
   'A',
   'O Anexo I define passagem de nível como cruzamento em nível entre uma via e uma linha férrea ou trilho de bonde com pista própria.',
   'Manual, p. 55')
on conflict (id) do update set
  modulo = excluded.modulo,
  numero = excluded.numero,
  pergunta = excluded.pergunta,
  opcao_a = excluded.opcao_a,
  opcao_b = excluded.opcao_b,
  opcao_c = excluded.opcao_c,
  opcao_d = excluded.opcao_d,
  resposta_correta = excluded.resposta_correta,
  explicacao = excluded.explicacao,
  fonte = excluded.fonte;


create index progresso_transito_modulo_idx
  on public.progresso_transito (modulo);

create index pontuacao_jogos_ranking_idx
  on public.pontuacao_jogos
  (jogo_id, pontos desc, tempo asc, data asc, id asc);

create index comentarios_site_status_data_idx
  on public.comentarios_site (status, data desc);

create index visitas_site_data_idx
  on public.visitas_site (data desc);


-- RLS fica LIGADO em todas as tabelas expostas.
alter table public.jogadores enable row level security;
alter table public.questoes enable row level security;
alter table public.progresso_transito enable row level security;
alter table public.jogos enable row level security;
alter table public.visitas_site enable row level security;
alter table public.comentarios_site enable row level security;
alter table public.conteudos_site enable row level security;
alter table public.pontuacao_jogos enable row level security;


-- Remove privilégios anteriores/default de PUBLIC e dos papéis cliente.
-- Em seguida são concedidos apenas os privilégios necessários abaixo.
revoke all privileges on table
  public.jogadores,
  public.questoes,
  public.progresso_transito,
  public.jogos,
  public.pontuacao_jogos,
  public.visitas_site,
  public.comentarios_site,
  public.conteudos_site
from public, anon, authenticated;

grant usage on schema public to anon, authenticated;


-- Perfil: cada conta autenticada lê e altera somente seu próprio perfil.
create policy jogadores_select_proprio
  on public.jogadores for select to authenticated
  using (id = (select auth.uid()));

create policy jogadores_insert_proprio
  on public.jogadores for insert to authenticated
  with check (
    id = (select auth.uid())
    and lower(email) = lower((select auth.jwt() ->> 'email'))
  );

create policy jogadores_update_proprio
  on public.jogadores for update to authenticated
  using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and lower(email) = lower((select auth.jwt() ->> 'email'))
  );


-- QUESTÕES: leitura pública; RLS permanece ligada; sem escrita para o cliente.
create policy questoes_leitura_publica
  on public.questoes for select to anon, authenticated
  using (true);


-- PROGRESSO: gravação e leitura exigem autenticação e ficam restritas ao próprio jogador.
create policy progresso_select_proprio
  on public.progresso_transito for select to authenticated
  using (jogador_id = (select auth.uid()));

create policy progresso_insert_proprio
  on public.progresso_transito for insert to authenticated
  with check (jogador_id = (select auth.uid()));

create policy progresso_update_proprio
  on public.progresso_transito for update to authenticated
  using (jogador_id = (select auth.uid()))
  with check (jogador_id = (select auth.uid()));


-- Catálogo dos jogos: leitura pública, sem escrita pelo cliente.
create policy jogos_leitura_publica
  on public.jogos for select to anon, authenticated
  using (true);


-- Pontuação: o jogador lê apenas seus registros e só pode inserir em seu nome.
create policy pontuacao_select_propria
  on public.pontuacao_jogos for select to authenticated
  using (jogador_id = (select auth.uid()));

create policy pontuacao_insert_propria
  on public.pontuacao_jogos for insert to authenticated
  with check (jogador_id = (select auth.uid()));


-- Comentários publicados são públicos; usuário autenticado vê os próprios também.
create policy comentarios_leitura_publica
  on public.comentarios_site for select to anon, authenticated
  using (status = 'publicado');

create policy comentarios_leitura_propria
  on public.comentarios_site for select to authenticated
  using (jogador_id = (select auth.uid()));

create policy comentarios_insert_proprio
  on public.comentarios_site for insert to authenticated
  with check (
    jogador_id = (select auth.uid())
    and status = 'pendente'
    and apelido = (
      select p.apelido
      from public.jogadores as p
      where p.id = (select auth.uid())
    )
  );


-- Conteúdo do site: leitura pública somente quando publicado; cliente não escreve.
create policy conteudos_leitura_publica
  on public.conteudos_site for select to anon, authenticated
  using (publicado = true);

-- visitas_site não recebe política nem grant para anon/authenticated:
-- o navegador não pode gravar visitas diretamente.


-- Grants de tabela/coluna. Grants SQL e políticas RLS são controles separados;
-- ambos são necessários para a solicitação ser permitida.
grant select on public.questoes to anon, authenticated;
grant select on public.jogos to anon, authenticated;
grant select on public.conteudos_site to anon, authenticated;

grant select on public.jogadores to authenticated;
grant insert (id, nome, email, apelido)
  on public.jogadores to authenticated;
grant update (nome, email, apelido)
  on public.jogadores to authenticated;

grant select on public.progresso_transito to authenticated;
grant insert (jogador_id, modulo, acertos, erros)
  on public.progresso_transito to authenticated;
grant update (acertos, erros, data)
  on public.progresso_transito to authenticated;

grant select (id, apelido, comentario, status, data)
  on public.comentarios_site to anon, authenticated;
grant insert (jogador_id, apelido, comentario)
  on public.comentarios_site to authenticated;

grant select on public.pontuacao_jogos to authenticated;
grant insert (jogador_id, jogo_id, pontos, fase, tempo)
  on public.pontuacao_jogos to authenticated;

-- Não há GRANT em progresso_transito_id_seq:
-- essa tabela não tem coluna id nem sequência. IDs das tabelas de pontuação/comentários
-- são IDENTITY; o cliente recebe somente privilégios de tabela/coluna necessários.


-- Para cada jogo, escolhe primeiro a melhor jogada de cada jogador.
-- Empates individuais: mais pontos, menor tempo, data mais antiga, menor ID.
-- Depois classifica jogadores e mantém somente o top 10 de pessoas distintas.
create or replace view public.ranking_jogos
with (security_invoker = false)
as
with melhores_por_jogador as (
  select
    pj.jogo_id,
    pj.jogador_id,
    pj.pontos,
    pj.fase,
    pj.tempo,
    pj.data,
    row_number() over (
      partition by pj.jogo_id, pj.jogador_id
      order by
        pj.pontos desc,
        pj.tempo asc,
        pj.data asc,
        pj.id asc
    ) as melhor_do_jogador
  from public.pontuacao_jogos as pj
),
classificacao as (
  select
    row_number() over (
      partition by mpj.jogo_id
      order by
        mpj.pontos desc,
        mpj.tempo asc,
        mpj.data asc,
        mpj.jogador_id asc
    ) as posicao,
    mpj.jogo_id,
    j.nome_do_jogo,
    p.apelido,
    mpj.pontos,
    mpj.fase,
    mpj.tempo,
    mpj.data
  from melhores_por_jogador as mpj
  join public.jogos as j on j.id = mpj.jogo_id
  join public.jogadores as p on p.id = mpj.jogador_id
  where mpj.melhor_do_jogador = 1
)
select
  posicao,
  jogo_id,
  nome_do_jogo,
  apelido,
  pontos,
  fase,
  tempo,
  data
from classificacao
where posicao <= 10;

revoke all privileges on table public.ranking_jogos
  from public, anon, authenticated;
grant select on public.ranking_jogos to anon, authenticated;

commit;
