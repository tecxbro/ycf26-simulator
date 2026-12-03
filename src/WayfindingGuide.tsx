import {useEffect,useId,useRef,useState} from 'react';
import {answerGuideMessage,GUIDE_STARTER_QUESTIONS,type GuidePlace} from './wayfinding';

type Message={id:number;role:'guide'|'visitor';text:string};

export function WayfindingGuide({place}:{place:GuidePlace}){
  const inputId=useId(),nextId=useRef(1),log=useRef<HTMLDivElement>(null);
  const [question,setQuestion]=useState('');
  const [messages,setMessages]=useState<Message[]>([
    {id:0,role:'guide',text:'Hi! I can help you find the venues and get around. What would you like to know?'},
  ]);
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight;},[messages]);
  function askQuestion(value:string){
    const text=value.trim();
    if(!text)return;
    const visitorId=nextId.current++,guideId=nextId.current++;
    setMessages(current=>[
      ...current,
      {id:visitorId,role:'visitor',text},
      {id:guideId,role:'guide',text:answerGuideMessage(text,place)},
    ]);
    setQuestion('');
  }

  return <section className="wayfinding-guide" aria-label="Local wayfinding guide">
    <p className="wayfinding-guide__intro">Ask about 560, 580, Iron Works, or the fictional 560 interior.</p>
    <div ref={log} className="wayfinding-guide__log" role="log" aria-label="Guide conversation" aria-live="polite">
      {messages.map(message=><p key={message.id} className={`wayfinding-guide__message wayfinding-guide__message--${message.role}`}>{message.text}</p>)}
    </div>
    <div className="wayfinding-guide__suggestions" aria-label="Suggested questions">
      {GUIDE_STARTER_QUESTIONS.map(prompt=><button key={prompt} type="button" onClick={()=>askQuestion(prompt)}>{prompt}</button>)}
    </div>
    <form className="wayfinding-guide__form" onSubmit={event=>{event.preventDefault();askQuestion(question);}}>
      <label htmlFor={inputId}>Ask a question</label>
      <div className="wayfinding-guide__input-row">
        <input onKeyDown={event=>{if(event.key==='Enter'&&!event.nativeEvent.isComposing){event.preventDefault();askQuestion(question);}}} id={inputId} value={question} onChange={event=>setQuestion(event.target.value)} maxLength={160} placeholder="Where is the cafeteria?"/>
        <button type="button" onClick={()=>askQuestion(question)}>Ask</button>
      </div>
    </form>
    <p className="wayfinding-guide__note">Replies are scripted locally; no live chatbot or service is connected.</p>
  </section>;
}
