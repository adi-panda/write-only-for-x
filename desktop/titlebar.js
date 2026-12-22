// Runs after panel.js and shares its scope, including the closed shadow root.
const titlebar = document.createElement("style");
titlebar.textContent = `
aside{padding-top:50px;app-region:drag;background:none}
@media (max-width:1059px){aside{background:#1a1a1ad9;backdrop-filter:blur(30px) saturate(130%)}}
@media (prefers-reduced-transparency:reduce){aside{background:#1a1a1a!important;backdrop-filter:none!important}}
aside :is(button,a,input,label,section,#resize,#options),#open,dialog{app-region:no-drag}
#collapse,#open{position:fixed;top:6px;left:var(--wo-toggle-left,84px);padding:10px}
#open{background:none;border-color:transparent;box-shadow:none;backdrop-filter:none;border-radius:9px;color:#bbb}
#open:hover{background:#ffffff13}
#options{inset:96px auto auto 10px}
`;
panel.append(titlebar);
