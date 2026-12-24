export const stories = [
  {
    id:'fox', title:'the Lost Star', tag:'A woodland adventure', theme:'Kindness', colour:'#dde7f2', place:'the old apple tree',
    blurb:'Follow a lantern through the woods to help a fallen star find its way home.',
    play:'What might you see if you climbed higher than the tallest tree?',
    draw:'Draw a new constellation. What will you call it?',
    art:['fox4','fox0','fox5','fox1','fox6','fox2','fox3','fox7'],
    story:[
      'Three taps at the window. Tap, tap, tap! Outside stood a fox in a long red scarf. “{name},” he whispered, “I think a piece of the sky has fallen out.”',
      'They hurried past {place}. Nestled in the flowers was a little star, no bigger than a biscuit. Each time it tried to fly, it sneezed a shower of sparks.',
      '“I can’t remember how to get home,” it sniffled. {name} tucked it into the soft folds of the scarf. “We’ll go as far as we can together.”',
      'At the bridge, the river was full of stars. “My family!” cried the little one. But when {name} dipped a finger in the water, the stars wobbled into silver rings.',
      '“Try looking up,” hooted a voice. A round, sleepy owl blinked down at them. “The sky starts just beyond the top of my tree.”',
      'Up went {name}. Up went Fox. Up went the star in its little red hammock. At the last branch they stopped. There was still a great deal of up to go.',
      '“What if we give you a swing?” asked {name}. They took an end of the scarf each. One, two, THREE! A golden line stitched the night back together.',
      'Far above, a new light blinked three times. {name} tapped three times on the windowsill. And under the tree, a very tired fox slept in a pool of starlight.'
    ]
  },
  {
    id:'whale', title:'the Quiet Whale', tag:'An ocean mystery', theme:'Listening', colour:'#c6e8df', place:'the little harbour',
    blurb:'Dive beneath the waves in a yellow submarine to find the end of a very special song.',
    play:'Can you make a sound as tiny as a bubble and as big as a whale?',
    draw:'Draw your submarine and give it a very unusual button.',
    art:['whale4','whale0','whale5','whale1','whale2','whale6','whale7','whale3'],
    story:[
      'By {place}, a yellow submarine bobbed like a lemon in a bowl. A note on the hatch read, “Captain {name}, please come quickly. The sea has lost its bedtime song.”',
      'Just below the waves, a great blue whale was humming. “I know the first two notes,” she said. “Hummm, hmmmm…” She opened her mouth wide. Out came a bubble.',
      '“We’ll find the last note,” said {name}. A seahorse lent them a shell. They held it to the window and listened. Shhhhhh. That was the sound of the sand.',
      'Deep in a cave, something pink was singing. {name} steered closer. It was a shell with a very loud snore. The whale tried it. The sand jumped.',
      'An octopus offered a trumpet lesson. “Curl up your lips, take a breath and blow!” TOOT! Eight startled arms dropped eight little cups of tea.',
      'So {name} turned off the engine. Tiny jellyfish pulsed in the dark. In the hush came a soft, low sound from somewhere underneath the submarine.',
      'It was a baby whale, singing the last note back to its mother. “It was a duet all along!” laughed {name}. The two voices fitted together like waves on the shore.',
      'At sunset, the great whale leapt high to say goodbye. That night, when {name} hummed the first two notes, the whole sea sang the last one.'
    ]
  },
  {
    id:'dragon', title:'the Dragon Post', tag:'A castle caper', theme:'Courage', colour:'#f9dcca', place:'the garden gate',
    blurb:'Help a pocket-sized dragon deliver a mysterious letter before the birthday candles go out.',
    play:'Which three things would you pack for your first flying delivery?',
    draw:'Design a postage stamp for the smallest dragon in the sky.',
    art:['dragon4','dragon1','dragon0','dragon5','dragon6','dragon2','dragon3','dragon7'],
    story:[
      'A golden letter fluttered through the door. “Dear {name}, please report to the Royal Dragon Post at once.” Below the signature was a tiny, perfectly round scorch mark.',
      'At the post office, two green ears poked out from under the parcels. “I’m Pip,” said a dragon smaller than a teapot. “I have one last letter and a rather large problem.”',
      'The envelope said, “To the birthday rabbit, wherever the party is.” Pip could fly as far as {place}, but never beyond. “I’ll come with you,” offered {name}.',
      'They followed the river, searching for balloons. A family of ducks pointed upstream. “Follow the smell of cake!” they quacked. Pip took a very big sniff.',
      'In the woods, every path smelt like cake. “I think I’m lost,” whispered Pip. “Then let’s tell them where we are,” said {name}. “Can you make a signal?”',
      'Pip breathed in. Pip puffed out. A perfect ring of smoke sailed over the rooftops. Then up from the valley floated a bright pink balloon.',
      'They landed beside a picnic blanket just as the candles were lit. Rabbit opened the letter. “It’s an invitation,” she said. “For Pip and {name}, to my birthday tea!”',
      'They shared the biggest slice of cake. And on the way home, Pip flew a little further than he needed to, just to see what was over the next hill.'
    ]
  }
] as const
export type Book = { id:string; theme:number; name:string; place:string; message:string; from:string; edits:Record<number,string>; title:string }
export const defaultMessage = 'For all the adventures we’ve shared and all the ones still to come.'
export const blank = (theme=0):Book=>({id:crypto.randomUUID(),theme,name:'',place:'',message:defaultMessage,from:'',edits:{},title:''})
export const heroName=(b:Book)=>b.name.trim()||'Milo'
export const bookTitle=(b:Book)=>b.title.trim()||heroName(b)+' and '+stories[b.theme].title
export function words(b:Book,i:number){
 const s=stories[b.theme]
 return b.edits[i]??s.story[i].replaceAll('{name}',()=>heroName(b)).replaceAll('{place}',()=>b.place.trim()||s.place)
}
export const artUrl=(b:Book,i=-1)=>'/art/'+(i<0?(b.theme===0?'fox':stories[b.theme].id+'0'):stories[b.theme].art[i])+'.jpg'
export const limits={name:24,place:36,title:55,message:245,from:42,page:320}
export function validBook(b:Book):boolean{
 if(!b || typeof b!=='object'|| !Number.isInteger(b.theme)||!stories[b.theme]||typeof b.id!=='string'||typeof b.name!=='string'||!b.name.trim()||!b.edits||typeof b.edits!=='object'||Array.isArray(b.edits)) return false
 for(const key of ['name','place','title','message','from'] as const){
   if(typeof b[key]!=='string'||b[key].length>limits[key]) return false
 }
 return Object.entries(b.edits).every(([i,t])=>/^[0-7]$/.test(i)&&typeof t==='string'&&t.length<=limits.page&&t.trim())
}

// A backup contains only the adult's text and the ID of a built-in story.
// Imported books always get a fresh ID so they cannot overwrite local edits.
export function backup(book:Book){
 if(!validBook(book)) throw Error('Incomplete book')
 const {theme,name,place,message,from,edits,title}=book
 return JSON.stringify({format:'thimblemoon/1',theme,name,place,message,from,edits,title})
}
export function restore(raw:string):Book{
 if(raw.length>24000)throw Error('Oversized book')
 const {format,theme,name,place,message,from,edits,title}=JSON.parse(raw)
 const b={id:crypto.randomUUID(),theme,name,place,message,from,edits,title}
 if(format!=='thimblemoon/1'||!validBook(b)) throw Error('Invalid book')
 return b
}
