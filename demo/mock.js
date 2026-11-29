/* Demo-laag: onderschept API-calls + voegt demo-gedrag toe (geen backend). */
(function(){
  var COVER="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#222"/><stop offset="1" stop-color="#555"/></linearGradient></defs><rect width="300" height="300" fill="url(#g)"/><circle cx="150" cy="150" r="60" fill="none" stroke="#1ed760" stroke-width="10"/><circle cx="150" cy="150" r="10" fill="#1ed760"/></svg>');
  var NP={name:"Blinding Lights",artist:"The Weeknd",album:"After Hours",cover:COVER,uri:"spotify:track:demo",state:"playing",position_ms:64000,duration_ms:200000,is_explicit:false,played_by:""};
  var PRHIST=[{title:"Midnight Sun",artist:"Demo Artist",cover:"static/demo-cover-1.svg",played_at:Date.now()/1000-200},{title:"Golden Hour",artist:"Sample Band",cover:"static/demo-cover-2.svg",played_at:Date.now()/1000-500},{title:"Night Drive",artist:"Demo Crew",cover:"static/demo-cover-3.svg",played_at:Date.now()/1000-900}];
  var QUEUE=[{uri:"a",name:"Levitating",artist:"Dua Lipa",cover:COVER,added_by:"Demo"},{uri:"b",name:"As It Was",artist:"Harry Styles",cover:COVER,added_by:"Demo"}];
  function J(o){ return Promise.resolve({ok:true,status:200,headers:{get:function(){return "application/json";}},json:function(){return Promise.resolve(o);},text:function(){return Promise.resolve(JSON.stringify(o));}}); }
  function vizBands(){ var b=[],t=Date.now()/380; for(var i=0;i<28;i++){ var s=Math.sin(Math.PI*i/28),n=0.5+0.5*Math.sin(t*1.7+i*0.6)+0.3*Math.sin(t*1.1+i*1.9); b.push(Math.max(0.03,Math.min(1,s*(0.35+0.5*n)))); } return b; }
  var EQ={freqs:[31,63,125,250,500,1000,2000,4000,8000,16000],bands:[50,50,50,50,50,50,50,50,50,50],flat:50};

  function playPresetAudio(n){ try{ var a=new Audio(n+".mp3"); a.play().catch(function(){}); }catch(e){} }
  function bodyText(opts){ try{ var b=opts&&opts.body; if(!b) return ""; var o=JSON.parse(b); return o.text||o.tekst||""; }catch(e){ return ""; } }

  // \u2500\u2500 Echte Edge-TTS (Microsoft neural voices) via WebSocket; valt terug op de browserstem \u2500\u2500
  function playAudio(src){ return new Promise(function(res){ try{ var a=new Audio(src); a.onended=res; a.onerror=res; a.play().catch(res); }catch(e){ res(); } }); }
  function browserSpeakP(text){ return new Promise(function(res){ try{ if(!window.speechSynthesis||!text){res();return;} window.speechSynthesis.cancel(); var u=new SpeechSynthesisUtterance(text); u.lang="nl-NL"; var v=(window.speechSynthesis.getVoices()||[]).filter(function(x){return /nl/i.test(x.lang);})[0]; if(v) u.voice=v; u.onend=res; u.onerror=res; window.speechSynthesis.speak(u); }catch(e){ res(); } }); }
  async function msGec(){ var ticks=Math.floor((Date.now()/1000+11644473600)/300)*300*10000000; var buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(ticks+"6A5AA1D4EAFF4E9FB37E23D68491D6F4")); return Array.from(new Uint8Array(buf)).map(function(b){return b.toString(16).padStart(2,"0");}).join("").toUpperCase(); }
  async function edgeTTS(text,voice){
    var token=await msGec();
    var url="wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=6A5AA1D4EAFF4E9FB37E23D68491D6F4&Sec-MS-GEC="+token+"&Sec-MS-GEC-Version=1-130.0.2849.68";
    var ws=new WebSocket(url); ws.binaryType="arraybuffer"; var chunks=[]; var id=(crypto.randomUUID?crypto.randomUUID():("x"+Date.now())).replace(/-/g,"");
    return await new Promise(function(res,rej){
      var done=false, to=setTimeout(function(){ if(!done){done=true;try{ws.close();}catch(e){}rej("timeout");} },9000);
      ws.onopen=function(){
        ws.send("Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n"+JSON.stringify({context:{synthesis:{audio:{metadataoptions:{sentenceBoundaryEnabled:"false",wordBoundaryEnabled:"false"},outputFormat:"audio-24khz-48kbitrate-mono-mp3"}}}}));
        var ssml="<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='nl-NL'><voice name='"+(voice||"en-US-EmmaMultilingualNeural")+"'>"+String(text).replace(/&/g,"&amp;").replace(/</g,"&lt;")+"</voice></speak>";
        ws.send("X-RequestId:"+id+"\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n"+ssml);
      };
      ws.onmessage=function(ev){
        if(typeof ev.data==="string"){ if(ev.data.indexOf("Path:turn.end")>=0){ done=true; clearTimeout(to); try{ws.close();}catch(e){} res(URL.createObjectURL(new Blob(chunks,{type:"audio/mpeg"}))); } }
        else { var dv=new DataView(ev.data); var h=dv.getUint16(0); chunks.push(new Uint8Array(ev.data.slice(2+h))); }
      };
      ws.onerror=function(){ if(!done){done=true;clearTimeout(to);rej("wserror");} };
    });
  }
  function speakOnce(text,voice){ return edgeTTS(text,voice).then(function(u){ return playAudio(u); }).catch(function(){ return browserSpeakP(text); }); }
  function speakChain(text,voice,pre,post){ if(!text) return; var s=Promise.resolve(); if(pre) s=s.then(function(){ return playAudio("intro.mp3"); }); s=s.then(function(){ return speakOnce(text,voice); }); if(post) s=s.then(function(){ return playAudio("outro.mp3"); }); }

  // \u2500\u2500 Preset-keuzes (v7.17): Emma spreekt de gekozen zin, melding toont genereren \u2192 omroepen \u2500\u2500
  var DEMO_TTS={state:"idle",text:"",dur:0,t0:0};
  function durOf(src){ return new Promise(function(res){ try{ var a=new Audio(src); a.onloadedmetadata=function(){ res(isFinite(a.duration)?a.duration:0); }; a.onerror=function(){ res(0); }; }catch(e){ res(0); } }); }
  var _ttsIx=null;
  function ttsIndex(){ if(!_ttsIx) _ttsIx=_fetch("tts/index.json",{cache:"no-store"}).then(function(r){ return r.json(); }).catch(function(){ return {}; }); return _ttsIx; }
  function variantSay(n, body){
    var o={}; try{ o=JSON.parse(body||"{}"); }catch(e){}
    var V=(typeof PRESET_VARIANTS!=="undefined"?PRESET_VARIANTS:{})[String(n)]||[], opt=V[o.idx]||{}, nm=o.names||[];
    var text=(opt.text||"").replace("{naam2}",nm[1]||"").replace("{naam}",nm[0]||"");
    if(opt.preset){ playPresetAudio(opt.preset); return {ok:true,kind:"preset"}; }
    DEMO_TTS={state:"generating",text:text,dur:0,t0:Date.now()};
    // Vooraf opgenomen Emma-zinnen (tts/index.json); onbekende namen \u2192 browserstem
    ttsIndex().then(function(ix){ if(!ix[text]) throw "geen opname"; return new Promise(function(r){ setTimeout(function(){ r(ix[text]); }, 700); }); }).then(function(u){
      return Promise.all([durOf("intro.mp3"),durOf(u),durOf("outro.mp3")]).then(function(d){
        DEMO_TTS={state:"playing",text:text,dur:d[0]+d[1]+d[2],t0:Date.now()};
        return playAudio("intro.mp3").then(function(){ return playAudio(u); }).then(function(){ return playAudio("outro.mp3"); });
      });
    }).catch(function(){
      DEMO_TTS={state:"playing",text:text,dur:4,t0:Date.now()};
      return browserSpeakP(text);
    }).then(function(){ DEMO_TTS={state:"idle",text:"",dur:0,t0:Date.now()}; });
    return {ok:true,kind:"tts",text:text};
  }

  var _fetch=window.fetch;
  window.fetch=function(url,opts){
    url=''+url; var post=opts&&opts.method&&opts.method.toUpperCase()!=='GET';
    try{
      var mv=url.match(/\/api\/preset\/(\d+)\/variant/); if(mv){ return J(variantSay(mv[1], opts&&opts.body)); }
      if(/\/api\/status(\?|$)/.test(url)){ var st={}; for(var k in DEMO_STATE) st[k]=DEMO_STATE[k]; st.playing=DEMO_TTS.state==="playing"; st.tts={state:DEMO_TTS.state,text:DEMO_TTS.text,dur:DEMO_TTS.dur,elapsed:(Date.now()-DEMO_TTS.t0)/1000}; return J(st); }
      if(url.indexOf('/api/stop')>=0){ DEMO_TTS={state:"idle",text:"",dur:0,t0:Date.now()}; try{ document.querySelectorAll('audio').forEach(function(a){a.pause();}); }catch(e){} return J({ok:true}); }
      var mp=url.match(/\/api\/play_preset\/(\d+)/); if(mp){ playPresetAudio(mp[1]); return J({ok:true}); }
      if(url.indexOf('/api/tts/say')>=0||url.indexOf('/api/tts/preview')>=0){ var o={}; try{o=JSON.parse(opts.body||"{}");}catch(e){} var pe=document.getElementById('ttsPreroll'), po=document.getElementById('ttsOutro'); var pre=pe?pe.checked:true, post=po?po.checked:false; speakChain(o.text||o.tekst||"", o.voice, pre, post); return J({ok:true,token:"demo"}); }
      if(url.indexOf('/api/tts/status/')>=0) return J({status:"done",token:"demo",ready:true});
      if(url.indexOf('/api/viz/rca')>=0) return J({bands:vizBands(),live:true});
      if(url.indexOf('/api/pi/status')>=0) return J({enabled:true,volume:38,host:"demo",control:true,explicit:false,explicit_name:"",commercial_next:false,jam_url:"",nowplaying:NP,history:[]});
      if(url.indexOf('/api/plusradio/commercials')>=0) return J({available:[],buttons:[]});
      if(url.indexOf('/api/plusradio')>=0 && url.indexOf('channel')<0) return J({nowplaying:{title:"Midnight Sun",artist:"Demo Artist",album:"Demo",cover:COVER},title:"Midnight Sun",artist:"Demo Artist",cover:COVER,plusradio_cover:"static/demo-cover-1.svg",plusradio_artist:"Demo Artist",plusradio_full_title:"Midnight Sun",plusradio_album:"Demo",history:PRHIST,channel:1,playing:true});
      if(url.indexOf('/api/eq/')>=0){ if(post) return J({ok:true,bands:EQ.bands}); return J(EQ); }
      if(url.indexOf('/api/spotify/queue')>=0){ if(post) return J({ok:true}); return J({items:QUEUE}); }
      if(url.indexOf('/api/spotify/search')>=0) return J({tracks:[{uri:"x",name:"Flowers",artist:"Miley Cyrus",album:"Endless Summer",cover:COVER},{uri:"y",name:"Anti-Hero",artist:"Taylor Swift",album:"Midnights",cover:COVER}]});
      if(url.indexOf('/api/system/version')>=0) return J({current:"v7.18.0",latest:"v7.18.0",update_available:false,is_git:true});
      if(url.indexOf('/api/audio/devices')>=0) return J({playback:[{card:0,id:"USB",name:"Speakers (USB Audio)",device:0,hw:"plughw:0,0"},{card:1,id:"HDMI",name:"HDMI Output",device:0,hw:"plughw:1,0"}],capture:[{card:0,id:"USB",name:"Line-in (USB Audio)",device:0,hw:"plughw:0,0"}],have_np:true});
      if(url.indexOf('/api/audio/test-in')>=0) return J({ok:true,rms:0.03,db:-24.5,signal:true});
      if(url.indexOf('/api/audio/test-out')>=0) return J({ok:true});
    }catch(e){}
    return J({ok:true});
  };
  var DEMO_STATE={volume:45,muted:false,bg_before:45,rca_running:true,playing:false,plusradio_title:"Midnight Sun",plusradio_channel:1};
  window.EventSource=function(){ var self=this; self.onmessage=null; self.onerror=null; self.addEventListener=function(){}; self.close=function(){ if(self._t) clearInterval(self._t); };
    setTimeout(function(){ function emit(){ if(self.onmessage){ try{ self.onmessage({data:JSON.stringify(DEMO_STATE)}); }catch(e){} } } emit(); self._t=setInterval(emit,2000); }, 300);
    return self; };

  function toast(txt){ var t=document.createElement('div'); t.textContent=txt; t.style.cssText='position:fixed;left:50%;top:20px;transform:translateX(-50%);z-index:99999;background:#115013;color:#fff;font:600 14px sans-serif;padding:10px 18px;border-radius:10px;box-shadow:0 4px 16px rgba(0,0,0,.3)'; document.body.appendChild(t); setTimeout(function(){t.remove();},1800); }

  function applyBrand(name){ var B=window.__BRANDS&&window.__BRANDS[name]; if(!B) return;
    var s=document.getElementById('brandvars'); if(s) s.textContent=B.css;
    [].forEach.call(document.querySelectorAll('.topbar-logo img,.plus-login-header img'),function(im){ im.src=B.logo; });
  }

  window.addEventListener('DOMContentLoaded',function(){
    // Login: demo-gegevens invullen + Inloggen \u2192 app
    var u=document.getElementById('username'), p=document.getElementById('password');
    if(u&&p){ u.value='demo'; p.value='demo1234';
      var lf=u.form||document.querySelector('form');
      if(lf) lf.addEventListener('submit',function(e){ e.preventDefault(); location.href='volume.html'; });
      var hint=document.createElement('div'); hint.textContent='Demo \u2014 klik op Inloggen'; hint.style.cssText='text-align:center;margin-top:10px;color:#4b7a12;font:600 13px sans-serif'; (lf||document.body).appendChild(hint);
    }
    // Huisstijl live wisselen (overschrijft de app-brandPick die alleen een label zette)
    window.brandPick=function(name){ applyBrand(name); };
    // Presets: beheer-knoppen verbergen voor een schone demo-weergave
    ['#editToggleBtn','.btn-stop','.new-preset-card','.tile-edit-btn'].forEach(function(sel){ [].forEach.call(document.querySelectorAll(sel),function(el){ el.style.display='none'; }); });
    // Overige formulieren (preset/gebruiker bewerken, instellingen): demo-feedback i.p.v. echt opslaan
    document.addEventListener('submit',function(e){ var f=e.target; if(f&&f.querySelector&&f.querySelector('#username')) return; e.preventDefault(); toast('Opgeslagen (demo \u2014 niet echt bewaard)'); if(/bewerken|edit/i.test(location.pathname+f.action)) setTimeout(function(){ history.length>1?history.back():(location.href='volume.html'); },1000); }, true);
    // Demo-badge
    var d=document.createElement('div'); d.textContent='DEMO \u2014 voorbeelddata'; d.style.cssText='position:fixed;left:12px;bottom:12px;z-index:99999;background:#111;color:#fff;font:700 12px/1 sans-serif;padding:8px 12px;border-radius:999px;opacity:.85;box-shadow:0 2px 10px rgba(0,0,0,.3)'; document.body.appendChild(d);
    if(window.speechSynthesis) window.speechSynthesis.getVoices();
  });
})();
