import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {DefaultLoadingManager} from 'three';
import {App} from './app';
import {configurePlayerAssetLoading} from './player-assets';
import './style.css';
import './arrival.css';
import './yc580-entry.css';
import './founder-portrait.css';
import './booth-ui.css';
import './neighborhood/map.css';
import './photo-booth.css';
import './streetLife.css';
import './wayfinding.css';
function EmbeddedPlayer(){
  const [started,setStarted]=useState(false);
  if(started)return <App embedded/>;
  return <main className="game-embed game-launch">
    <section className="game-launch-panel" aria-label="Start simulator">
      <h1>YC F26 Simulator</h1>
      <p>Use WASD or the arrow keys, or steer with the touch joystick.</p>
      <button type="button" className="primary" onClick={()=>setStarted(true)}>Start game</button>
    </section>
    <a className="open-full-game" href="/" target="_blank" rel="noopener noreferrer">Open full game</a>
  </main>;
}

const embedded=document.documentElement.hasAttribute('data-embedded-player');
if(embedded)configurePlayerAssetLoading(DefaultLoadingManager);
createRoot(document.getElementById('root')!).render(embedded?<EmbeddedPlayer/>:<App/>);
