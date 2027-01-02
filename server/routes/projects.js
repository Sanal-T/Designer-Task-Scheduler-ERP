const router = require('express').Router();
const access = require('../services/access');
const work = require('../services/projectWork');

function route(method, path, adminOnly, operation) {
  router[method](path, async (req, res) => {
    const staff = req.staff || access.read(req);
    if (!staff) return res.status(401).json({ error: 'Sign in again to continue.' });
    const admin = work.projectAdmin(staff);
    if (adminOnly && !admin) return res.status(403).json({ error: 'Admin access required.' });
    if (req.params.id && !/^[1-9]\d*$/.test(req.params.id)) return res.sendStatus(400);
    res.set('Cache-Control', 'private, no-store');
    try {
      const result = await work.transaction(q => operation(q, Number(req.params.id), staff, req.body, admin));
      if (method !== 'get') req.app.get('io')?.emit('projects_changed');
      res.json(result || { ok: true });
    } catch (err) {
      if (!err.status) console.error('Project operation failed:', err);
      res.status(err.status || 500).json({ error: err.status ? err.message : 'Could not save or load this project.' });
    }
  });
}

route('post', '/', true, (q, id, staff, data) => work.assign(q, data, staff));
route('put', '/:id/link', true, (q, id, staff, data) => work.link(q, id, Number(data.source_id)));
route('put', '/:id/complete', false, (q, id, staff, data, admin) => work.closeProject(q, id, staff, admin));
route('put', '/:id/timer', false, work.timer);
route('get', '/:id/report', true, async (q, id) => {
  const cards = await work.cardsFor(q, id);
  for (const card of cards) {
    const [owner] = await q('SELECT name FROM users WHERE id = ?', [card.user_id]);
    card.user_name = owner?.name;
    card.time_logs = await q(`SELECT l.*, u.name AS user_name FROM task_time_logs l
      LEFT JOIN users u ON u.id = l.user_id WHERE l.task_id = ? ORDER BY l.id`, [card.id]);
  }
  return { cards, asOf: Date.now() };
});

module.exports = router;
