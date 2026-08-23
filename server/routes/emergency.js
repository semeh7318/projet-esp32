const express=require('express');const Event=require('../models/EmergencyEvent');const{auth,admin}=require('../middleware/auth');const{dispatchEmergencySms}=require('../services/smsDispatch');const settings=require('../services/settings');const router=express.Router();
function deviceOrUser(req,res,next){if(settings.get().esp32ApiKey&&req.get('x-device-key')===settings.get().esp32ApiKey){req.device=true;return next();}auth(req,res,next);}
// Documents loaded with `.select('+smsLog.ackToken')`, or mutated in memory after a save(), keep
// the token attached even though the schema marks it select:false — that exclusion only applies to
// fresh queries. Never serialize an event to a client without stripping it explicitly here.
const publicSmsLog=log=>(log||[]).map(({technician,phone,status,sentAt,error})=>({technician,phone,status,sentAt,error}));
const publicEvent=doc=>{const o=doc.toObject?doc.toObject():doc;return{...o,smsLog:publicSmsLog(o.smsLog)};};
router.post('/trigger',deviceOrUser,async(req,res,next)=>{try{
  const event=await Event.create({triggeredBy:req.device?null:req.user.id,triggeredByName:req.device?(req.body.deviceId||'ESP32 device'):req.user.name,source:req.device?'esp32':'web',deviceId:req.body.deviceId,location:req.body.location||'Unknown location',message:req.body.message});
  req.app.get('io').emit('emergency:new',event);
  const required=settings.get().smsFallbackRequired;
  const notifySmsLog=()=>req.app.get('io').emit('emergency:sms-log',{eventId:event._id,smsLog:publicSmsLog(event.smsLog)});
  if(required){
    try{await dispatchEmergencySms(event);notifySmsLog();res.status(201).json({...publicEvent(event),smsDeliveryFailed:event.smsLog.length>0&&event.smsLog.every(s=>s.status==='failed')});}
    catch(smsErr){console.error('SMS dispatch (required):',smsErr.message);res.status(201).json({...publicEvent(event),smsDeliveryFailed:true});}
  }else{
    res.status(201).json(event);
    dispatchEmergencySms(event).then(notifySmsLog).catch(e=>console.error('SMS dispatch:',e.message));
  }
}catch(e){next(e);}});
router.post('/acknowledge',auth,async(req,res,next)=>{try{const event=await Event.findOneAndUpdate({_id:req.body.eventId,'acknowledgedBy.technician':{$ne:req.user.id}},{$push:{acknowledgedBy:{technician:req.user.id,name:req.user.name}}},{new:true});if(!event)return res.status(404).json({message:'Event not found or already acknowledged'});req.app.get('io').emit('emergency:acknowledged',event);res.json(event);}catch(e){next(e);}});
router.get('/:id/ack/:token',async(req,res,next)=>{try{
  const event=await Event.findById(req.params.id).select('+smsLog.ackToken');
  if(!event)return res.status(404).json({message:'Emergency not found'});
  const entry=event.smsLog.find(s=>s.ackToken===req.params.token);
  if(!entry)return res.status(401).json({message:'Invalid or expired acknowledge link'});
  if(!event.acknowledgedBy.some(a=>String(a.technician)===String(entry.technician))){
    const Technician=require('../models/Technician');const tech=await Technician.findById(entry.technician);
    event.acknowledgedBy.push({technician:entry.technician,name:tech?tech.name:'Technician'});
    await event.save();
    req.app.get('io').emit('emergency:acknowledged',publicEvent(event));
  }
  res.json({message:'Acknowledged',event:{_id:event._id,location:event.location,status:event.status,triggeredByName:event.triggeredByName,createdAt:event.createdAt}});
}catch(e){next(e);}});
router.get('/:id/sms-log',auth,admin,async(req,res,next)=>{try{const event=await Event.findById(req.params.id).populate('smsLog.technician','name email').select('smsLog location triggeredByName createdAt');if(!event)return res.status(404).json({message:'Event not found'});res.json(publicSmsLog(event.smsLog));}catch(e){next(e);}});
router.post('/:id/resolve',auth,async(req,res,next)=>{try{const event=await Event.findByIdAndUpdate(req.params.id,{status:'resolved',resolvedAt:new Date()},{new:true});if(!event)return res.status(404).json({message:'Event not found'});req.app.get('io').emit('emergency:resolved',event);res.json(event);}catch(e){next(e);}});
router.get('/history',auth,async(req,res,next)=>{try{
  const q={};
  if(req.query.status)q.status=req.query.status;
  if(req.query.source)q.source=req.query.source;
  if(req.query.technician)q.triggeredBy=req.query.technician;
  if(req.query.from||req.query.to)q.createdAt={...(req.query.from?{$gte:new Date(req.query.from)}:{}),...(req.query.to?{$lte:new Date(req.query.to)}:{})};
  const limit=Math.min(parseInt(req.query.limit,10)||200,1000);
  res.json(await Event.find(q).sort({createdAt:-1}).limit(limit));
}catch(e){next(e);}});
module.exports=router;
