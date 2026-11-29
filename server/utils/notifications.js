// Creates in-app notifications. A failure here is logged, never sent back to the
// person who made the change: their request already succeeded.
const Notification = require('../models/Notification');
const Member = require('../models/Member');
const User = require('../models/User');
const config = require('../config/env');

const log = config.NODE_ENV === 'test' ? () => {} : (msg) => console.error(`[notify] ${msg}`);

async function send(userIds, data) {
  const unique = [...new Set(userIds.map(String))];
  if (!unique.length) return;
  await Notification.insertMany(unique.map((user) => ({ ...data, user })));
}

// accounts of everyone who is a member of the club (matched by USN)
async function clubMemberAccounts(clubId) {
  const usns = await Member.find({ club: clubId }).distinct('usn');
  if (!usns.length) return [];
  return User.find({ usn: { $in: usns } }).distinct('_id');
}

async function safely(label, fn) {
  try {
    await fn();
  } catch (err) {
    log(`${label}: ${err.message}`);
  }
}

// a student asked to join: tell the club's leads
function requestCreated(request, club) {
  return safely('requestCreated', async () => {
    const leads = await User.find({ role: 'lead', leadClub: club._id }).distinct('_id');
    await send(leads, {
      type: 'request',
      title: `${request.name} wants to join ${club.name}`,
      body: request.message || '',
      link: '/requests',
    });
  });
}

// a lead approved or declined: tell the student
function requestDecided(request, club) {
  return safely('requestDecided', async () => {
    const student = await User.findOne({ usn: request.usn }).select('_id');
    if (!student) return;
    const approved = request.status === 'Approved';
    await send([student._id], {
      type: 'request',
      title: approved ? `You're now a member of ${club.name}` : `Your request to join ${club.name} was declined`,
      body: approved ? 'Welcome aboard! You will now hear about its events and notices.' : '',
      link: `/clubs/${club._id}`,
    });
  });
}

function eventScheduled(event, club) {
  return safely('eventScheduled', async () => {
    await send(await clubMemberAccounts(club._id), {
      type: 'event',
      title: `New event: ${event.title}`,
      body: `${club.name} · ${event.toJSON().date} at ${event.venue}`,
      link: `/events/${event._id}`,
    });
  });
}

function eventCancelled(event, club) {
  return safely('eventCancelled', async () => {
    const Registration = require('../models/Registration');
    const usns = await Registration.find({ event: event._id }).distinct('usn');
    const users = await User.find({ usn: { $in: usns } }).distinct('_id');
    await send(users, {
      type: 'event',
      title: `${event.title} has been cancelled`,
      body: `${club.name} cancelled this event.`,
      link: `/events/${event._id}`,
    });
  });
}

// club notices go to its members; campus-wide notices go to every student
function noticePosted(notice, club) {
  return safely('noticePosted', async () => {
    const users = club ? await clubMemberAccounts(club._id) : await User.find({ role: 'student' }).distinct('_id');
    await send(users, {
      type: 'notice',
      title: notice.title,
      body: club ? `Posted by ${club.name}` : 'Campus-wide notice',
      link: club ? `/clubs/${club._id}/notices` : '/notices',
    });
  });
}

function madeLead(user, club) {
  return safely('madeLead', () => send([user._id], {
    type: 'account',
    title: `You are now the club lead for ${club.name}`,
    body: 'You can manage its members, events, notices and join requests.',
    link: `/clubs/${club._id}`,
  }));
}

// marked present at a completed event: their certificate can now be printed
function certificateReady(reg, event) {
  return safely('certificateReady', async () => {
    const student = await User.findOne({ usn: reg.usn }).select('_id');
    if (!student) return;
    await send([student._id], {
      type: 'event',
      title: 'Your certificate is ready',
      body: `${event.title} · you were marked present.`,
      link: `/events/${event._id}/certificates`,
    });
  });
}

module.exports = { certificateReady, requestCreated, requestDecided, eventScheduled, eventCancelled, noticePosted, madeLead };
