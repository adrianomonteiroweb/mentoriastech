export const STORAGE_KEY = 'mt-reading-prefs'
/** Chave usada pelo seletor de tema antigo (next-themes): light, dark ou system. */
export const LEGACY_THEME_KEY = 'mentoriastech-theme'

/**
 * Roda antes da primeira pintura para a página não piscar no tema errado.
 * Precisa seguir as mesmas regras de readStoredPrefs, resolveTheme e do efeito
 * que aplica as preferências em components/reading-prefs.tsx.
 */
export const PREFS_SCRIPT = `(function(){var d=document.documentElement,p=null,t;try{p=JSON.parse(localStorage.getItem('${STORAGE_KEY}'));if(!p)t={light:'claro',dark:'escuro'}[localStorage.getItem('${LEGACY_THEME_KEY}')]}catch(e){}p=p||{};t=t||p.theme;var m=function(q){return matchMedia(q).matches};if(['claro','escuro','alto-contraste'].indexOf(t)<0)t=m('(prefers-contrast: more)')?'alto-contraste':m('(prefers-color-scheme: dark)')?'escuro':'claro';d.dataset.theme=t;d.classList.toggle('dark',t!=='claro');if(p.spacing==='confortavel')d.dataset.spacing='confortavel';var f=Math.max(0,Math.min(4,Math.round(Number(p.fontScale)||0)));if(f)d.dataset.fontScale=String(f)})();`
