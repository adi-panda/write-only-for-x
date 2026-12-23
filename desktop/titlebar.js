// Runs after panel.js and tabs.js and shares their scope, including the closed shadow root.
const titlebar = document.createElement("style");
titlebar.textContent = `
aside{app-region:drag;background:none}
@media (max-width:1059px){aside{background:#1a1a1ad9;backdrop-filter:blur(30px) saturate(130%)}}
@media (prefers-reduced-transparency:reduce){aside{background:#1a1a1a!important;backdrop-filter:none!important}}
aside :is(button,a,input,section,#resize),#open,dialog,[popover]{app-region:no-drag}
#collapse,#open.glass{position:fixed;top:6px;left:var(--wo-toggle-left,84px);padding:10px}
#open.glass{width:auto;height:auto}
#strip{left:calc(var(--wo-toggle-left,84px) + 46px);app-region:drag;background:none;box-shadow:none;clip-path:none}
#strip :is(.tab,.add){app-region:no-drag}
/* Conversations scroll under the tabs and the gap below, so frost both there. */
:host([data-reading]) #strip::before{content:"";position:fixed;z-index:-1;inset:0 0 auto;height:48px;background:#1a1a1ae6;backdrop-filter:blur(30px)}
@media(min-width:1060px){
:host([data-reading]) #strip::after{content:"";position:fixed;z-index:-1;inset:auto 0 0;height:8px;background:#1a1a1ae6;backdrop-filter:blur(30px);pointer-events:none}
:host([data-reading]) aside:not([inert])~#strip::before,:host([data-reading]) aside:not([inert])~#strip::after{left:var(--wo-width,270px)}}
`;
panel.append(titlebar);
