const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function setup(){const c=vm.createContext({window:{},document:{getElementById:()=>null},console});for(const [,f]of fs.readFileSync('index.html','utf8').matchAll(/src="\.\/(src\/[^" ]+\.js)"/g)){if(f==='src/app/menuUi.js')break;vm.runInContext(fs.readFileSync(f,'utf8'),c,{filename:f});}return {G:c.window.MC2D,c};}
for (const liquid of ['WATER', 'LAVA']) {
  test(`blocks replace ${liquid} through placement validation and writing`, () => {
    const {G}=setup(), B=G.blocks.BLOCK;
    for (const layer of [1,2,3]) {
      const s=G.state.createGameState();
      s.player.x=1000;
      G.world.setBlock(s,10,10,B[liquid],layer);
      G.layers.withLayer(s,layer,()=>assert.equal(G.interaction.canPlaceBlock(s,10,10,B.STONE,layer),true));
      assert.equal(G.layers.place(s,10,10,B.STONE,layer),true);
      assert.equal(G.world.getBlock(s,10,10,layer),B.STONE);
    }
  });
}
test('placement still rejects solid blocks and player overlap',()=>{
  const {G}=setup(), B=G.blocks.BLOCK, s=G.state.createGameState();
  G.world.setBlock(s,10,10,B.DIRT);
  assert.equal(G.interaction.canPlaceBlock(s,10,10,B.STONE),false);
  assert.equal(G.layers.place(s,10,10,B.STONE,1),false);
  G.world.setBlock(s,10,10,B.WATER);
  Object.assign(s.player,{x:10*G.constants.TILE,y:10*G.constants.TILE});
  assert.equal(G.interaction.canPlaceBlock(s,10,10,B.STONE),false);
});
