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

const embedded=document.documentElement.hasAttribute('data-embedded-player');
if(embedded)configurePlayerAssetLoading(DefaultLoadingManager);
createRoot(document.getElementById('root')!).render(<App embedded={embedded}/>);
