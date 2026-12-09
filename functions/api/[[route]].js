// Cloudflare Pages Function for /api/* connected to Cloudflare D1 (binding: DB)

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export async function onRequest(context) {
  const { request, env, params } = context;
  const db = env.DB;

  if (!db) {
    return jsonResponse({ error: 'D1 database binding "DB" is not configured.' }, 500);
  }

  const method = request.method.toUpperCase();
  const routeParts = params.route || [];
  const resource = routeParts[0] || '';
  const id = routeParts[1] || '';

  try {
    // GET /api/state -> Load full state for frontend
    if (method === 'GET' && resource === 'state') {
      const [settingsRes, purchasesRes, salesRes, paymentsRes, expensesRes] = await Promise.all([
        db.prepare('SELECT key, value FROM settings').all(),
        db.prepare('SELECT * FROM purchases ORDER BY created_at ASC').all(),
        db.prepare('SELECT * FROM sales ORDER BY created_at ASC').all(),
        db.prepare('SELECT * FROM payments ORDER BY created_at ASC').all(),
        db.prepare('SELECT * FROM general_expenses ORDER BY created_at ASC').all()
      ]);

      const settings = { partner1: 'خودم', partner2: 'پسرعمو', businessName: 'صفدری' };
      for (const row of settingsRes.results || []) {
        settings[row.key] = row.value;
      }

      const purchases = (purchasesRes.results || []).map(r => ({
        id: r.id,
        date: r.date,
        product: r.product,
        supplier: r.supplier,
        weight: r.weight,
        unitPrice: r.unit_price,
        freight: r.freight,
        labor: r.labor,
        scale: r.scale,
        otherCost: r.other_cost,
        paymentStatus: r.payment_status,
        notes: r.notes,
        recordedBy: r.recorded_by
      }));

      const sales = (salesRes.results || []).map(r => ({
        id: r.id,
        date: r.date,
        customerName: r.customer_name,
        customerPhone: r.customer_phone,
        customerAddress: r.customer_address,
        product: r.product,
        weight: r.weight,
        unitPrice: r.unit_price,
        scaleCost: r.scale_cost,
        otherCost: r.other_cost,
        paymentType: r.payment_type,
        dueDate: r.due_date,
        notes: r.notes,
        recordedBy: r.recorded_by
      }));

      const payments = (paymentsRes.results || []).map(r => ({
        id: r.id,
        saleId: r.sale_id,
        date: r.date,
        amount: r.amount,
        method: r.method,
        note: r.note,
        recordedBy: r.recorded_by
      }));

      const generalExpenses = (expensesRes.results || []).map(r => ({
        id: r.id,
        date: r.date,
        title: r.title,
        amount: r.amount,
        recordedBy: r.recorded_by
      }));

      return jsonResponse({ settings, purchases, sales, payments, generalExpenses });
    }

    // PURCHASES
    if (resource === 'purchases') {
      if (method === 'POST') {
        const b = await request.json();
        await db.prepare(
          `INSERT INTO purchases (id, date, product, supplier, weight, unit_price, freight, labor, scale, other_cost, payment_status, notes, recorded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          b.id, b.date, b.product, b.supplier || '', b.weight || 0, b.unitPrice || 0,
          b.freight || 0, b.labor || 0, b.scale || 0, b.otherCost || 0,
          b.paymentStatus || 'paid', b.notes || '', b.recordedBy || 'partner1'
        ).run();
        return jsonResponse({ ok: true });
      }
      if (method === 'PUT' && id) {
        const b = await request.json();
        await db.prepare(
          `UPDATE purchases SET date=?, product=?, supplier=?, weight=?, unit_price=?, freight=?, labor=?, scale=?, other_cost=?, payment_status=?, notes=?, recorded_by=? WHERE id=?`
        ).bind(
          b.date, b.product, b.supplier || '', b.weight || 0, b.unitPrice || 0,
          b.freight || 0, b.labor || 0, b.scale || 0, b.otherCost || 0,
          b.paymentStatus || 'paid', b.notes || '', b.recordedBy || 'partner1', id
        ).run();
        return jsonResponse({ ok: true });
      }
      if (method === 'DELETE' && id) {
        await db.prepare('DELETE FROM purchases WHERE id=?').bind(id).run();
        return jsonResponse({ ok: true });
      }
    }

    // SALES
    if (resource === 'sales') {
      if (method === 'POST') {
        const b = await request.json();
        await db.prepare(
          `INSERT INTO sales (id, date, customer_name, customer_phone, customer_address, product, weight, unit_price, scale_cost, other_cost, payment_type, due_date, notes, recorded_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          b.id, b.date, b.customerName, b.customerPhone || '', b.customerAddress || '',
          b.product, b.weight || 0, b.unitPrice || 0, b.scaleCost || 0, b.otherCost || 0,
          b.paymentType || 'cash', b.dueDate || '', b.notes || '', b.recordedBy || 'partner1'
        ).run();
        return jsonResponse({ ok: true });
      }
      if (method === 'PUT' && id) {
        const b = await request.json();
        await db.prepare(
          `UPDATE sales SET date=?, customer_name=?, customer_phone=?, customer_address=?, product=?, weight=?, unit_price=?, scale_cost=?, other_cost=?, payment_type=?, due_date=?, notes=?, recorded_by=? WHERE id=?`
        ).bind(
          b.date, b.customerName, b.customerPhone || '', b.customerAddress || '',
          b.product, b.weight || 0, b.unitPrice || 0, b.scaleCost || 0, b.otherCost || 0,
          b.paymentType || 'cash', b.dueDate || '', b.notes || '', b.recordedBy || 'partner1', id
        ).run();
        return jsonResponse({ ok: true });
      }
      if (method === 'DELETE' && id) {
        await db.batch([
          db.prepare('DELETE FROM payments WHERE sale_id=?').bind(id),
          db.prepare('DELETE FROM sales WHERE id=?').bind(id)
        ]);
        return jsonResponse({ ok: true });
      }
    }

    // PAYMENTS
    if (resource === 'payments' && method === 'POST') {
      const b = await request.json();
      await db.prepare(
        `INSERT INTO payments (id, sale_id, date, amount, method, note, recorded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        b.id, b.saleId, b.date, b.amount || 0, b.method || 'نقدی', b.note || '', b.recordedBy || 'partner1'
      ).run();
      return jsonResponse({ ok: true });
    }

    // GENERAL EXPENSES
    if (resource === 'expenses') {
      if (method === 'POST') {
        const b = await request.json();
        await db.prepare(
          `INSERT INTO general_expenses (id, date, title, amount, recorded_by)
           VALUES (?, ?, ?, ?, ?)`
        ).bind(b.id, b.date, b.title, b.amount || 0, b.recordedBy || 'partner1').run();
        return jsonResponse({ ok: true });
      }
      if (method === 'DELETE' && id) {
        await db.prepare('DELETE FROM general_expenses WHERE id=?').bind(id).run();
        return jsonResponse({ ok: true });
      }
    }

    // SETTINGS
    if (resource === 'settings' && method === 'PUT') {
      const b = await request.json();
      const stmts = Object.entries(b).map(([k, v]) =>
        db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, String(v))
      );
      if (stmts.length) await db.batch(stmts);
      return jsonResponse({ ok: true });
    }

    // RESTORE FULL BACKUP
    if (resource === 'restore' && method === 'POST') {
      const b = await request.json();
      const stmts = [
        db.prepare('DELETE FROM purchases'),
        db.prepare('DELETE FROM sales'),
        db.prepare('DELETE FROM payments'),
        db.prepare('DELETE FROM general_expenses')
      ];
      for (const p of b.purchases || []) {
        stmts.push(
          db.prepare(
            `INSERT INTO purchases (id, date, product, supplier, weight, unit_price, freight, labor, scale, other_cost, payment_status, notes, recorded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            p.id, p.date, p.product, p.supplier || '', p.weight || 0, p.unitPrice || 0,
            p.freight || 0, p.labor || 0, p.scale || 0, p.otherCost || 0,
            p.paymentStatus || 'paid', p.notes || '', p.recordedBy || 'partner1'
          )
        );
      }
      for (const s of b.sales || []) {
        stmts.push(
          db.prepare(
            `INSERT INTO sales (id, date, customer_name, customer_phone, customer_address, product, weight, unit_price, scale_cost, other_cost, payment_type, due_date, notes, recorded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            s.id, s.date, s.customerName, s.customerPhone || '', s.customerAddress || '',
            s.product, s.weight || 0, s.unitPrice || 0, s.scaleCost || 0, s.otherCost || 0,
            s.paymentType || 'cash', s.dueDate || '', s.notes || '', s.recordedBy || 'partner1'
          )
        );
      }
      for (const pay of b.payments || []) {
        stmts.push(
          db.prepare(
            `INSERT INTO payments (id, sale_id, date, amount, method, note, recorded_by)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            pay.id, pay.saleId, pay.date, pay.amount || 0, pay.method || 'نقدی', pay.note || '', pay.recordedBy || 'partner1'
          )
        );
      }
      for (const ge of b.generalExpenses || []) {
        stmts.push(
          db.prepare(
            `INSERT INTO general_expenses (id, date, title, amount, recorded_by)
             VALUES (?, ?, ?, ?, ?)`
          ).bind(ge.id, ge.date, ge.title, ge.amount || 0, ge.recordedBy || 'partner1')
        );
      }
      await db.batch(stmts);
      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: 'Not found' }, 404);
  } catch (err) {
    return jsonResponse({ error: err.message }, 500);
  }
}
