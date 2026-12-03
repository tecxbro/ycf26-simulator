export type GuidePlace='street'|'yc-560'|'yc-580'|'iron-works';

export const GUIDE_STARTER_QUESTIONS=[
  'What is where?',
  'Where is the cafeteria?',
  'How do I meet a founder?',
] as const;

const includesAny=(question:string,...terms:string[])=>terms.some(term=>question.includes(term));

function isLocationOverviewQuestion(question:string){
  const normalized=question.replace(/[?!.,]/g,' ').replace(/\s+/g,' ').trim();
  const subjects='(?:venues?|buildings?|locations?)';
  if(['what is where','where am i','venue','venues','building','buildings','location','locations'].includes(normalized))return true;
  return new RegExp(`^(?:(?:what|which) (?:are )?(?:the )?${subjects}(?: (?:are )?(?:here|nearby|there))?|where (?:are|is) (?:the )?${subjects}(?: (?:here|nearby|there))?|(?:tell me about|show me|list) (?:the )?${subjects})$`).test(normalized);
}

function cafeteriaDirections(place:GuidePlace){
  const destination=place==='yc-560'
    ?'You are already inside brown 560.'
    :'Head to brown 560, the YC building beside white industrial 580.';
  return `${destination} Take the enclosed interior stairs: upstairs right passes the YC-logo-and-sofa lounge and leads to the cafeteria; upstairs left leads to the large company hall. Devin Dash is an informational counter and does not place orders. The LemonSlice YC Partner Simulator kiosk is also there, but no simulator is connected in this build. This is a fictional game route, not a real floor plan.`;
}

function locationOverview(place:GuidePlace){
  const locations={
    street:'You are on 20th Street. Brown YC 560 and white industrial 580 sit beside each other; Iron Works faces 560 across the street.',
    'yc-560':'You are inside brown 560. White industrial 580 is next door, and Iron Works faces 560 across 20th Street.',
    'yc-580':'You are inside white industrial 580. Brown YC 560 is next door, and Iron Works faces 560 across 20th Street.',
    'iron-works':'You are inside Iron Works, across 20th Street from brown 560. White industrial 580 is beside 560.',
  } satisfies Record<GuidePlace,string>;
  const next=' In brown 560, upstairs left opens to the large company hall; upstairs right goes through the small YC-logo-and-sofa lounge to the cafeteria with the informational-only Devin Dash counter and the unavailable LemonSlice YC Partner Simulator kiosk.';
  return `${locations[place]}${next} Use the area map to orient yourself. The interior routes are fictional game directions.`;
}

export function answerGuideMessage(message:string,place:GuidePlace):string{
  const question=message.toLowerCase().replace(/[’‘]/g,"'").trim();
  if(!question)return 'Ask me about 560, 580, Iron Works, the cafeteria, founders, or walking controls.';

  if(includesAny(question,'lemonslice','lemon slice','interview simulator','cafeteria','devin dash','partner simulator','yc partner'))return cafeteriaDirections(place);
  if(includesAny(question,'580','industrial'))return 'White industrial 580 is beside brown YC 560. Company booths are on 580’s ground floor; the stairs, upstairs company hall, lounge, and cafeteria interactions are in brown 560, not white 580. The interiors are fictional.';
  if(includesAny(question,'560','yc building','company hall','lounge'))return locationOverview(place);
  if(includesAny(question,'iron works','ironworks','555'))return locationOverview(place);
  if(includesAny(question,'founder','meet someone','interact','person'))return 'Walk toward the orange ring at a booth. In range, the company-first booth card opens with the company, source-listed founder names, verified portraits when available, and three actions. Some founder tiles link to individual profiles; others remain informational. Close the card to resume walking, then use the nearby company panel or E/touch action to reopen it.';
  if(includesAny(question,'control','walk','move','keyboard','touch','key'))return 'Use WASD or the arrow keys to walk. Hold Shift to move faster, and drag the scene to look around. On touch, use the left on-screen joystick to move and drag the scene to look.';
  if(isLocationOverviewQuestion(question))return locationOverview(place);
  return 'I’m a local scripted guide, not a live chatbot. I can point out 560, 580, Iron Works, the 560 cafeteria, or explain founder interactions and walking controls.';
}
