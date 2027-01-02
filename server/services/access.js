const sessions = new Map();
const enabled = process.env.STAFF_SECURITY === 'true';

function token(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)erp_dispatch=([a-f0-9]{64})(?:;|$)/)?.[1];
}

function remove(key) {
  const session = sessions.get(key);
  sessions.delete(key);
  for (const socket of session?.sockets || []) socket.disconnect(true);
}

function revoke(id) {
  for (const [key, session] of sessions) {
    if (session.id === Number(id) || session.expires <= Date.now()) remove(key);
  }
}

function read(req) {
  const key = token(req);
  const session = sessions.get(key);
  if (session && session.expires > Date.now()) return session;
  if (session) remove(key);
}

function requireStaff(req, res, next) {
  if (!enabled) return next();
  const staff = read(req);
  if (!staff) return res.status(401).json({ forceLogout: true, error: 'Sign in again to continue.' });
  req.staff = staff;
  req.headers['x-user-id'] = String(staff.id);
  req.headers['x-user-name'] = staff.name;
  req.headers['x-user-role'] = staff.role;
  next();
}

function permissions(u) {
  const developer = u.role === 'developer';
  const management = developer || ['director', 'manager', 'management', 'admin'].includes(u.role);
  const accounts = management || ['accounts', 'accountant', 'finance'].includes(u.role);
  const sourcing = management || [34, 88].includes(u.id) || u.role === 'sourcing' || /sourcing|purchase/i.test(u.specialization);
  const complaints = developer || u.role === 'director' || [19,25,17,16,21,33].includes(u.id);
  const enquiries = u.role !== 'employee' && u.id !== 88;
  return { developer, management, accounts, sourcing, complaints, enquiries, gateway: accounts || enquiries };
}

function files(req, res, next) {
  if (!enabled) return next();
  const rights = permissions(req.staff);
  let path;
  try { path = decodeURIComponent(req.path); } catch { return res.sendStatus(400); }
  if (path.includes('\\') || path.includes('..') || path.includes('//')) return res.sendStatus(400);
  if (path.toLowerCase().startsWith('/employees/') && !rights.management && !path.startsWith('/employees/emp_' + req.staff.id + '_')) return res.sendStatus(403);
  if (path.toLowerCase().startsWith('/work_confirmed/') && !rights.accounts) return res.sendStatus(403);
  next();
}

function events(io) {
  return {
    to: room => io.to(room),
    emit(event, ...payload) {
      // Work logs are private. Clients reload their own authorized card data.
      if (event === 'task_updated' && (payload[0]?.project_key || payload[0]?.time_logs?.length)) {
        return io.emit('projects_changed');
      }
      if (event.startsWith('task_transfer_') && payload[0]?.task) {
        const { task, ...notice } = payload[0];
        payload[0] = notice;
      }
      if (!enabled) return io.emit(event, ...payload);
      const room = event.startsWith('accounts_') ? 'accounts'
        : event.startsWith('whatsapp_gateway_') ? 'gateway'
        : event.startsWith('enquiry_') ? 'enquiries'
        : event === 'complaints_updated' ? 'complaints'
        : event === 'sourcing_update' ? 'sourcing' : null;
      return (room ? io.to(room) : io).emit(event, ...payload);
    }
  };
}

function authorize(req, res, next) {
  if (!enabled) return next();
  const path = req.path.toLowerCase().replace(/\/+$/, '');
  const get = req.method === 'GET' || req.method === 'HEAD';
  if (get && ['/health', '/ready', '/auth/client-ip'].includes(path)) return next();
  if (req.method === 'POST' && ['/auth/login', '/auth/send-otp', '/auth/reset-password', '/auth/dispatch-logout'].includes(path)) return next();
  if (get && path === '/users' && !read(req)) return next();
  return requireStaff(req, res, () => {
    const u = req.staff;
    const { developer, management, accounts, sourcing, complaints, enquiries } = permissions(u);
    const deny = () => res.status(403).json({ error: 'Access denied for this account.' });
    if (path === '/auth/session-ping') {
      if (Number(req.body?.userId) !== u.id) return res.status(401).json({ forceLogout: true, error: 'Account changed. Sign in again.' });
      req.body.name = u.name;
    } else if (path.startsWith('/auth/') && !developer) return deny();
    if (/^\/tasks\/(logs\/[^/]+|[^/]+\/duration)$/.test(path) && !developer) return deny();
    if (/^\/tasks\/transfers\/[^/]+\/respond$/.test(path)) {
      req.body.user_id = u.id;
      req.body.user_role = u.role;
    }
    if (path.startsWith('/tasks/') && req.body && (path.endsWith('/timer') || path.endsWith('/transfer'))) {
      req.body.user_id = u.id;
    }
    if (/^\/users(\/|$)/.test(path) && !get) {
      if (!management) return deny();
      if (!developer && (path.endsWith('/password') || req.body?.role === 'developer' || (req.method !== 'POST' && req.body?.password))) return deny();
    }
    if (/^\/(org-structure|work-types)(\/|$)/.test(path) && !get && !management) return deny();
    if (path.startsWith('/enquiries') && !enquiries) return deny();
    if (path.startsWith('/employee-profiles/') && !management && (Number(path.split('/')[2]) !== u.id || path.includes('/promotions'))) return deny();
    if (path.startsWith('/accounts/') && !accounts) {
      const gateway = enquiries && ['/accounts/calendar/whatsapp/gateway-status', '/accounts/calendar/whatsapp/gateway-link'].includes(path);
      const purchases = u.id === 88 && path.startsWith('/accounts/purchases');
      if (!gateway && !purchases) return deny();
    }
    if (path.startsWith('/sourcing/') && !accounts && !sourcing) return deny();
    if (/^\/complaints(\/|$)/.test(path) && !complaints) return deny();
    next();
  });
}

function socketAuth(socket, next) {
  const staff = read(socket.request);
  if (!staff) return next(new Error('Sign in required'));
  socket.data.staffId = staff.id;
  staff.sockets.add(socket);
  for (const [room, allowed] of Object.entries(permissions(staff))) if (allowed) socket.join(room);
  if (staff.role === 'developer') socket.join('security-admins');
  const expiry = setTimeout(() => remove(token(socket.request)), staff.expires - Date.now());
  socket.once('disconnect', () => {
    clearTimeout(expiry);
    staff.sockets.delete(socket);
  });
  next();
}

module.exports = { permissions, events, files, enabled, sessions, token, remove, revoke, read, requireStaff, authorize, socketAuth };
