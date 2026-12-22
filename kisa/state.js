import { esc, metric, species, time } from './shared.js';

const contestState = {};

contestState.user=null;
contestState.maxKg={};
contestState.fish=[];
contestState.contest=null;
contestState.tab='board';
contestState.epoch=0;
contestState.offset=0;
contestState.toastId = undefined;
contestState.busy=false;
const now = () => Date.now()+contestState.offset;
const upcoming = c => c.created > now();
const active = c => !upcoming(c) && c.ends > now();
function remaining(c) {
  if (upcoming(c)) return `Alkaa ${time(c.created)}`;
  const minutes = Math.ceil((c.ends-now())/60000);
  if (minutes<=0) return 'Päättynyt';
  const hours = Math.floor(minutes/60);
  return (hours>=24 ? Math.floor(hours/24)+' pv '+hours%24+' h' : (hours ? hours+' h ' : '') + minutes%60+' min')+' jäljellä';
}
const rules = c => `${esc(species(c))} · ${metric(c)}`;
const codeLink = c => location.origin+'/kisa/omat.html#'+c.invite;

export { contestState, now, upcoming, active, remaining, rules, codeLink };
