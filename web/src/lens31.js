// Web 31. A different simulation can occupy the same display. Some features
// retain block references returned by addBlock() at initialization. Move the
// bindings themselves, never copy branch readouts onto a suspended vehicle.
const suspended=new WeakMap();

export function swapFlight31(features,ctx,oldCore,newCore){
 if(!oldCore||!newCore||oldCore===newCore)return;
 const prior=suspended.get(ctx);
 if(prior){
  if(prior.parent!==newCore||prior.branch!==oldCore)throw Error('world');
  suspended.delete(ctx);
  for(const undo of prior.changes.reverse())undo();
  return
 }
 const blocks=new Map();
 for(const {key} of oldCore.blocks){
  if(!oldCore[key]||!newCore[key])throw Error('world');
  blocks.set(oldCore[key],newCore[key]);
 }
 const changes=[];
 try{
  for(const feature of new Set([...features,ctx])){
   // Data properties only. Do not invoke lazy accessors, walk graphics
   // resources or move owners of nonflight journals into the scratch core.
   for(const [key,d] of Object.entries(Object.getOwnPropertyDescriptors(feature))){
    if(!d.writable||!blocks.has(d.value))continue;
    feature[key]=blocks.get(d.value);
    changes.push(()=>{feature[key]=d.value});
   }
   if(feature.borrowView31){
    const restore=feature.borrowView31(ctx,newCore);
    if(restore)changes.push(restore)
   }
  }
  suspended.set(ctx,{parent:oldCore,branch:newCore,changes})
 }catch(e){
  for(const undo of changes.reverse())undo();
  throw e
 }
}
