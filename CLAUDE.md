# Calendário SavyGO

Site estático em index.html. Os eventos ficam no script dessa página.

Sempre que mudar qualquer evento em index.html, rode `node gerar-agenda.js` e faça commit também de calendario.ics e principais.ics. São as agendas que as pessoas assinam no Google e na Apple.

Nunca mude o id de um evento que já existe nem o nome desses dois arquivos: as assinaturas dependem deles.

Aba Trocas: trocas.js e pokemon-trocas.js, com dados no Firebase. Única mudança permitida neles na atualização semanal: quando um evento já iniciado estrear um traje que não está em pokemon-trocas.js, acrescente uma linha no fim da lista com o próximo id livre, por exemplo ["Tangela com traje festivo 2026",20999,"img/tangela",0], com a imagem em img/. Nunca mude nem reaproveite ids. Do mesmo jeito, se o jogo lançar um fundo de localidade ou de evento novo, acrescente no fim de fundos.js com o próximo id livre e a miniatura 120x120 em img/f/ID.jpg. Depois de mudar qualquer um desses .js, rode `node versao.js` e faça commit de index.html junto: ele troca o ?v= dos scripts, para os celulares baixarem a versão nova. Não envie trocas.js, pokemon-trocas.js nem fundos.js para a cópia no artifact: lá a aba some sozinha, porque o Firebase não funciona.

Living Dex (livedex.js, lista [bit, id, nome, nº da Pokédex, 0 se ainda não chegou ao GO]): quando um Pokémon da lista estrear no Pokémon GO, tire o 0 do fim da linha dele. Nunca mude nem reaproveite o bit; Pokémon ou forma regional nova entra no fim com o próximo bit livre e a imagem 96x96 em img/t/ID.png e img/t/IDs.png. Rode `node versao.js` depois. Fêmeas com visual diferente têm id como "25f" e imagens img/t/25f.png e img/t/25fs.png. Não envie livedex.js para a cópia no artifact.

Os meses das abas (MS em index.html) andam sozinhos: sempre o mês atual e os dois seguintes. Garanta que haja eventos cadastrados para esses três meses.
Aba Regionais da Living Dex: window.PKR em livedex.js lista os exclusivos de região do GO; variações (Vivillon, Flabébé, Shellos...) são linhas com "r" no fim e imagem img/t/ID.png. Se o jogo lançar um regional novo, acrescente o número em PKR (ou as variações no fim da lista, com o próximo bit).
Totais da Living Dex por modalidade contam só o que já saiu no GO (window.PKA no fim de livedex.js). Na atualização semanal rode `node disponiveis.js` (busca Leek Duck e game master da PokeMiners) e depois `node versao.js`.
Formas da Living Dex seguem a Pokédex do GO (espelho: pokemondb.net/go/pokedex + Leek Duck). Linhas com "a" no 6º campo são formas especiais (Origem, Therian, Unown, Spinda, Castform, Rotom...); o 7º campo é o código da forma no GO (ex.: "ORIGIN"), que o disponiveis.js usa para saber se já tem brilhante/sombroso. Variações com "r" (Vivillon, Flabébé, Furfrou, Oricorio...) aparecem em todas as modalidades menos Sombroso e Purificado, no lugar da linha única. 100%, 0%, XXL e XXS usam a mesma lista do Normal; Brilhante 100% a do Brilhante. Forma nova do jogo entra no fim da lista com o próximo bit.
