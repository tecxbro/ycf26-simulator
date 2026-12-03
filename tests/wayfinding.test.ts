import test from 'node:test';
import assert from 'node:assert/strict';
import {answerGuideMessage} from '../src/wayfinding';

test('cafeteria directions stay attributed to brown 560 from the street and inside 560',()=>{
  const fromStreet=answerGuideMessage('Where is Devin Dash?', 'street');
  assert.match(fromStreet,/brown 560/);
  assert.match(fromStreet,/upstairs right passes the YC-logo-and-sofa lounge and leads to the cafeteria/);
  assert.match(fromStreet,/upstairs left leads to the large company hall/);
  assert.match(fromStreet,/cafeteria/);
  assert.match(fromStreet,/Devin Dash is an informational counter and does not place orders/);
  assert.match(fromStreet,/LemonSlice YC Partner Simulator kiosk.*no simulator is connected/);
  assert.match(fromStreet,/fictional game route/);
  assert.doesNotMatch(fromStreet,/white industrial 580[^.]*cafeteria/);

  const inside560=answerGuideMessage('How do I find the cafeteria?', 'yc-560');
  assert.match(inside560,/already inside brown 560/);
  assert.match(inside560,/YC Partner Simulator/);
  assert.match(answerGuideMessage('Is LemonSlice connected?', 'yc-560'),/no simulator is connected in this build/);
});

test('building replies distinguish industrial 580, brown 560 and Iron Works',()=>{
  const white580=answerGuideMessage('Tell me about 580', 'street');
  assert.match(white580,/White industrial 580/);
  assert.match(white580,/ground floor/);
  assert.match(white580,/stairs.*in brown 560, not white 580/);
  assert.doesNotMatch(white580,/white 580[^.]*stairs/i);
  const location=answerGuideMessage('Where is 560?', 'street');
  assert.match(location,/You are on 20th Street\. Brown YC 560/);
  assert.match(location,/upstairs left opens to the large company hall/);
  assert.match(location,/upstairs right goes through the small YC-logo-and-sofa lounge/);
  assert.match(answerGuideMessage('Where is Iron Works?', 'yc-580'),/You are inside white industrial 580.*Iron Works faces 560/);
});

test('guide explains founder interaction and movement controls',()=>{
  const interaction=answerGuideMessage('How do I meet a founder?', 'iron-works');
  assert.match(interaction,/orange ring at a booth/);
  assert.match(interaction,/company-first booth card opens/);
  assert.match(interaction,/source-listed founder names/);
  assert.match(interaction,/verified portraits when available/);
  assert.match(interaction,/Some founder tiles link to individual profiles/);
  assert.match(interaction,/Close the card to resume walking/);
  assert.match(interaction,/nearby company panel or E\/touch action/);
  assert.doesNotMatch(interaction,/founder card opens automatically|Meet nearest founder/);
  const controls=answerGuideMessage('How do I walk?', 'street');
  assert.match(controls,/WASD or the arrow keys/);
  assert.match(controls,/Hold Shift to move faster/);
  assert.match(controls,/drag the scene to look around/);
  assert.match(controls,/left on-screen joystick/);
});

test('empty and unsupported questions receive safe local guidance',()=>{
  assert.match(answerGuideMessage('   ', 'street'),/Ask me about 560/);
  assert.match(answerGuideMessage('What is the weather like?', 'street'),/local scripted guide, not a live chatbot/);
});

test('unknown destinations fall back while explicit location overviews and known destinations still work',()=>{
  const airport=answerGuideMessage('Where is the airport?', 'street');
  assert.match(airport,/local scripted guide, not a live chatbot/);
  assert.doesNotMatch(airport,/You are on 20th Street/);

  assert.match(answerGuideMessage('What is where?', 'street'),/You are on 20th Street/);
  assert.match(answerGuideMessage('Where am I?', 'yc-560'),/You are inside brown 560/);
  assert.match(answerGuideMessage('What venues are here?', 'street'),/Brown YC 560.*white industrial 580/);
  assert.match(answerGuideMessage('What buildings are here?', 'street'),/Brown YC 560.*white industrial 580/);
  assert.match(answerGuideMessage('Where is the cafeteria?', 'street'),/Head to brown 560.*cafeteria/);
});
