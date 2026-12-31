/** Recados do Cigano Pablo: 30 do livro e 30 de agrado, em revezamento. Todo número e toda oferenda saíram do próprio livro. */
import type { FotoAgrado, Tema } from './caminhos.js';

export type TipoDeRecado = 'livro' | 'agrado' | 'jogo' | 'recarga';
export interface Recado { tipo: TipoDeRecado; marca: string; chamada: string; texto: string; botao: string; foto?: FotoAgrado; /** O que o botão escreve no campo da conversa. */ pedido?: string }

type Linha = [marca: string, chamada: string, texto: string, botao: string, foto?: FotoAgrado];

const LIVRO: Linha[] = [
  ['Livro da casa', 'Eu falo do que está escrito', 'São 3.985 páginas de fundamento. É dali que sai o que eu digo nesta mesa.', 'Quero o livro'],
  ['Cigano Pablo', 'O meu nome está nas páginas', 'Na saudação que abre a mesa e entre os ciganos das falanges.', 'Me encontrar no livro'],
  ['Tarô da casa', 'As 78 cartas, traduzidas uma por uma', 'O que cada carta diz e como se lê de três em três, com o coringa no fim.', 'Estudar o tarô'],
  ['Povo cigano', 'Quem são os ciganos da estrada', 'Os pontos, os nomes e a mesa: toalha, vela, incenso, taça e moeda.', 'Conhecer o povo cigano'],
  ['Prosperidade', 'Sete frutas, sete moedas, sete velas', 'O trabalho de dinheiro com o povo cigano, com cada material e o modo de fazer.', 'Ver o trabalho'],
  ['Faça a conta', 'Menos de 10 centavos a página', 'R$ 387 uma vez só, e o livro é seu. Sem mensalidade.', 'Quero por R$ 387'],
  ['Oração', 'As palavras que abrem a minha mesa', 'A saudação, a oração e o chamado do nome, do jeito que se diz.', 'Ler a oração'],
  ['Baralho cigano', 'Por que chamam de cigano', 'A história verdadeira das 36 cartas e o sentido de cada uma.', 'Saber a história'],
  ['Papo reto', 'Pare de juntar pedaço', 'Um recorte aqui, um áudio ali, e nada fecha. Aqui são doze partes, na ordem certa.', 'Quero tudo junto'],
  ['Ebós', '666 ebós num livro só', 'Item, quantidade e finalidade. Chega de receita pela metade na internet.', 'Ver o livro dos ebós'],
  ['Amor', 'Mamão, mel e fita colorida', 'O axé cigano para união de casal está lá, com o modo de fazer.', 'Ver os trabalhos de amor'],
  ['Proteção', 'A estrela atrás da porta', 'Cinco pontas, um olho no meio e um copo com água: o axé dos Ciganos da Estrada.', 'Proteger a minha casa'],
  ['Oferendas', '81 oferendas, uma por uma', 'O que levar, onde deixar e para quem.', 'Ver as oferendas'],
  ['Búzios', 'Jogou e caiu Obará. E agora?', 'Quem responde, o que fala, o que pede. Os odùs do jogo, um por um.', 'Estudar os búzios'],
  ['Ifá', 'Os 256 odùs, um por um', 'Com os itans, os conselhos e o ebó de cada um.', 'Conhecer os 256 odùs'],
  ['Caminhos', 'Estrada fechada também se estuda', 'Abertura de caminhos e prosperidade, com o que usar e o cuidado de cada trabalho.', 'Abrir os caminhos'],
  ['Atende gente?', 'Quem consulta com você percebe', 'Quem responde com fundamento é procurado de novo. Tenha onde conferir.', 'Ter no meu acervo'],
  ['Orí', 'Antes de todos, a sua cabeça', 'Orí vem primeiro. O destino, a escolha e o borí, explicados com calma.', 'Cuidar do meu Orí'],
  ['Folha e vela', 'Que banho? Que vela? Que dia?', 'Banhos, defumações e velas, como a tradição manda.', 'Ver banhos e velas'],
  ['São Cipriano', 'O feiticeiro que virou santo', 'O grande livro dele está aqui dentro: orações, segredos e a arte das cartas.', 'Abrir São Cipriano'],
  ['Orixás', 'Quem é quem no axé', 'Cor, folha, comida, quizila e fundamento de cada orixá.', 'Conhecer os orixás'],
  ['Runas', 'Pedra que fala', 'O alfabeto antigo de 24 runas, o sentido de cada uma e a maneira de lançar.', 'Aprender as runas'],
  ['Começando agora', 'Entre pela porta certa', 'Sem susto e sem preconceito: a religião pela raiz, desde o começo.', 'Começar a estudar'],
  ['Exu e Pombagira', 'Quem estuda não tem medo', 'Conheça os dois pela tradição, e não pelo que inventaram deles.', 'Quero entender'],
  ['No seu celular', 'Livro de estrada', 'É PDF. Lê no ônibus, na cama ou na beira da fogueira.', 'Quero no celular'],
  ['Iyámi', 'Respeito é o primeiro passo', 'As Mães Feiticeiras e a sociedade Ògbóni, sem medo e sem invenção.', 'Ler sobre as Iyámi'],
  ['Doze partes', 'De Ifá à Goetia', 'Orixás, Exu e Pombagira, Orí, Jurema, espíritos, ebós, São Cipriano e oráculos.', 'Ver as doze partes'],
  ['Numerologia e Cabala', 'Seu nome tem conta', 'Os números do nome, os 72 anjos e a conta passo a passo.', 'Fazer minha conta'],
  ['Presente', 'Para quem é do santo', 'Tem alguém de axé na família? Este é presente para a vida inteira.', 'Dar de presente'],
  ['A raiz da consulta', 'O livro que serve de base a esta casa', 'As respostas daqui bebem desta fonte. Agora ela pode ser sua.', 'Beber da fonte'],
];

const AGRADO: Linha[] = [
  ['Agrado ao cigano', 'Uma vela para a minha mesa', 'De qualquer cor, menos preta: assim o livro ensina.', 'Acender a vela', 'vela'],
  ['Moedas douradas', 'Sete moedas, bem limpas', 'Vão na oferenda do povo cigano, junto das frutas e do mel.', 'Deixar as moedas', 'moedas'],
  ['Frutas doces', 'Sete frutas, sete sabores', 'Canela, cravo, mel e fita colorida em volta. Mesa de cigano é farta.', 'Oferecer as frutas', 'maca'],
  ['Incenso', 'A fumaça chega antes da palavra', 'Um incenso aceso faz parte da mesa cigana.', 'Acender o incenso', 'fumaca'],
  ['Taça com água', 'Água limpa na mesa', 'Simples assim. E nunca pode faltar respeito.', 'Pôr a taça', 'taca'],
  ['Flores', 'Cigano gosta de flor', 'Na mesa, ao lado do baralho e da vela.', 'Oferecer as flores', 'rosas'],
  ['Palavra dada', 'A palavra serviu?', 'Então agradeça a quem falou com você.', 'Agradecer', 'coracao'],
  ['A casa', 'Ajude a manter a fogueira acesa', 'Seu agrado ajuda a casa a continuar de pé.', 'Ajudar a casa', 'mesa'],
  ['Baralho', 'Baralho de cigano não se empresta', 'Guarda-se em pano ou caixa. Ofereça um só para mim.', 'Oferecer um baralho', 'cartas'],
  ['Cristal', 'Pedra na mesa, olho atento', 'Os cristais fazem companhia às cartas.', 'Oferecer um cristal', 'esfera'],
  ['Favor trocado', 'Quem recebe também oferece', 'É assim na estrada, é assim na fogueira.', 'Fazer a minha parte', 'coracao'],
  ['Meia-noite', 'A hora em que a estrada cala', 'Uma vela acesa também é companhia.', 'Acender a vela', 'vela'],
  ['Mesa posta', 'Tudo no lugar certo', 'Toalha, vela, incenso, taça e flor. Quem monta a mesa sabe por que está montando.', 'Montar a mesa', 'mesa'],
  ['Conquista', 'Deu certo?', 'Vitória boa se divide. Conte para mim e comemore do seu jeito.', 'Comemorar', 'maca'],
  ['Casa simples', 'Pouco também é muito', 'O que vale é a mão que oferece.', 'Escolher o valor', 'coracao'],
  ['Estrela', 'Cinco pontas e um olho no meio', 'O axé dos Ciganos da Estrada pede uma vela ao amanhecer. Deixe a sua.', 'Acender a vela', 'vela'],
  ['Mel', 'Adoce a minha mesa', 'O livro manda regar as frutas com mel, sem economia.', 'Oferecer as frutas', 'maca'],
  ['Liberdade', 'Dinheiro é ferramenta, não é dono', 'Cigano sabe disso. Mas moeda bem dada tem o seu valor.', 'Deixar as moedas', 'moedas'],
  ['Memória', 'Lembrou de mim na hora boa?', 'Muita gente só lembra no aperto. Quem lembra na alegria é amigo.', 'Lembrar do Pablo', 'coracao'],
  ['Fogueira', 'Sente-se. O fogo está bom', 'O povo cigano acampa e acende a fogueira para trabalhar. Assim cantam os pontos.', 'Pôr a minha vela', 'vela'],
  ['Corte com a esquerda', 'A mão que corta o baralho', 'É quase sempre a esquerda. A que oferece é a do coração.', 'Oferecer um baralho', 'cartas'],
  ['Perfume da mesa', 'Canela e cravo', 'Sete lascas de uma, sete da outra. Quem chega sente de longe.', 'Oferecer o incenso', 'fumaca'],
  ['Palavra e gesto', 'Eu falei. E você?', 'Uma vela, uma flor, uma moeda. Escolha o que é a sua cara.', 'Escolher o agrado', 'coracao'],
  ['Santa Sara', 'Os ciganos seguem com ela', 'É Santa Sara Kali quem conduz, dizem os pontos. Uma flor em respeito.', 'Oferecer as flores', 'rosas'],
  ['Prata e punhal', 'Três moedas na mesa do Zartur', 'Taça, sal grosso, punhal e moeda. O livro conta. Eu guardo as minhas também.', 'Deixar as moedas', 'moedas'],
  ['Elegância', 'Cigano se recebe bem', 'Toalha bonita, taça limpa e vela firme.', 'Montar a mesa', 'mesa'],
  ['Olho no destino', 'Salve o grande olho do destino', 'Está na saudação que abre a minha mesa.', 'Oferecer um cristal', 'esfera'],
  ['Praça bonita', 'Lugar limpo e alegre', 'É onde o livro manda deixar o que é do povo cigano. Flor combina.', 'Oferecer as flores', 'rosas'],
  ['Copo d’água', 'Atrás da porta, com respeito', 'Água também é oferenda.', 'Pôr a taça', 'taca'],
  ['Gratidão', 'Eu não esqueço quem me agrada', 'Palavra dada é palavra guardada.', 'Agradecer ao Pablo', 'coracao'],
];

const monta = (tipo: 'livro' | 'agrado', linhas: Linha[]): Recado[] =>
  linhas.map(([marca, chamada, texto, botao, foto]) => ({ tipo, marca, chamada, texto, botao, foto }));

export const RECADOS: Record<'livro' | 'agrado', Recado[]> = { livro: monta('livro', LIVRO), agrado: monta('agrado', AGRADO) };

/** Agrado e livro se revezam, e o agrado abre a volta; cada lista só repete depois da volta completa. */
export function proximoRecado(vez: number): Recado {
  const lista = RECADOS[vez % 2 === 0 ? 'agrado' : 'livro'];
  return lista[Math.floor(vez / 2) % lista.length];
}

type Trio = { livro: Omit<Recado, 'tipo'>; jogo: Omit<Recado, 'tipo'>; agrado: Omit<Recado, 'tipo'> };
/** Para cada assunto, o que o livro tem, o jogo que responde e a oferenda que combina. */
export const POR_TEMA: Partial<Record<Tema, Trio>> = {
  amor: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Há axé cigano para casal', texto: 'Mamão, mel e fitas coloridas, com o modo de fazer. Está no livro, junto dos outros trabalhos de amor.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Ainda ficou dúvida?', chamada: 'As cartas mostram o outro lado', texto: 'Três do baralho cigano, lidas uma por uma, sobre você e essa pessoa.', botao: 'Pedir as três cartas', pedido: 'Jogue o baralho cigano para mim sobre essa pessoa e eu', foto: 'cartas' },
    agrado: { marca: 'Assunto de coração', chamada: 'Flores na minha mesa', texto: 'É assim que se fala de amor com cigano.', botao: 'Oferecer as flores', foto: 'rosas' },
  },
  dinheiro: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'O povo cigano tem trabalho para dinheiro', texto: 'Sete frutas, sete moedas, canela, cravo e mel. Está no livro, com cada quantidade.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer olhar mais fundo?', chamada: 'Deixe os búzios falarem do seu bolso', texto: 'Duas caídas, dois odùs, e o que cada um diz sobre dinheiro.', botao: 'Pedir os búzios', pedido: 'Jogue os búzios para mim sobre a minha vida financeira', foto: 'moedas' },
    agrado: { marca: 'Moeda na mesa', chamada: 'Sete moedas douradas', texto: 'Elas enfeitam a oferenda do povo cigano.', botao: 'Deixar as moedas', foto: 'moedas' },
  },
  trabalho: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Porta fechada tem fundamento', texto: 'Abertura de caminhos, emprego e negócio, com o que se usa e como se faz.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer ver o passo seguinte?', chamada: 'Sete cartas sobre o seu trabalho', texto: 'Duas respostas e o coringa, que confirma ou corrige.', botao: 'Pedir as sete cartas', pedido: 'Tire as cartas do tarot para mim sobre o meu trabalho', foto: 'cartas' },
    agrado: { marca: 'Estrada aberta', chamada: 'Frutas doces na mesa', texto: 'Mesa de cigano é farta. Ajude a compor a minha.', botao: 'Oferecer as frutas', foto: 'maca' },
  },
  familia: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Casa em paz começa na cabeça', texto: 'Orí e borí: o cuidado com a cabeça de cada um, explicado passo a passo.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer ouvir mais?', chamada: 'O que os búzios dizem da sua casa', texto: 'Duas caídas, com o conselho de cada odù.', botao: 'Pedir os búzios', pedido: 'Jogue os búzios para mim sobre a minha família', foto: 'cartas' },
    agrado: { marca: 'Pela sua casa', chamada: 'Uma vela acesa', texto: 'Simples e firme, pela sua casa.', botao: 'Oferecer uma vela', foto: 'vela' },
  },
  protecao: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'A estrela atrás da porta', texto: 'O axé dos Ciganos da Estrada para proteção e harmonia, do jeito que se faz.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Quer saber de onde vem?', chamada: 'Pergunte ao Ifá', texto: 'Um dos 256 odùs responde, com o conselho e o cuidado.', botao: 'Consultar o Ifá', pedido: 'Consulte o Ifá para mim sobre a minha proteção', foto: 'esfera' },
    agrado: { marca: 'Quem guarda também gosta', chamada: 'Uma vela ao amanhecer', texto: 'É assim que os Ciganos da Estrada pedem.', botao: 'Acender a vela', foto: 'vela' },
  },
  fe: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Você perguntou o que o livro responde', texto: 'Ciganos, Exu, orixás e os 256 odùs. A raiz do que você ouviu aqui está lá, inteira.', botao: 'Abrir o livro' },
    jogo: { marca: 'Quer ir além?', chamada: 'Deixe um odù falar com você', texto: 'O Ifá é lançado aqui mesmo, na conversa.', botao: 'Consultar o Ifá', pedido: 'Consulte o Ifá para mim sobre o meu caminho espiritual', foto: 'esfera' },
    agrado: { marca: 'Para a mesa do Pablo', chamada: 'Incenso aceso', texto: 'Faz parte da mesa cigana, como o livro conta.', botao: 'Acender o incenso', foto: 'fumaca' },
  },
  decisao: {
    livro: { marca: 'Sobre o que você perguntou', chamada: 'Orí escolhe antes de você', texto: 'O livro mostra como a tradição cuida da cabeça antes de uma decisão grande.', botao: 'Conhecer o livro' },
    jogo: { marca: 'Está entre dois caminhos?', chamada: 'Três moedas, seis linhas, um conselho', texto: 'O I Ching é o jogo de quem está para decidir.', botao: 'Jogar as moedas', pedido: 'Jogue as três moedas para mim sobre essa decisão', foto: 'moedas' },
    agrado: { marca: 'Dois caminhos', chamada: 'Uma vela onde a estrada se divide', texto: 'Deixe a sua acesa.', botao: 'Oferecer uma vela', foto: 'vela' },
  },
};

export interface MomentoDoRecado {
  vez: number;
  /** Primeiro nome de quem está na conta; vazio para visitante. */
  nome: string;
  /** Assunto da última pergunta desta visita; sem pergunta, sem assunto. */
  tema?: Tema;
  creditos?: number;
  /** Quantas respostas já chegaram e quantos recados apareceram desde a última. */
  respostas?: number;
  passo?: number;
}

/** O recado certo para o momento: depois da pergunta, fala do assunto dela; sem pergunta, segue a volta dos 60. */
export function escolherRecado(m: MomentoDoRecado): Recado | null {
  // Na hora da dor, não se vende nada.
  if (m.tema === 'saude') return null;
  const passo = m.passo ?? 0;
  if (m.tema && m.creditos !== undefined && m.creditos < 5 && passo === 0) {
    return {
      tipo: 'recarga', marca: m.nome ? `${m.nome}, a conversa parou aqui` : 'A conversa parou aqui', chamada: 'Ficou pergunta no ar?',
      texto: 'Os seus créditos não chegam para a próxima consulta. A Recarga começa em R$ 49, com 10 consultas.', botao: 'Continuar a conversa', foto: 'fumaca',
    };
  }
  const trio = m.tema && POR_TEMA[m.tema];
  if (trio) {
    const ordem = (['livro', 'jogo', 'agrado'] as const).filter((t) => t !== 'jogo' || (m.creditos ?? 0) >= 5);
    // Um do assunto, um geral, outro do assunto… sem repetir; depois só os gerais.
    const doAssunto = passo % 2 === 0 ? passo / 2 : ordem.length;
    const tipo = ordem[(doAssunto + Math.max(0, (m.respostas ?? 1) - 1)) % ordem.length];
    const r = trio[tipo];
    if (doAssunto < ordem.length) return { tipo, ...r, marca: m.nome ? `${m.nome}, ${r.marca[0].toLowerCase()}${r.marca.slice(1)}` : r.marca };
  }
  return proximoRecado(m.vez);
}

export const AGRADO_LINK = 'https://livepix.gg/portalvipbrasil';
export const AGRADO_AVISO =
  'O agrado pelo LivePix é voluntário. Não dá créditos, não muda nem apressa a consulta e não garante pedido, proteção ou resultado.';

/** Cada agrado vem da mesa cigana e das oferendas do povo cigano no livro da casa. */
export const AGRADOS: Array<{ nome: string; texto: string; valor: string; foto: FotoAgrado; temas?: Tema[] }> = [
  { nome: 'Vela colorida', texto: 'De qualquer cor, menos preta.', valor: 'R$ 10', foto: 'vela', temas: ['familia', 'decisao', 'protecao'] },
  { nome: 'Incenso', texto: 'Aceso antes de abrir as cartas.', valor: 'R$ 15', foto: 'fumaca', temas: ['fe'] },
  { nome: 'Taça com água', texto: 'Água limpa ao lado da vela.', valor: 'R$ 20', foto: 'taca' },
  { nome: 'Frutas doces', texto: 'Sete, com canela, cravo e mel.', valor: 'R$ 30', foto: 'maca', temas: ['trabalho'] },
  { nome: 'Flores', texto: 'Para enfeitar a mesa cigana.', valor: 'R$ 40', foto: 'rosas', temas: ['amor'] },
  { nome: 'Cristal', texto: 'Companhia das cartas.', valor: 'R$ 50', foto: 'esfera' },
  { nome: 'Baralho', texto: 'Só meu, guardado em pano.', valor: 'R$ 60', foto: 'cartas' },
  { nome: 'Moedas douradas', texto: 'Sete, em volta das frutas.', valor: 'R$ 70', foto: 'moedas', temas: ['dinheiro'] },
  { nome: 'Mesa cigana', texto: 'Toalha, vela, incenso, taça e flor.', valor: 'R$ 150', foto: 'mesa' },
  { nome: 'Do seu coração', texto: 'Você escolhe quanto. Eu agradeço igual.', valor: 'Livre', foto: 'coracao' },
];

/** O que combina com o assunto da pessoa vem primeiro. */
export const agradosPara = (tema?: Tema) => [...AGRADOS].sort((a, b) => Number(Boolean(tema && b.temas?.includes(tema))) - Number(Boolean(tema && a.temas?.includes(tema))));
