(() => {
  const Game = window.MC2D;

  let audioContext = null;
  let unlocked = false;

  function getContext() {
    if (!audioContext) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioContext = new AudioCtx();
    }
    return audioContext;
  }

  function unlock() {
    unlocked = true;
    const ctx = getContext();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  function withContext(callback) {
    const ctx = getContext();
    if (!ctx || !unlocked) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => callback(ctx));
      return;
    }
    callback(ctx);
  }

  function createNoiseBuffer(ctx) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function playOscillator(ctx, options) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = options.type || 'sine';
    osc.frequency.setValueAtTime(options.from, now);
    if (options.to !== undefined) osc.frequency.exponentialRampToValueAtTime(options.to, now + options.duration);
    gain.gain.setValueAtTime(options.volume || 0.001, now);
    gain.gain.exponentialRampToValueAtTime((options.peak || 0.08), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + options.duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + options.duration + 0.02);
  }

  function playNoise(ctx, options) {
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = createNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = options.filterType || 'lowpass';
    filter.frequency.setValueAtTime(options.frequency || 900, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(options.volume || 0.001, now);
    gain.gain.exponentialRampToValueAtTime(options.peak || 0.05, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + options.duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + options.duration + 0.02);
  }

  function playStep() {
    withContext((ctx) => {
      playNoise(ctx, { duration: 0.08, frequency: 280, peak: 0.035, filterType: 'bandpass' });
      playOscillator(ctx, { type: 'triangle', from: 120, to: 90, duration: 0.07, peak: 0.02 });
    });
  }

  function playJump() {
    withContext((ctx) => {
      playOscillator(ctx, { type: 'square', from: 220, to: 420, duration: 0.12, peak: 0.03 });
    });
  }

  function playSwim() {
    withContext((ctx) => {
      playNoise(ctx, { duration: 0.12, frequency: 600, peak: 0.03, filterType: 'lowpass' });
      playOscillator(ctx, { type: 'sine', from: 260, to: 180, duration: 0.13, peak: 0.02 });
    });
  }

  function playHit() {
    withContext((ctx) => {
      playNoise(ctx, { duration: 0.09, frequency: 900, peak: 0.04, filterType: 'bandpass' });
      playOscillator(ctx, { type: 'square', from: 180, to: 120, duration: 0.08, peak: 0.025 });
    });
  }

  function playBurn() {
    withContext((ctx) => {
      playNoise(ctx, { duration: 0.14, frequency: 1500, peak: 0.03, filterType: 'highpass' });
      playOscillator(ctx, { type: 'sawtooth', from: 260, to: 120, duration: 0.16, peak: 0.025 });
    });
  }

  function playDig() {
    withContext((ctx) => {
      playNoise(ctx, { duration: 0.08, frequency: 700, peak: 0.05, filterType: 'lowpass' });
      playOscillator(ctx, { type: 'triangle', from: 110, to: 80, duration: 0.07, peak: 0.015 });
    });
  }

  let horrorBeat = 0, horrorDelay = 0, horrorPlaying = false;
  const horrorVoices = new Set();
  // A quiet original minor-key music-box phrase; no external audio download.
  const horrorMelody = [64, 67, 66, 63, 64, null, 59, null, 64, 71, 70, 67, 66, null, 63, null];
  function stopHorrorMusic() {
    for (const voice of horrorVoices) {
      try { voice.osc.stop(); } catch (_) { /* already ended */ }
      voice.osc.disconnect(); voice.gain.disconnect();
    }
    horrorVoices.clear(); horrorPlaying = false; horrorDelay = 0; horrorBeat = 0;
  }
  function updateHorrorMusic(active, dt) {
    if (!active) { if (horrorPlaying) stopHorrorMusic(); return; }
    if (!unlocked) return;
    const ctx = getContext();
    if (!ctx || ctx.state !== 'running') return;
    horrorPlaying = true; horrorDelay -= dt;
    if (horrorDelay > 0) return;
    horrorDelay = .48;
    function note(midi, duration, volume, type) {
      const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
      const voice = { osc, gain }; horrorVoices.add(voice);
      osc.type = type; osc.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), now);
      gain.gain.setValueAtTime(.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + .025);
      gain.gain.exponentialRampToValueAtTime(.001, now + duration);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.onended = () => { horrorVoices.delete(voice); osc.disconnect(); gain.disconnect(); };
      osc.start(now); osc.stop(now + duration + .02);
    }
    const pitch = horrorMelody[horrorBeat % horrorMelody.length];
    if (pitch != null) note(pitch + 12, 1.3, .014, 'sine');
    if (horrorBeat % 8 === 0) note(horrorBeat % 16 === 0 ? 40 : 39, 3.5, .012, 'triangle');
    horrorBeat++;
  }

  let ambienceEnabled=false, rainVoice=null, mobVoiceDelays={};
  const ambienceVoices=new Set();
  function stopHorrorAmbience() {
    ambienceEnabled=false;
    for(const voice of ambienceVoices) {
      try {voice.node.stop();} catch (_) { /* already ended */ }
      voice.node.disconnect();voice.gain.disconnect();voice.filter?.disconnect();
    }
    ambienceVoices.clear();rainVoice=null;mobVoiceDelays={};
  }
  function ambienceContext() {
    if(!ambienceEnabled||!unlocked)return null;
    const ctx=getContext();return ctx?.state==='running'?ctx:null;
  }
  function ambientVoice(ctx,{noise=false,hold=0,from=100,to=from,duration=.5,volume=.04,type='sine',filter=800,delay=0,loop=false}) {
    const node=noise?ctx.createBufferSource():ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime+delay;
    const voice={node,gain,filter:null};ambienceVoices.add(voice);
    if(noise) {
      const length=Math.ceil(ctx.sampleRate*(loop?2:duration));
      node.buffer=ctx.createBuffer(1,length,ctx.sampleRate);
      const samples=node.buffer.getChannelData(0);
      for(let i=0;i<length;i++) samples[i]=Math.random()*2-1;
      node.loop=loop;voice.filter=ctx.createBiquadFilter();voice.filter.type='lowpass';
      voice.filter.frequency.setValueAtTime(filter,now);node.connect(voice.filter);voice.filter.connect(gain);
    } else {
      node.type=type;node.frequency.setValueAtTime(from,now);node.frequency.exponentialRampToValueAtTime(to,now+duration);node.connect(gain);
    }
    gain.connect(ctx.destination);gain.gain.setValueAtTime(.001,now);
    gain.gain.exponentialRampToValueAtTime(volume,now+.025);
    if(!loop) {
      if(hold>0)gain.gain.setValueAtTime(volume,now+Math.min(hold,duration*.8));
      gain.gain.exponentialRampToValueAtTime(.001,now+duration);
    }
    node.onended=()=>{ambienceVoices.delete(voice);node.disconnect();gain.disconnect();voice.filter?.disconnect();};
    node.start(now);if(!loop)node.stop(now+duration+.02);
    return voice;
  }
  function playHorrorThunder(level=1) {
    const ctx=ambienceContext();if(!ctx)return false;
    ambientVoice(ctx,{noise:true,duration:3.2,filter:320,volume:.16*level});
    ambientVoice(ctx,{from:58,to:24,duration:2.4,type:'triangle',volume:.045*level});return true;
  }
  const recordedMobBuffers = new Map();
  function playRecordedMob(ctx, kind, level) {
    const recording = Game.horrorSounds?.[kind];
    if (!recording) return false;
    let buffer = recordedMobBuffers.get(kind);
    if (!buffer) {
      const bytes = atob(recording.pcm);
      buffer = ctx.createBuffer(1, bytes.length / 2, recording.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) {
        const value = bytes.charCodeAt(i * 2) | bytes.charCodeAt(i * 2 + 1) << 8;
        samples[i] = (value >= 32768 ? value - 65536 : value) / 32768;
      }
      recordedMobBuffers.set(kind, buffer);
    }
    const node = ctx.createBufferSource(), gain = ctx.createGain();
    const voice = {node, gain, filter: null};
    node.buffer = buffer;
    gain.gain.setValueAtTime(({witch:.22, zombie:.3, skeleton:.2, spider:.18}[kind]) * Math.max(0, Math.min(1, level)), ctx.currentTime);
    node.connect(gain); gain.connect(ctx.destination);
    ambienceVoices.add(voice);
    node.onended = () => { ambienceVoices.delete(voice); node.disconnect(); gain.disconnect(); };
    node.start(ctx.currentTime);
    return true;
  }
  function playHorrorMob(kind,level=1) {
    const ctx=ambienceContext();if(!ctx)return false;
    if(kind==='bat') {
      ambientVoice(ctx,{from:1900,to:2700,duration:.14,hold:.04,volume:.045*level});
      return true;
    }
    return playRecordedMob(ctx, kind, level);
  }
  function playHorrorDig() {
    const ctx=ambienceContext();if(!ctx)return;
    ambientVoice(ctx,{noise:true,filter:620,duration:.16,volume:.05});
  }
  function updateHorrorAmbience(active,state,dt) {
    if(!active){if(ambienceEnabled||rainVoice)stopHorrorAmbience();return;}
    ambienceEnabled=true;const ctx=ambienceContext();if(!ctx)return;
    if(!rainVoice)rainVoice=ambientVoice(ctx,{noise:true,loop:true,filter:2200,volume:.016});
    if(!state)return;
    const T=Game.constants.TILE,p=state.player,location=Game.world.getLocationInfo(state,Math.floor(p.x/T),Math.floor(p.y/T));
    rainVoice.gain.gain.setValueAtTime(location.inCave?.005:.016,ctx.currentTime);
    const groups=[['zombie',state.zombies],['spider',state.spiders],...['skeleton','witch','bat'].map(kind=>[kind,(state.horrorMobs||[]).filter(m=>m.kind===kind)])];
    let voicesThisFrame=0;
    for(const [index,[kind,mobs]] of groups.entries()) {
      mobVoiceDelays[kind]=(mobVoiceDelays[kind]??(.2+index*.32))-dt;
      if(mobVoiceDelays[kind]>0||voicesThisFrame>=2)continue;
      const distance=Math.min(Infinity,...(mobs||[]).filter(m=>m.hp>0&&(m.layer||1)===(p.layer||1)).map(m=>Math.hypot(m.x-p.x,m.y-p.y)));
      if(distance>T*22)continue;
      playHorrorMob(kind,Math.max(.18,1-distance/(T*30)));
      mobVoiceDelays[kind]=2.8+Math.random()*2;voicesThisFrame++;
    }
  }

  function realmSound(kind) {
    withContext(ctx=>{
      if(kind==='chains'||kind==='crown'||kind==='heal'){
        const notes=kind==='chains'?[89,940,1470]:kind==='heal'?[330,494,660]:[262,392,523];
        for(const from of notes)playOscillator(ctx,{from,to:from*1.01,duration:1.55,peak:.028});
      }else if(kind==='end'||kind==='underground'){
        playOscillator(ctx,{from:kind==='end'?164:98,to:71,type:'triangle',duration:1.3,peak:.014});
      }
      playNoise(ctx,{frequency:{air:1270,water:380,fire:134,chains:2300}[kind]||490,
        duration:1.2,peak:kind==='chains'?.06:.011,filterType:'bandpass'});
    });
  }

  Game.audio = {
    echoNote(index) {
      withContext(ctx=>playOscillator(ctx,{from:[293.66,369.99,440][index],duration:1.45,peak:.054}));
    },
    realmSound,
    updateHorrorAmbience,
    stopHorrorAmbience,
    playHorrorThunder,
    playHorrorMob,
    playHorrorDig,
    updateHorrorMusic,
    stopHorrorMusic,
    unlock,
    playStep,
    playJump,
    playSwim,
    playHit,
    playBurn,
    playDig,
  };
})();
