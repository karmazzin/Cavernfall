// The game modules register themselves on window. Generation needs no DOM.
self.window = self;
self.document = { getElementById: () => null };
self.onmessage = ({data: {scripts, meta, dimension}}) => {
  try {
    importScripts(...scripts);
    const G = self.MC2D;
    G.generation.onPhase = phase => postMessage({phase});
    let result;
    if (dimension === 'overworld') {
      result = G.state.createGameState(meta);
      G.random.withSeed(meta.seed, () => G.generation.generateWorld(result));
    } else {
      const name = dimension[0].toUpperCase() + dimension.slice(1);
      result = G.generation['generate' + name + 'DimensionBundle'](meta, meta.seed);
    }
    postMessage({result});
  } catch (error) {
    postMessage({error: String(error.stack || error)});
  }
};
