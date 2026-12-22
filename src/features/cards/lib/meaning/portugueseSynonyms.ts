/**
 * Palavras e expressões que dizem a mesma coisa em português.
 *
 * Cada linha é `palavra em inglês | jeitos de dizer`. A primeira parte é a trava: o grupo só vale quando a frase em
 * inglês tem aquela palavra. É ela que deixa "celular" valer por "telefone" em "phone" sem que "conseguir", "poder" e
 * "saber" virem a mesma coisa em qualquer frase: isso só acontece onde o inglês diz "can". Sem trava, o grupo vale sempre.
 *
 * Verbo entra no infinitivo; o tempo e a pessoa são conferidos à parte. `~` no fim da linha marca expressão de tempo,
 * lugar ou jeito, que pode mudar de lugar na frase ("Hoje eu tive…" = "Eu tive… hoje").
 */
const SOURCE = `
| hoje à noite, esta noite, essa noite, de noite hoje ~
| ontem à noite, ontem de noite, na noite passada, noite passada, na noite de ontem ~
last night | ontem à noite, essa noite, esta noite, de noite ontem ~
this morning | esta manhã, essa manhã, nesta manhã, nessa manhã, hoje de manhã, hoje pela manhã, hoje cedo ~
this weekend | este fim de semana, neste fim de semana, nesse fim de semana, esse fim de semana, no fim de semana ~
| semana passada, na semana passada, na última semana ~
| mês passado, no mês passado, no último mês ~
| ano passado, no ano passado, no último ano ~
| semana que vem, na semana que vem, próxima semana, na próxima semana, para a próxima semana, para a semana que vem, na semana seguinte ~
| mês que vem, no mês que vem, próximo mês, no próximo mês ~
| ano que vem, no ano que vem, próximo ano, no próximo ano ~
morning | de manhã, pela manhã, na parte da manhã, da manhã, à parte da manhã, de manhãzinha ~
afternoon | à tarde, de tarde, pela tarde, da tarde, na parte da tarde ~
night,evening | à noite, de noite, pela noite, da noite ~
every day | todo dia, todos os dias, diariamente, todo santo dia, cada dia ~
every week | toda semana, todas as semanas, semanalmente ~
every morning | toda manhã, todas as manhãs, todo dia de manhã, todos os dias de manhã ~
every night | toda noite, todas as noites, todo dia à noite, todos os dias à noite ~
every year | todo ano, todos os anos, anualmente ~
all day | o dia todo, o dia inteiro, todo o dia, durante todo o dia, durante o dia todo ~
all night | a noite toda, a noite inteira, durante a noite toda ~
weekends,weekend | nos fins de semana, no fim de semana, nos finais de semana, no final de semana, aos fins de semana, aos finais de semana, fim de semana, final de semana, em finais de semana ~
now,right now,moment | agora, neste momento, nesse momento, no momento, agora mesmo, neste exato momento, já ~
right now | agora, neste instante, atualmente ~
later | mais tarde, depois, logo mais, outra hora ~
soon | em breve, logo, daqui a pouco, já já, dentro de pouco tempo, daqui a pouquinho ~
again,once more,one more time | de novo, novamente, outra vez, mais uma vez, denovo ~
sometimes | às vezes, de vez em quando, algumas vezes, por vezes ~
often | frequentemente, com frequência, muitas vezes, costumeiramente ~
usually,normally | normalmente, geralmente, em geral, de costume, habitualmente, usualmente, na maioria das vezes ~
always | sempre, o tempo todo ~
never | nunca, jamais ~
hardly ever,rarely,seldom | quase nunca, raramente, dificilmente, mal ~
already | já ~
finally | finalmente, enfim, por fim ~
immediately | imediatamente, na hora, na mesma hora, de imediato, agora mesmo ~
probably | provavelmente, é provável que, possivelmente ~
maybe,might,may | talvez, quem sabe, pode ser que, pode ser, possivelmente ~
together | juntos, juntas, junto, junta ~
outside | lá fora, aí fora, do lado de fora, no lado de fora, fora ~
inside | lá dentro, do lado de dentro, dentro ~
upstairs | lá em cima, no andar de cima, em cima ~
downstairs | lá embaixo, no andar de baixo, embaixo ~
over there,there | ali, lá, logo ali, por ali, ali adiante, aí ~
here | aqui, por aqui, cá ~
near here,nearby,around here | perto daqui, aqui perto, por aqui, por perto, próximo daqui, nas proximidades, próximo ~
please | por favor, por gentileza, faz favor, faça o favor, pfv, pf, pfvr, favor ~
thank you,thanks | agradecer, obrigado, obrigada, valeu, muito obrigado, muito obrigada, brigado, brigada, grato, grata, agradecido, obg
thank you so much,thank you very much,thanks a lot | muito obrigado, muito obrigada, muitíssimo obrigado, muitíssimo obrigada, obrigado mesmo, obrigada mesmo, valeu mesmo, valeu demais, muito grato, muito grata, brigadão, obrigadão
sorry,excuse me,pardon | desculpe, desculpa, me desculpe, me desculpa, desculpe-me, perdão, foi mal, sinto muito, lamento, me perdoe, desculpas, peço desculpas, mil desculpas
excuse me | com licença, licença, desculpe, dá licença
hello,hi,hey | olá, oi, e aí, opa, alô, ei
bye,goodbye | tchau, adeus, até logo, até mais, tchauzinho
see you | te ver, nos ver, se ver, até
how are you | como vai você, como você está, como você vai, como tu está, como cê tá, como que você está, como está você, como estás, como você tem passado, tudo bem com você, tudo bem contigo
good | bom, legal, bacana, ótimo
great | ótimo, excelente, maravilhoso, incrível, muito bom, grande, fantástico
nice | bom, legal, agradável, bacana, simpático, bonito, lindo
nice trip,good trip | boa viagem, tenha uma boa viagem, faça uma boa viagem
beautiful | lindo, bonito, belo, maravilhoso
pretty | bonito, lindo, belo
amazing,awesome | incrível, maravilhoso, fantástico, sensacional, demais, espetacular, ótimo
terrible,awful | terrível, horrível, péssimo
bad | ruim, mau
happy,glad | feliz, contente, alegre
sad | triste, chateado
angry,mad | bravo, brabo, irritado, zangado, com raiva, furioso, nervoso, puto
angry with me,mad at me | bravo comigo, irritado comigo, zangado comigo, com raiva de mim, brabo comigo, chateado comigo, nervoso comigo
tired | cansado, exausto
exhausted | exausto, esgotado, muito cansado, morto de cansaço
sick,ill | doente, mal, adoentado, enfermo
nervous | nervoso, ansioso, apreensivo
excited | animado, empolgado, ansioso, entusiasmado
worried | preocupado, aflito
scared,afraid | com medo, assustado, ter medo
busy | ocupado, atarefado, cheio de coisas para fazer
busy day | dia cheio, dia corrido, dia ocupado, dia agitado, dia movimentado
boring,bored | chato, entediante, tedioso, monótono, maçante
funny | engraçado, divertido, cômico
strange,weird | estranho, esquisito
cheap,cheaper | barato, em conta
smart,intelligent | inteligente, esperto
important | importante, relevante
delicious | delicioso, gostoso, uma delícia
easy | fácil, simples
difficult,hard | difícil, complicado, duro
big,large | grande, enorme
small,little | pequeno, pequenininho
kind | gentil, bondoso, bonzinho, amável
friendly | simpático, amigável, amigável, gente boa, amistoso, dócil, receptivo
quiet | silencioso, quieto, tranquilo, calmo, sossegado
calm | calmo, tranquilo
crowded | cheio, lotado, movimentado
full | cheio, lotado
dirty | sujo, imundo
correct,right | certo, correto
you are right,you're right,i am right | estar certo, ter razão, estar correto, estar com a razão
you are wrong,you're wrong | estar errado, estar enganado, não ter razão
wrong | errado, incorreto, enganado
wrong number | número errado, foi engano, é engano, ligou errado, engano
fast,faster,fastest,quickly | rápido, rapidamente, depressa, veloz, ligeiro
most of | a maioria, a maior parte, grande parte, quase tudo, quase todo
mess | bagunça, zona, desordem, confusão
timeline | cronograma, prazo, calendário
slowly,slower,slow | devagar, lentamente, lento, com calma
loud,loudly | alto, bem alto
early | cedo, mais cedo, adiantado
very,really,so,quite,pretty,much,extremely | muito, bem, bastante, super, tão, demais, realmente, muitíssimo, pra caramba, mesmo
too | demais, muito, excessivamente, demasiado, em excesso
too much,too many | demais, muito, em excesso, exageradamente
a lot,a lot of,lots,much,many | muito, bastante, um monte de, vários, muita coisa, um bocado de, diversos, cheio de
a little,a bit,little bit,kind of | um pouco, um pouquinho, meio, um tanto, levemente, um bocadinho
a few,some,several | alguns, algumas, uns, umas, vários, umas poucas
several | vários, diversos, alguns
enough | suficiente, bastante, o bastante
only,just | só, apenas, somente, unicamente ~
also,too | também, tb, tbm
almost | quase, praticamente
about,around | cerca de, umas, uns, mais ou menos, aproximadamente, por volta de, perto de, em torno de
about | sobre, a respeito de, em relação a, quanto a, acerca de
everything | tudo, todas as coisas
everyone,everybody,all | todo mundo, todos, todas as pessoas, geral
nobody,no one | ninguém, nenhuma pessoa
someone,somebody | alguém, uma pessoa
something | algo, alguma coisa, uma coisa
nothing,anything | nada, coisa nenhuma, nenhuma coisa, coisa alguma
anything | algo, alguma coisa, qualquer coisa
people | pessoas, gente
many people,a lot of people | muitas pessoas, muita gente
because | porque, pois, já que, por que, uma vez que, pq
because of | por causa de, devido a, por conta de, graças a
but | mas, porém, só que, no entanto, contudo, entretanto, todavia
but,yet,however,although,though,even though,while | mas, porém, no entanto, embora, apesar de que, contudo, entretanto, todavia, só que, ainda que, mesmo que, mas mesmo assim
although,even though,though | embora, apesar de, mesmo que, ainda que, por mais que
so | então, por isso, portanto, assim, logo, aí
then | então, depois, aí, em seguida
after | depois de, após, depois que
before | antes de, antes que
while | enquanto, ao passo que
until | até, até que
since | desde, desde que
if | se, caso
unless | a menos que, a não ser que, se não
in case | caso, no caso de, se
when | quando, na hora em que, no momento em que
as soon as,once | assim que, logo que, quando, tão logo
like | como, feito, que nem, igual a
for example | por exemplo
instead | em vez disso, ao invés disso, no lugar disso
instead of | em vez de, ao invés de, no lugar de
of course,sure | claro, com certeza, certamente, claro que sim, sem dúvida
actually | na verdade, na real, de fato, realmente
unfortunately | infelizmente, lamentavelmente
luckily,fortunately | por sorte, felizmente, ainda bem
honestly | sinceramente, honestamente, para ser sincero, para ser honesto, francamente
frankly | francamente, sinceramente
at least | pelo menos, ao menos, no mínimo
in advance | adiantado, antecipado, antecipadamente, com antecedência, antes
on time | na hora, a tempo, no horário, na hora certa, pontualmente, no horário certo
in a hurry | com pressa, apressado
at home | em casa, na minha casa
home | casa, lar
in front of | na frente de, em frente a, diante de, em frente de
next to,beside | ao lado de, do lado de, junto a, perto de
behind | atrás de, detrás de, por trás de
under | embaixo de, debaixo de, sob, em baixo de
on,on top of | em cima de, sobre
near,close | perto, próximo, pertinho
near,close to,next to | perto de, próximo de, próximo a, pertinho de
far | longe, distante
between | entre, no meio de
around | ao redor de, em volta de
straight | em frente, reto, direto
how far | quão longe, a que distância, qual a distância, que distância
what | o que, que, qual, oq
what time | que horas, a que horas, qual horário, qual hora
which,what | qual, que, quais
who | quem, quem que
where | onde, aonde, cadê, onde que, em que lugar
where is,where's | onde fica, onde é, onde está, cadê, onde que fica, onde que é, onde se encontra, onde fica localizado, onde tem
where are | onde ficam, onde são, onde estão, cadê, onde que ficam
how long,how much time | quanto tempo, por quanto tempo
how long does,how long did,how long will | quanto tempo leva, quanto tempo demora, demora quanto tempo, leva quanto tempo
how many | quantos, quantas
how much | quanto, qual o preço, qual o valor
how much is it,how much does it cost,how much is | quanto custa, quanto é, qual é o preço, qual o valor, quanto sai, quanto fica, quanto está
why | por que, por qual motivo, por que motivo, pq, porque
how often | com que frequência, com qual frequência, de quanto em quanto tempo, quantas vezes
nice to meet,pleased to meet | prazer em conhecer, muito prazer em conhecer, é um prazer conhecer, prazer conhecer, bom conhecer, é um prazer em conhecer, um prazer conhecer, encantado em conhecer
good day,nice day | bom dia, ótimo dia, dia bom, dia ótimo, lindo dia
take care | se cuida, se cuide, te cuida, cuide-se, cuida-te, te cuide, cuide de você, cuida de você
welcome | bem-vindo, bem-vinda, seja bem-vindo, bem vindo
never mind | deixa pra lá, deixe para lá, esquece, esqueça, não importa, deixa quieto, não tem importância, deixa
no worries,no problem | sem problema, sem problemas, não tem problema, tranquilo, não se preocupe, relaxa, sem problema nenhum
let me know | me avise, me avisa, avise-me, me diga, me fala, me fale, me diz, me informe, me conte, me deixe saber
take your time | sem pressa, não tenha pressa, com calma, vá com calma, leve o tempo que precisar, não precisa ter pressa, faça com calma
hold on,wait | espera, espere, aguarde, aguarda, espera aí, espere aí, calma aí, um momento, peraí
wait | esperar, aguardar
moment,minute | momento, minuto, instante, pouco, minutinho, momentinho, segundo, pouquinho
make sense,makes sense | fazer sentido, ter sentido, fazer todo sentido
| ter que, ter de
for,ago | haver, fazer
worried | estar preocupado, se preocupar, ficar preocupado, andar preocupado
can hear,can't hear,cannot hear,could hear | conseguir ouvir, ouvir, estar ouvindo, conseguir escutar, escutar, estar escutando, poder ouvir, poder escutar
can see,can't see,cannot see,could see | conseguir ver, ver, estar vendo, poder ver, enxergar, conseguir enxergar
have to,has to,had to,must,need to,needs to,got to,gotta | precisar, ter que, ter de, dever, necessitar, ser preciso, ser necessário
should,ought to | dever, precisar
can,cannot,can't,able to,could | poder, conseguir, ser capaz de, dar para
can,cannot,can't | saber, conseguir, poder
want,wants,wanted,wanna | querer, desejar, estar a fim de, ter vontade de
want to,wanted to | querer, ter vontade de, estar querendo
would like,'d like,would love | gostar, querer, adorar, desejar
like,likes,liked,enjoy,enjoys,enjoyed | gostar, curtir, apreciar
love,loves,loved | amar, adorar, gostar muito
hate,hates | odiar, detestar, não suportar, não aguentar
prefer,prefers,would rather | preferir, gostar mais
need,needs,needed | precisar, necessitar
think,thinks,thought,believe,guess | achar, pensar, acreditar, crer, imaginar
don't think so,do not think so | acho que não, não acho, eu acho que não, creio que não, penso que não, não acho isso, acredito que não
i'm not sure,i am not sure,not sure | não tenho certeza, não estou certo, não estou seguro, não sei ao certo, não sei bem
sure | certeza, certo, seguro
know,knows,knew | saber, conhecer
understand,understands,understood,understanding | entender, compreender
get it,catch,follow | entender, pegar, compreender, ouvir
remember,remembers,remembered | lembrar, recordar
forget,forgot,forgotten | esquecer, deixar
forgot,left | esquecer, deixar
speak,speaks,spoke,speaking,talk,talks,talked,talking | falar, conversar, bater papo
say,says,said,tell,tells,told,saying | dizer, falar, contar
tell,tells,told | contar, dizer, falar, avisar, informar
ask,asked,asks | perguntar, fazer uma pergunta
ask for,ask,asked | pedir, solicitar
answer,answered,reply,replied | responder, dar resposta
call,called,calls,calling,phone,phoned | ligar, telefonar, chamar, dar uma ligada
call me back,call you back,call back | ligar de volta, retornar a ligação, retornar, ligar novamente
hear,heard,hears | ouvir, escutar
listen,listens,listening | escutar, ouvir, prestar atenção
hear,heard | ouvir, saber, ficar sabendo
see,sees,saw,seen | ver, enxergar, assistir
watch,watches,watched,watching | assistir, ver, olhar
look,looks,looking | olhar, ver, dar uma olhada, observar
look for,looking for,looks for | procurar, buscar, estar à procura de, estar em busca de, estar atrás de
looks,look,seems,seem,sounds | parecer, aparentar
find,found,finds | achar, encontrar, localizar
find,found,finds | achar, considerar
search,searching | procurar, buscar, pesquisar
start,starts,started,begin,begins,began | começar, iniciar, principiar
finish,finishes,finished,end,ends | terminar, acabar, finalizar, concluir, encerrar
stop,stopped,stops,quit | parar, largar, deixar
use,used,uses,using | usar, utilizar
wear,wears,wearing | usar, vestir, estar com
put on | colocar, vestir, pôr, calçar, botar
put,puts | colocar, pôr, botar
take off | tirar, remover
get,gets,got | pegar, receber, conseguir, obter
receive,received,get,got | receber, ganhar, chegar
got here,get home,get there,arrive,arrives,arrived,arriving | chegar, vir
bring,brings,brought | trazer, levar
take,takes,took,taking | levar, pegar, tomar
take the bus,takes the bus,took the bus,took the wrong,take the train,take the subway,take a taxi,take the | pegar, tomar, ir de
it takes,does it take,take | levar, demorar, durar
leave,leaves,left | sair, ir embora, partir
leave,left | deixar, esquecer
leaves,depart | sair, partir
go,goes,going,went | ir, ir embora
go out,going out | sair, dar uma saída
come back,go back,be back,back | voltar, retornar
be right back | já volto, volto já, já já volto, volto logo, volto em um instante, já estou de volta
return,returned | devolver, retornar, voltar
live,lives,lived,living | morar, viver, residir
work,works,worked,working | trabalhar, atuar
work,working,works | funcionar, dar certo, prestar
not work,not working,won't work | não funcionar, não dar certo
job,work | trabalho, emprego, serviço
be fine,be okay,be ok,worked out,was fine | dar certo, ficar bem, ficar tudo bem, dar tudo certo, correr bem
study,studies,studied,studying | estudar, fazer curso de
learn,learning,learned | aprender, estudar
teach,teaches | ensinar, dar aula, lecionar
help,helps,helped | ajudar, auxiliar, dar uma ajuda, dar uma mão, dar uma força
buy,bought,buys,buying | comprar, adquirir
pay,paid | pagar, acertar
have,has,had,'ve got,got | ter, possuir, estar com
have breakfast | tomar café da manhã, tomar café, tomar o café da manhã
breakfast | café da manhã, café, desjejum
have lunch | almoçar, comer o almoço
have dinner,cook dinner,make dinner,cooks dinner,cooking dinner | fazer o jantar, preparar o jantar, cozinhar o jantar, fazer a janta, fazer janta, preparar a janta, cozinhar a janta
dinner | jantar, janta
have a coffee,drink coffee | tomar café, beber café
drink,drinks,drank | beber, tomar
eat,eats,ate,eating | comer, se alimentar
cook,cooks,cooked | cozinhar, preparar, fazer
sleep,sleeps,slept | dormir, pegar no sono
go to bed | ir dormir, ir para a cama, ir deitar, deitar, dormir
wake up,woke up,wakes up | acordar, levantar, despertar
get up | levantar, acordar
take a shower | tomar banho, tomar uma ducha, tomar um banho
clean,cleans,cleaned | limpar, fazer faxina, faxinar
do the dishes,wash the dishes | lavar a louça, lavar os pratos, lavar louça
do the laundry,doing the laundry | lavar roupa, lavar a roupa, lavar as roupas
fix,repair,fixed,repaired | consertar, arrumar, reparar
break,broke,broken | quebrar, partir
send,sent,sends | mandar, enviar
write,wrote,writes | escrever, anotar
write it down | anotar, escrever, tomar nota
read,reads | ler, dar uma lida
open,opens,opened | abrir, inaugurar
close,closes,closed | fechar, encerrar
turn off,switch off | apagar, desligar
turn on,switch on | acender, ligar
turn | virar, dobrar, entrar
lose,lost | perder, extraviar
miss,missed | perder, não pegar
miss you,miss me | sentir falta, sentir saudade, estar com saudade
get lost,am lost,lost | me perder, estar perdido, perder
choose,chose,pick | escolher, selecionar
change,changed | mudar, trocar, alterar
exchange,exchanged | trocar, fazer a troca de
try,tried,trying | tentar, experimentar
try on,tried on | experimentar, provar
walk,walks,walked | andar, caminhar, ir a pé, passear
walks to,walked to,walk to,on foot | ir a pé, andar, caminhar, ir andando, ir caminhando
on foot | a pé, andando, caminhando
run,runs,running | correr, dar uma corrida
drive,drives,drove | dirigir, guiar
ride my bike,ride a bike | andar de bicicleta, pedalar, andar de bike
travel,travels,traveled,traveling | viajar, fazer uma viagem
visit,visits,visited | visitar, fazer uma visita a, ir ver
meet,meets,met | encontrar, conhecer, se reunir com
happen,happened,happens | acontecer, ocorrer, passar, rolar
hurts,hurt,sore,ache | doer, estar doendo, estar dolorido
hurt | machucar, ferir, magoar
feel,feels,felt | sentir, estar, estar se sentindo
i'm cold,i am cold | estou com frio, estou sentindo frio, sinto frio, tenho frio
hungry | com fome, sentindo fome, faminto, com muita fome
thirsty | com sede, sentindo sede, sedento
play,plays,played,playing | jogar, brincar, tocar
practice,play any sport,play | praticar, jogar, fazer
sing,sings,singing | cantar, cantarolar
rest,rested | descansar, repousar, relaxar
relax | relaxar, descansar
explain | explicar, esclarecer
repeat,say again | repetir, dizer de novo, falar de novo, repetir de novo, dizer novamente, falar novamente
show,showed | mostrar, exibir
let me | deixe-me, me deixe, deixa eu, deixe eu, me deixa, permita-me, posso
let's,let us | vamos, bora, vamo, que tal
help me | me ajudar, dar uma mão, me dar uma ajuda
want to come,you in | querer vir, topar, vir
agree,agrees,agreed | concordar, estar de acordo
disagree,disagrees | discordar, não concordar
decide,decided | decidir, resolver
decided,made up my mind | decidir, resolver, me decidir
keep,kept | guardar, manter, ficar com, continuar
hope | esperar, torcer
wish | querer, desejar
expect,expected | esperar, imaginar
seem,seems | parecer, dar a impressão
improve,improves,improved | melhorar, aprimorar, realçar, aperfeiçoar
increase,boost | aumentar, elevar
reduce,reduces | reduzir, diminuir
create | criar, fazer
make,makes,made | fazer, criar
made a mistake,make a mistake | cometer um erro, errar, fazer um erro, me enganar, cometer um engano
do,does,did,doing | fazer, realizar
allow,allows | permitir, deixar
avoid | evitar, fugir de
order | pedir, encomendar
cost,costs | custar, sair por, ser
receipt | recibo, nota, comprovante, notinha
save,saved | economizar, poupar, guardar, juntar
charge,charged | cobrar, debitar
booked,book,make a reservation | reservar, fazer uma reserva, fazer reserva, agendar
reschedule | remarcar, reagendar, mudar a data de
schedule,set up,arrange | marcar, agendar, combinar
cancel,canceled | cancelar, desmarcar
postponed,postpone | adiar, remarcar
delayed | atrasar, ser adiado, adiado, estar atrasado, atrasado, ser atrasado, estar com atraso
late | atrasado, tarde
am late,i'm late,is late,are late | estar atrasado, estar com atraso, me atrasar, atrasar, chegar atrasado
be late,was late,arrives late,arrive late,arrived late | se atrasar, atrasar, chegar atrasado, chegar tarde, estar atrasado
apologize | pedir desculpas, me desculpar, pedir desculpa
invite,invited,inviting | convidar, chamar
join | participar, se juntar a, entrar em
attend | participar de, ir a, comparecer a
move | mudar, se mexer, mexer
moved | se mudar, mudar
grow | crescer, aumentar
rain,raining | chover, cair chuva
sit,sit down | sentar, se sentar, tomar assento
follow me | me siga, me segue, siga-me, venha comigo, vem comigo, me acompanhe
come in | entre, entra, pode entrar, vá entrando
come,comes,came,coming | vir, chegar, ir
be careful | tenha cuidado, tome cuidado, cuidado, toma cuidado, tenha cautela
worry | se preocupar, esquentar, ficar preocupado
not worry,don't worry | não se preocupe, fica tranquilo, fique tranquilo, relaxa, não esquenta, não precisa se preocupar, não te preocupes, fica de boa, fique calmo
sounds good,sounds great | parece bom, parece ótimo, parece uma boa, soa bem, ótima ideia, boa ideia
good idea | boa ideia, ótima ideia, ideia boa
quit his job,quitting his job | deixar o emprego, largar o emprego, pedir demissão, sair do emprego
| carro, automóvel
phone,cell phone,smartphone | telefone, celular, fone, aparelho
phone number | número de telefone, telefone, número, número do telefone, número de celular, celular
app | app, aplicativo
tv | tv, televisão, tevê, televisor
fridge,refrigerator | geladeira, refrigerador
computer,laptop | computador, notebook, pc
bike,bicycle | bicicleta, bike
bus | ônibus, busão
subway | metrô, metro
plane,flight | avião, voo
ticket,tickets | passagem, bilhete, ingresso, ticket
train ticket | passagem de trem, bilhete de trem
bag | bolsa, sacola, mala, bagagem
bag,luggage | bagagem, mala
bag of chips,chips | pacote de batata frita, saco de batata frita, pacote de batatinha, saquinho de batata frita, pacote de salgadinho
movie,film | filme, longa
series | série, seriado
song | música, canção
picture,pictures,photo,photograph | foto, fotografia, imagem, quadro
picture | quadro, pintura, foto, imagem
gift,present | presente, lembrança
store,shop | loja, estabelecimento, comércio
grocery,supermarket | supermercado, mercado
pharmacy,drugstore | farmácia, drogaria
bathroom,restroom,toilet | banheiro, toalete, sanitário
kitchen | cozinha
bedroom,room | quarto, dormitório, cômodo
room | quarto, aposento, dormitório
room | sala, aposento
house,home | casa, lar, residência
apartment | apartamento, apê, ap
street,road | rua, estrada
building | prédio, edifício
city,town | cidade, município
beach | praia, litoral
place | lugar, local
neighborhood | bairro, vizinhança
bill,check | conta, fatura
bill,please | a conta, traga a conta, pode trazer a conta, me vê a conta, poderia trazer a conta
get the bill | trazer a conta, me trazer a conta, pegar a conta, receber a conta
money | dinheiro, grana
cash | dinheiro, dinheiro vivo, espécie, em espécie
card | cartão
question,questions | pergunta, dúvida, questão
problem,issue | problema, questão
mistake | erro, engano, equívoco
idea | ideia, sugestão
test,exam | prova, teste, exame
homework,assignment | lição de casa, dever de casa, tarefa, tarefa de casa, lição, dever, trabalho de casa
lesson,class | aula, lição
class | turma, classe, sala
teacher | professor, docente
student,students | estudante, aluno
doctor | médico, doutor
nurse | enfermeiro
children,kids,child | crianças, filhos, garotos, meninos
have children,two children,three children,raise kids | filhos, crianças
kid,kids,boy,boys | menino, garoto, criança
girl | menina, garota, moça
man | homem, cara, sujeito, moço, rapaz
woman | mulher, moça
wife | esposa, mulher
husband | marido, esposo
mother,mom | mãe, mamãe
father,dad | pai, papai
grandmother | avó, vó, vovó
grandfather | avô, vô, vovô
friend,friends | amigo, colega, parceiro
colleague,teammate,coworker | colega, colega de trabalho, companheiro, colega de equipe
boss | chefe, patrão
dog,dogs | cachorro, cão, cachorrinho
cat,cats | gato, gatinho
baby brother,little brother | irmãozinho, irmão mais novo, irmão caçula, irmão pequeno, irmão menor, irmão bebê
pet,pets | animal de estimação, bicho de estimação, pet, bichinho de estimação, bichinho
food | comida, alimento
meal,meals | refeição, comida
snack | lanche, petisco, lanchinho
sandwich | sanduíche, lanche, sanduba
juice | suco
soda | refrigerante, refri
glass | copo, taça
cup,cups | xícara, copo, caneca
glasses | óculos
umbrella | guarda-chuva, sombrinha
shoes | sapatos, calçados, tênis, sapato, tênis novos, calçado
shirt | camisa, camiseta, blusa
dress | vestido
jacket,coat | jaqueta, casaco, blusa de frio
pants,jeans | calça, calças, calça jeans, jeans
hat | chapéu, boné
bag,purse | bolsa, sacola
stomach ache | dor de barriga, dor de estômago, dor na barriga, dor no estômago
have a stomach ache,has a stomach ache | estar com dor de barriga, estar com dor de estômago, ter dor de barriga, sentir dor de barriga
have a headache | estar com dor de cabeça, ter dor de cabeça, minha cabeça está doendo, minha cabeça dói, sentir dor de cabeça
have a fever | estar com febre, ter febre
medicine | remédio, medicamento, medicação
pill,pills,tablet | comprimido, pílula
appointment | consulta, compromisso, horário, hora marcada
meeting | reunião, encontro
report | relatório, reporte
schedule | horário, agenda, programação, cronograma
deadline | prazo, prazo final, data limite
company | empresa, companhia, firma
office | escritório, trabalho
way | caminho, jeito, forma, maneira
way | jeito, maneira, forma, modo
trip,journey | viagem, trajeto
party | festa, festinha
birthday | aniversário, niver
weather | tempo, clima
cold weather | frio, clima frio, tempo frio
hot,warm | quente, calor
warm | quente, morno
cold | frio, gelado, fria
traffic | trânsito, tráfego, congestionamento
traffic jam | congestionamento, engarrafamento, trânsito
light | luz, lâmpada
traffic light,light | semáforo, sinal, farol, sinaleira
left | esquerda
desk,table | mesa, escrivaninha, carteira
seat | lugar, assento, cadeira, banco
living room | sala, sala de estar
end | fim, final
beginning | começo, início
thing,things | coisa, negócio
language | língua, idioma
language,app,tool | idioma, língua
password | senha
address | endereço
email | e-mail, email, mensagem
message | mensagem, recado, msg
internet,online | internet, online, on-line, pela internet
wi-fi | wi-fi, wifi, internet
help | ajuda, auxílio, uma ajuda, socorro
advice | conselho, conselhos, dica
news | notícia, notícias, novidades
first | primeiro, em primeiro lugar
last | último, passado, anterior
other,another | outro, um outro
another day | outro dia, um outro dia, outra hora
the same | o mesmo, igual, a mesma coisa
whole | inteiro, todo, completo
each,every | cada, todo
hour,hours,o'clock | hora, horas
twice | duas vezes, 2 vezes
half | metade, meio
once a week | uma vez por semana, uma vez na semana
per,a week,a month,a day,a night | por semana, na semana, a semana
in the city | na cidade, no centro
there is,there are,is there,are there,there's,there was,there were | ter, haver, existir
left | sobrar, restar, ainda ter, ter ainda
living | vida, viver
for a living | da vida, pra viver, para viver, de trabalho
mean,means | significar, querer dizer
worth | valer a pena, compensar
free | livre, desocupado, disponível, de folga
free,for free | grátis, de graça, gratuito
ready | pronto, preparado
on my way,on your way | a caminho, indo, no caminho, chegando
possible | possível, viável
new | novo, recente
old | velho, antigo
young | jovem, novo
tall | alto, grande
taller | mais alto, maior
short | baixo, curto, breve
long | longo, comprido, demorado
heavy | pesado
wonderful | maravilhoso, incrível, ótimo
wait a minute,wait a moment,one moment | espere um momento, espere um pouco, um momento, um instante, só um minuto, espere um minuto, aguarde um momento, espera um pouco, um minuto, só um momento, um minutinho, espere um instante, aguarde um instante
every week,a week,per week | toda semana, todas as semanas, por semana, semanalmente, a cada semana ~
every month,a month,per month,monthly | todo mês, todos os meses, por mês, mensalmente, a cada mês ~
every day,a day,per day,daily | todo dia, todos os dias, por dia, diariamente, a cada dia ~
round | redondo, circular
café,cafe,coffee shop | café, cafeteria, lanchonete
valuables | objetos de valor, coisas de valor, pertences, bens, valores
see a doctor,go to the doctor | ver um médico, ir ao médico, consultar um médico, ir em um médico, passar no médico, procurar um médico
coast | litoral, costa, praia
mean to,meant to | querer, ter a intenção de, pretender
storage,store | guardar, armazenar
said,told | dizer, falar, contar, avisar
tomorrow morning | manhã de amanhã, amanhã de manhã, amanhã cedo, amanhã pela manhã, amanhã na parte da manhã ~
moved,move,moving | mudar, passar, transferir, trocar, remarcar, mover
application | candidatura, inscrição, solicitação
accepted,successful,approved | aceitar, aprovar
regret,sorry | lamentar, sentir, lamentar muito
look into | verificar, ver, checar, dar uma olhada em, investigar, olhar, conferir, analisar
wondering | querer saber, gostar de saber, me perguntar, estar me perguntando
transfer | transferir, mandar, enviar, passar
document,documents,paperwork | documento, papel, papelada
missing | faltar, estar faltando
tight | apertado, justo
loose | largo, folgado, solto
defect,flaw | defeito, falha, problema
the time | que horas são, as horas, a hora, que hora é
fine | bem, bom, tudo bem, ótimo
better | melhor, melhorado
best | melhor, ótimo
favorite | favorito, preferido, predileto
bright | claro, iluminado, luminoso, brilhante
dark | escuro, sombrio
clear,clearer | claro, nítido, evidente
clearly | claramente, com clareza, bem, nitidamente
appreciate | agradecer, apreciar, valorizar, ficar grato por, dar valor a
suggest,recommend,recommended | sugerir, recomendar, aconselhar, indicar, propor
suggestion,recommendation | sugestão, recomendação, dica, indicação
consider,considering,considered | considerar, pensar em, levar em conta, avaliar, cogitar
discuss,discussed,discussing | discutir, conversar sobre, falar sobre, debater, tratar de
discussion | discussão, conversa, debate
propose,proposed | propor, sugerir
proposal | proposta, sugestão
offer | oferta, proposta
offer,offered,offering | oferecer, dar
final | final, último, definitivo
confirm,confirmed | confirmar, verificar
check,checked,checking,verify | verificar, checar, conferir, dar uma olhada em, ver, olhar
review,reviewed,go over,revisit,look over | revisar, rever, reler, analisar, repassar, dar uma olhada em, revisitar
share,shared,sharing | compartilhar, dividir, partilhar
support,supported | apoiar, dar apoio a, ajudar, sustentar
support,assistance | apoio, suporte, ajuda, auxílio
update | atualização, novidade
update,updated | atualizar, colocar em dia
promised,promise | prometer, garantir
draft | rascunho, versão, esboço, minuta
task | tarefa, atividade, trabalho
team | equipe, time, grupo
manager,supervisor | gerente, gestor, chefe, supervisor
employee,employees,staff | funcionário, empregado, colaborador, pessoal, equipe
customer,client,customers,clients | cliente, consumidor, freguês
feedback | feedback, retorno, opinião, comentário
risk,risks | risco, perigo
plan,plans | plano, planejamento
plan,planned,planning | planejar, pretender, estar planejando, programar
project | projeto, trabalho
market | mercado
key,main | principal, chave, essencial, fundamental, crucial, central
crucial,essential,critical,vital,necessary | crucial, essencial, fundamental, muito importante, vital, crítico, indispensável, necessário
current | atual, de hoje, vigente
recent,latest | recente, último, mais recente, mais novo
previous,earlier | anterior, prévio, passado
earlier | mais cedo, antes ~
extra,additional,further | extra, adicional, a mais, mais
stay,stayed,staying,remain,remains | ficar, permanecer, continuar, se manter
stay,stayed | ficar, se hospedar, permanecer
wondering | me perguntar, querer saber, gostar de saber, estar pensando, imaginar
notice,noticed,realize,realized | perceber, notar, reparar, me dar conta de, dar conta de
become,becomes,became | se tornar, tornar-se, virar, ficar
result,results,outcome | resultado, desfecho, consequência
detail,details | detalhe, pormenor, dado
details,data,information | dados, informação, informações, detalhes
challenge | desafio, dificuldade
chance,opportunity | chance, oportunidade, possibilidade
trust | confiar em, confiar, ter confiança em, acreditar em
regret | se arrepender, lamentar, me arrepender
bit | pouco, pouquinho, tanto
floor | andar, piso, chão, pavimento
high,higher | alto, elevado
low,lower | baixo, inferior, menor
lower,cut,shrink,decline | reduzir, diminuir, baixar, cortar, abaixar, cair
raise,lift,lifted,raised | levantar, erguer, aumentar, elevar
delay,push back,push it back,postpone,postponed | adiar, atrasar, empurrar, jogar para frente, prorrogar
delay | atraso, demora
adjust,adjusted,tweak | ajustar, adaptar, acertar, mudar
pressure | pressão, cobrança
joke | piada, brincadeira
joke,joking,kidding | brincar, fazer piada, estar brincando, zoar
extend,extended | estender, prorrogar, prolongar, ampliar, aumentar
launch | lançamento, estreia
launch,launched | lançar, estrear, começar
include,includes,included | incluir, conter, ter, trazer
manage,managed | conseguir, dar conta de, administrar, gerenciar, gerir, lidar com
handle,deal with | lidar com, cuidar de, tratar de, resolver, dar conta de
parents | pais, pai e mãe
add,adds,added,adding | adicionar, acrescentar, colocar, pôr, botar, incluir, somar
fit,fits | caber, servir, encaixar, cair bem
refund | reembolso, devolução, dinheiro de volta, estorno
refund,refunded | reembolsar, devolver, estornar
available | disponível, livre
laugh,laughed,laughing | rir, dar risada, gargalhar
game | jogo, partida
grab | pegar, apanhar
clarify,clarified | esclarecer, explicar melhor, explicar, deixar claro, deixar mais claro
ensure,ensuring,make sure | garantir, assegurar, ter certeza de, se certificar de, certificar-se de, me certificar de, cuidar para
provide,provided,provides | fornecer, dar, oferecer, prover, disponibilizar
solution | solução, saída, resposta
solve,solved,fix,fixed,resolve,resolved | resolver, solucionar, consertar, arrumar, corrigir, reparar
goal,goals,objective,aim | objetivo, meta, alvo
aim | visar, almejar, ter como objetivo, pretender, buscar
overall | geral, no geral, em geral, global
own | próprio, mesmo
significantly,dramatically,drastically | significativamente, bastante, muito, de forma significativa, consideravelmente, bem, drasticamente, de maneira significativa
slightly | um pouco, ligeiramente, levemente, um pouquinho
totally,completely,entirely,fully,absolutely | totalmente, completamente, inteiramente, por completo, plenamente, absolutamente, de todo
exactly | exatamente, justamente, precisamente
perhaps | talvez, quem sabe, pode ser que
likely | provável, provavelmente, possível, capaz
effect,impact | efeito, impacto, consequência
impressive | impressionante, admirável, incrível
implement,implementing,implemented | implementar, implantar, colocar em prática, aplicar, adotar
progress | progresso, avanço, andamento
research | pesquisa, estudo, investigação
shower | banho, chuveiro, ducha
color,colour | cor, tom
throat | garganta
fill,filled | encher, preencher, completar
gave,give,gives | dar, entregar, conceder
total | total, valor total, todo
immediate,urgent | na hora, instantâneo, imediato, urgente
noisy | barulhento, com muito barulho, ruidoso
moving | andar, se mover, mover-se, avançar
rule,rules,guideline | regra, norma, diretriz
different | diferente, distinto, outro
reminder | lembrete, aviso
accept,accepted | aceitar, concordar com, topar
agrees,agree,accept | concordar, aceitar, topar, estar de acordo
opinion,view,point of view,perspective | opinião, visão, ponto de vista, perspectiva
pain | dor
unexpected | inesperado, imprevisto
prevent,prevents | prevenir, evitar, impedir
rent,rented,renting | alugar
rent | aluguel
request | pedido, solicitação
request,requested | solicitar, pedir
experience | experiência, vivência
depend,depends | depender
mention,mentioned | mencionar, falar de, falar, citar, comentar, dizer
approach | abordagem, jeito, método, estratégia, forma
approaching | se aproximar, chegar, estar chegando, chegar perto
error | erro, falha
optional | opcional, facultativo
summary | resumo, síntese
summarize | resumir, sintetizar, fazer um resumo de
agreement | acordo, combinado, trato
habit | hábito, costume
simple | simples, fácil
require,requires,required | exigir, precisar de, requerer, necessitar de, pedir
conflict | conflito, desentendimento, briga
story | história, trama, enredo
act,acts,acted | agir, atuar
world | mundo
value | valor
value,values,valued | valorizar, dar valor a, prezar
skill,skills | habilidade, competência
ability | capacidade, habilidade
drop,dropped | cair, derrubar, deixar cair, soltar
slipped,slip | escorregar
fell,fall,fallen | cair, levar um tombo
vacation,holiday | férias, folga, feriado
barely,hardly | mal, quase não, dificilmente
effort | esforço, empenho
deep,deeper | profundo, fundo
hire,hired,hiring | contratar, empregar
future | futuro
highlight,highlights,emphasize,emphasizes,emphasized,underscore,underscores | destacar, enfatizar, ressaltar, salientar, reforçar, evidenciar, dar destaque a
reveal,revealed,reveals | revelar, mostrar
demand | exigir, demandar, pedir
borrow | pegar emprestado, emprestar, tomar emprestado
person | pessoa, indivíduo
hair | cabelo, cabelos
big,biggest,greatest,larger,largest | grande, maior, enorme
perfectly | perfeitamente, muito bem, direitinho
charger | carregador
record | gravar, registrar
withdraw | sacar, retirar, tirar
wallet | carteira
reliable | confiável, de confiança, seguro
submit,submitted | enviar, entregar, mandar, apresentar
introduce,introduced,introducing | apresentar, introduzir
safe | seguro, a salvo, em segurança
expensive | caro, salgado
split | dividir, rachar
special | especial
truth | verdade
stuck | preso, travado, emperrado, engasgado
properly | direito, corretamente, bem, direitinho, adequadamente, devidamente
serve,serves | servir, atender
guest,guests | convidado, hóspede, visita
develop,developed | desenvolver, criar
event | evento, acontecimento
sold,sell,sells | vender
won,win,wins | ganhar, vencer
cause,caused,causes | causar, provocar, gerar, ocasionar
true | verdade, verdadeiro
country | país
countryside | campo, interior, roça, zona rural
announced,announce | anunciar, comunicar, divulgar
reach,reached | alcançar, chegar a, atingir, entrar em contato com
emergency | emergência
helpful,useful | útil, prestativo, de grande ajuda
surprised | surpreso, espantado, admirado
complaint | reclamação, queixa
storm | tempestade, temporal
fail,failed | falhar, fracassar, não conseguir, ser reprovado
approve,approved | aprovar, autorizar, dar o ok
delivery | entrega
deliver,delivered | entregar, fazer a entrega
switch,switching | trocar, mudar, mudar de
leak | vazamento, goteira
worse | pior
willing | disposto, pronto, a fim
breath | respiração, fôlego
direction,directions | direção, instruções, orientações, caminho
confusing | confuso, complicado
warn,warned | avisar, alertar, advertir
surprise | surpresa
interested | interessado, com interesse
interesting | interessante, legal
position | posição, cargo, vaga
lock,locked | trancar, fechar com chave, fechar
sudden,suddenly | de repente, repentino, do nada, subitamente
honest | honesto, sincero, franco
describe,described | descrever, contar
measure | medir, avaliar
success | sucesso, êxito
successful,successfully | bem-sucedido, com sucesso, com êxito, de sucesso
earn | ganhar, receber
neighbor | vizinho
unclear | confuso, pouco claro, não claro, obscuro
protect,protects | proteger, cuidar de
damage | dano, estrago, prejuízo
growth | crescimento, aumento
lack | falta, ausência, carência
wrap up,wrap things up | concluir, encerrar, finalizar, terminar, fechar
tend,tends | tender a, costumar, ter tendência a
affect,affects,affected | afetar, impactar, prejudicar, influenciar
compare,compared | comparar
performance | desempenho, performance, atuação
adopt | adotar
common | comum, frequente
less | menos
hidden | escondido, oculto
pause | pausa, intervalo
director | diretor
encourage,encourages | encorajar, incentivar, estimular
complex | complexo, complicado
argue,argued | argumentar, discutir, defender, alegar
condition,conditions | condição, estado
rise,rises,rose | subir, aumentar, crescer
rise,increase,growth | aumento, alta, crescimento, subida, elevação
surface | superfície
entire | inteiro, todo, completo
effective | eficaz, efetivo, eficiente
delighted,thrilled | muito feliz, encantado, contentíssimo, radiante, animado, empolgado
gentle | gentil, delicado, suave, leve
thin | fino, magro
thick | grosso, espesso
control | controlar
build,built | construir, montar, criar
weight | peso
local | local, da região
swim | nadar
cloudy | nublado, com nuvens, fechado
sunny | ensolarado, com sol, fazendo sol, de sol
pencil | lápis
notebook | caderno
hurry | se apressar, correr, andar logo
hurry up,hurry | se apresse, corra, anda logo, rápido, depressa, se apressa, corre
credit card | cartão de crédito, cartão
trash,garbage | lixo, lixeira
prescription | receita, receita médica, prescrição
smile | sorrir, dar um sorriso
smile | sorriso
allergic | alérgico, com alergia
cough,coughing | tossir, estar com tosse
cough | tosse
laundry | roupa, roupa suja, lavanderia
host | anfitrião
bother | incomodar, atrapalhar, perturbar
shy | tímido, envergonhado
download,downloaded | baixar, fazer o download de, fazer download de
exciting | emocionante, empolgante, animador
worst | pior
recipe | receita
rented a car,rent a car | alugar um carro
spent,spend,spends | gastar, passar
airport | aeroporto
symptom | sintoma
push | empurrar, apertar
press | apertar, pressionar
skip,skipped | pular, faltar a, deixar de
chat | conversar, bater papo
serious,seriously | sério, grave, a sério, seriamente
filled out,fill out,fill in | preencher
medication | medicação, remédio, medicamento
frustrating | frustrante, irritante
rejecting,refuse,decline,declined | recusar, rejeitar, negar
affordable | acessível, barato, em conta
comfortable | confortável, à vontade
hometown | cidade natal, terra natal
gotten | ficar, pegar, conseguir, receber
fair | justo
rude | mal-educado, grosso, grosseiro, rude
noise | barulho, ruído
reason | motivo, razão, causa
poor | pobre, ruim, fraco
midnight | meia-noite
handy | útil, prático
salary | salário, ordenado
matter,matters | importar, ter importância
paint,painting | pintar
fastened,fasten | colocar, apertar, afivelar, pôr
shortly | em breve, logo, daqui a pouco ~
definitely | com certeza, definitivamente, sem dúvida, certamente
stood,stand | ficar em pé, ficar de pé, levantar
loss | perda, prejuízo
slide,slides | slide, transparência
load | carregar
fuel,gas | combustível, gasolina
cool | legal, bacana, maneiro, fresco
prepared,prepare,preparing | preparar, se preparar, arrumar
known | conhecido
curiosity | curiosidade
climb,climbed | subir, escalar
proud | orgulhoso, com orgulho
unhappy | infeliz, triste, insatisfeito
cigarette | cigarro
smoke,smoking,smoked | fumar
selected | selecionar, escolher
stare,stared | encarar, olhar fixamente, fitar
dusty | empoeirado, cheio de pó, com poeira
furniture | móveis, mobília, mobiliário
faint | fraco, leve, tênue
smell | cheiro, odor, aroma
smell,smells | cheirar, ter cheiro
disappointed | decepcionado, desapontado
unusual | incomum, fora do comum, estranho, raro
conversation | conversa, papo, bate-papo
knowledge | conhecimento, saber
tiny | minúsculo, pequenininho, bem pequeno, muito pequeno
rain | chuva
respect | respeito
respect | respeitar
visible | visível
stage | etapa, fase, estágio, palco
disappeared,disappear | desaparecer, sumir
imagine,imagined | imaginar, pensar
mistake,error | erro, engano, falha
revise,revised | revisar, corrigir, rever
settle | resolver, acertar, se estabelecer
quit,resign | pedir demissão, sair, largar, deixar
dangerous | perigoso, arriscado
brilliant | brilhante, genial
fear | medo, receio
bridge | ponte
whispered,whisper | sussurrar, cochichar
impossible | impossível
kindly | gentilmente, por gentileza, por favor
prove,proves | provar, mostrar, demonstrar
show,shows,demonstrate,demonstrates,demonstrated,indicate,indicates | mostrar, demonstrar, indicar, provar, apontar
lead,leads,led | levar, conduzir, liderar, resultar em
follow up | acompanhar, dar sequência, retomar, dar continuidade
analyze,analyse,analysis | analisar, avaliar, examinar
advise | aconselhar, recomendar, orientar
react | reagir
admit,admitted,acknowledge,acknowledged,concede | admitir, reconhecer, conceder, confessar
gather,gathering,collect,collecting,collected | reunir, coletar, juntar, recolher
rely | confiar, depender, contar com
weakness | fraqueza, ponto fraco
strength,strengths | força, ponto forte, qualidade
concern,concerns | preocupação, receio, inquietação
concerned | preocupado, apreensivo
focus,focused | focar, concentrar, se concentrar, focar-se
continue,continued | continuar, seguir, prosseguir
arrange,arranged | organizar, arrumar, combinar, marcar
guide | guia
crowd | multidão, público, plateia
audience | plateia, público, audiência
sign,signed,signing | assinar
sign | placa, sinal
wall | parede, muro
wind | vento
speed | velocidade
boat,ship | barco, navio
road,highway | estrada, rodovia, rua
corner | esquina, canto
block,blocks | quarteirão, quadra
grandparents | avós
cousin | primo
aunt | tia
uncle | tio
niece,nephew | sobrinho
roommate | colega de quarto
partner | parceiro, companheiro, sócio
neighbors | vizinhos
younger brother,little brother | irmão mais novo, irmãozinho, irmão caçula, irmão menor, irmão pequeno
younger sister,little sister | irmã mais nova, irmãzinha, irmã caçula, irmã menor, irmã pequena
older brother,big brother | irmão mais velho, irmão maior, irmãozão
older sister,big sister | irmã mais velha, irmã maior
give you a hand,give me a hand,help | ajudar, dar uma mão, dar uma ajuda, dar uma força, dar uma ajudinha
hold,please hold | aguardar, esperar, segurar
join us,join me | se juntar a, vir com, participar
people | pessoas, gente, pessoal, povo
drove around,drive around | rodar por lá, rodar por aí, dar uma volta, passear, passear por aí, passear de carro, dar umas voltas
lost track of time | perder a noção do tempo, perder a noção da hora, perder a hora, não ver o tempo passar, nem ver o tempo passar, não ver a hora passar
been a while,long time | faz tempo, quanto tempo, há quanto tempo, faz um tempo, já faz tempo, faz um tempão, há muito tempo, já faz um tempo
how have you been | como você tem estado, como você tem passado, como você está, como você anda, como tem passado, como tem estado, como vai você
have a birthday,birthday is | fazer aniversário
rainy | chuvoso, de chuva
swimming | nadar, nadando, natação
painful | doloroso, dolorido
useful | útil
favor | favor
therefore,thus | portanto, por isso, logo, assim, sendo assim, por conseguinte
nevertheless,nonetheless | no entanto, contudo, mesmo assim, ainda assim, porém, todavia, entretanto, apesar disso
despite | apesar de, mesmo com, a despeito de
whereas | enquanto, ao passo que, já
in fact | na verdade, de fato, aliás, na realidade
in short | em resumo, resumindo, em suma, em poucas palavras
in conclusion,to wrap,in closing | em conclusão, para concluir, concluindo, para finalizar, para encerrar, para fechar, finalizando
finally,ultimately | por fim, finalmente, no fim das contas, em última análise
according to | de acordo com, segundo, conforme
due to | devido a, por causa de, em razão de, por conta de, em função de
given | dado, considerando, tendo em vista, levando em conta
otherwise | caso contrário, senão, do contrário
rather than | em vez de, ao invés de, e não
apparently | aparentemente, pelo visto, ao que parece, pelo jeito
throughout | ao longo de, durante todo, durante
as soon as possible | o quanto antes, o mais rápido possível, assim que possível, o mais cedo possível, logo que possível
regarding,about | sobre, a respeito de, quanto a, em relação a
approximately | aproximadamente, cerca de
mostly | principalmente, na maior parte
especially,particularly | especialmente, principalmente, sobretudo, em especial, particularmente
unsurprisingly | como era de se esperar, sem surpresa, como esperado
as usual | como sempre, como de costume, para variar
long-term,long term | a longo prazo, de longo prazo, no longo prazo
short-term | a curto prazo, de curto prazo, no curto prazo
modest,marginal | modesto, pequeno, discreto, leve
robust | robusto, sólido
compelling | convincente, envolvente, cativante
harsh | duro, severo, rígido, grosseiro
overly | demais, excessivamente, muito
prudent | prudente, sensato
wise | sábio, sensato
overwhelming,excessive | excessivo, demais, exagerado
persistent | persistente, constante
constantly | constantemente, o tempo todo, sempre
automatically | automaticamente, de forma automática
rapidly,quickly,fast | rapidamente, rápido, depressa, com rapidez
closely | de perto, atentamente
carefully,thoughtfully | com cuidado, cuidadosamente, com cautela
subtly | sutilmente, de forma sutil, de leve
openly | abertamente, de forma aberta
transparent,transparently | transparente, com transparência, de forma transparente
drastically,dramatically | drasticamente, dramaticamente, radicalmente, de forma drástica
genuine | genuíno, verdadeiro, sincero, real
mutual | mútuo, recíproco
common goal | objetivo comum, meta em comum, objetivo em comum
healthy,healthier | saudável, sadio
chronic | crônico
growing | crescente
emerging | emergente, em ascensão
upcoming,next | próximo, que vem, seguinte
quarterly | trimestral
quarter | trimestre
yearly,annual | anual
monthly | mensal
paycheck | salário, pagamento, contracheque
expense,expenses | despesa, gasto, custo
savings | economias, poupança
debt | dívida
investment | investimento, aplicação
invest,investing | investir, aplicar
profit | lucro
revenue | receita, faturamento
budget | orçamento, verba
fee | taxa, tarifa
funding,financing | financiamento, verba
mortgage | hipoteca, financiamento
retirement | aposentadoria
portfolio | carteira, portfólio
stocks | ações, bolsa
consumer,consumers | consumidor, cliente
brand,brands | marca
competitor,competitors | concorrente, concorrência
stakeholder,stakeholders | stakeholder, partes interessadas, envolvidos, interessados
board | conselho, diretoria
committee | comitê, comissão
citizen,citizens | cidadão
voter,voters | eleitor
policy,policies | política, norma
law | lei
strategy | estratégia, plano
framework | modelo, estrutura, arcabouço, framework
findings | resultado, descoberta, achado, conclusão
evidence | evidência, prova
hypothesis | hipótese
sample | amostra
survey | pesquisa, enquete, levantamento
chart | gráfico
figures,numbers | número, dado, valor
trend | tendência
method | método
author,authors | autor
study | estudo, pesquisa
paper | artigo, trabalho
field | área, campo, ramo
environment | ambiente
environmental | ambiental
climate | clima
waste | lixo, resíduo, desperdício
renewable | renovável
reduce,cut down,cut back | reduzir, diminuir, cortar
drought | seca, estiagem
crisis | crise
flaw,flaws | falha, defeito, problema
constraint,constraints,restrictions | restrição, limitação
hurdle,hurdles | obstáculo, barreira
setback,setbacks | contratempo, imprevisto, revés, problema
discrepancies | discrepância, divergência, inconsistência
bug,bugs | bug, erro, falha
crashed,crash | travar, cair, parar de funcionar
logs | registro, log
device,devices | aparelho, dispositivo
screen | tela
link | link, endereço
file,attached | arquivo, documento
attached | anexado, anexo, em anexo
backup,backed up | backup, cópia de segurança
storage | armazenamento
user,users | usuário
privacy | privacidade
tool,tools | ferramenta
feature,features | funcionalidade, recurso, função
developer,developers | desenvolvedor, programador
intern | estagiário
leader | líder, chefe
leadership | liderança
role | cargo, função, papel, vaga
career | carreira, vida profissional
interview | entrevista
interviewer | entrevistador, recrutador
hiring | contratação
training | treinamento, capacitação
workload | carga de trabalho, volume de trabalho
overtime | hora extra
minutes | ata
agenda | pauta, agenda
clause | cláusula
contract | contrato
partnership | parceria, sociedade
negotiation | negociação
compromise | meio-termo, acordo, concessão
disagreement | discordância, desacordo, desentendimento
misunderstanding,misunderstandings | mal-entendido, desentendimento
boundary,boundaries | limite, fronteira
balance | equilíbrio
balance,balancing | equilibrar, conciliar
priority,priorities | prioridade
prioritize,prioritise | priorizar, dar prioridade a
allocate,reallocating | destinar, alocar, direcionar, realocar, remanejar
streamline | simplificar, agilizar, otimizar
foster,fosters,encourage | promover, estimular, fomentar, incentivar, encorajar
foster,fosters | gerar, criar, promover, desenvolver, fomentar
enhance | melhorar, aprimorar
accelerate | acelerar, agilizar
contribute | contribuir, colaborar
achieve | alcançar, atingir, conquistar, conseguir
achievement,achievements | conquista, realização, resultado
exceed,exceeded | superar, ultrapassar, exceder, passar de
fulfill,meet | cumprir, atender
meet the deadline,meet the original deadline,meet the project deadline | cumprir o prazo, respeitar o prazo, entregar no prazo
assume,assumed | assumir, presumir, supor
claim,claimed | alegar, afirmar, dizer, garantir
insist | insistir
point out,pointed out | apontar, mostrar, destacar
address | abordar, tratar de, resolver, lidar com
identify | identificar, reconhecer
detect | detectar, identificar
predict,predicts | prever, projetar
suggests,suggest | sugerir, indicar, apontar, mostrar
influence,influences,influencing | influenciar, afetar
replace | substituir, trocar
remove | remover, tirar, retirar
restore | restaurar, recuperar, restabelecer
maintain,maintaining | manter, conservar
strengthen | fortalecer, reforçar
weaken,weakens | enfraquecer
erode | enfraquecer, corroer, desgastar
expand | expandir, crescer, ampliar
explore | explorar, conhecer
discover,discovered | descobrir, encontrar
hide | esconder, ocultar
steal | roubar
escape | escapar, fugir
ignore,ignoring | ignorar, não ligar para
lack of | falta de, ausência de, carência de
abandoned | abandonado
wooden | de madeira
stairs,staircase | escada
neighborhood,community | bairro, comunidade
student engagement,engagement | engajamento, envolvimento, participação
curriculum | currículo, grade curricular
grade | nota
textbook | livro didático, livro
learn best | aprender melhor
creativity | criatividade
stress | estresse, stress
exhaustion,burnout | exaustão, esgotamento, burnout
anxiety | ansiedade
mood | humor
mental health,mental wellbeing | saúde mental, bem-estar mental
diet | dieta, alimentação
exercise | exercício, atividade física
soundtrack | trilha sonora
plot | história, enredo, trama
novel | romance, livro
actor | ator
album | álbum, disco
episode | episódio, capítulo
documentary | documentário
overrated | superestimado, supervalorizado
hilarious | hilário, muito engraçado, engraçadíssimo
awesome | incrível, demais, massa, irado
embarrassing,awkward | constrangedor, embaraçoso, vergonhoso, desconfortável
interruption | interrupção
patience | paciência
silence | silêncio
freedom | liberdade
courage | coragem
rumor | boato, rumor
clue | pista
trouble | problema, encrenca
attention | atenção
effort | esforço, dedicação
hard work | trabalho duro, esforço, trabalho árduo, dedicação
thoughts | opinião, pensamento, ideia
insight,insights | percepção, insight, ideia
expectation,expectations | expectativa
assumption,assumptions | premissa, suposição, hipótese
requirement | requisito, exigência
advantage | vantagem, benefício
benefit,benefits | benefício, vantagem
drawback | desvantagem
decision | decisão, escolha
choice,choices | escolha, decisão, opção
make decisions | tomar decisões, decidir
option,options | opção, alternativa
sign of | sinal de, indício de
kind of,type of | tipo de, espécie de
number of | número de, quantidade de
amount of | quantidade de
a couple of | alguns, uns
most people | a maioria das pessoas, a maior parte das pessoas, a maioria
each other | um ao outro, uns aos outros
both | os dois, ambos, as duas, ambas
kind words | palavras gentis
honest,frank | honesto, sincero, franco
skeptical | cético, desconfiado
ambitious | ambicioso, ousado
promising | promissor
satisfactory | satisfatório
insignificant,minor | insignificante, pequeno, menor
glaring | evidente, gritante, óbvio
inevitable | inevitável
vague | vago
subtle | sutil
rigorous | rigoroso
thorough | completo, detalhado, minucioso
concise | conciso, breve
valid | válido
flexible | flexível
realistic | realista
optimistic | otimista
constant | constante, contínuo
genuinely,truly | realmente, verdadeiramente, de verdade
originally | originalmente, inicialmente
gradually | gradualmente, aos poucos, pouco a pouco
simply | simplesmente, só
occasionally | às vezes, de vez em quando, ocasionalmente ~
once in a while,once in a blue moon | de vez em quando, raramente, muito de vez em quando, de vez em nunca, uma vez na vida ~
over time | com o tempo, ao longo do tempo, com o passar do tempo, a longo prazo ~
in the future | no futuro, futuramente ~
last weekend | fim de semana passado, no fim de semana passado, no último fim de semana, final de semana passado, no final de semana passado ~
next quarter | próximo trimestre, no próximo trimestre, trimestre que vem, no trimestre que vem ~
last week | semana passada, na semana passada, na última semana ~
this week | esta semana, nesta semana, essa semana, nessa semana ~
this month | este mês, neste mês, esse mês, nesse mês ~
this quarter | este trimestre, neste trimestre, nesse trimestre ~
during | durante, ao longo de
within | em até, dentro de, em
without | sem
compliance | conformidade, cumprimento das normas, compliance
resources | recurso
metrics | métrica, indicador
strategic | estratégico
model | modelo
situation | situação
rollout | lançamento, implantação, implementação
phased rollout | lançamento em fases, implantação em etapas, lançamento gradual, implantação gradual, implantação em fases, implementação gradual
audit | auditoria
align,aligning,aligned,aligns | alinhar, se alinhar, estar alinhado
shift | mudança
shifting,shift | mudar
interest | interesse, juros
brief,quick | rápido, breve, curto
conference | conferência, congresso, evento
presentation,presentations | apresentação
quality | qualidade
factor | fator
innovation | inovação
regular,regularly | regular, constante, frequente
vision | visão
caution | cautela, cuidado
potential,possible | potencial, possível
acknowledging,recognizing | reconhecer, admitir
choosing | escolher, optar por
implementation | implementação, implantação
process,processes | processo
management | gestão, administração, gerência, gerenciamento
debate | debate, discussão
initial | inicial, primeiro
personal | pessoal
delegate,delegating | delegar, passar
responsibility | responsabilidade
analytics | análise, análise de dados
outweigh | superar, compensar, ser maiores que, pesar mais que
uncertainty | incerteza, insegurança
size | tamanho
limited | limitado, restrito
collective | coletivo, em conjunto
anticipated,anticipate | prever, antecipar, esperar
executive | executivo
deploy | implantar, implementar, lançar, colocar em prática
squad | equipe, time
underlying | subjacente, por trás
morale | moral, ânimo, motivação
actively | ativamente, de forma ativa
appropriate | adequado, apropriado, certo
department,departments | departamento, setor, área
communicated | comunicar, informar
flickered,flicker,flickers | piscar, tremeluzir
allocation | alocação, distribuição, destinação
organization | organização, empresa
onboarding | integração, onboarding
dedicated | dedicado, exclusivo
around the clock | 24 horas por dia, dia e noite, o dia todo, vinte e quatro horas por dia
ethical | ético
favorable | favorável, positivo
energy | energia
input | contribuição, opinião, sugestão
remote | remoto, à distância
firm | firme, claro
beyond | além de, depois de
convinced | convencido, certo
interdisciplinary | interdisciplinar
diverse | diversificado, diverso, variado
communication | comunicação
program | programa
professional,professionals | profissional
natural | natural
settings | configuração, ajuste
action | ação
flag,flagged | apontar, sinalizar, marcar
stable | estável
promotion | promoção
innovative | inovador
praised | elogiar
industry | setor, indústria, área
limiting | limitar, restringir
session | sessão
urgency | urgência
regional | regional
accommodate | atender, acomodar
continuous | contínuo, constante
topic | assunto, tema, tópico
yield,yields,yielded | gerar, produzir, trazer, dar, render
collaborative | colaborativo, em conjunto
external | externo, de fora
sales | venda
structure | estrutura
scales,scale | escalar, crescer
phase | fase, etapa
context,contexts | contexto
responses,answers | resposta
initiatives,initiative | iniciativa
regulatory | regulatório
forecast | previsão
scope | escopo
grand | grandioso, grande
constructive | construtivo
formal | formal, oficial
authority | autoridade
reform | reforma
dive into | mergulhar em, ver, entrar em, ir para
steps | passo, etapa
consultancy | consultoria, empresa de consultoria
infrastructure | infraestrutura
monitor | monitorar, acompanhar, ficar de olho em, observar
contribution | contribuição, aporte
routine | rotina
darkness | escuridão, breu
compiled | reunir, compilar, juntar
apologies | desculpe, desculpa, perdão, peço desculpas
collection | coleta
industries,fields | setor, área, ramo
idle | parado
products | produto
plastic | plástico
oceans | oceano, mar
garden,gardens | horta, jardim
problematic | problemático
reset | redefinir, resetar, trocar
submitting | entregar, enviar, mandar
nearest,closest | mais próximo, mais perto
aware | ciente, consciente
refuge | refúgio
weak | fraco
encryption | criptografia
transparency | transparência
costly | caro, custoso
unfair | injusto
accident | acidente
combine | combinar, juntar, unir
incorporate | incorporar, incluir, adicionar
blend | combinar, misturar, juntar
retain | reter, guardar, lembrar
material | material, conteúdo
awareness | visibilidade, reconhecimento, conscientização
pile | pilha, monte
newspapers | jornal
period | período, prazo
warranty | garantia
restaurant | restaurante
bold | ousado, corajoso
gain | ganhar, adquirir, obter
satisfying | satisfatório
rushed | apressado, corrido
member | membro, integrante
production | produção
sustainable | sustentável
fashion | moda
forced | forçar, obrigar
subjects | disciplina, matéria
isolated | isolado, separado
problem-solving | resolução de problemas, solução de problemas
schools | escola
leveraging,leverages | usar, aproveitar, utilizar
path | caminho
connection | conexão, ligação, internet
inflation | inflação
trees | árvore
areas | área, região
seeking,seek | buscar, procurar
negative | negativo
flexibility | flexibilidade
treasure | tesouro
funds | fundo
shortcut | atalho, rota alternativa
commitments,commitment | compromisso, promessa
innocent | inocente
activity | atividade
physical | físico
emotional | emocional
residents | morador, residente
assess | avaliar, analisar
milestones,milestone | marco, meta, etapa, conquista
aspirations | aspiração, objetivo, sonho
recognized | reconhecer
heart | coração
employer | empregador, patrão, chefe, empresa
translate | traduzir, transformar
adapt | se adaptar, se ajustar
usage | uso, utilização
battery | bateria
pricing | preço, precificação
targets | meta, objetivo
services | serviço
reinforce | reforçar, fortalecer
reflecting | refletir, pensar
portion | parte, porção
return to school | voltar à faculdade, voltar a estudar, voltar para a faculdade, voltar aos estudos, voltar para a escola
transition | transição, mudança
fingers crossed | cruzar os dedos, torcer
misunderstood | entender errado, entender mal, interpretar mal, não entender
instructions | instrução, orientação
initiate | iniciar, começar, criar
validate | validar, confirmar
enable,enables,empowers | permitir, possibilitar, capacitar, ajudar
typical | típico, comum
seasonal | sazonal
approve | aprovar
smell of | cheiro de, aroma de
electricity bills | conta de energia, conta de luz
agricultural | agrícola, da agricultura
translated | traduzir
ahead of schedule | antes do prazo, antes do previsto, adiantado
outstanding | excelente, excepcional, incrível, ótimo, extraordinário
prank | pegadinha, brincadeira, trote
consent | consentimento, autorização
contractor | empreiteiro, prestador de serviço
inform | informar, comunicar, avisar
unsuccessful | não ser aceito, não ser aprovado, ser recusado, ser rejeitado
tonight | hoje à noite, esta noite, essa noite ~
gaps | lacuna, falha, buraco
rate,rates | taxa, juros
noticeably | visivelmente, notavelmente, de forma perceptível
separate | separado
cautious | cauteloso, cuidadoso
mediator | mediador
receipts | comprovante, recibo, nota
poverty | pobreza
economic | econômico
social | social
immigration | imigração
statistically | estatisticamente
proactive | proativo
chaos | caos
signals | indicar, sinalizar, mostrar
involved | envolvido
recovery | recuperação
openness | abertura
urge | instar, pedir a, pedir que
defer | adiar, deixar para depois
diverting | desviar
expertise | conhecimento, experiência, expertise
verdict | decisão, veredito, palavra
efficiently,efficiency | eficientemente, com eficiência, de forma eficiente, eficiência
objection | objeção, ressalva
jargon | jargão, termo técnico
anticipating | antecipar, prever
rehearsing | ensaiar, praticar, treinar
suppose | supor, imaginar, achar
creative | criativo
unrealistic | irreal, irrealista, fora da realidade
treat | tratar, considerar
enthusiasm | entusiasmo, empolgação
disaster | desastre
printer | impressora
flawed | errado, falho, com falhas
resilience | resiliência
hesitate | hesitar, deixar de
clarification | esclarecimento, explicação
drawing conclusions,drawing firm conclusions | tirar conclusões, chegar a conclusões
underestimate | subestimar
satisfaction | satisfação
revise | revisar, rever, atualizar
narrative | narrativa, história
absence | ausência, falta
analyst,analysts | analista
integrity | integridade
education | educação
concept | conceito
mandate | obrigação, imposição, ordem
authorize | autorizar, liberar
actions | ação, atitude
improvement | melhoria, aprimoramento, melhora, avanço
adjustment,adjustments | ajuste
momentum | ritmo, ímpeto, embalo
employed | utilizar, usar, empregar
relationship | relação, relacionamento
initiative | iniciativa
evident | evidente, claro, óbvio
simplify | simplificar, facilitar
procedures | procedimento, processo
moderate | moderado
impede | impedir, atrapalhar, dificultar
revision | revisão
collaboration | colaboração, cooperação
importance | importância
scientific | científico
confidential | confidencial, sigiloso
disclosed | divulgar, revelar
under no circumstances | em nenhuma circunstância, em hipótese alguma, sob nenhuma circunstância, de jeito nenhum
financial,fiscal | financeiro, fiscal
transactions,transaction | transação, operação, compra
surveillance | vigilância
tensions | tensão
platform | plataforma
movements | movimento
dialogue | diálogo, conversa
secure | garantir, assegurar, fechar
cultures | cultura
masterpiece | obra-prima
generosity | generosidade
burden | peso, carga, fardo
outline | explicar, descrever, delinear
taken | tomar, adotar
failure | fracasso, falha
objectively | objetivamente, de forma objetiva
constructively | construtivamente, de forma construtiva
willingness | disposição, vontade
gadget | aparelho, dispositivo
exaggerating | exagerar
technology | tecnologia
timeless | atemporal
thrilling | emocionante, eletrizante, empolgante
description | descrição
traditional | tradicional
embraces,embrace,embracing | abraçar, adotar, aceitar, assumir
diversity | diversidade
consensus | consenso
keen | querer, estar disposto a, ter vontade de
politely | educadamente, com educação
refuse | recusar, negar
release | lançamento, versão
penetration | penetração
persuasive | persuasivo, convincente
difference | diferença
distinction | distinção, diferença
spelling,spellings | grafia, ortografia, escrita
silver lining | lado positivo, lado bom
duties | função, tarefa
classic | clássico
illustrate | ilustrar, mostrar
shrug | encolher de ombros, dar de ombros
bestseller | best-seller, livro de sucesso, sucesso de vendas
startup | startup, empresa iniciante
argument | discussão, briga
defined | definir, delimitar
visionary | visionário
dreamer | sonhador
volatility | volatilidade
confusion | confusão
lies,lie | mentira
truths | verdade
extraordinary | extraordinário
ordinary | comum, ordinário
false lead,red herring | pista falsa, distração
reviewed | revisar, avaliar
possibility | possibilidade, chance
dream | sonhar
dare | ousar, ter coragem de, se atrever a
proceed | prosseguir, continuar, seguir em frente, seguir, avançar
eliminate,eliminating | eliminar, acabar com
gift | presente, dom
weak link | elo fraco, ponto fraco
power,electricity | energia, luz, eletricidade, força
went out,go out | acabar, cair, faltar
power went | acabar, cair, faltar
train has gone,train has left,train left,bus left,flight left | sair, partir, ir, ir embora
a lot of,lots of | muito, demais, bastante, um monte de ~
guidelines | diretriz, orientação, norma, recomendação
released | divulgar, lançar, publicar, liberar, soltar
relieve,ease,reduce,mitigate,alleviate | aliviar, reduzir, diminuir, amenizar, atenuar
sense of | senso, sentimento, sensação
would you mind,do you mind | se importar, se incomodar
hypothesis,theory | sustentar, apoiar, confirmar, corroborar, respaldar
scan | escanear, passar
should definitely,definitely should,definitely try | dever, ter que
try | experimentar, provar
can't believe,cannot believe | não acreditar, não conseguir acreditar, mal acreditar
hates waiting,hate waiting | esperar, ficar esperando
finished,done,completed | pronto, concluído, terminado, finalizado
genuine | verdadeiro, genuíno, real, sincero
opening the floor,open the floor | abrir a discussão, abrir para discussão, abrir para perguntas
downside | desvantagem, ponto negativo, lado ruim, parte ruim, lado negativo
how far | a que distância, qual a distância, que distância
works as,is a | ser, trabalhar como, trabalhar de
team members | membros da equipe, membros do time, integrantes da equipe, integrantes do time, pessoal da equipe, equipe
sample size | amostra, tamanho da amostra
where | onde, em que, no qual, na qual
chicken | frango, galinha
no idea | não ter ideia, não fazer ideia, não ter noção, não imaginar
so i can,so that | para, para que
expected | esperar, imaginar, pensar
focus | focar, se concentrar, concentrar
disagreement | desentendimento, discordância, desacordo, divergência
selected | escolhido, selecionado, aprovado
initiate,start | iniciar, começar
within | em até, em, dentro de
learn | saber, descobrir, ficar sabendo
follow | acompanhar, seguir, entender
often | costumar, frequentemente, muitas vezes, com frequência
chicken soup | sopa de frango, sopa de galinha, canja, canja de galinha
so far | até aqui, até agora, até o momento, por enquanto ~
sweater | suéter, blusa de frio, casaco, agasalho, blusa, malha, pulôver
routed,forwarded | encaminhar, direcionar, enviar, mandar
appropriate | adequado, apropriado, correto, certo
over-analyze,overanalyze | analisar demais, analisar em excesso
refund | devolver, reembolsar, estornar, ressarcir
promptly,quickly | logo, rapidamente, rapidinho, rápido, prontamente
claim | afirmação, alegação, argumento
account for,take into account | considerar, levar em conta, levar em consideração
hesitate | hesitar, deixar
`

export type SynonymGroup = { trigger: RegExp | null; members: string[]; movable: boolean }

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

let groups: SynonymGroup[] | null = null

export function synonymGroups(): SynonymGroup[] {
  groups ??= SOURCE.trim().split('\n').map((line) => {
    const [when, rest = ''] = line.split('|')
    const triggers = when.split(',').map((word) => word.trim()).filter(Boolean)
    const movable = rest.trimEnd().endsWith('~')
    return {
      trigger: triggers.length ? new RegExp(`(?:^|[^a-z'])(?:${triggers.map((word) => escape(word) + (/^[a-z]{3,}$/.test(word) ? '(?:s|es|d|ed|ing)?' : '')).join('|')})(?![a-z'])`) : null,
      members: rest.replace('~', '').split(',').map((member) => member.trim()).filter(Boolean),
      movable,
    }
  })
  return groups
}
