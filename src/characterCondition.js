// Continuous visual cold and fatigue model. This affects animation only: it
// never changes the player's collision, movement, inventory or health.
import {MathUtils} from "three";
const unit=v=>MathUtils.clamp(Number(v)||0,0,1);
export function createCharacterCondition(){
 let cold=0,fatigue=0;
 function update(dt,state={}){
   dt=MathUtils.clamp(Number(dt)||0,0,.1);
   const alpine=!!state.alpine||Number(state.altitude)>248;
   const weather=unit(state.weather),day=state.day==null?1:unit(state.day);
   const moves=!!state.moving,active=moves&&state.fast;
   const oxygen=state.oxygen==null?100:MathUtils.clamp(Number(state.oxygen),0,100);
   const stamina=state.stamina==null?100:MathUtils.clamp(Number(state.stamina),0,100);
   const altitudeCold=alpine?MathUtils.clamp((Number(state.altitude)||0)/650,0,1)*.17:0;
   const targetCold=unit((alpine?.52+weather*.29+altitudeCold+(1-day)*.16:weather*.11+(1-day)*.10)
    +(state.swim?.22:0)-(moves?.065:0)-(state.sheltered?.56:0));
   cold=MathUtils.damp(cold,targetCold,targetCold>cold?.34:.47,dt);
   const exertion=state.climbing?.57:state.swim?.74:active?.72:state.rowing&&moves?.43:moves?.23:0;
   const physical=Math.max(1-stamina/100,(100-oxygen)/72);
   const targetFatigue=unit(Math.max(physical,exertion*.67)+cold*.12);
   fatigue=MathUtils.damp(fatigue,targetFatigue,targetFatigue>fatigue?.30:.14,dt);
   const constrained=state.climbing||state.aim||state.swim||state.rowing||state.cinematic||state.sleep;
   const shiver=constrained?0:MathUtils.smoothstep(cold,.31,.89)*(moves?.44:1);
   return {cold,fatigue,shiver};
 }
 return {update,get cold(){return cold},get fatigue(){return fatigue}};
}
