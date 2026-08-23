const express=require('express');const crypto=require('crypto');const Event=require('../models/EmergencyEvent');const{auth,admin}=require('../middleware/auth');const settings=require('../services/settings');const router=express.Router();
router.use(auth,admin);

router.get('/stats',async(_req,res,next)=>{try{
  const[totalEvents,activeEvents,ackAgg,resolveAgg,perLocation,perDevice,perWeek]=await Promise.all([
    Event.countDocuments(),
    Event.countDocuments({status:'active'}),
    Event.aggregate([{$match:{'acknowledgedBy.0':{$exists:true}}},{$project:{diff:{$subtract:[{$arrayElemAt:['$acknowledgedBy.acknowledgedAt',0]},'$createdAt']}}},{$group:{_id:null,avgMs:{$avg:'$diff'},count:{$sum:1}}}]),
    Event.aggregate([{$match:{status:'resolved',resolvedAt:{$ne:null}}},{$project:{diff:{$subtract:['$resolvedAt','$createdAt']}}},{$group:{_id:null,avgMs:{$avg:'$diff'},count:{$sum:1}}}]),
    Event.aggregate([{$group:{_id:'$location',count:{$sum:1}}},{$sort:{count:-1}}]),
    Event.aggregate([{$match:{deviceId:{$exists:true,$nin:[null,'']}}},{$group:{_id:'$deviceId',count:{$sum:1}}},{$sort:{count:-1}}]),
    Event.aggregate([{$group:{_id:{year:{$isoWeekYear:'$createdAt'},week:{$isoWeek:'$createdAt'}},count:{$sum:1}}},{$sort:{'_id.year':1,'_id.week':1}},{$limit:26}])
  ]);
  res.json({
    totalEvents,activeEvents,resolvedEvents:totalEvents-activeEvents,
    avgTimeToAcknowledgeMs:ackAgg[0]?.avgMs??null,ackSampleSize:ackAgg[0]?.count??0,
    avgTimeToResolveMs:resolveAgg[0]?.avgMs??null,resolveSampleSize:resolveAgg[0]?.count??0,
    perLocation:perLocation.map(l=>({location:l._id,count:l.count})),
    perDevice:perDevice.map(d=>({deviceId:d._id,count:d.count})),
    perWeek:perWeek.map(w=>({year:w._id.year,week:w._id.week,count:w.count}))
  });
}catch(e){next(e);}});

router.get('/settings',async(_req,res,next)=>{try{res.json(settings.get());}catch(e){next(e);}});
router.patch('/settings',async(req,res,next)=>{try{
  const patch={};
  if(req.body.rotateEsp32Key)patch.esp32ApiKey=crypto.randomBytes(32).toString('hex');
  else if(typeof req.body.esp32ApiKey==='string'&&req.body.esp32ApiKey.trim())patch.esp32ApiKey=req.body.esp32ApiKey.trim();
  if(typeof req.body.twilioFromNumber==='string')patch.twilioFromNumber=req.body.twilioFromNumber.trim();
  if(typeof req.body.smsFallbackRequired==='boolean')patch.smsFallbackRequired=req.body.smsFallbackRequired;
  res.json(await settings.update(patch));
}catch(e){next(e);}});

module.exports=router;
