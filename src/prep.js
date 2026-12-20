// Oppvarming før hver aktivitet: utstyr, roller til dem som ikke spiller, og et spørsmål til praten
import { pick, shuffle, others } from './game.js'
export const GEAR = {
  rps: 'Still dere ansikt til ansikt, med publikum rundt.', highcard: 'Samle alle rundt mobilen.', highdice: 'Rydd litt plass på bordet, og lag trommevirvel.',
  redblack: 'La hele bordet rope fargen de tror på.', higherlower: 'La publikum rope «høyere» eller «lavere».', bluff: 'To like shotglass: ett med vann og ett med noe annet som er klart.',
  poker: 'To stoler rett overfor hverandre. Publikum stiller seg bak.', cardrace: 'Legg mobilen flatt mellom dere.', chug: 'Et lite glass brus, vann eller saft til hver.',
  roulette: 'Ett shotglass, og et alkoholfritt alternativ ved siden av.', cheers: 'Sørg for at alle har noe i glasset. Vann er helt fint.', song: 'Finn en høyttaler og en ting som kan være mikrofon.', mini: 'Gi personen litt gulvplass.',
}
const QUESTIONS = [
  'Hva er det beste som har skjedd deg i år?', 'Hvem her ville du hatt med på en øde øy?', 'Hvilken julesang kan du ikke fordra?', 'Hva er ditt skjulte talent?', 'Hva er den verste gaven du har fått?',
  'Hvilken superkraft ville du hatt på jobb?', 'Hva bør motstanderen din være redd for?', 'Hva er inngangslåten din?', 'Hva har du lært av noen rundt dette bordet?', 'Hva er det mest spontane du har gjort?',
  'Hvilken film kan du nesten utenat?', 'Hvem her er best under press, og hvorfor?', 'Hva gleder du deg mest til neste år?', 'Hva er din rareste juletradisjon?',
]
const JOBS = [['Dommer', 'Passer på reglene og har siste ord.'], ['Kommentator', 'Kommenterer alt som skjer, som på direktesendt TV.'], ['Heiasjef', 'Får alle til å rope og klappe.'], ['Fotograf', 'Tar ett bilde av øyeblikket.']]
export const newQuestion = old => pick(QUESTIONS.filter(q => q !== old))
// Den som brukte kraften, blir dommer i stedet for å spille
export function makePrep(s, it) {
  const rest = shuffle(others(s, it.players)), boss = [...it.banned].reverse().find(i => rest.includes(i))
  const crew = boss ? [boss, ...rest.filter(i => i !== boss)] : rest
  it.prep = { q: newQuestion(), crew: crew.slice(0, JOBS.length).map((id, i) => ({ id, job: JOBS[i][0], text: JOBS[i][1] })) }; it.go = false; it.bet = null
}
