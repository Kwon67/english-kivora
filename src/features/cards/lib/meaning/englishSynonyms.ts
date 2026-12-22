import { normalizeSpeechPhrase } from '@/features/game/lib/speech-scoring'

/**
 * Jeitos de dizer a mesma coisa em inglês, já na forma em que a palavra aparece na frase: trocar uma pela outra
 * precisa continuar dando inglês certo. Cada linha é `palavra em português | formas`; sem a primeira parte, vale sempre.
 * `+` no começo é uma linha de verbos: vale para todas as formas deles.
 * As contrações ("I'm", "don't") já chegam abertas, por isso aqui se escreve "i am" e "do not".
 */
const SOURCE = `
| hello, hi, hey, hi there, hello there
| goodbye, bye, bye bye
| thank you, thanks
muito obrigad | thank you so much, thank you very much, thanks a lot, many thanks, thanks so much, thank you a lot
| how are you, how are you doing, how is it going, how do you do
| nice to meet you, it is nice to meet you, pleased to meet you, good to meet you, glad to meet you, great to meet you, it is a pleasure to meet you, it is good to meet you, happy to meet you, a pleasure to meet you, nice meeting you
| see you later, i will see you later, see ya later, see you
| see you soon, i will see you soon, see ya soon
| see you tomorrow, i will see you tomorrow, see ya tomorrow
| have a good day, have a nice day, have a great day
| have a good trip, have a nice trip, have a great trip, have a safe trip, enjoy your trip
| do not worry, do not be worried
| i am sorry, sorry, excuse me
| excuse me, sorry, pardon me
| phone, cell phone, cellphone, mobile phone, mobile, cell, smartphone, telephone
| phones, cell phones, cellphones, mobile phones
| movie, film
| movies, films
| picture, photo, photograph
| pictures, photos, photographs
| apartment, flat
casa | house, home
| store, shop
| stores, shops
| pharmacy, drugstore, drug store, chemist
| subway, metro, underground
| soccer, football
| children, kids
| child, kid
| mother, mom, mum
| father, dad
| grandmother, grandma
| grandfather, grandpa
| parents, mom and dad
| tv, television
| bike, bicycle
| car, automobile
| taxi, cab
| bathroom, restroom, toilet
| soda, soft drink, pop
| pants, trousers
| sweater, jumper
| vacation, holiday
| garbage, trash
| elevator, lift
| bill, check
| cookie, biscuit
| autumn, fall
| luggage, baggage
| sofa, couch
| computer, pc
| supermarket, grocery store, market
| medicine, medication
| appointment, consultation
emprego,trabalho | a job, work, a work, employment
| street, road
ideia | a good idea, a great idea
| the city, the town, town
| people, persons
| nobody, no one
| somebody, someone
| everybody, everyone
| anybody, anyone
ninguém | nobody is, no one is, there is nobody, there is no one, there is not anybody, there is not anyone
| nobody is home, nobody is at home, no one is home, no one is at home, there is nobody home, there is nobody at home, there is no one home, there is no one at home
em casa | at home, home
| big, large
| small, little
| a little, a bit, a little bit, slightly
| very, really, so, extremely
| very much, a lot, so much
| a lot of, lots of, many, plenty of
| a lot of, lots of, much, plenty of
cansad | am tired, feel tired
dormiu,dormi | sleep well, have a good sleep, get a good sleep
| a few, some
alguns,algumas | some, a few, any
| great, excellent, wonderful, amazing, fantastic
| beautiful, pretty, lovely
| angry, mad, upset
| angry with, mad at, angry at, upset with
| happy, glad
| sick, ill
| boring, dull
| difficult, hard
| correct, right
errado | wrong, incorrect, not right, not correct
| expensive, pricey
| delicious, tasty
| quickly, fast
| slowly, slow
| more slowly, slower
| near, close to, near to
| nearby, near here, close by, close to here, around here
| near here, close to here, around here, nearby
| the nearest, the closest
| outside, outdoors
| inside, indoors
| often, frequently
| usually, normally, generally, typically
| rarely, seldom, hardly ever
| maybe, perhaps
| maybe i will, i might, perhaps i will, i may, maybe i am going to
talvez | might, may
| again, once again, once more, one more time
depois | later, after, afterwards, then
| soon, in a little while, shortly
| now, right now, at the moment
| tonight, this evening
| last night, yesterday night, yesterday evening
| every day, everyday, daily, each day
| in the evening, at night, in the evenings
noite | in the evening, at night, tonight
| on weekends, at weekends, on the weekend, at the weekend, on the weekends
| on time, in time
| also, too, as well
também | also, too, as well
| because, since
| about, around, approximately
| until, till
| want to, wanna, would like to
quero,quer,queremos,querem | want, would like
gostaria,queria,gostaríamos | would like, would love, want
gostaria,queria,gostaríamos | would like to, would love to, want to
quer,queria | do you want, would you like
quer | do you want to, would you like to, do you wanna
| have to, need to, must, have got to, got to
| has to, needs to, must, has got to
| do i have to, do i need to, must i
| do not have to, do not need to
deveria,devia,deve | should, ought to
| can you, could you, would you, will you
| can i, could i, may i
| can we, could we, may we
| cannot, can not, am not able to
consegui | could not, was not able to, did not manage to
consegue,consigo,não sabe | cannot, can not, do not know how to
não sabe | cannot, can not, does not know how to
sei,sabe | can, know how to, knows how to, am able to, is able to
| can i have, can i get, could i have, may i have, can you get me, can you give me, can you bring me, could you bring me, could you give me, could i get
| speak to, talk to, speak with, talk with
fal | speak, talk
| speaking, talking
| talked, spoke
| talk to, speak to
| told me, said to me
| tell me, say to me
contou,disse,falou | told, said
| start, begin
| starts, begins
| started, began
| finish, end, complete
| finishes, ends
| finished, completed, ended
fech | close, shut
fech | closes, shuts
compr | buy, get, purchase
compr | bought, got, purchased
receb | get, receive
receb | got, received
| call, phone, ring
| called, phoned, rang
| call you, give you a call, phone you, ring you
| call you back, return your call
| call me, give me a call, phone me
| help, assist
| help me, give me a hand, assist me
| some help, help, a little help, any help
| wait a moment, wait a minute, one moment, just a moment, hold on, just a minute, wait a second, wait a sec
| a minute, a moment, a second
| look for, search for, seek
| looking for, searching for, seeking
| look at, see, take a look at
assist,vej,ver,vi | watch, see
assisti,vi,viu,vimos,viram | watched, saw
visto,assistido | watched, seen
assist,vê | watches, sees
assist,vi | watched, saw
assist,viu | watched, seen
| turn off, switch off
| turn on, switch on
| turn off the light, turn the light off, switch the light off, switch off the light, turn off the lights
| go to bed, go to sleep
| wake up, get up
| wakes up, gets up
| woke up, got up
| take a shower, have a shower, shower
| have breakfast, eat breakfast
| have lunch, eat lunch
| have dinner, eat dinner
| cook dinner, make dinner, prepare dinner
| cooks dinner, makes dinner, prepares dinner
| take the bus, catch the bus, go by bus, get the bus, ride the bus
peg | took, caught, got
| go to work by bus, take the bus to work, go by bus to work, ride the bus to work
| go home by bus, take the bus home, go by bus home
| on foot, walking
| walks to, goes on foot to, goes walking to
| live, reside
| i live, i am living
| he lives, he is living
| she lives, she is living
gost | like, enjoy
| likes, enjoys
| love, really like, adore
| loves, really likes, adores
adora,adoro | love, really like, like
| hate, detest
| hates, detests
| do not like, dislike
| does not like, dislikes
| think, believe
| i think, i believe, i guess, in my opinion
| think that, think, believe that, believe
| do not understand, do not get it
esqueci | forgot, left
| fix, repair
| fixed, repaired
| choose, pick
| use, utilize
| explain, clarify
| cancel, call off
| arrive, get here
| arrive, get there
| arrives, gets here, comes
| arrives, gets there
| arrived, got here, came
| arrived, got there
| arrived late, was late, got here late, came late
| leaves, departs
| leave home, leave the house, leave my house
| have, have got, own
| has, has got, owns
| i do not have, i have not got, i have no, i do not have any
| i do not have a, i have no, i have not got a, i do not have an, i do not have any
| we do not have, we have no, we have not got, we do not have any
| he does not have, he has not got, he has no
| he does not have a, he has no, he has not got a
| she does not have, she has not got, she has no
| she does not have a, she has no, she has not got a
| they do not have, they have no, they have not got
| there is no, there is not any, there are no, we do not have any
| there are many, there are a lot of, there are lots of, there is a lot of, there are so many
| do not want anything, want nothing
| do you have any, do you have, have you got any, do you have some
| do you have, have you got
| any questions, a question, questions
| is there any, is there
| how much is it, how much does it cost, how much is this, what does it cost, how much does this cost, how much is that, what is the price, what is the cost
| how much is, how much does, what is the price of
| what is your name, what are you called
| what do you do for a living, what do you do, what is your job, what is your occupation, what is your profession, what do you do for work
| what time is it, what is the time, do you have the time
| what does this mean, what does it mean, what does that mean, what is the meaning of this
| how old are you, what is your age
| where are you from, where do you come from
| i am from, i come from
meu nome é | my name is, i am
| would you repeat, could you repeat, can you repeat, could you say again, can you say again
| repeat that, repeat it, say that again, say it again, repeat
isso,isto,essa,esse | that, this, it
isso,isto,essa,esse,esta | that is, it is, this is
esse,essa | these are, those are
esse,essa | these, those
| of course, sure, certainly
| you are right, you are correct, that is right
| i am not sure, i am unsure, i am not certain
| i do not think so, i think not
vamos | let us, shall we, we are going to
| feel, am feeling
sinto,sente,sentindo | feel, am feeling
sinto,sente,sentindo | do not feel, am not feeling
| much better, a lot better, way better
| each, every
| whole, entire
| whole day, entire day
| all day, the whole day, all day long, the entire day
| in the city, in town, downtown
| next to, beside, by
| under, underneath, below, beneath
| i am in a hurry, i am rushed
| in a hurry, rushed
| another, a different, one more
| for two weeks, for 2 weeks
| been waiting, waited
morava,trabalhava,jogava | used to live, lived
trabalhava | used to work, worked
gostaria,queria,quer | would you like to, do you want to, would you want to, do you wanna, want to, would you care to
| join us for coffee, have coffee with us, have a coffee with us, come for coffee with us, grab a coffee with us, get coffee with us
| hi there, hello
| big, large
| which language, what language
| in the park, at the park
| at the beach, on the beach
| at school, in school
| at the office, in the office
| at the hotel, in the hotel
| at the airport, in the airport
trabalh | at a, in a, for a
trabalh | at the, in the, for the
| street, road, avenue
| final, last
| fix, solve, repair, resolve
| two times, twice
| one time, once
semáforo,sinal,farol | the light, the traffic light, the lights, the traffic lights, the stoplight, the red light
| on page, at page, to page
| your book, the book, your books
| your books, the books, your book
| a week, every week, per week, each week, weekly
| a month, every month, per month, each month, monthly
| a year, every year, per year, each year
| a day, every day, per day, each day, daily
| an hour, one hour, per hour
| do you know the time, do you know what time it is, do you know what the time is, what time is it, do you have the time, can you tell me the time
| rented, hired
alug | rent, hire
| bright, well lit, light
| clearly, well, very well
muito | very, really, so, extremely, super, quite
| introduce my, introduce you to my
| we can't do anything, there is nothing we can do, we can do nothing, there is not anything we can do
| there is nothing, there is not anything
| there is nobody, there is not anybody, there is no one
| younger brother, little brother, kid brother
| younger sister, little sister, kid sister
| older brother, big brother
| older sister, big sister
| bit, little
| about yourself, about you
| hurts, is hurting, is sore, aches, is aching
| hurt, are hurting, are sore, ache
| have a headache, my head hurts, have got a headache
| have a stomach ache, my stomach hurts, have a stomachache, have got a stomach ache
| have a sore throat, my throat hurts, my throat is sore
| has been sore, has been hurting, has hurt
| however, but, nevertheless
| but, however
| although, though, even though
| to, in order to
| for example, for instance
| maybe, perhaps, possibly
provavel | probably, likely, most likely
| actually, in fact, really
| finally, at last
| immediately, right away, at once, straight away, right now
| right away, immediately, now
| completely, totally, entirely, fully, absolutely
| almost, nearly
| only, just
| just, only
| at least, at a minimum
| instead of, rather than
| because of, due to
| famous, well known
| important, essential, crucial, key
| crucial, essential, critical, vital
| main, primary, principal, key
| cheap, inexpensive, affordable, low cost
| cheaper, less expensive, more affordable
| pretty, beautiful, lovely
| nice, good, lovely
| good, nice, great
| interesting, cool
| funny, amusing, hilarious
| strange, weird, odd
| scared, afraid, frightened
| tired, exhausted
| smart, intelligent, clever
| quiet, silent, calm
| noisy, loud
| safe, secure
| easy, simple
| crowded, packed, full, busy
| dirty, filthy
| fun, enjoyable
| different, distinct
| whole, entire, full
| urgent, pressing
| available, free
| excited, thrilled, enthusiastic
| worried, concerned, anxious
| nervous, anxious
| surprised, amazed
| client, customer
| clients, customers
| boss, manager, supervisor
| colleague, coworker, co worker, teammate
| colleagues, coworkers, co workers, teammates
| employees, workers, staff
| company, firm, business
| goal, objective, aim, target
| goals, objectives, aims, targets
| problem, issue
| problems, issues
| mistake, error
| mistakes, errors
| chance, opportunity
| answer, reply, response
| advice, tips, guidance
| suggestion, recommendation, idea
| plan, idea
| trip, journey
| flight, plane
| plane, airplane, flight
| ticket, pass
| seat, place
| gift, present
| purse, handbag, bag
| bag, suitcase
| couch, sofa
| fridge, refrigerator
| stove, oven, cooker
| laptop, computer, notebook
| app, application
| email, e mail, mail, message
| message, text, note
| street, road
| corner, intersection
| gas, petrol, fuel
| gas station, petrol station
| parking lot, car park
| sidewalk, pavement
| highway, freeway, motorway
| downtown, the city center, the center
| town, city
| country, nation
| kid, child
| boy, kid
| guy, man
| guys, everyone, everybody, folks
| lady, woman
| physician, doctor
| weather, climate
| test, exam
| homework, assignment
| lesson, class
| lessons, classes
| schedule, timetable, calendar
| salary, pay, wage
copo | glass, cup
| dessert, sweet
| candy, sweets
| french fries, fries, chips
| snack, bite
| meal, food
| mall, shopping mall, shopping center
| clothes, clothing
| sneakers, tennis shoes, trainers, running shoes
| glasses, eyeglasses
| hat, cap
| jacket, coat
| pullover, sweater
| rock, stone
| garden, yard
| ground, floor
| trash can, garbage can, bin
| mobile, cell phone
| i am from, i come from
| no problem, no worries, not a problem
| you are welcome, no problem, my pleasure, do not mention it
| what is wrong, what is the matter, what is the problem, what happened
| what happened, what has happened, what is going on
| are you ok, are you okay, are you all right, are you alright, is everything ok
| i am ok, i am okay, i am fine, i am all right, i am alright, i am good, i am doing well, i am well
| it is ok, it is okay, it is all right, it is alright, it is fine, that is fine, that is ok
| be careful, watch out, take care, look out
| take care, be careful, take care of yourself
| come in, come on in, enter
| come here, come over here
| sit down, take a seat, have a seat
| stand up, get up
| hurry up, be quick, come on, hurry
| never mind, forget it, forget about it, it does not matter
| i do not mind, i do not care, it does not matter to me
| let me know, tell me, inform me
| i have no idea, i do not know, no idea
| i do not know, i have no idea, no idea, i am not sure
| that is why, so, this is why
| as soon as possible, right away, asap
| on top of, on, over
| so far, until now, up to now
| from now on, starting now
| these days, nowadays, currently
| currently, now, at the moment, right now
| in the future, later on, someday
| on foot, walking, by foot
| by myself, alone, on my own
| by yourself, alone, on your own
| each other, one another
| as well as, and, and also
| not yet, still not
| am not ready yet, am still not ready, am not yet ready
| what about, how about
| why do not we, let us, how about we, shall we
| let us, why do not we, shall we
| do you mind, would you mind
| would you mind, can you, could you, do you mind
| is it possible to, can i, can we
| it might, maybe it will, perhaps it will, it may
| i would rather, i prefer to, i would prefer to
+ | begin, start
+ | finish, end, complete, conclude
+ | help, assist
+ | answer, reply, respond
+ | ask for, request
+ | allow, permit, let
+ | keep, maintain, retain
+ | show, demonstrate, display
+ | get, receive, obtain
+ | buy, purchase, get
+ | choose, select, pick
+ | need, require
+ | think, believe
+ | fix, repair, solve, resolve
+ | improve, enhance
+ | increase, raise, boost
+ | reduce, decrease, lower, cut
+ | check, verify, look at, review, look over, go over
+ | review, revise, go over, check, look over
+ | suggest, recommend, propose
+ | discuss, talk about
+ | postpone, delay, push back, put off
+ | cancel, call off
+ | arrange, organize, schedule, set up
+ | schedule, book, set up, arrange
+ | book, reserve
+ | submit, send, hand in, turn in
+ | send, mail
+ | realize, notice
+ | decide, make up my mind
+ | happen, occur, take place
+ | stay, remain
+ | leave, depart
+ | enter, go into, come into
+ | return, go back, come back, get back
+ | return, give back
+ | find, locate
+ | lose, misplace
+ | throw away, throw out
+ | watch, look at
+ | look, seem, appear
+ | seem, look, appear
+ | shout, yell
+ | speak, talk
+ | explain, clarify
+ | understand, get
+ | prefer, like better
+ | want, wish
+ | like, enjoy
+ | love, adore
+ | hate, detest
+ | visit, go see
+ | meet, get together with
+ | travel, go on a trip
+ | walk, go on foot
+ | clean, tidy
+ | clean, wash
+ | wash, clean
+ | cook, make, prepare
+ | make, prepare
+ | create, make, develop, build
+ | build, construct, make
+ | cause, lead to, result in
+ | avoid, prevent
+ | handle, deal with, manage
+ | manage, handle, run
+ | provide, give, offer, supply
+ | share, split
+ | confirm, verify
+ | highlight, emphasize, stress, underscore
+ | support, back, back up
+ | support, help
+ | ensure, make sure, guarantee
+ | require, need, demand
+ | consider, think about
+ | rely on, depend on, count on
+ | download, get
+ | call, phone, ring
+ | text, message
+ | hold on, wait
+ | relax, rest
+ | rest, relax
+ | sleep, be asleep
+ | cry, weep
+ | laugh, crack up
+ | save, put aside
+ | cost, be
+ | wear, have on
+ | grab, get, take
+ | acknowledge, admit, recognize
+ | reveal, show
+ | indicate, show, suggest
+ | implement, apply, put in place
+ | hire, employ, recruit
+ | quit, leave, resign from
+ | rent, hire
+ | extend, prolong
+ | attend, go to
+ | participate in, take part in, join
é o meu,é a minha,é meu,é minha,é o seu,é a sua,é um,é uma | it is, this is, that is
| is it far, is it far from here, is it far away
| are left, are there left, do we have left, are remaining, are still left
| doing the laundry, doing laundry, washing the clothes, washing clothes, washing my clothes, doing my laundry
| do the laundry, do laundry, wash the clothes, wash clothes
| am not feeling well, do not feel well, am not well, am not feeling good, do not feel good
| walk there, go on foot, go there on foot, walk
| how often, how frequently, how many times
| forgot to call, forgot calling
| defect, flaw, fault
| with a defect, defective, broken
| ready to go, ready to leave, all set to go
| all set, ready
+ | look into, check, verify, look at, investigate, check on
+ | transfer, send, wire
| is late, is delayed, is running late, has been delayed
| said, told me, told us
| he is my, that is my, this is my
| she is my, that is my, this is my
| café, cafe, coffee shop, coffeehouse
| over there, there, right there, just there
| try again, try it again, give it another try
custam | cost, are
custa | costs, is
| coast, beach, seaside, shore
| i prefer, i would prefer
| living room, lounge, sitting room
| eat, have our meals, have meals
| at noon, at midday
+ | raise, bring up
| topic, subject, matter
| pile, stack
| piles, stacks
| on top of, on
| necessary, required, needed
| yet, but
| many sign, many people sign, a lot of people sign
| the terms, terms
| major, big, large
+ | restart, reboot
| launch, rollout, release
| timeline, schedule
+ | mitigate, ease, reduce, relieve
+ | concede, admit, acknowledge
+ | exchange, change, swap
| hold on, hold the line, stay on the line
+ | clean, clean up
+ | try, try out
| no point regretting, no point in regretting, no use regretting, no use in regretting
| who i should ask, who to ask, who i should turn to, who i should go to
| you are doing well, you have been doing well, you are well
está ao lado,está ao meu lado | sits, is, is sitting
| cart, trolley, shopping cart, shopping trolley
+ | review, look over, go over
| can you tell me, could you tell me
| face the problem, bite the bullet, face it
| catch your name, get your name, hear your name
+ | track, follow, keep track of
| your habits, habits
| take a look at, have a look at, look at, check out
+ | have a look, take a look
| all he, everything he
| all she, everything she
| all you, everything you
| at university, at college, in college, at the university, in university
| aisle, section
| a coffee, one coffee, a cup of coffee
| medicines, medications, medicine
| some medicines, certain medicines, some medications, some medicine
um pouco de,um pouquinho de | a little, a bit of, a little bit of, some
encaminhar,encaminho | escalate, forward, send, pass on
encaminhar,encaminho | escalate this, forward this, send this, pass this on
programação | schedule, program
+ | switch, change
+ | transform, turn, translate, convert
| it was already so late, it was so late, it was already this late, it was this late
| had no idea, did not know
| greatest, biggest
| dishes, plates
| how much does, what does
| is this your, is it your
| perhaps, maybe
| teamwork, team work
| charisma, flair
| can you tell me the time, can you tell me what time it is, do you know what time it is, can you tell me what the time is
| any further assistance, any further help, any more help, more help, any help, any other help, anything else
| let me know, tell me
| just about to, about to, just going to, going to
trabalha,funciona,serve | work for you, suit you, good for you, okay for you, ok for you
| lowers its prices, brings down its prices, brings down the prices, lowers the prices, reduces the prices, reduces its prices, cuts its prices, drops its prices
| buy there, shop there
| money, some money
| when you leave, when you go out, when you go
| immediately, right away, at once, right now
| colleague, coworker, co-worker
| twice, two times
| are you from, do you come from
| students, pupils
| happened to, happened with
| would call, was going to call
| point, argument
| any chance we could change, any chance we can change, any chance of changing, any possibility of changing, any possibility to change
| i have not made up my mind, i have not decided, i have not made a decision, i have not decided yet, i still have not decided, i have not made up my mind yet, i have not made a decision yet
| waited so long, waited that long, waited so much
| could support, might support
| by leveraging, by using, using, leveraging
| role, position, job
| negotiated for, negotiated
| constraints, restrictions, limitations
| may, might
| booking, reservation
`

export type EnglishGroup = { trigger: RegExp | null; members: string[] }

let groups: EnglishGroup[] | null = null

const IRREGULAR: Record<string, [past: string, participle: string]> = {
  begin: ['began', 'begun'], get: ['got', 'gotten'], buy: ['bought', 'bought'], choose: ['chose', 'chosen'], think: ['thought', 'thought'], cut: ['cut', 'cut'], put: ['put', 'put'], set: ['set', 'set'], send: ['sent', 'sent'], take: ['took', 'taken'],
  leave: ['left', 'left'], go: ['went', 'gone'], come: ['came', 'come'], give: ['gave', 'given'], find: ['found', 'found'], lose: ['lost', 'lost'], throw: ['threw', 'thrown'], bring: ['brought', 'brought'], speak: ['spoke', 'spoken'], tell: ['told', 'told'],
  understand: ['understood', 'understood'], meet: ['met', 'met'], drive: ['drove', 'driven'], make: ['made', 'made'], build: ['built', 'built'], lead: ['led', 'led'], deal: ['dealt', 'dealt'], run: ['ran', 'run'], split: ['split', 'split'], keep: ['kept', 'kept'],
  let: ['let', 'let'], hold: ['held', 'held'], sleep: ['slept', 'slept'], weep: ['wept', 'wept'], cost: ['cost', 'cost'], wear: ['wore', 'worn'], have: ['had', 'had'], show: ['showed', 'shown'], quit: ['quit', 'quit'], ring: ['rang', 'rung'], be: ['was', 'been'], hand: ['handed', 'handed'],
}
const DOUBLES = new Set(['get', 'cut', 'put', 'set', 'run', 'split', 'let', 'quit', 'permit', 'submit', 'admit', 'begin', 'stop', 'plan', 'grab', 'occur'])

/** "look for" → looks for, looked for, looking for: as cinco formas, na mesma ordem para todos os verbos do grupo. */
function verbForms(phrase: string): string[] {
  const [verb, ...rest] = phrase.split(' ')
  const tail = rest.length ? ` ${rest.join(' ')}` : ''
  const y = /[^aeiou]y$/.test(verb)
  const third = verb === 'have' ? 'has' : verb === 'be' ? 'is' : y ? `${verb.slice(0, -1)}ies` : /(s|sh|ch|x|z|o)$/.test(verb) ? `${verb}es` : `${verb}s`
  const doubled = DOUBLES.has(verb) ? verb + verb.at(-1) : verb
  const regular = verb.endsWith('e') ? `${verb}d` : y ? `${verb.slice(0, -1)}ied` : `${doubled}ed`
  const [past, participle] = IRREGULAR[verb] ?? [regular, regular]
  const ing = verb.endsWith('e') && verb !== 'be' && !verb.endsWith('ee') ? `${verb.slice(0, -1)}ing` : `${doubled}ing`
  return [verb, third, past, participle, ing].map((form) => form + tail)
}

export function englishGroups(): EnglishGroup[] {
  groups ??= SOURCE.trim().split('\n').flatMap((line) => {
    const [when, rest = ''] = line.replace('+', '').split('|')
    const triggers = when.split(',').map((word) => word.trim()).filter(Boolean)
    const trigger = triggers.length ? new RegExp(`(?:^|[^\\p{L}])(?:${triggers.join('|')})`, 'iu') : null
    const members = rest.split(',').map((member) => member.trim()).filter(Boolean)
    if (!line.startsWith('+')) return [{ trigger, members: members.map(normalizeSpeechPhrase) }]
    const forms = members.map(verbForms)
    return [0, 1, 2, 3, 4].map((form) => ({ trigger, members: [...new Set(forms.map((all) => normalizeSpeechPhrase(all[form])))] }))
  })
  return groups
}
