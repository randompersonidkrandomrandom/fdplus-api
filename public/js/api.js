const API={
  async request(url,options={}) {
    const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),10000);
    try {
      const res=await fetch(url,{...options,signal:controller.signal,headers:{"Content-Type":"application/json",...(options.headers||{})}});
      const data=await res.json().catch(()=>({ok:false,error:"error_generic"}));
      if(!res.ok||data.ok===false) throw new Error(data.error||"error_generic");
      return data;
    } catch(e) { throw new Error(e.name==="AbortError"?"error_offline":e.message||"error_offline"); }
    finally { clearTimeout(timer); }
  },
  get(url){return this.request(url)},
  post(url,body){return this.request(url,{method:"POST",body:JSON.stringify(body)})}
};
window.API=API;
