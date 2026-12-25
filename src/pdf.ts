import { Duplex, PDFDocument, PrintScaling, rgb, type PDFFont } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { artUrl, bookTitle, heroName, stories, validBook, words, type Book } from './books.ts'

const mm=72/25.4
const ink=rgb(.10,.17,.28), gold=rgb(.98,.76,.29), clay=rgb(.68,.24,.13), paper=rgb(1,.985,.949)
const themes=[ink,rgb(.035,.30,.31),rgb(.39,.17,.16)]
const tint=[rgb(.87,.91,.96),rgb(.84,.94,.92),rgb(1,.9,.83)]
export type Loader=(url:string)=>Promise<Uint8Array>
async function load(url:string) {
 const r=await fetch(url,{credentials:'omit'})
 if(!r.ok) throw Error('An illustration could not be loaded. Check your connection and try again.')
 return new Uint8Array(await r.arrayBuffer())
}

export async function makePDF(b:Book, asset:Loader=load) {
 if(!validBook(b)) throw Error('Add a name and complete each page before printing.')
 const s=stories[b.theme], background=themes[b.theme], light=tint[b.theme], name=heroName(b)
 const pdf=await PDFDocument.create()
 pdf.registerFontkit(fontkit)
 pdf.setTitle(bookTitle(b)); pdf.setAuthor('Thimblemoon'); pdf.setCreator('Thimblemoon')
 const [serif,sans]=await Promise.all(['3','2'].map(async k=>pdf.embedFont(await asset('/fonts/'+k+'.ttf'),{subset:true,features:{liga:false,calt:false,clig:false,rlig:false}})))
 const letters=new Set([...serif.getCharacterSet()].filter(c=>sans.getCharacterSet().includes(c)))
 const raw=[name,bookTitle(b),b.message,b.from,...s.story.map((_,i)=>words(b,i))].join(' ').normalize('NFC')
 const bad=Array.from(raw).find(c=>!letters.has(c.codePointAt(0)!)&&!/\s/.test(c))
 if(bad) throw Error('The print font cannot display “'+bad+'”. Please replace that character before exporting.')
 const imgs=await Promise.all([artUrl(b),...s.art.map((_,i)=>artUrl(b,i))].map(async url=>pdf.embedJpg(await asset(url))))
 let page=pdf.addPage([210*mm,210*mm])
 function sheet(fill=paper,first=false){
  if(!first) page=pdf.addPage([210*mm,210*mm])
  page.setTrimBox(0,0,210*mm,210*mm)
  page.drawRectangle({x:0,y:0,width:210*mm,height:210*mm,color:fill})
 }
 function frame(x:number,y:number,w:number,h:number,colour=gold){
  page.drawRectangle({x:x*mm,y:(210-y-h)*mm,width:w*mm,height:h*mm,borderColor:colour,borderWidth:1.4})
 }
 function art(index:number,top:number,max=100){
  const img=imgs[index]
  const size=Math.min(max,Math.floor(Math.min(img.width,img.height)*25.4/155))
  page.drawImage(img,{x:(210-size)*mm/2,y:(210-top-size)*mm,width:size*mm,height:size*mm})
 }
 // Centre a bounded block in a millimetre-based type area. Shrink long lines before refusing output.
 function type(text:string,cy:number,pt:number,maxH:number,colour=ink,font:PDFFont=serif,width=150){
  const t=text.normalize('NFC').trim().replace(/\s+/g,' ')
  if(!t)return
  for(let size=pt;size>=13;size--){
   const lines:string[]=[]
   let line=''
   for(const word of t.split(' ')){
    const next=line?line+' '+word:word
    if(font.widthOfTextAtSize(next,size)>width*mm&&line){lines.push(line);line=word}
    else line=next
   }
   lines.push(line)
   const lead=size*1.37
   if(lines.length*lead>maxH*mm||lines.some(line=>font.widthOfTextAtSize(line,size)>width*mm))continue
   lines.forEach((line,i)=>page.drawText(line,{font,size,color:colour,x:(210*mm-font.widthOfTextAtSize(line,size))/2,y:(210-cy)*mm+(lines.length-1-2*i)*lead/2-size*.32}))
   return
  }
  throw Error('Some text on PDF page '+pdf.getPageCount()+' is too long. Try shorter words or add spaces.')
 }
 function flourish(y:number,colour=gold){
  for(const i of [-1,0,1])page.drawCircle({x:(105+6*i)*mm,y:(210-y)*mm,size:i===0?3.7:1.9,color:colour})
 }
 sheet(background,true)
 frame(16,16,178,178)
 type(bookTitle(b),42,34,40,paper,serif,154)
 art(0,66,106)
 type('T H I M B L E M O O N',183,13,10,gold,sans)
 sheet(light);frame(20,20,170,170,background);flourish(65,background)
 type('THIS BOOK BELONGS TO',83,14,12,background,sans)
 type(name,110,39,35,background)
 type('A little adventure to keep forever',145,18,22,background)
 sheet();type('For '+name,56,31,34);flourish(80);type(b.message||'May the pages ahead be full of wonder.',114,23,54);type(b.from,162,20,26,clay,sans)
 for(let i=0;i<8;i++){
  sheet(light); frame(49,49,112,112,background);art(i+1,55)
  sheet(); type(String(i+1).padStart(2,'0'),29,14,9,clay,sans);type(words(b,i),105,26,121)
  flourish(181,clay)
 }
 sheet(background);type('A little more to wonder about',53,27,30,gold);type(s.play,102,24,55,paper);type('Tell someone your answer.',162,17,16,paper,sans)
 sheet();type('Your turn to draw',29,24,15);type(s.draw,48,16,22,clay,sans);frame(23,66,164,120,background)
 sheet(light);type('Our reading diary',35,30,22);type('Add the date and who you read with.',57,15,15,ink,sans)
 for(let i=0;i<5;i++){const y=(123-i*22)*mm;page.drawLine({start:{x:30*mm,y},end:{x:180*mm,y},color:background,thickness:.7})}
 sheet();frame(20,20,170,170,clay);type('STORY EXPLORER',50,15,14,clay,sans);flourish(69)
 type(name,99,36,35);type('has travelled through a whole book, from the first page to the very last.',137,21,30);type('The end',171,24,15,clay)
 sheet(background);flourish(52);type(b.title.trim()?bookTitle(b):s.blurb,97,26,57,paper)
 type('Thimblemoon',156,25,18,gold);type('Made for '+name,176,14,15,paper,sans)
 return pdf.save()
}

// Each sheet wraps the one after it. The first PDF side holds the two covers.
// Return one-based page numbers, left to right when facing the printed side.
export function bookletSides(pageCount:number){
 if(!Number.isInteger(pageCount)||pageCount<4||pageCount%4!==0) throw Error('A folded book needs complete sheets.')
 const sides:number[][]=[]
 for(let i=0;i<pageCount/4;i++){
  const first=i*2+1,last=pageCount-i*2
  sides.push([last,first],[first+1,last-1])
 }
 return sides
}

// Reuse the square edition as vector pages, including its subset fonts. The
// printer service always receives the original single pages in reading order.
export async function makeBooklet(bytes:Uint8Array,asset:Loader=load){
 const source=await PDFDocument.load(bytes)
 const sides=bookletSides(source.getPageCount())
 const pdf=await PDFDocument.create()
 pdf.setTitle((source.getTitle()||'Thimblemoon')+' | A4 booklet')
 pdf.setAuthor('Thimblemoon')
 pdf.setCreator('Thimblemoon')
 const preferences=pdf.catalog.getOrCreateViewerPreferences()
 preferences.setDuplex(Duplex.DuplexFlipShortEdge)
 preferences.setPrintScaling(PrintScaling.None)
 pdf.registerFontkit(fontkit)
 const labels=await pdf.embedFont(await asset('/fonts/2.ttf'),{subset:true})
 const pages=await pdf.embedPages(source.getPages())
 const centre=148.5*mm, edge=136*mm, grey=rgb(.35,.4,.48)
 for(const [index,pair] of sides.entries()){
  const side=pdf.addPage([297*mm,210*mm])
  for(const [position,num] of pair.entries()){
   side.drawPage(pages[num-1],{x:centre+(position-1)*edge,y:37*mm,width:edge,height:edge})
  }
  // Quiet fold marks in the white margins. Even if the printer reverses the
  // stack, sheet numbers show which sheet goes on the outside.
  for(const y of [14,188])side.drawLine({start:{x:centre,y:y*mm},end:{x:centre,y:(y+8)*mm},thickness:.65,color:grey})
  const label='Sheet '+(Math.floor(index/2)+1)+' of '+(sides.length/2)+'  /  '+(index%2?'inside':'outside')
  side.drawText(label,{x:centre-labels.widthOfTextAtSize(label,9)/2,y:27*mm,font:labels,size:9,color:grey})
 }
 return pdf.save()
}
