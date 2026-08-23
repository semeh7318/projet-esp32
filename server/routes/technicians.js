const express = require('express'); const Technician = require('../models/Technician'); const { auth, admin } = require('../middleware/auth'); const router = express.Router();
router.get('/', auth, async (_req, res, next) => { try { res.json(await Technician.find().sort({ status: -1, name: 1 })); } catch (e) { next(e); } });
router.patch('/:id', auth, admin, async (req, res, next) => { try {
  const { name, phone, role, active, onCall } = req.body; const patch = {}; [['name', name], ['phone', phone], ['role', role], ['active', active], ['onCall', onCall]].forEach(([k, v]) => { if (v !== undefined) patch[k] = v; });
  const losesAdmin = (patch.role === 'technician' || patch.active === false);
  if (losesAdmin) {
    const target = await Technician.findById(req.params.id);
    if (target && target.role === 'admin' && target.active !== false) {
      const otherAdmins = await Technician.countDocuments({ role: 'admin', active: { $ne: false }, _id: { $ne: req.params.id } });
      if (otherAdmins === 0) return res.status(400).json({ message: 'At least one active administrator must remain' });
    }
  }
  const user = await Technician.findByIdAndUpdate(req.params.id, patch, { new: true, runValidators: true }); if (!user) return res.status(404).json({ message: 'Technician not found' }); req.app.get('io').emit('technician:updated', user); res.json(user);
} catch (e) { next(e); } });
router.patch('/:id/oncall', auth, admin, async (req, res, next) => { try { const user = await Technician.findByIdAndUpdate(req.params.id, { onCall: !!req.body.onCall }, { new: true }); if (!user) return res.status(404).json({ message: 'Technician not found' }); req.app.get('io').emit('technician:updated', user); res.json(user); } catch (e) { next(e); } });
module.exports = router;
