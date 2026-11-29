const express = require('express');
const Notification = require('../models/Notification');
const asyncHandler = require('../utils/asyncHandler');
const { createError } = require('../utils/http');

const router = express.Router();

// GET /api/notifications: the latest 30 for the logged-in user, plus the unread count
router.get('/', asyncHandler(async (req, res) => {
  const [items, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);
  res.json({ items, unread });
}));

router.put('/read-all', asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ unread: 0 });
}));

router.put('/:id/read', asyncHandler(async (req, res) => {
  const note = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { read: true },
    { new: true }
  );
  if (!note) throw createError(404, 'Notification not found');
  res.json(note);
}));

router.delete('/', asyncHandler(async (req, res) => {
  await Notification.deleteMany({ user: req.user._id, read: true });
  res.status(204).end();
}));

module.exports = router;
