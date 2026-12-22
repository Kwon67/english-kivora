import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { explainMeaning } from './explainChange'
import { gradeEnglishAnswer, gradePortugueseAnswer } from './gradeAnswer'
import { loadMeaningData, type MeaningData } from './meaningData'

let data: MeaningData | null = null
beforeAll(async () => { data = await loadMeaningData() })

const pt = (input: string, taught: string, english: string) => gradePortugueseAnswer(input, [taught], english, data)
const en = (input: string, taught: string, portuguese: string) => gradeEnglishAnswer(input, taught, portuguese, data)
const why = (input: string, taught: string, english: string) => explainMeaning(pt(input, taught, english).changes, taught, input)

const RIGHT = { kind: 'exact', otherWay: false, changes: [] }
const OTHER_WAY = { kind: 'exact', otherWay: true, changes: [] }

describe('tradução em português', () => {
  it('aceita "Prazer em te conhecer" por "Prazer em conhecer você"', () => {
    expect(pt('Prazer em te conhecer', 'Prazer em conhecer você.', 'Nice to meet you.')).toEqual(OTHER_WAY)
    expect(pt('prazer em conhece-lo', 'Prazer em conhecer você.', 'Nice to meet you.')).toEqual(OTHER_WAY)
    expect(pt('Prazer em conhecer ele', 'Prazer em conhecer você.', 'Nice to meet you.').kind).toBe('wrong')
    expect(pt('Prazer em conhecer', 'Prazer em conhecer você.', 'Nice to meet you.').kind).toBe('wrong')
  })

  it('a frase da lição não vira "do seu jeito" por acento, maiúscula ou pontuação', () => {
    expect(pt('eu nao sei', 'Eu não sei.', 'I do not know.')).toEqual(RIGHT)
    expect(gradePortugueseAnswer('Desculpe', ['Com licença / Desculpe.'], 'Excuse me.', data)).toEqual(RIGHT)
    expect(gradePortugueseAnswer('Olá, como vai você?', ['Olá, como você está?', 'Olá, como vai você?'], 'Hello, how are you?', data)).toEqual(RIGHT)
  })

  it('aceita sujeito que cai, jeito falado, sinônimo e outra ordem', () => {
    expect(pt('Não sei', 'Eu não sei.', 'I do not know.')).toEqual(OTHER_WAY)
    expect(pt('vc pode me ajudar', 'Você pode me ajudar?', 'Can you help me?')).toEqual(OTHER_WAY)
    expect(pt('Eu tenho que ir agora', 'Eu preciso ir agora.', 'I have to go now.')).toEqual(OTHER_WAY)
    expect(pt('de onde voce e', 'De onde você é?', 'Where are you from?').kind).toBe('exact')
  })

  it('erro de digitação é "quase"; palavra que existe é outra palavra', () => {
    expect(pt('Onde fica o banheirro', 'Onde fica o banheiro?', 'Where is the bathroom?').kind).toBe('partial')
    expect(pt('Eu estou casado', 'Eu estou cansado.', 'I am tired.').kind).toBe('wrong')
  })

  it('datas trocadas de lugar mudam o sentido', () => {
    expect(pt('Se eu transferir dinheiro amanhã, o pagamento chega hoje', 'Se eu transferir dinheiro hoje, o pagamento chega amanhã.', 'If I transfer money today, the payment will arrive tomorrow.').kind).toBe('wrong')
  })

  it('recusa o que muda o sentido e diz o que mudou', () => {
    expect(why('Eu sei', 'Eu não sei.', 'I do not know.')).toBe('Faltou a negação, e isso inverte a frase.')
    expect(why('Eu não quero sair', 'Eu quero sair.', 'I want to go out.')).toBe('Entrou uma negação, e isso inverte a frase.')
    expect(why('Ele fala inglês', 'Ela fala inglês.', 'She speaks English.')).toBe('Aqui é “ela”, não “ele”.')
    expect(why('A reunião começou às nove', 'A reunião começa às nove.', 'The meeting starts at nine.')).toBe('O tempo do verbo mudou: aqui é “começa”, não “começou”.')
    expect(why('Ele se atrasou de novo', 'Ele vai se atrasar de novo.', 'He is going to be late again.')).toBe('O tempo do verbo mudou: aqui é “vai se atrasar”, não “atrasou”.')
    expect(why('Ela tem três filhos', 'Ela tem dois filhos.', 'She has two children.')).toBe('Aqui é “dois”, não “três”.')
    expect(why('Eu perdi suas chaves', 'Eu perdi minhas chaves.', 'I lost my keys.')).toBe('Aqui é “minhas”, não “suas”.')
    expect(why('Você vai me ajudar', 'Eu vou te ajudar.', 'I am going to help you.')).toBe('As pessoas trocaram de lugar na frase.')
  })

  it('aceita as outras formas escritas para a frase, também misturadas', () => {
    expect(pt('A gente viu o jogo todo', 'Nós assistimos o jogo inteiro.', 'We watched the whole game.')).toEqual(OTHER_WAY)
    expect(pt('Nós vimos o jogo todo', 'Nós assistimos o jogo inteiro.', 'We watched the whole game.')).toEqual(OTHER_WAY)
    expect(pt('Nós assistimos o jogo', 'Nós assistimos o jogo inteiro.', 'We watched the whole game.').kind).toBe('wrong')
  })

  it('outra forma da frase não abre espaço para trocar a pessoa', () => {
    expect(pt('Me retorno o mais rápido possível', 'Te retorno o mais rápido possível.', "I'll get back to you as soon as possible.").kind).toBe('wrong')
    expect(pt('Me avise se eu precisar mudar', 'Me avise se precisar mudar.', 'Please let me know if you need to change.').kind).toBe('wrong')
    expect(pt('Me avise se você precisar mudar', 'Me avise se precisar mudar.', 'Please let me know if you need to change.')).toEqual(OTHER_WAY)
  })

  it('preposição, hora e "todo" que mudam o sentido são erro', () => {
    expect(pt('Eu saio para casa às sete e meia', 'Eu saio de casa às sete e meia.', 'I leave home at seven thirty.').kind).toBe('wrong')
    expect(pt('Eu durmo às oito horas', 'Eu durmo oito horas.', 'I sleep eight hours.').kind).toBe('wrong')
    expect(pt('Meu gato dorme todo dia', 'Meu gato dorme o dia todo.', 'My cat sleeps all day.').kind).toBe('wrong')
    expect(pt('Eu já não estou pronto', 'Eu ainda não estou pronto.', 'I am not ready yet.').kind).toBe('wrong')
  })

  it('aceita a parte do "se" e do "quando" no começo ou no fim', () => {
    expect(pt('Vou aceitar o pacote se a entrega chegar amanhã', 'Se a entrega chegar amanhã, eu aceito o pacote.', 'If the delivery arrives tomorrow, I will accept the package.')).toEqual(OTHER_WAY)
  })

  it('continua funcionando sem a parte que vem da internet', () => {
    expect(gradePortugueseAnswer('Prazer em te conhecer', ['Prazer em conhecer você.'], 'Nice to meet you.', null)).toEqual(OTHER_WAY)
    expect(gradePortugueseAnswer('Eu sei', ['Eu não sei.'], 'I do not know.', null).kind).toBe('wrong')
  })
})

describe('frase em inglês', () => {
  it('aceita outra forma que também é inglês certo', () => {
    expect(en('I like to cook', 'I like cooking.', 'Eu gosto de cozinhar.')).toEqual(OTHER_WAY)
    expect(en('No one is home', 'Nobody is home.', 'Não tem ninguém em casa.')).toEqual(OTHER_WAY)
    expect(en('My favourite colour is blue', 'My favorite color is blue.', 'Minha cor favorita é azul.')).toEqual(OTHER_WAY)
    expect(en("I don't know", 'I do not know.', 'Eu não sei.')).toEqual(RIGHT)
  })

  it('recusa negação, pessoa, tempo e palavra trocada', () => {
    expect(en('I know', 'I do not know.', 'Eu não sei.').kind).toBe('wrong')
    expect(en('He speaks English', 'She speaks English.', 'Ela fala inglês.').kind).toBe('wrong')
    expect(en('The meeting started at nine', 'The meeting starts at nine.', 'A reunião começa às nove.').kind).toBe('wrong')
    expect(en('I am hired', 'I am tired.', 'Eu estou cansado.').kind).toBe('wrong')
    expect(en('He do not have a job', 'He does not have a job.', 'Ele não tem emprego.').kind).toBe('wrong')
  })
})

/** Frases reais do curso com respostas certas e erradas escritas à mão. Nenhuma errada pode passar. */
describe.each(['pt', 'en'] as const)('frases do curso, respondidas em %s', { timeout: 60_000 }, (lang) => {
  const lines = readFileSync(new URL(`./__fixtures__/${lang}.txt`, import.meta.url), 'utf8').split('\n').filter((line) => line && !line.startsWith('#')).map((line) => line.split('|').map((part) => part.trim()))
  const grade = (answer: string, english: string, portuguese: string) => (lang === 'pt' ? pt(answer, portuguese, english) : en(answer, english, portuguese)).kind
  const answers = (list = '') => list.split(' ; ').filter(Boolean)

  it('nenhuma resposta com outro sentido é aceita', () => {
    const accepted = lines.flatMap(([english, portuguese, , wrong]) => answers(wrong).filter((answer) => grade(answer, english, portuguese) !== 'wrong').map((answer) => `${english} ← ${answer}`))
    expect(accepted).toEqual([])
  })

  it('pelo menos 93% das respostas com o mesmo sentido são aceitas', () => {
    const all = lines.flatMap(([english, portuguese, right]) => answers(right).map((answer) => grade(answer, english, portuguese) !== 'wrong'))
    expect(all.length).toBeGreaterThan(60)
    expect(all.filter(Boolean).length / all.length).toBeGreaterThan(0.93)
  })
})
