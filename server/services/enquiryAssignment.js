const { promisify } = require('node:util');
const db = require('../database');
const { getISTDateString } = require('./autoPauseService');
const getTaskWithUser = require('./getTaskWithUser');

// Keep the enquiry and its task on one connection through commit.
async function saveAssignment({ id, sql, params, designerId, options }) {
  const pg = Boolean(db.pool);
  const sqlite = pg ? null : require('sqlite3');
  const connection = pg ? await db.pool.connect() : new sqlite.Database(db.filename, sqlite.OPEN_READWRITE);
  const get = pg ? async (statement, values = []) => {
    let index = 0;
    const result = await connection.query(statement.replace(/\?/g, () => '$' + ++index), values);
    return result.rows[0];
  } : promisify(connection.get.bind(connection));

  try {
    await get(pg ? 'BEGIN' : 'BEGIN IMMEDIATE');
    const creating = !id;
    if (creating) id = (await get(sql + ' RETURNING id', params)).id;
    const select = 'SELECT * FROM enquiries_register WHERE id = ?';
    let enquiry = await get(select + (pg ? ' FOR UPDATE' : ''), [id]);
    if (!enquiry) throw Object.assign(new Error('Enquiry not found'), { status: 404 });
    if (sql && !creating) {
      await get(sql, params);
      enquiry = await get(select, [id]);
    }
    const designer = await get('SELECT id, name FROM users WHERE id = ?', [designerId]);
    if (!designer) throw Object.assign(new Error('Designer not found'), { status: 400 });

    const today = getISTDateString();
    const linked = enquiry.linked_task_id && await get(
      'SELECT id, user_id, title, status, description, priority, deadline_at FROM tasks WHERE id = ?' +
      (pg ? ' FOR UPDATE' : ''), [enquiry.linked_task_id]
    );
    let task = linked;
    let event;
    const changingDesigner = linked && Number(linked.user_id) !== Number(designer.id);
    const newTask = !linked || (linked.status === 'completed' && (options || changingDesigner));
    if (newTask) {
      const title = `[${enquiry.department}] ${enquiry.project_name}`;
      const description = options?.description || `Enquiry #${enquiry.sl_no} for client ${enquiry.client_name} (${enquiry.client_phone || 'No phone'}). Site: ${enquiry.site_location || 'N/A'}.\nRequirements: ${enquiry.remarks || 'Standard design and 2D/3D concept detailing'}`;
      const priority = String(options?.priority || enquiry.priority || '').toLowerCase();
      task = await get(`INSERT INTO tasks (user_id, title, description, priority, task_date, status, timer_status, total_active_seconds, deadline_at)
        VALUES (?, ?, ?, ?, ?, 'pending', 'idle', 0, ?) RETURNING id, title`, [
        designer.id, title, description, ['low', 'medium', 'high'].includes(priority) ? priority : 'medium',
        today, options?.deadline_at || null
      ]);
      event = 'task_created';
    } else if (changingDesigner || options) {
      await get(`UPDATE tasks SET user_id = ?, description = ?, priority = ?, deadline_at = ?,
        updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [
        designer.id, options?.description || linked.description, options?.priority || linked.priority,
        options?.deadline_at || linked.deadline_at, linked.id
      ]);
      event = 'task_updated';
    }
    const startDesign = newTask && (options || enquiry.status === 'Enquiry');
    await get(`UPDATE enquiries_register SET designer_id = ?, designer_name = ?, linked_task_id = ?,
      linked_task_title = ?, design_assigned_date = ?, updated_at = CURRENT_TIMESTAMP
      ${startDesign ? ", status = 'Design - In Progress', drop_reason = NULL" : ''} WHERE id = ?`, [
      designer.id, designer.name, task.id, task.title, event ? today : enquiry.design_assigned_date, id
    ]);
    const saved = await get(select, [id]);
    await get('COMMIT');
    return { enquiry: saved, event };
  } catch (error) {
    await get('ROLLBACK');
    throw error;
  } finally {
    if (pg) connection.release();
    else connection.close();
  }
}

async function assignEnquiry(req, res, change) {
  try {
    const { enquiry, event } = await saveAssignment(change);
    const io = req.app.get('io');
    if (io) {
      io.emit(change.id ? 'enquiry_updated' : 'enquiry_created', enquiry);
      if (event) {
        getTaskWithUser(enquiry.linked_task_id, (err, task) => {
          if (err || !task) io.emit('task_created', { taskId: enquiry.linked_task_id, userId: enquiry.designer_id });
          else io.emit(event, task);
        });
      }
    }
    if (change.options) {
      return res.json({ message: 'Design task assigned successfully to designer workstation', taskId: enquiry.linked_task_id, enquiry });
    }
    return res.status(change.id ? 200 : 201).json(enquiry);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error('Error assigning enquiry:', error.message);
    return res.status(500).json({ error: 'Failed to assign design task' });
  }
}

module.exports = assignEnquiry;
