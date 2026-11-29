const express = require('express');
const Club = require('../models/Club');
const Event = require('../models/Event');
const Member = require('../models/Member');
const Announcement = require('../models/Announcement');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex } = require('../utils/http');

const router = express.Router();
const LIMIT = 5;

// GET /api/search?q=code: quick search for the top bar.
// Members are only searched for admins (all clubs) and leads (their own club).
router.get('/', asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q.length < 2) return res.json({ clubs: [], events: [], members: [], notices: [] });
  const rx = new RegExp(escapeRegex(q), 'i');
  const user = req.user;

  let memberQuery = null;
  if (user.role === 'admin') memberQuery = { $or: [{ name: rx }, { usn: rx }, { email: rx }] };
  else if (user.role === 'lead') memberQuery = { club: user.leadClub, $or: [{ name: rx }, { usn: rx }, { email: rx }] };

  const [clubs, events, members, notices] = await Promise.all([
    Club.find({ $or: [{ name: rx }, { category: rx }, { coordinator: rx }] }).select('name category isActive').limit(LIMIT),
    Event.find({ $or: [{ title: rx }, { venue: rx }] }).select('title date time club status').sort({ date: -1 }).limit(LIMIT),
    memberQuery ? Member.find(memberQuery).select('name usn club role').limit(LIMIT) : [],
    Announcement.find({ $or: [{ title: rx }, { body: rx }] }).select('title club createdAt').sort({ createdAt: -1 }).limit(LIMIT),
  ]);
  res.json({ clubs, events, members, notices });
}));

module.exports = router;
