/**
 * Conjugador do português, sem acentos: dada uma palavra ("consigo", "ligasse", "vou"), diz de que verbo ela vem,
 * em que tempo e em que pessoa. É o que deixa o corretor separar "quero" de "quer" e "ligo" de "liguei", que antes
 * eram só palavras parecidas, e aceitar "vou ligar" por "ligarei".
 *
 * A tabela é montada uma vez, na primeira correção, e não depende de internet.
 */

export type VerbTense =
  | 'pres' | 'pret' | 'impf' | 'plup' | 'fut' | 'cond' | 'perf'
  | 'subjp' | 'subji' | 'subjf' | 'imp' | 'inf' | 'ger' | 'part'

/** 1s eu · 2s tu · 3s você/ele/ela/a gente · 1p nós · 3p vocês/eles/elas · null sem pessoa (infinitivo, gerúndio…) */
export type VerbPerson = '1s' | '2s' | '3s' | '1p' | '3p' | null

export type VerbReading = { lemma: string; tense: VerbTense; person: VerbPerson }

const PERSONS: VerbPerson[] = ['1s', '2s', '3s', '1p', '3p']

const REGULAR = `
abaixar acabar aceitar acelerar acessar achar acompanhar acordar acostumar acreditar adicionar adorar adotar afetar agendar aguardar ajudar ajustar alcancar alimentar
alongar alterar alugar amar andar anotar apagar aparecer apertar aplicar apoiar aprender apresentar apressar aproveitar aprovar arranjar arrumar assinar assistir assumir atender
atrapalhar atrasar atravessar atualizar aumentar avaliar avancar avisar baixar bater beber beijar botar brigar brincar buscar calar caminhar cancelar cansar cantar carregar casar causar celebrar chamar
checar chegar cheirar chorar chover chutar cobrar colocar combinar comecar comemorar comer cometer comparar compartilhar completar comprar comprometer comunicar concordar
conectar conferir confiar confirmar confundir conhecer consertar considerar contar continuar contratar conversar convidar correr cortar costumar cozinhar crescer criar cruzar cuidar cumprir
curtir custar dancar decidir deixar demorar depender derramar desativar descansar desculpar descer desejar desenhar desenvolver desistir desligar desmarcar despachar desperdicar
devolver dever dirigir discordar discutir distribuir dividir dobrar durar economizar editar embarcar emprestar encher encontrar enfrentar ensinar entender entrar entregar
enviar errar escanear escapar escolher escorregar escrever escutar esperar esquecer esquentar esperar estacionar estender estragar estudar evitar existir experimentar explicar explorar falar falhar
faltar fechar ficar filmar finalizar focar fritar fumar funcionar ganhar garantir gastar gostar gravar gritar guardar guiar imaginar importar incluir incomodar indicar informar iniciar
insistir jantar jogar juntar jurar lancar largar lavar lembrar levantar levar lidar ligar limpar lutar machucar magoar mandar marcar melhorar mergulhar mexer morar morder morrer mostrar mover mudar
nadar nascer necessitar notar observar ocorrer oferecer olhar organizar ousar pagar parar parecer participar partir passar passear pausar pegar pendurar penetrar pensar perceber perguntar permanecer permitir
pertencer pesar pesquisar picar piorar piscar planejar plantar praticar precisar prender preocupar preparar pretender prometer proteger provar pular puxar quebrar queimar quitar receber recomendar
reconhecer recusar reclamar reduzir refletir registrar relatar relaxar remarcar reparar repousar reservar resolver respirar responder retornar reunir revisar roubar sacar salvar segurar sentar significar
simplificar socorrer sofrer solicitar soltar sonhar soprar sugar superar suportar tentar terminar tirar tocar tomar tornar trabalhar trancar transferir travar trocar usar utilizar vender verificar viajar
virar visitar viver voar voltar votar vacinar vencer vigiar almocar cochilar conectar convencer copiar deitar deletar digitar disparar embrulhar empurrar encerrar encomendar enganar enjoar
esconder escovar esfriar espalhar estranhar estressar fazer-se gelar gerenciar imprimir improvisar interromper investigar investir irritar julgar mentir misturar negar negociar obedecer odiar opinar
passar pentear pescar pintar pousar procurar quer-se raspar recarregar recuperar rever reiniciar rezar rolar secar separar simular somar suar sujar telefonar testar torcer tossir trair transformar
treinar tremer urinar valorizar varrer vestir vomitar zangar acontecer agradecer amanhecer anoitecer aquecer atrever compreender corrigir cobrir descobrir desaparecer descrever dormir engolir enlouquecer esclarecer estabelecer
exigir expandir ferir fingir fornecer fugir impedir merecer obter ouvir pedir perder perseguir preferir produzir proibir prosseguir reconstruir reger repetir seguir sentir servir subir sugerir
sumir surgir traduzir tranquilizar unir cair sair rir sorrir construir contribuir concluir destruir diminuir evoluir influenciar instalar possuir substituir valer caber medir divertir advertir conseguir
arrepender chatear bloquear nomear recear semear basear golpear apoiar enrolar desentupir entupir retirar rejeitar recorrer realcar elevar prejudicar persistir manter conter deter reter dizer trazer poder querer saber ver vir por dar ler crer ter haver ser estar ir fazer
compor propor supor dispor impor expor prever intervir refazer desfazer satisfazer desligar religar enxergar avistar comentar mencionar admitir alegar afirmar sugar adiar prestar bastar sobrar restar caminhar pertencer
adoecer emagrecer engordar envelhecer rejuvenescer curar examinar receitar internar operar morar habitar residir hospedar mobiliar varrer passar aspirar regar podar cuidar alimentar adestrar
acender apontar arriscar assar assustar atirar atrair aterrissar decolar beliscar bagunçar bebericar berrar bocejar boiar bordar cavar cacar calcular calcar carimbar chatear citar coçar colar colher
combater comover concertar consolar consultar consumir contaminar contatar controlar cooperar corar coroar cozer cumprimentar curvar debater defender definir demitir denunciar desabafar desanimar desapontar
apreciar aparentar principiar lecionar auxiliar acertar faxinar inaugurar extraviar pedalar cantarolar topar aprimorar aperfeicoar debitar reagendar comparecer compensar cogitar reler repassar revisitar partilhar sustentar programar erguer prorrogar adaptar zoar estrear gerir estornar gargalhar apanhar certificar prover disponibilizar visar almejar implementar implantar preencher conceder resumir sintetizar requerer prezar derrubar enfatizar ressaltar salientar evidenciar demandar introduzir provocar gerar ocasionar divulgar fracassar alertar impactar encorajar pressionar afivelar fitar cochichar demonstrar conduzir retomar confessar coletar concentrar conquistar determinar abandonar envolver decorrer aguentar expressar exercer preservar referir criticar fortalecer livrar dedicar libertar integrar concorrer visualizar capturar declarar disputar doar interagir justificar colaborar competir derrotar interpretar namorar governar proporcionar conviver abordar beneficiar complementar inscrever percorrer arrancar culpar manifestar regressar apaixonar cessar desviar recomecar aderir converter financiar reverter abrigar distinguir romper monitorar submeter ceder manipular interessar brilhar desempenhar homenagear acusar classificar desafiar detectar educar expulsar minimizar ativar desfrutar elaborar captar comandar coordenar aprofundar cultivar consolidar agarrar apurar diferenciar fomentar recuar esforcar deslocar optar comportar distrair acolher constituir girar constar ingressar pregar decorar disfarcar arrasar condenar proceder adiantar comprovar protestar retratar agregar festejar afundar incorporar fluir furar absorver isolar posicionar implorar impulsionar inserir concretizar conservar descarregar elogiar confrontar impressionar movimentar possibilitar restringir abusar sacrificar enriquecer ocultar providenciar encostar humilhar portar assaltar reivindicar apelar empatar rasgar reportar abalar derreter descartar firmar intensificar constatar sangrar depositar recrutar insultar abater desencadear complicar corresponder enfraquecer intimidar caracterizar dissolver decepcionar esvaziar falecer aplaudir dispensar dificultar queixar contemplar moldar encaminhar danificar arder congelar mapear documentar propagar assinalar deparar estabilizar direcionar emergir esticar listar migrar acionar atropelar descontar desrespeitar agravar desmontar envergonhar prevalecer apreender desprezar distanciar esgotar herdar vivenciar abranger ditar arruinar assentar cercar estimar posar exceder configurar saudar selar destinar interceptar detonar culminar encolher emigrar inundar pontuar divorciar brotar desconhecer noticiar atestar detalhar encarregar graduar ecoar acentuar consistir privilegiar
descascar desconfiar descrever desculpar desembarcar desentender desfilar desmaiar despedir despertar destacar desvendar detestar dominar doer duvidar efetuar eleger eliminar emitir empacotar empregar encaixar encarar
encantar enfeitar enfiar engasgar enlatar ensaiar enterrar entreter entrevistar enxugar equilibrar esbarrar escalar escurecer esmagar especificar espiar espirrar esquiar estimular estourar exagerar excluir executar exibir experienciar
explodir exportar extrair fabricar facilitar fatiar favorecer ferver fixar flutuar forcar formar fotografar frequentar grelhar grudar harmonizar hesitar honrar identificar ignorar iluminar ilustrar imitar implicar incentivar inspirar
inventar inverter invadir jorrar lamber lamentar lancar latir liberar liderar limitar localizar lotar lucrar manejar marchar massagear mastigar matar matricular memorizar mirar mobilizar moderar modificar molhar montar motivar multiplicar
narrar navegar nevar numerar obrigar obscurecer ocupar ofender omitir orar ordenar orientar originar otimizar pacificar palpitar paralisar parcelar patinar peneirar perdoar perfurar perturbar pisar planificar poluir polir postar poupar presentear
presenciar presumir prevenir priorizar processar proclamar progredir projetar prolongar promover pronunciar prosperar publicar punir qualificar questionar rabiscar rachar realizar reagir rebaixar receitar reciclar recitar recolher recordar recortar redigir redirecionar
reembolsar reforcar reformar regular reinar relacionar relembrar remar remediar remover renovar repartir repor representar reproduzir resfriar resgatar residir resistir respeitar restaurar resultar revelar revistar rodar roer rondar roncar sacudir salgar saltar sarar
selecionar sequestrar silenciar simpatizar sincronizar sobreviver sobressair socar solucionar soar subtrair suceder sublinhar sufocar suicidar superar supervisionar suprir surpreender suspeitar suspender sussurrar tapar tardar tecer temer temperar tender testemunhar tombar tostar trafegar tragar trancar transbordar
transformar transmitir transportar tratar tropeçar tumultuar ultrapassar unificar uivar usufruir vagar validar variar vazar velejar ventilar vibrar vingar violar xingar zelar zerar zombar
escorrer desperdicar adivinhar abrir abracar acalmar acampar acariciar acender aconselhar acrescentar acumular adequar administrar admirar adquirir afastar afinar afirmar afogar agir agitar agradar agredir ajoelhar alinhar aliviar amadurecer amarrar ameacar amassar ampliar analisar animar aniversariar antecipar anunciar aposentar apostar aproximar argumentar armazenar arquivar arranhar arrastar arrebentar arrecadar arremessar articular assegurar assobiar associar atacar atingir atribuir atuar autorizar automatizar
`

/** Radical da 1ª pessoa do presente (e do subjuntivo) que foge da regra: "sinto/sinta", "peço/peça". */
const FIRST_PERSON: Record<string, string> = {
  sentir: 'sint', preferir: 'prefir', servir: 'sirv', vestir: 'vist', dormir: 'durm', seguir: 'sig', conseguir: 'consig', perseguir: 'persig',
  prosseguir: 'prossig', mentir: 'mint', repetir: 'repit', sugerir: 'sugir', divertir: 'divirt', advertir: 'advirt', ferir: 'fir', conferir: 'confir', transferir: 'transfir',
  refletir: 'reflit', investir: 'invist', interferir: 'interfir', cobrir: 'cubr', descobrir: 'descubr', engolir: 'engul', tossir: 'tuss', polir: 'pul',
  perder: 'perc', valer: 'valh', pedir: 'pec', despedir: 'despec', impedir: 'impec', medir: 'mec', ouvir: 'ouc', caber: 'caib', progredir: 'progrid', agredir: 'agrid', prevenir: 'previn',
}
/** "eu fujo / ele foge", "eu subo / ele sobe". */
const O_STEM: Record<string, string> = { fugir: 'fog', subir: 'sob', sumir: 'som', sacudir: 'sacod', consumir: 'consom', construir: 'constro', destruir: 'destro', acudir: 'acod' }
const EIA_VERBS = new Set(['odiar', 'mediar', 'remediar', 'ansiar', 'incendiar'])

/** Irregulares: tempo → formas nas cinco pessoas. O que não aparece aqui sai da regra. */
const IRREGULAR: Record<string, Partial<Record<VerbTense, string>>> = {
  ser: { pres: 'sou es e|eh somos sao', pret: 'fui foste foi fomos foram', impf: 'era eras era eramos eram', subjp: 'seja sejas seja sejamos sejam', subji: 'fosse fosses fosse fossemos fossem', subjf: 'for fores for formos forem' },
  ir: { pres: 'vou vais vai vamos vao', pret: 'fui foste foi fomos foram', impf: 'ia ias ia iamos iam', subjp: 'va vas va vamos vao', subji: 'fosse fosses fosse fossemos fossem', subjf: 'for fores for formos forem' },
  estar: { pres: 'estou|to|tou estas|tas esta|ta estamos|tamos|tamo estao|tao', pret: 'estive|tive estiveste esteve|teve estivemos|tivemos estiveram|tiveram', impf: 'estava|tava estavas|tavas estava|tava estavamos|tavamos estavam|tavam', subjp: 'esteja estejas esteja estejamos estejam', subji: 'estivesse|tivesse estivesses estivesse|tivesse estivessemos estivessem|tivessem', subjf: 'estiver|tiver estiveres estiver|tiver estivermos|tivermos estiverem|tiverem' },
  ter: { pres: 'tenho tens tem temos tem|teem', pret: 'tive tiveste teve tivemos tiveram', impf: 'tinha tinhas tinha tinhamos tinham', subjp: 'tenha tenhas tenha tenhamos tenham', subji: 'tivesse tivesses tivesse tivessemos tivessem', subjf: 'tiver tiveres tiver tivermos tiverem' },
  haver: { pres: 'hei has ha havemos hao', pret: 'houve houveste houve houvemos houveram', subjp: 'haja hajas haja hajamos hajam', subji: 'houvesse houvesses houvesse houvessemos houvessem', subjf: 'houver houveres houver houvermos houverem' },
  fazer: { pres: 'faco fazes faz fazemos fazem', pret: 'fiz fizeste fez fizemos fizeram', fut: 'farei faras fara faremos farao', cond: 'faria farias faria fariamos fariam', subjp: 'faca facas faca facamos facam', subji: 'fizesse fizesses fizesse fizessemos fizessem', subjf: 'fizer fizeres fizer fizermos fizerem', part: 'feito' },
  dizer: { pres: 'digo dizes diz dizemos dizem', pret: 'disse disseste disse dissemos disseram', fut: 'direi diras dira diremos dirao', cond: 'diria dirias diria diriamos diriam', subjp: 'diga digas diga digamos digam', subji: 'dissesse dissesses dissesse dissessemos dissessem', subjf: 'disser disseres disser dissermos disserem', part: 'dito' },
  trazer: { pres: 'trago trazes traz trazemos trazem', pret: 'trouxe trouxeste trouxe trouxemos trouxeram', fut: 'trarei traras trara traremos trarao', cond: 'traria trarias traria trariamos trariam', subjp: 'traga tragas traga tragamos tragam', subji: 'trouxesse trouxesses trouxesse trouxessemos trouxessem', subjf: 'trouxer trouxeres trouxer trouxermos trouxerem' },
  poder: { pres: 'posso podes pode podemos podem', pret: 'pude pudeste pode pudemos puderam', subjp: 'possa possas possa possamos possam', subji: 'pudesse pudesses pudesse pudessemos pudessem', subjf: 'puder puderes puder pudermos puderem' },
  querer: { pres: 'quero queres quer queremos querem', pret: 'quis quiseste quis quisemos quiseram', subjp: 'queira queiras queira queiramos queiram', subji: 'quisesse quisesses quisesse quisessemos quisessem', subjf: 'quiser quiseres quiser quisermos quiserem' },
  saber: { pres: 'sei sabes sabe sabemos sabem', pret: 'soube soubeste soube soubemos souberam', subjp: 'saiba saibas saiba saibamos saibam', subji: 'soubesse soubesses soubesse soubessemos soubessem', subjf: 'souber souberes souber soubermos souberem' },
  ver: { pres: 'vejo ves ve vemos veem', pret: 'vi viste viu vimos viram', impf: 'via vias via viamos viam', subjp: 'veja vejas veja vejamos vejam', subji: 'visse visses visse vissemos vissem', subjf: 'vir vires vir virmos virem', part: 'visto' },
  vir: { pres: 'venho vens vem vimos vem', pret: 'vim vieste veio viemos vieram', impf: 'vinha vinhas vinha vinhamos vinham', subjp: 'venha venhas venha venhamos venham', subji: 'viesse viesses viesse viessemos viessem', subjf: 'vier vieres vier viermos vierem', part: 'vindo' },
  por: { pres: 'ponho poes poe pomos poem', pret: 'pus puseste pos pusemos puseram', impf: 'punha punhas punha punhamos punham', fut: 'porei poras pora poremos porao', cond: 'poria porias poria poriamos poriam', subjp: 'ponha ponhas ponha ponhamos ponham', subji: 'pusesse pusesses pusesse pusessemos pusessem', subjf: 'puser puseres puser pusermos puserem', ger: 'pondo', part: 'posto' },
  dar: { pres: 'dou das da damos dao', pret: 'dei deste deu demos deram', subjp: 'de des de demos deem', subji: 'desse desses desse dessemos dessem', subjf: 'der deres der dermos derem' },
  ler: { pres: 'leio les le lemos leem', subjp: 'leia leias leia leiamos leiam' },
  crer: { pres: 'creio cres cre cremos creem', subjp: 'creia creias creia creiamos creiam' },
  doer: { pres: 'doo does doi doemos doem', subjp: 'doa doas doa doamos doam' },
  roer: { pres: 'roo roes roi roemos roem', subjp: 'roa roas roa roamos roam' },
  moer: { pres: 'moo moes moi moemos moem', subjp: 'moa moas moa moamos moam' },
  rir: { pres: 'rio ris ri rimos riem', subjp: 'ria rias ria riamos riam' },
}
const COMPOUNDS: Array<[RegExp, string]> = [
  [/^(man|con|de|re|ob|entre)ter$/, 'ter'], [/^(com|pro|su|dis|im|ex|re|o)por$/, 'por'], [/^(re|pre)ver$/, 'ver'], [/^inter(vir)$/, 'vir'],
  [/^(re|des|satis)fazer$/, 'fazer'], [/^sorrir$/, 'rir'],
]
const PARTICIPLES: Record<string, string> = {
  abrir: 'aberto', escrever: 'escrito', descrever: 'descrito', cobrir: 'coberto', descobrir: 'descoberto', ganhar: 'ganho', pagar: 'pago', gastar: 'gasto', aceitar: 'aceito',
  entregar: 'entregue', limpar: 'limpo', prender: 'preso', morrer: 'morto', imprimir: 'impresso', eleger: 'eleito', salvar: 'salvo', soltar: 'solto', acender: 'aceso', incluir: 'incluso', secar: 'seco',
}

const bare = (word: string) => word.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

type Forms = Partial<Record<VerbTense, string[]>>

function regularForms(lemma: string): Forms {
  const stem = lemma.slice(0, -2)
  const theme = lemma.at(-2) as 'a' | 'e' | 'i'
  const join = (base: string, endings: string) => endings.split(' ').map((ending) => base + (ending === '-' ? '' : ending))
  const future = { fut: join(lemma, 'ei as a emos ao'), cond: join(lemma, 'ia ias ia iamos iam'), inf: [lemma], personal: join(lemma, '- es - mos em') }

  if (theme === 'a') {
    // Antes de "e" a grafia muda para o som ficar: ligar → ligue, ficar → fique, começar → comece (o ç já caiu no "c").
    const soft = stem.endsWith('g') ? `${stem}u` : stem.endsWith('c') && !CEDILLA.has(lemma) ? `${stem.slice(0, -1)}qu` : stem
    const strong = stem.endsWith('e') || EIA_VERBS.has(lemma) ? `${stem.replace(/[ei]$/, '')}ei` : stem
    const strongSoft = strong === stem ? soft : strong
    return {
      pres: [`${strong}o`, `${strong}as`, `${strong}a`, `${stem}amos`, `${strong}am`],
      pret: [`${soft}ei`, `${stem}aste`, `${stem}ou`, `${stem}amos`, `${stem}aram`],
      impf: join(stem, 'ava avas ava avamos avam'),
      subjp: [`${strongSoft}e`, `${strongSoft}es`, `${strongSoft}e`, `${soft}emos`, `${strongSoft}em`],
      subji: join(stem, 'asse asses asse assemos assem'),
      subjf: future.personal, fut: future.fut, cond: future.cond, inf: future.inf, ger: [`${stem}ando`], part: [`${stem}ado`],
    }
  }

  const first = FIRST_PERSON[lemma] ?? (/[eg]u$/.test(stem) && stem.endsWith('gu') ? stem.slice(0, -1) : stem.endsWith('g') ? `${stem.slice(0, -1)}j` : /[aou]$/.test(stem) && !stem.endsWith('u') ? `${stem}i` : stem)
  const open = O_STEM[lemma] ?? (['cobrir', 'descobrir', 'dormir'].includes(lemma) ? stem : stem)
  const vowel = /[aou]$/.test(stem) && !/[gq]u$/.test(stem)
  const present = theme === 'e'
    ? [`${first}o`, `${stem}es`, `${stem}e`, `${stem}emos`, `${stem}em`]
    : vowel
      ? [`${first}o`, `${open}${open.endsWith('o') ? 'i' : 'i'}s`, `${open}i`, `${stem}imos`, /z$/.test(stem) ? `${open}em` : `${open}em`]
      : [`${first}o`, `${open}es`, stem.endsWith('uz') ? stem : `${open}e`, `${stem}imos`, `${open}em`]
  return {
    pres: present,
    pret: theme === 'e' ? join(stem, 'i este eu emos eram') : join(stem, 'i iste iu imos iram'),
    impf: join(stem, 'ia ias ia iamos iam'),
    subjp: join(first, 'a as a amos am'),
    subji: join(stem, theme === 'e' ? 'esse esses esse essemos essem' : 'isse isses isse issemos issem'),
    subjf: future.personal, fut: future.fut, cond: future.cond, inf: future.inf,
    ger: [`${stem}${theme}ndo`], part: [`${stem}ido`],
  }
}

/** Verbos em -çar: sem a cedilha a grafia engana, "comecei" não vira "comequei". */
const CEDILLA = new Set(['comecar', 'almocar', 'dancar', 'lancar', 'alcancar', 'avancar', 'desperdicar', 'realcar', 'tropecar', 'abracar', 'ameacar', 'reforcar', 'forcar', 'bagucar', 'baguncar', 'cacar', 'calcar', 'cocar', 'tracar', 'balancar', 'recomecar', 'disfarcar', 'esforcar'])

function conjugate(lemma: string): Forms {
  const forms = regularForms(lemma)
  const compound = COMPOUNDS.find(([pattern]) => pattern.test(lemma))
  const base = compound ? compound[1] : lemma
  const prefix = compound ? lemma.slice(0, lemma.length - base.length) : ''
  if (compound) Object.assign(forms, Object.fromEntries(Object.entries(regularForms(base)).map(([tense, list]) => [tense, list.map((form) => prefix + form)])))
  for (const [tense, list] of Object.entries(IRREGULAR[base] ?? {})) {
    forms[tense as VerbTense] = list.split(' ').map((form) => form.split('|').map((option) => prefix + option).join('|'))
  }
  if (PARTICIPLES[lemma]) forms.part = [...(forms.part ?? []), PARTICIPLES[lemma]]
  return forms
}

let table: Map<string, VerbReading[]> | null = null

function build() {
  const map = new Map<string, VerbReading[]>()
  const add = (form: string, reading: VerbReading) => {
    const list = map.get(form)
    if (!list) map.set(form, [reading])
    else if (!list.some((item) => item.lemma === reading.lemma && item.tense === reading.tense && item.person === reading.person)) list.push(reading)
  }
  for (const lemma of new Set(REGULAR.split(/\s+/).map(bare).filter((word) => /[aei]r$|por$/.test(word) && !word.includes('-')))) {
    for (const [tense, list] of Object.entries(conjugate(lemma)) as Array<[VerbTense, string[]]>) {
      list.forEach((options, index) => {
        for (const form of options.split('|')) {
          if (tense === 'part') {
            for (const ending of form.endsWith('o') ? ['o', 'a', 'os', 'as'] : ['e', 'es']) add(form.slice(0, -1) + ending, { lemma, tense, person: null })
          } else add(form, { lemma, tense, person: tense === 'inf' || tense === 'ger' ? null : PERSONS[index] })
        }
      })
    }
    // Imperativo do dia a dia, igual ao presente de "ele": "fecha a porta", "me liga".
    for (const reading of map.get(conjugate(lemma).pres?.[2]?.split('|')[0] ?? '') ?? []) {
      if (reading.lemma === lemma && reading.tense === 'pres' && reading.person === '3s') { add(conjugate(lemma).pres![2].split('|')[0], { lemma, tense: 'imp', person: '3s' }); break }
    }
  }
  return map
}

export function readVerb(word: string): VerbReading[] {
  table ??= build()
  // "dah" é "dá" com acento, que não se confunde com "da" ("de" + "a").
  return table.get(word === 'dah' ? 'da' : word) ?? []
}

/** Monta a tabela com calma, antes da primeira resposta. */
export function warmVerbs() {
  table ??= build()
}

export const participleOf = (lemma: string) => PARTICIPLES[lemma] ?? conjugate(lemma).part?.[0] ?? null

/** Todas as formas, para montar frases erradas nos testes. */
export function allForms(): Iterable<[string, VerbReading[]]> {
  table ??= build()
  return table
}
