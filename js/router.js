/* ===== Hash 路由 ===== */
(function(){
  const routes = [];
  function on(pattern, handler){
    const keys = [];
    const rx = new RegExp('^' + pattern.replace(/:[^/]+/g, m=>{ keys.push(m.slice(1)); return '([^/]+)'; }) + '$');
    routes.push({ rx, keys, handler });
  }
  function parse(){
    let h = location.hash || '#/dashboard';
    if(h.startsWith('#')) h = h.slice(1);
    const qi = h.indexOf('?');
    let path = h, query = {};
    if(qi>=0){
      path = h.slice(0, qi);
      h.slice(qi+1).split('&').forEach(kv=>{
        if(!kv) return;
        const p = kv.split('=');
        query[decodeURIComponent(p[0])] = decodeURIComponent(p[1]||'');
      });
    }
    return { path, query };
  }
  function dispatch(){
    const { path, query } = parse();
    for(const r of routes){
      const m = path.match(r.rx);
      if(m){
        const params = {};
        r.keys.forEach((k,i)=>params[k]=decodeURIComponent(m[i+1]));
        r.handler(params, query);
        window.scrollTo(0,0);
        return;
      }
    }
    location.hash = '#/dashboard';
  }
  window.Router = { on, dispatch };
})();
