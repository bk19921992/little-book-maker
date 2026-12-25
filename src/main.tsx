import { useEffect, useRef, useState, type ReactNode } from 'react'
import {createRoot} from 'react-dom/client'
import {ArrowLeft,ArrowRight,BookOpen,BookHeart,ChevronDown,ChevronLeft,ChevronRight,Check,Download,FileText,LibraryBig,LockKeyhole,PenLine,Printer,RefreshCw,Save,Share2,Upload,Trash2,X,Type,ExternalLink} from 'lucide-react'
import {stories,blank,defaultMessage,backup,restore,heroName,bookTitle,words,limits,artUrl,validBook,type Book} from './books'
import './style.css'

const shelfKey='thimblemoon.books.v1'
function readShelf():Book[]{
 try{return JSON.parse(localStorage.getItem(shelfKey)||'[]').filter(validBook)}catch{return []}
}
function Brand({home}:{home:()=>void}){
 return <button className="brand" onClick={home} aria-label="Thimblemoon home"><img src="/moon.svg" alt=""/>Thimblemoon</button>
}
function Star({className=''}:{className?:string}){
 return <svg className={'star '+className} viewBox="0 0 40 50" fill="currentColor" aria-hidden="true"><path d="M20 0C23 20 25 21 40 25C24 28 23 31 20 50C17 32 14 28 0 25C14 22 17 20 20 0"/></svg>
}
function Cover({b}:{b:Book}){
 const len=bookTitle(b).length
 return <div className={'cover theme'+b.theme}>
  <img alt="" src={artUrl(b)}/>
  <div className="coverWords" style={{fontSize:(len<23?9.5:len<32?7.7:len<43?6:5.1)+'cqw'}}>
   {b.title.trim()||<>{heroName(b)} <small>and</small><br/>{stories[b.theme].title}</>}
  </div>
  <div className="imprint">THIMBLEMOON</div>
 </div>
}
function Modal({close,title,children,wide=false}:{close:()=>void;title:string;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const node=ref.current!;node.showModal();return()=>node.close()},[])
 return <dialog ref={ref} aria-label={title} className={wide?'wide':''} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===ref.current)close()}}>
  <div className="inside"><button className="icon close" aria-label="Close" onClick={close}><X/></button>{children}</div>
 </dialog>
}
function Reader({b,close,start=0}:{b:Book;close:()=>void;start?:number}){
 const [i,turn]=useState(start),[big,enlarge]=useState(false)
 const content=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   const keyboard=(e:KeyboardEvent)=>{if(e.key==='ArrowRight')turn(j=>Math.min(7,j+1));if(e.key==='ArrowLeft')turn(j=>Math.max(0,j-1))}
   window.addEventListener('keydown',keyboard);return()=>window.removeEventListener('keydown',keyboard)
 },[])
 useEffect(()=>{content.current?.scrollTo(0,0)},[i])
 return <Modal title="Story reader" close={close} wide>
  <div className="readerTop"><h3>{bookTitle(b)}</h3><button className="icon" aria-pressed={big} aria-label="Larger text" onClick={()=>enlarge(!big)}><Type/></button></div>
  <div className={'spread '+(big?'big':'')} ref={content}>
    <img src={artUrl(b,i)} alt={stories[b.theme].tag+' illustration '+(i+1)}/>
    <article aria-live="polite"><Star/>{words(b,i)}</article>
  </div>
  <div className="between"><button className="icon" aria-label="Previous page" disabled={i===0} onClick={()=>turn(i-1)}><ChevronLeft/></button><span>Scene {i+1} of 8</span>
   <button className="btn small" onClick={()=>turn((i+1)%8)}>{i===7?'Read again':'Next page'} <ArrowRight/></button>
  </div>
 </Modal>
}

function downloadBook(book:Book){
 const url=URL.createObjectURL(new Blob([backup(book)],{type:'application/json'}))
 const link=document.createElement('a')
 link.href=url
 link.download='Thimblemoon-'+stories[book.theme].id+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}

function Print({book,read}:{book:Book;read:()=>void}){
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[file,setFile]=useState(''),[sales,shop]=useState(false),[sandbox,testShop]=useState(false),[consent,agree]=useState(false)
 const [folded,setFolded]=useState(false)
 const filename='Thimblemoon-'+stories[book.theme].id+(folded?'-A4-booklet':'')+'.pdf'
 const blob=useRef<Blob|null>(null)
 const square=useRef<Uint8Array|null>(null)
 function chooseFormat(booklet:boolean){
   setFolded(booklet);setError('');agree(false);setFile('');blob.current=null
 }
 useEffect(()=>{let here=true;fetch('/api/checkout').then(r=>r.ok?r.json():null).then(v=>{if(here){shop(v?.enabled===true);testShop(v?.sandbox===true)}}).catch(()=>{});return()=>{here=false}},[])
 useEffect(()=>()=>{if(file)URL.revokeObjectURL(file)},[file])
 async function output(action:string){
   setBusy(action);setError('')
   try{
    if(action==='order'){
      if(!consent||folded||!file)return
      const r=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({book,consent})})
      if(!r.ok)throw Error('Checkout is unavailable. No payment was taken. Your PDF is still available.')
      const {url}=await r.json()
      if(!/^https:\/\/(test\.)?www\.peecho\.com\/checkout\/print\/en\//.test(url))throw Error('Unable to verify the print link.')
      window.location.assign(url);return
    }
    let url=file
    if(!url){
      const {makePDF,makeBooklet}=await import('./pdf')
      square.current??=await makePDF(book)
      const bytes=folded?await makeBooklet(square.current):square.current
      blob.current=new Blob([new Uint8Array(bytes)],{type:'application/pdf'})
      url=URL.createObjectURL(blob.current)
      setFile(url)
    }
    if(action==='download'){
      const anchor=document.createElement('a')
      anchor.href=url;anchor.download=filename;anchor.click()
    }
    if(action==='share'){
     const files=[new File([blob.current!],filename,{type:'application/pdf'})]
     if(navigator.canShare?.({files}))await navigator.share({files})
     else setError('This browser cannot send files. Download the PDF and attach it to your message.')
    }
   }catch(e){if((e as Error).name!=='AbortError')setError((e as Error).message||'Please try again.')}
   finally{setBusy('')}
 }
 function print(){
   try{const frame=document.getElementById('proof') as HTMLIFrameElement;frame.contentWindow!.focus();frame.contentWindow!.print()}
   catch{setError('Open the PDF in a new tab and choose Print from the menu.')}
 }
 return <div className="printpage">
  <div className="proofcover"><Cover b={book}/><button className="linebtn" onClick={read}><BookOpen/> Read the story</button></div>
  <div className="choices">
   <p className="kicker">The finishing touches</p><h1>Keep your book</h1>
   <fieldset className="formats" disabled={!!busy}>
    <legend>Choose a PDF format</legend>
    <label><input type="radio" name="format" checked={!folded} onChange={()=>chooseFormat(false)}/><span>Square book<small>24 pages · 210 × 210 mm · For reading or a print shop</small></span></label>
    <label><input type="radio" name="format" checked={folded} onChange={()=>chooseFormat(true)}/><span>Folded booklet<small>6 sheets of A4 · For double-sided printing at home</small></span></label>
   </fieldset>
   {folded&&<p className="format-tip">The covers sit side by side on the first sheet. We’ve arranged all 24 pages so they read in order after folding.</p>}
   <button className="btn block" onClick={()=>output('download')} disabled={!!busy}><Download/>Download free PDF</button>
   {!file&&<button className="plain block" onClick={()=>output('prepare')} disabled={!!busy}><Printer/> Prepare to print</button>}
   {busy&&<p role="status">{busy==='order'?'Opening checkout…':'Setting the type and placing the pictures…'}</p>}
   {file&&<div className="output">
    <h3><Check/> Your PDF is ready</h3>
    {folded?<ol className="folding">
     <li>Choose <strong>A4 landscape</strong>, actual size and double-sided printing. Flip on the <strong>short edge</strong>.</li>
     <li>Print one PDF page per side. Leave your printer’s booklet setting off. Test pages 1–2 on one sheet first.</li>
     <li>Fold each sheet at the marks, with “outside” facing out. Tuck sheet 6 inside 5, then both inside 4. Continue until sheet 1 wraps the book.</li>
    </ol>:<p>For home printing, choose A4, centred, fit to printable area and double-sided on the long edge. A print shop can use the square pages at actual size.</p>}
    <a className="plain" href={file} target="_blank" rel="noreferrer"><FileText/>Open PDF <ExternalLink size={16}/></a>
    <button className="btn" onClick={print}><Printer/>Print PDF</button>
    {typeof navigator.share==='function'&&<button className="linebtn" onClick={()=>output('share')}><Share2/> Send PDF</button>}
    <iframe id="proof" title="Printable PDF" className="printframe" src={file}/>
    <small>If your device doesn’t show a print dialogue, open the PDF and choose Print.</small>
   </div>}
   <details className="backup"><summary>Keep an editable copy <ChevronDown/></summary>
    <p>This file includes names and personal messages. Store it somewhere private. To continue on another device, choose My bookshelf and import the file.</p>
    <button className="linebtn" onClick={()=>downloadBook(book)}><Download/> Download editable book</button>
   </details>
   {error&&<p role="alert">{error}</p>}
   {sales&&!folded&&<section className="checkout">
    <h3>{sandbox?'Test checkout · No real orders':'Order a printed book'}</h3>
    <p>Peecho will show the price, delivery options and final proof before you pay. Check the PDF first.</p>
    <label><input type="checkbox" checked={consent} onChange={e=>agree(e.target.checked)}/> I have permission to share this personalised book with Peecho for printing.</label>
    <button className="btn block" onClick={()=>output('order')} disabled={!file||!consent||!!busy}>Continue to Peecho <ExternalLink/></button>
   </section>}
   <p className="note"><LockKeyhole/>Your PDF is made in this browser. {sales&&!folded?'Only the print checkout sends a copy to the printer.':'You choose who to share it with.'}</p>
  </div>
 </div>
}

const steps=['Story','Personalise','Edit pages','Print & PDF']
function App(){
 const [b,set]=useState(()=>blank()),[step,go]=useState(-1),[dialog,open]=useState(''),[books,list]=useState(readShelf)
 const [page,turn]=useState(0),[alert,warn]=useState(''),[pending,choose]=useState<number|null>(null)
 const [importError,showError]=useState('')
 const filePicker=useRef<HTMLInputElement>(null)
 const [returnTo,remember]=useState<Book|null>(null)
 const close=()=>{open('');choose(null);showError('')}
 const story=stories[b.theme], hasChanges=Object.keys(b.edits).length>0
 const saved=books.find(v=>v.id===b.id)
 const dirty=step>=0&&!!(b.name.trim()||hasChanges||b.title||b.place||b.from||b.message!==defaultMessage)&&JSON.stringify(saved)!==JSON.stringify(b)
 const change=(v:Partial<Book>)=>{set(old=>({...old,...v}));warn('')}
 function move(n:number){go(n);warn('');window.scrollTo({top:0,behavior:'instant'});close()}
 function save(){
   if(!validBook(b)){warn('Give the book a name and fill in any empty pages before saving.');return false}
   const updated=[b,...books.filter(v=>v.id!==b.id)]
   try{localStorage.setItem(shelfKey,JSON.stringify(updated));list(updated);warn('Saved on this device.');return true}
   catch{warn('Saving is blocked on this device. You can still download your PDF.');return false}
 }
 function leave(to:Book|null=null){
   if(dirty){remember(to);open('leave');return}
   set(to||blank());turn(0);move(to?1:-1)
 }
 async function loadBackup(file?:File){
   if(!file)return
   try{
     if(file.size>24000)throw Error()
     const restored=restore(await file.text())
     showError('')
     leave(restored)
   }catch{showError('Choose an editable Thimblemoon JSON file. PDFs can be read and printed but cannot be imported.')}
 }
 function begin(theme:number){set({...blank(theme),name:b.name.trim()});turn(0);move(0)}
 function swap(theme:number){
   if(theme===b.theme)return
   if(hasChanges||b.title){choose(theme);open('switch');return}
   change({theme});turn(0)
 }
 useEffect(()=>{
  if(!dirty)return
  const stop=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=true}
  window.addEventListener('beforeunload',stop);return()=>window.removeEventListener('beforeunload',stop)
 },[dirty])
 useEffect(()=>{document.title=step<0?'Thimblemoon • Personalised picture books':steps[step]+' • Thimblemoon'},[step])
 function next(){
  if(step===1&&!b.name.trim()){warn('Enter a first name or nickname.');document.getElementById('child')?.focus();return}
  if(step===2&&!validBook(b)){warn('Complete every scene before printing.');return}
  move(step+1)
 }
 const field=(key:'name'|'place'|'from'|'title'|'message',label:string,placeholder:string)=>{
   const props={id:key==='name'?'child':key,placeholder,maxLength:limits[key],value:b[key],onChange:(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>change({[key]:e.target.value})}
   return <label className="field">{label}{key==='message'?<textarea rows={3} {...props}/>:<input autoComplete="off" {...props}/>}</label>
 }
 const controls=<div className="controls">
  <button className="linebtn" onClick={()=>step?move(step-1):leave()}><ArrowLeft/> Back</button>
  <button className="btn" onClick={next}>{['Personalise','Edit pages','Print & PDF'][step]} <ArrowRight/></button>
 </div>
 const reader=()=>open('read')
 const art=<div className="heroArt">
  <div className="glow"/>
  <Star className="a"/><Star className="b"/><Star className="c"/><Star className="d"/>
  <svg className="flight" viewBox="0 0 570 390" fill="none" aria-hidden="true">
   <path d="M4 320C34 343 89 308 50 284S28 370 129 328M449 122Q540 160 538 65C538 13 470 75 555 55" stroke="#af8156" strokeWidth="1.8" strokeDasharray="5 6" strokeLinecap="round"/>
  </svg>
  <button className="bookbutton" aria-label="Preview this book" onClick={reader}><Cover b={b}/></button>
  <div className="slider">
   <button className="icon" aria-label="Previous story" onClick={()=>change({theme:(b.theme+2)%3})}><ChevronLeft/></button>
   <button className="linebtn" onClick={reader}><BookOpen/> Peek inside</button>
   <button className="icon" aria-label="Next story" onClick={()=>change({theme:(b.theme+1)%3})}><ChevronRight/></button>
  </div>
 </div>
 return <>
 <header><div className="wrap nav">
   <Brand home={()=>leave()}/>
   {step<0&&<nav><a href="#collection">Our stories</a><a href="#how">How it works</a><a href="#printing">Printing</a></nav>}
   <div className="tools">{step>=0&&<button className="linebtn" onClick={save}><Save/> {saved&&!dirty?'Saved':'Save'}</button>}
    <button className="plain shelf" aria-label="My bookshelf" onClick={()=>open('shelf')}><LibraryBig/><span>My bookshelf{books.length?' ('+books.length+')':''}</span></button></div>
 </div></header>
 {step<0?<main>
 <div className="hero wrap">
  <div className="intro">
   <p className="kicker"><Star/> Personalised storybooks</p>
   <h1>Make them the<br/><em>hero</em> of the story<span>.</span></h1>
   <p className="lede">Turn their name into an illustrated adventure. Add your own words, read it together and print a book to keep.</p>
   <form onSubmit={e=>{e.preventDefault();begin(b.theme)}}>
    <label htmlFor="first">Who’s the story for?</label>
    <div className="start"><input id="first" placeholder="Child’s first name" maxLength={24} value={b.name} onChange={e=>change({name:e.target.value})} autoComplete="off"/><button className="btn">Make a book <ArrowRight/></button></div>
   </form>
   <p className="hint"><Check/> Free PDF <i/> <Check/> No sign-up <i/> <Check/> Ages 3–8</p>
  </div>
  {art}
 </div>
 <section className="collection" id="collection"><div className="wrap">
  <p className="kicker"><Star/> The collection <Star/></p>
  <h2>Choose their adventure</h2>
  <div className="cards">{stories.map((s,i)=><article key={i}>
   <button className="thumb" aria-label={'Read '+s.title} onClick={()=>{change({theme:i});reader()}}><img loading="lazy" src={'/art/'+s.art[[6,7,6][i]]+'.jpg'} alt=""/><span style={{background:s.colour}}>{s.theme}</span></button>
   <h3>{s.title[0].toUpperCase()+s.title.slice(1)}</h3><p>{s.blurb}</p>
   <div className="between"><button className="linebtn" onClick={()=>begin(i)}>Make this book <ArrowRight/></button><button className="icon" onClick={()=>{change({theme:i});reader()}} aria-label={'Preview '+s.title}><BookOpen/></button></div>
  </article>)}</div>
 </div></section>
 <section className="wrap how" id="how"><h2>From first name to first page</h2><div className="cards">
  <div><BookHeart/><h3>Pick a story</h3><p>Choose from three original adventures, each with eight illustrated scenes.</p></div>
  <div><PenLine/><h3>Make it personal</h3><p>Weave in a special place, write a dedication and change any of the words.</p></div>
  <div><Printer/><h3>Read it your way</h3><p>Read on screen or download all 24 pages, including activities to try together.</p></div>
 </div><button className="btn" onClick={()=>begin(b.theme)}>Make a book <ArrowRight/></button></section>
 <section className="faq" id="printing"><h2>Before you print</h2>
 {[
  ['How much does a book cost?','Reading, personalising and downloading your PDF are free. You pay your chosen printer directly for any physical copies.'],
  ['How do I print a copy?','In Print & PDF, choose Folded booklet to make a book from six sheets of A4 at home. Choose Prepare to print for folding instructions. For a print shop, choose Square book and ask for 210 mm square pages. The first and last pages are the covers. Check a proof before ordering.'],
  ['Where are my books saved?','Only books you explicitly save appear on this browser’s bookshelf. Anyone sharing this browser can see them. In Print & PDF, download an editable copy to continue on another device. Open My bookshelf and import it there.'],
  ['Can I change the story?','Yes. Personalise the name and place first, then rewrite any of the eight scenes. You can restore the original words one scene at a time.']
 ].map(([q,a])=><details key={q}><summary>{q}<ChevronDown/></summary><p>{a}</p></details>)}
 </section></main>:<main className="studio wrap">
  <ol className="progress">{steps.map((label,i)=><li key={label} aria-current={step===i?'step':undefined}>
   <button disabled={i>step} onClick={()=>move(i)}><span>{step>i?<Check/>:i+1}</span>{label}</button></li>)}</ol>
  {alert&&<p className="banner" role="status">{alert}</p>}
  {step===0&&<section className="pick"><h1>Choose your story</h1><p>Read a sample or select a book to personalise.</p><div className="cards">
   {stories.map((s,i)=><div key={i} className={'option '+(i===b.theme?'selected':'')}>
    <button className="select" aria-pressed={i===b.theme} onClick={()=>swap(i)}><Cover b={{...b,title:'',theme:i}}/><b>{s.tag}</b><span>{s.blurb}</span></button>
    <button className="linebtn" onClick={()=>open('sample'+i)}><BookOpen/> Read sample</button>
    {b.theme===i&&<Check className="tick"/>}
   </div>)}</div>{controls}</section>}
  {step===1&&<div className="personal">
    <aside><Cover b={b}/><button className="linebtn" onClick={reader}><BookOpen/> Read your story</button></aside>
    <section><p className="kicker">{story.tag}</p><h1>Make it theirs</h1>
    {field('name','Child’s first name or nickname','First name')}
    {field('place','A favourite place (optional)',story.place)}
    <p className="example">“{words(b,[1,0,2][b.theme]).split('. ').slice(0,2).join('. ')}…”</p>
    {field('title','Book title (optional)',bookTitle({...b,title:''}))}
    {field('message','Your dedication','A message for your reader')}
    {field('from','Signed by (optional)','With love, Grandma')}
    {hasChanges&&<small>Edited scenes keep your exact wording. Review names and places on the next step.</small>}
    {controls}</section></div>}
  {step===2&&<section className="editor">
   <div className="between"><h1>Tell it your way</h1><button className="plain" onClick={reader}><BookOpen/> Read</button></div>
   <div className="editgrid">
    <img src={artUrl(b,page)} alt={'Scene '+(page+1)}/>
    <div>
     <div className="between"><button className="icon" aria-label="Previous scene" disabled={page===0} onClick={()=>turn(page-1)}><ChevronLeft/></button><strong>Scene {page+1} of 8</strong><button className="icon" aria-label="Next scene" disabled={page===7} onClick={()=>turn(page+1)}><ChevronRight/></button></div>
     <textarea aria-label="Story text" key={page} rows={6} value={words(b,page)} maxLength={limits.page} onChange={e=>change({edits:{...b.edits,[page]:e.target.value}})}/>
     <div className="between"><button disabled={b.edits[page]===undefined} className="linebtn" onClick={()=>{const edits={...b.edits};delete edits[page];change({edits})}}><RefreshCw/> Restore original</button><small>{words(b,page).length} / 320</small></div>
     <div className="film">{story.art.map((_,i)=><button key={i} className={!words(b,i).trim()?'invalid':''} aria-label={'Scene '+(i+1)} aria-pressed={i===page} onClick={()=>turn(i)}><img alt="" src={artUrl(b,i)}/></button>)}</div>
     <small>Check each page before sharing your book. Empty scenes have a red outline.</small>
    </div>
   </div>{controls}
  </section>}
  {step===3&&<><Print book={b} read={reader}/><button className="linebtn" onClick={()=>move(2)}><ArrowLeft/> Back to editing</button></>}
 </main>}
 <footer><div className="wrap between"><Brand home={()=>leave()}/><div><button onClick={()=>open('help')}>Help & privacy</button><button onClick={()=>open('terms')}>Terms</button></div></div></footer>
 {(dialog==='read'||dialog.startsWith('sample'))&&<Reader b={dialog==='read'?b:{...blank(Number(dialog.slice(-1))),name:b.name}} close={close} start={step===2?page:0}/>}
 {dialog==='shelf'&&<Modal title="My bookshelf" close={close}><h2>My bookshelf</h2><p>Saved in this browser only. Download a PDF to keep a permanent copy.</p>
 <input ref={filePicker} type="file" hidden aria-label="Editable book file" accept="application/json,.json" onChange={e=>{void loadBackup(e.target.files?.[0]);e.target.value=''}}/>
 <button className="plain" onClick={()=>filePicker.current?.click()}><Upload/>Import editable book</button>
 {importError&&<p role="alert">{importError}</p>}
 {books.length===0&&<p>No saved books yet. Use Save while making a book to keep it here.</p>}
 {books.map(item=><div className="saved" key={item.id}>
  <button onClick={()=>leave(item)}><img src={artUrl(item)} alt=""/>{bookTitle(item)}</button>
  <button className="icon" aria-label={'Delete '+bookTitle(item)} onClick={()=>{if(confirm('Remove this book from this browser?')){const next=books.filter(v=>v.id!==item.id);localStorage.setItem(shelfKey,JSON.stringify(next));list(next)}}}><Trash2/></button>
 </div>)}
 <button className="btn" onClick={()=>{if(step<0)begin(b.theme);else close()}}>{step<0?'Make a book':'Return to book'}<ArrowRight/></button>
 </Modal>}
 {dialog==='leave'&&<Modal title="Unsaved changes" close={close}><h2>Keep your changes?</h2><p>Save this book in this browser before leaving. Anyone with access to this browser can open it.</p>
 <button className="btn" onClick={()=>{if(save()){set(returnTo||blank());turn(0);move(returnTo?1:-1)}else close()}}>Save and leave</button>
 <button className="linebtn" onClick={()=>{set(returnTo||blank());turn(0);move(returnTo?1:-1)}}>Discard changes</button></Modal>}
 {dialog==='switch'&&<Modal title="Change story" close={close}><h2>Change the story?</h2><p>Switching books replaces your edited scenes and title. Your dedication and personal details will stay.</p><button className="btn" onClick={()=>{change({theme:pending!,title:'',edits:{}});turn(0);close()}}>Change story</button><button className="linebtn" onClick={close}>Keep this story</button></Modal>}
 {dialog==='help'&&<Modal title="Help and privacy" close={close}><h2>Help & privacy</h2><p>Thimblemoon is for grown-ups making books with children. Use a nickname and avoid personal details like a school, full address or birth date.</p><p>Names and stories stay in your browser when you edit, save and download. Save uses this browser’s local storage until you delete a book or clear site data. Shared devices share a bookshelf. We use no advertising cookies.</p><p>Vercel serves the app and may process technical request data, including IP addresses. If you choose a print checkout, the printer receives the book with your permission. Temporary delivery files expire. Review your printer’s privacy policy before sharing.</p><p>To print, download the PDF and choose Print in your device’s PDF viewer. Keep a downloaded copy before clearing your browser.</p></Modal>}
 {dialog==='terms'&&<Modal title="Terms" close={close}><h2>Terms of use</h2><p>Adults may personalise, download, print and gift books for personal use. Only add text you have permission to use. Please review all pages before reading with a child.</p><p>These original stories use AI-assisted artwork. You keep your own writing. Please don’t resell the artwork or books.</p><p>Making a PDF is free. Physical printing is a separate service with its own costs, proof, delivery and returns terms. Check the final price and proof with your printer. Your statutory rights are unaffected.</p></Modal>}
 </>
}
createRoot(document.getElementById('root')!).render(<App/>)
